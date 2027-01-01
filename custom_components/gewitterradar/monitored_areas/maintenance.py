"""Backup, check and restore of the Monitored Areas database (MA-050–052).

Admin only (enforced by the API). Restore replaces the whole shared database;
there is no merge. The replaced database is kept beside the backups. Nothing
is ever reset or repaired automatically.
"""
from __future__ import annotations

import asyncio
import json
import logging
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .storage.backup import BACKUP_DIR, MigrationBlocked, check_integrity, create_backup, row_counts, verify_backup
from .storage.recovery_tool import restore

_LOGGER = logging.getLogger(__name__)

AUTO_MARK = ".auto"            # marker file beside an automatic backup
AUTO_KEEP = 7                  # only automatic backups are ever removed
AUTO_AGE = timedelta(hours=24)
SETTINGS = "auto-backup.json"
PATTERN = "monitored_areas-v*.sqlite3"
SHOWN = ("locations", "profile_links", "lightning_reports", "sessions", "source_gaps")
OPS = ("maintenance_status", "backup_list", "backup_create", "backup_check", "backup_restore", "backup_auto_set")


class MaintenanceError(RuntimeError):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


class Maintenance:
    def __init__(self, database, config_dir, *, stop_writers, start_writers):
        self._database = database
        self._config = Path(config_dir)
        self._path = self._config / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"
        self._directory = self._path.parent / BACKUP_DIR
        self._stop_writers = stop_writers
        self._start_writers = start_writers
        self._lock = asyncio.Lock()

    # -- files (run in a thread) -------------------------------------------
    def _auto_enabled(self):
        try:
            return json.loads((self._directory / SETTINGS).read_text(encoding="utf-8"))["enabled"] is not False
        except (OSError, ValueError, KeyError, TypeError):
            return True        # default ON

    def _list(self):
        found = []
        for path in self._directory.glob(PATTERN) if self._directory.is_dir() else ():
            try:
                manifest = json.loads(Path(f"{path}.json").read_text(encoding="utf-8"))
                found.append({"name": path.name, "created_at": str(manifest["created_at"]),
                              "schema_version": int(manifest["schema_version"]), "size": path.stat().st_size,
                              "automatic": Path(f"{path}{AUTO_MARK}").exists(),
                              "rows": {k: int(manifest["rows"].get(k, 0)) for k in SHOWN}})
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                continue       # files without a readable manifest are left alone
        return sorted(found, key=lambda b: (b["created_at"], b["name"]), reverse=True)

    def _path_of(self, name):
        if not isinstance(name, str) or name not in {b["name"] for b in self._list()}:
            raise MaintenanceError("backup_not_found")
        return self._directory / name

    def _prune(self):
        for old in [b for b in self._list() if b["automatic"]][AUTO_KEEP:]:
            base = self._directory / old["name"]
            for suffix in ("", ".json", AUTO_MARK):
                Path(f"{base}{suffix}").unlink(missing_ok=True)

    # -- database ----------------------------------------------------------
    async def _create(self, automatic=False):
        def op(c):
            return create_backup(c, self._path)
        try:
            made = await self._database.async_execute(op, kind="read")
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
        return await self._database.async_execute(op, kind="read")

    async def _check(self, name):
        path = await asyncio.to_thread(self._path_of, name)
        try:
            manifest = await asyncio.to_thread(verify_backup, path)
        except MigrationBlocked as exc:
            raise MaintenanceError(exc.code) from exc
        version, rows = await self._current()
        if manifest["schema_version"] > version:
            raise MaintenanceError("backup_newer_than_database")
        return {"name": name, "ok": True, "schema_version": manifest["schema_version"],
                "created_at": manifest["created_at"],
                "backup_rows": {k: manifest["rows"].get(k, 0) for k in SHOWN}, "current_rows": rows}

    async def async_auto_backup(self, now=None):
        """Make the daily backup if it is due. Failures are logged, never fatal."""
        try:
            async with self._lock:
                if not await asyncio.to_thread(self._auto_enabled):
                    return None
                limit = (now or datetime.now(timezone.utc)) - AUTO_AGE
                for item in await asyncio.to_thread(self._list):
                    if item["automatic"] and datetime.fromisoformat(item["created_at"]) > limit:
                        return None
                return await self._create(automatic=True)
        except Exception as exc:
            _LOGGER.error("Monitored Areas automatic backup failed (%s)", getattr(exc, "code", type(exc).__name__))
            return None

    async def _restore(self, name):
        await self._check(name)
        # A copy of the present state is made first; without it nothing is replaced.
        safety = await self._create()
        await self._stop_writers()
        try:
            await self._database.async_stop()
            try:
                report = await asyncio.to_thread(restore, self._config, name)
            except (MigrationBlocked, OSError, sqlite3.Error) as exc:
                raise MaintenanceError(getattr(exc, "code", "restore_failed")) from exc
            finally:
                await self._database.async_start()
            await self._database.async_execute(_drop_pending, kind="write")
        finally:
            await self._start_writers()
        return {"restored_from": name, "safety_backup": safety,
                "preserved_previous": report["preserved_previous"], "backup_created_at": report["backup_created_at"]}

    async def handle(self, op, payload):
        expected = {"backup_check": {"name"}, "backup_restore": {"name", "confirm"},
                    "backup_auto_set": {"enabled"}}.get(op, set())
        if op not in OPS or not isinstance(payload, dict) or set(payload) != expected:
            raise MaintenanceError("invalid_request")
        if self._lock.locked():
            raise MaintenanceError("maintenance_busy")
        async with self._lock:
            if op == "maintenance_status":
                def health(c):
                    try:
                        check_integrity(c)
                    except MigrationBlocked as exc:
                        return exc.code
                    return "ok"
                version, rows = await self._current()
                return {"integrity": await self._database.async_execute(health, kind="read"),
                        "schema_version": version, "rows": rows,
                        "auto_backup": await asyncio.to_thread(self._auto_enabled), "auto_keep": AUTO_KEEP}
            if op == "backup_list":
                return {"backups": await asyncio.to_thread(self._list)}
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
            return await self._restore(payload["name"])


def _drop_pending(c):
    """Messages that were waiting at backup time must not be sent after a restore."""
    if c.execute("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='notification_outbox'").fetchone():
        c.execute("UPDATE notification_outbox SET status='skipped' WHERE status='pending'")
