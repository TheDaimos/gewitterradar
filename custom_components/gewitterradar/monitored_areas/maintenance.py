"""Backup, check, restore and deletion of backups of the Monitored Areas database (MA-050–052).

Admin only (enforced by the API). Restore replaces the whole shared database;
there is no merge. The replaced database is kept beside the backups. Nothing
is ever reset or repaired automatically. Automatic backups are off until an
admin switches them on. Backups and restores run in their own task, so a lost
browser connection cannot interrupt them half way.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import re
import shutil
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .storage.backup import (BACKUP_DIR, MigrationBlocked, create_backup, required_bytes,
                             row_counts, verify_backup)
from .storage.recovery_tool import restore, roll_back

_LOGGER = logging.getLogger(__name__)

AUTO_MARK = ".auto"            # marker file beside an automatic backup
AUTO_KEEP = 7                  # only automatic backups are ever removed
AUTO_AGE = timedelta(hours=24)
CHECK_AGE = timedelta(hours=1)   # the quick check reads the whole database
SETTINGS = "auto-backup.json"
AUTO_SPARE = 512 * 1024 * 1024  # automatic backups leave this much free for Home Assistant
PATTERN = "monitored_areas-v*.sqlite3"
SHOWN = ("locations", "profile_links", "lightning_reports", "sessions", "source_gaps")
OPS = ("maintenance_status", "backup_list", "backup_create", "backup_check", "backup_restore", "backup_auto_set",
       "backup_delete", "diagnostics_report", "replaced_delete")
# Admin reads of the whole system: no profile of their own is needed.
SYSTEM_READ_OPS = ("maintenance_status", "backup_list", "diagnostics_report")
ORIGINS = ("manual", "automatic", "pre_migration", "pre_restore")
REPLACED = re.compile(r"replaced-\d{8}T\d{6}Z-[0-9a-f]{8}\.sqlite3")
SIDECARS = ("-wal", "-shm", "-journal")


def diagnostic_findings(now, live, integrity, places, auto_error, space):
    """Current problems in one format. Codes only: nothing that names a place or person.

    "since" is set only where the start is stored; the report time is "observed_at".
    """
    found = []

    def add(category, code, severity, component, change, cause, recovery, place=None):
        found.append({"category": category, "code": code, "severity": severity, "observed_at": now,
                      "since": None, "component": component, "state_change": change, "cause": cause,
                      "recovery": recovery, "place": place})

    live = live or {}
    if live and not live.get("running"):
        add("capture", "capture_not_running", "error", "capture", "running_to_stopped",
            live.get("capture_error") or "not_started", "restart_integration")
    if live.get("storage_failing"):
        add("storage", "storage_write_failing", "error", "database", "writing_to_buffering",
            "storage_failure", "automatic_retry")
    if live.get("push_error"):
        add("push", "push_unavailable", "warning", "notifications", "ready_to_unavailable",
            live["push_error"], "check_settings")
    if integrity not in (None, "ok"):
        add("storage", integrity, "error", "database", "ok_to_unverified", integrity,
            "restore_backup" if integrity != "unavailable" else "retry")
    if places is None:
        add("storage", "places_unreadable", "error", "database", "readable_to_unreadable",
            "read_failed", "retry")
    for place in places or ():
        if place["monitoring"] and not place["paused"]:
            for cause in place["open_gaps"]:
                add("source", "monitoring_gap_open", "warning", "coverage", "covered_to_gap",
                    cause, "automatic_when_source_returns", place["place"])
    if auto_error:
        add("backup", "automatic_backup_failed", "warning", "maintenance", "saved_to_failed",
            auto_error, "free_space_or_retry")
    if space["free_bytes"] < space["backup_needs_bytes"]:
        add("backup", "insufficient_space", "warning", "maintenance", "sufficient_to_low",
            "disk_space", "free_space")
    return found


class MaintenanceError(RuntimeError):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _backend_hash():
    """Fingerprint of the installed backend sources, to compare with a commit."""
    root = Path(__file__).resolve().parent.parent
    digest = hashlib.sha256()
    for path in sorted(root.rglob("*.py")):
        digest.update(path.relative_to(root).as_posix().encode() + b"\0")
        digest.update(path.read_bytes())
    return digest.hexdigest()


class Maintenance:
    def __init__(self, database, config_dir, *, stop_writers, start_writers, diagnostics=None):
        self._diagnostics = diagnostics
        self._database = database
        self._config = Path(config_dir)
        self._path = self._config / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"
        self._directory = self._path.parent / BACKUP_DIR
        self._stop_writers = stop_writers
        self._start_writers = start_writers
        self._lock = asyncio.Lock()
        self._closing = False
        self._busy = False
        self._origin = "manual"
        self._tasks = set()
        self.restoring = False
        self.auto_error = None
        self._checked = None     # (time, result) of the last quick check

    async def async_close(self):
        """Refuse new work and wait until a running backup or restore has finished."""
        self._closing = True
        while self._tasks:
            await asyncio.wait(set(self._tasks))

    async def _own_task(self, coroutine):
        task = asyncio.ensure_future(coroutine)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return await asyncio.shield(task)

    # -- files (run in a thread) -------------------------------------------
    def _auto_enabled(self):
        try:
            return json.loads((self._directory / SETTINGS).read_text(encoding="utf-8"))["enabled"] is True
        except (OSError, ValueError, KeyError, TypeError):
            return False       # opt-in

    def _list(self):
        found = []
        for path in self._directory.glob(PATTERN) if self._directory.is_dir() else ():
            try:
                manifest = json.loads(Path(f"{path}.json").read_text(encoding="utf-8"))
                automatic = Path(f"{path}{AUTO_MARK}").exists()
                origin = "automatic" if automatic else manifest.get("origin")
                found.append({"name": path.name, "origin": origin if origin in ORIGINS else "manual", "created_at": str(manifest["created_at"]),
                              "schema_version": int(manifest["schema_version"]), "size": path.stat().st_size,
                              "automatic": automatic,
                              "rows": {k: int(manifest["rows"].get(k, 0)) for k in SHOWN}})
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                continue       # files without a readable manifest are left alone
        return sorted(found, key=lambda b: (b["created_at"], b["name"]), reverse=True)

    def _replaced(self):
        """Database states that a restore put aside; newest first."""
        found = []
        for path in self._directory.iterdir() if self._directory.is_dir() else ():
            if not REPLACED.fullmatch(path.name) or path.is_symlink():
                continue
            try:
                size = sum(p.stat().st_size for p in [path] + [Path(f"{path}{s}") for s in SIDECARS]
                           if p.is_file() and not p.is_symlink())
            except OSError:
                continue
            stamp = datetime.strptime(path.name[9:25], "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
            found.append({"name": path.name, "created_at": stamp.isoformat(), "size": size})
        return sorted(found, key=lambda b: b["name"], reverse=True)

    def _delete_replaced(self, name):
        """One explicitly chosen replaced state, only while a verified backup exists."""
        if name not in {r["name"] for r in self._replaced()}:
            raise MaintenanceError("backup_not_found")
        for backup in self._list():
            try:
                verify_backup(self._directory / backup["name"])
                break
            except MigrationBlocked:
                continue
        else:
            raise MaintenanceError("last_verified_backup")
        for suffix in ("",) + SIDECARS:
            Path(f"{self._directory / name}{suffix}").unlink(missing_ok=True)

    def _space(self):
        """Bytes used by the database, by everything kept beside it, and what is free."""
        def size(paths):
            total = 0
            for path in paths:
                try:
                    if path.is_file() and not path.is_symlink():
                        total += path.stat().st_size
                except OSError:
                    continue
            return total
        kept = list(self._directory.iterdir()) if self._directory.is_dir() else []
        replaced = [p for p in kept if p.name.startswith("replaced-")]
        return {"database_bytes": size([self._path, Path(f"{self._path}-wal")]),
                "wal_bytes": size([Path(f"{self._path}-wal")]),
                "backup_bytes": size(p for p in kept if p not in replaced), "replaced_bytes": size(replaced),
                "free_bytes": shutil.disk_usage(self._path.parent).free,
                "backup_needs_bytes": required_bytes(self._path)}

    def _path_of(self, name):
        if not isinstance(name, str) or name not in {b["name"] for b in self._list()}:
            raise MaintenanceError("backup_not_found")
        return self._directory / name

    def _prune(self):
        for old in [b for b in self._list() if b["automatic"]][AUTO_KEEP:]:
            base = self._directory / old["name"]
            for suffix in ("", ".json", AUTO_MARK):
                Path(f"{base}{suffix}").unlink(missing_ok=True)

    def _delete(self, name):
        """One explicitly chosen backup. The last verified copy is never removed."""
        path = self._path_of(name)
        if path.is_symlink():
            raise MaintenanceError("backup_path_invalid")

        def sound(candidate):
            try:
                verify_backup(candidate)
            except MigrationBlocked:
                return False
            return True

        # A damaged backup is no fallback, so removing it takes nothing away.
        if sound(path) and not any(sound(self._directory / b["name"]) for b in self._list() if b["name"] != name):
            raise MaintenanceError("last_verified_backup")
        # The database file first: a left-over manifest is never listed on its own.
        for suffix in ("", ".json", AUTO_MARK):
            Path(f"{path}{suffix}").unlink(missing_ok=True)

    async def async_report(self):
        """The diagnostics report for Home Assistant's own download."""
        return await self._own_task(self._report())

    async def _report(self):
        """For troubleshooting: states, counts and UTC times only.

        No names, coordinates, users, profiles, devices, entity ids or file names.
        Places are numbered in the order they were created.
        """
        now = datetime.now(timezone.utc)
        micros = int(now.timestamp() * 1_000_000)

        def moment(value):
            return None if value is None else datetime.fromtimestamp(value / 1_000_000, timezone.utc).isoformat()

        def places(c):
            rows = c.execute(
                "SELECT location_id,monitor_enabled,paused,record_enabled,entities_enabled,events_enabled,"
                "record_radius_m FROM locations ORDER BY created_at,location_id").fetchall()
            found = []
            for number, (location, monitor, paused, record, entities, events, radius) in enumerate(rows, 1):
                count = "SELECT count(*) FROM lightning_reports WHERE location_id=? AND received_at>?"
                gaps = c.execute("SELECT cause FROM source_gaps WHERE ended_at IS NULL AND "
                                 "(location_id=? OR location_id IS NULL) ORDER BY cause", (location,))
                found.append({
                    "place": number, "monitoring": bool(monitor), "paused": bool(paused),
                    "recording": bool(record), "entities": bool(entities), "events": bool(events),
                    "record_radius_km": radius // 1000,
                    "reports_last_hour": c.execute(count, (location, micros - 3600 * 10**6)).fetchone()[0],
                    "reports_last_day": c.execute(count, (location, micros - 86400 * 10**6)).fetchone()[0],
                    "last_report_at": moment(c.execute(
                        "SELECT max(received_at) FROM lightning_reports WHERE location_id=?",
                        (location,)).fetchone()[0]),
                    "open_gaps": [cause for (cause,) in gaps],
                    "open_session": c.execute("SELECT count(*) FROM sessions WHERE location_id=? "
                                              "AND status='open'", (location,)).fetchone()[0] > 0})
            totals = {"with_push": c.execute(
                "SELECT count(*) FROM profile_preferences WHERE push_enabled=1").fetchone()[0],
                "interrupted_imports": c.execute(
                    "SELECT count(*) FROM source_gaps WHERE source_key='import'").fetchone()[0]}
            return found, totals
        try:
            locations, totals = await self._database.async_read(places)
        except Exception:  # the report is most wanted when the database has a problem
            locations, totals = None, None
        version, rows = await self._current()
        checked_at, integrity = await self._health()
        backups = await asyncio.to_thread(self._list)
        live = None if self._diagnostics is None else dict(self._diagnostics())
        if live is not None and live.get("last_reception_at"):
            live["last_reception_at"] = moment(live["last_reception_at"])
        space = await asyncio.to_thread(self._space)
        latency = dict(self._database.status_latency)
        findings = diagnostic_findings(now.isoformat(), live, integrity, locations, self.auto_error, space)
        return {"report": "gewitterradar-monitored-areas", "report_version": 1, "created_at": now.isoformat(),
                "findings": findings, "status_latency": latency,
                "backend_sha256": await asyncio.to_thread(_backend_hash),
                "schema_version": version, "integrity": integrity, "integrity_checked_at": checked_at.isoformat(),
                "rows": rows, "capture": live, "places": locations, "totals": totals,
                "space": space,
                "backups": {"count": len(backups), "automatic": sum(b["automatic"] for b in backups),
                            "newest_at": backups[0]["created_at"] if backups else None,
                            "auto_enabled": await asyncio.to_thread(self._auto_enabled),
                            "auto_error": self.auto_error}}

    # -- database ----------------------------------------------------------
    def _copy_database(self):
        """Own read connection and one snapshot: capture keeps writing meanwhile."""
        try:
            conn = sqlite3.connect(f"{self._path.resolve().as_uri()}?mode=ro", uri=True,
                                   timeout=30, isolation_level=None)
            try:
                conn.execute("BEGIN")
                return create_backup(conn, self._path, origin=self._origin)
            finally:
                conn.close()
        except sqlite3.Error as exc:
            raise MigrationBlocked("backup_failed") from exc

    async def _create(self, automatic=False, origin="manual"):
        try:
            if automatic:
                space = await asyncio.to_thread(self._space)
                if space["free_bytes"] < space["backup_needs_bytes"] + AUTO_SPARE:
                    raise MaintenanceError("insufficient_space")
            self._origin = "automatic" if automatic else origin  # under the lock
            made = await asyncio.to_thread(self._copy_database)
        except MigrationBlocked as exc:
            raise MaintenanceError(exc.code) from exc
        if automatic:
            await asyncio.to_thread(Path(f"{made}{AUTO_MARK}").touch)
            await asyncio.to_thread(self._prune)
        return made.name

    async def _current(self):
        def op(c):
            rows = row_counts(c)
            return c.execute("PRAGMA user_version").fetchone()[0], {k: rows.get(k, 0) for k in SHOWN}
        try:
            return await self._database.async_read(op)  # not on the writer thread
        except Exception:  # a damaged database must not block looking at backups
            return None, None

    async def _health(self):
        """Quick check on an own read connection, so capture keeps writing; cached."""
        now = datetime.now(timezone.utc)
        if self._checked is not None and now - self._checked[0] < CHECK_AGE:
            return self._checked

        def health(c):
            try:
                if c.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
                    return "integrity_check_failed"
                if c.execute("PRAGMA foreign_key_check").fetchone() is not None:
                    return "foreign_key_check_failed"
            except sqlite3.DatabaseError:
                return "integrity_check_failed"
            return "ok"
        try:
            self._checked = (now, await self._database.async_read(health))
        except Exception:
            return (now, "unavailable")
        return self._checked

    async def _check(self, name):
        path = await asyncio.to_thread(self._path_of, name)
        try:
            manifest = await asyncio.to_thread(verify_backup, path)
        except MigrationBlocked as exc:
            raise MaintenanceError(exc.code) from exc
        version, rows = await self._current()
        if version is not None and manifest["schema_version"] > version:
            raise MaintenanceError("backup_newer_than_database")
        return {"name": name, "ok": True, "schema_version": manifest["schema_version"],
                "created_at": manifest["created_at"],
                "backup_rows": {k: manifest["rows"].get(k, 0) for k in SHOWN}, "current_rows": rows}

    async def async_auto_backup(self, now=None):
        """Make the daily backup if it is switched on and due. Failures are logged, never fatal."""
        try:
            if self._closing:
                return None
            return await self._own_task(self._auto(now))
        except Exception as exc:
            self.auto_error = getattr(exc, "code", "backup_failed")
            _LOGGER.error("Monitored Areas automatic backup failed (%s)", self.auto_error)
            return None

    async def _auto(self, now):
        async with self._lock:
            if not await asyncio.to_thread(self._auto_enabled):
                return None
            limit = (now or datetime.now(timezone.utc)) - AUTO_AGE
            for item in await asyncio.to_thread(self._list):
                if item["automatic"] and datetime.fromisoformat(item["created_at"]) > limit:
                    return None
            made = await self._create(automatic=True)
            self.auto_error = None
            return made

    async def _restore(self, name):
        await self._check(name)
        # A copy of the present state is made first. Only a damaged database, which
        # cannot be copied consistently, is replaced without one (it is still kept).
        try:
            safety = await self._create(origin="pre_restore")
        except MaintenanceError as exc:
            if exc.code not in ("integrity_check_failed", "foreign_key_check_failed", "backup_failed"):
                raise
            safety = None
        if self._closing:
            raise MaintenanceError("maintenance_unavailable")
        self.restoring = True
        self._checked = None
        resumed = True
        try:
            await self._stop_writers()
            await self._database.async_stop()
            try:
                report = await asyncio.to_thread(restore, self._config, name)
            except (MigrationBlocked, OSError, sqlite3.Error) as exc:
                await self._database.async_start()
                raise MaintenanceError(getattr(exc, "code", "restore_failed")) from exc
            try:
                await self._database.async_start()
            except Exception as exc:
                previous = report["preserved_previous"]
                if previous is None:
                    raise MaintenanceError("restore_failed") from exc
                await asyncio.to_thread(roll_back, self._config, previous)
                await self._database.async_start()
                raise MaintenanceError("restore_rolled_back") from exc
        finally:
            self.restoring = False
            if not self._closing:
                try:
                    await self._start_writers()
                except Exception:
                    resumed = False
                    _LOGGER.exception("Monitored Areas capture could not resume after maintenance")
        return {"restored_from": name, "safety_backup": safety, "capture_resumed": resumed,
                "preserved_previous": report["preserved_previous"], "backup_created_at": report["backup_created_at"]}

    async def handle(self, op, payload):
        expected = {"backup_check": {"name"}, "backup_restore": {"name", "confirm"},
                    "backup_auto_set": {"enabled"}, "backup_delete": {"name", "confirm"},
                    "replaced_delete": {"name", "confirm"}}.get(op, set())
        if op not in OPS or not isinstance(payload, dict) or set(payload) != expected:
            raise MaintenanceError("invalid_request")
        if self._closing:
            raise MaintenanceError("maintenance_unavailable")
        if self._busy or self._lock.locked():
            raise MaintenanceError("maintenance_busy")
        self._busy = True  # claimed here: the task itself starts only later
        return await self._own_task(self._locked(op, payload))

    async def _locked(self, op, payload):
        try:
            return await self._perform(op, payload)
        finally:
            self._busy = False

    async def _perform(self, op, payload):
        async with self._lock:
            if op == "maintenance_status":
                version, rows = await self._current()
                checked_at, integrity = await self._health()
                return {"integrity": integrity, "integrity_checked_at": checked_at.isoformat(), "space": await asyncio.to_thread(self._space),
                        "auto_error": self.auto_error,
                        "capture": None if self._diagnostics is None else self._diagnostics(),
                        "schema_version": version, "rows": rows,
                        "auto_backup": await asyncio.to_thread(self._auto_enabled), "auto_keep": AUTO_KEEP}
            if op == "diagnostics_report":
                return await self._report()
            if op == "backup_list":
                return {"backups": await asyncio.to_thread(self._list),
                        "replaced": await asyncio.to_thread(self._replaced)}
            if op == "backup_create":
                return {"name": await self._create()}
            if op == "backup_check":
                return await self._check(payload["name"])
            if op == "backup_auto_set":
                if type(payload["enabled"]) is not bool:
                    raise MaintenanceError("invalid_request")
                def save():
                    self._directory.mkdir(mode=0o700, exist_ok=True)
                    (self._directory / SETTINGS).write_text(json.dumps({"enabled": payload["enabled"]}), encoding="utf-8")
                await asyncio.to_thread(save)
                return {"auto_backup": payload["enabled"]}
            if payload["confirm"] != payload["name"]:
                raise MaintenanceError("confirmation_required")
            if op == "replaced_delete":
                try:
                    await asyncio.to_thread(self._delete_replaced, payload["name"])
                except OSError as exc:
                    raise MaintenanceError("backup_delete_failed") from exc
                return {"deleted": payload["name"]}
            if op == "backup_delete":
                try:
                    await asyncio.to_thread(self._delete, payload["name"])
                except OSError as exc:
                    raise MaintenanceError("backup_delete_failed") from exc
                return {"deleted": payload["name"]}
            return await self._restore(payload["name"])
