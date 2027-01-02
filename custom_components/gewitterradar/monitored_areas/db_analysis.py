"""Read-only database analysis and the few safe maintenance actions (Phase E/F).

Nothing here deletes data. Measured values and estimates are kept apart.
"""
from __future__ import annotations

import shutil
import sqlite3
import time
from pathlib import Path

from . import journal
from .operations import report_progress
from .storage.backup import BACKUP_DIR, MigrationBlocked, verify_backup

DAY_US = 86_400 * 1_000_000
ACTIONS = ("check_database", "check_backups", "checkpoint")
GROUPS = {"lightning_reports": "events", "sessions": "sessions", "source_gaps": "gaps",
          "alarm_windows": "notifications"}
MIN_FORECAST_DAYS = 7


def _file_size(path):
    try:
        return Path(path).stat().st_size
    except OSError:
        return 0


def _distribution(c):
    """Bytes per kind, only where SQLite itself can say it (dbstat)."""
    try:
        kinds = dict(c.execute("SELECT name,type FROM sqlite_master WHERE type IN ('table','index')"))
        rows = c.execute("SELECT name,sum(pgsize) FROM dbstat GROUP BY name").fetchall()
    except sqlite3.Error:
        return None
    groups = {"events": 0, "indexes": 0, "sessions": 0, "gaps": 0, "notifications": 0, "other": 0}
    for name, size in rows:
        kind = kinds.get(name)
        group = "indexes" if kind == "index" or str(name).startswith("sqlite_autoindex") else GROUPS.get(name, "other")
        groups[group] += size
    return groups


def _forecast(c, now, bytes_per_report, free_bytes):
    oldest = c.execute("SELECT min(received_at) FROM lightning_reports WHERE origin<>'imported'").fetchone()[0]
    span = 0 if oldest is None else min(30.0, (now - oldest) / DAY_US)
    if span < MIN_FORECAST_DAYS or not bytes_per_report:
        return {"available": False, "reason": "not_enough_data", "observed_days": round(span, 1)}
    recent = c.execute("SELECT count(*) FROM lightning_reports WHERE origin<>'imported' AND received_at>=?",
                       (now - int(span * DAY_US),)).fetchone()[0]
    per_day = recent / span
    growth = int(per_day * bytes_per_report)
    return {"available": True, "estimated": True, "observed_days": round(span, 1),
            "reports_per_day": round(per_day), "bytes_per_day": growth, "bytes_per_month": growth * 30,
            "days_until_full": None if growth <= 0 else int(free_bytes / growth),
            "note": "storm_activity_varies_backups_not_included"}


def analyze(c, path, *, now=None):
    now = time.time_ns() // 1000 if now is None else now
    tables = {r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}

    def count(table, where="1", args=()):
        return c.execute(f"SELECT count(*) FROM {table} WHERE {where}", args).fetchone()[0] if table in tables else 0

    report_progress(phase="counting", done=0, total=3)
    reports = count("lightning_reports")
    repeats = count("lightning_reports", journal._REPEAT + " AND provenance_json<>'{}'")
    imported = count("lightning_reports", "origin='imported'")
    counts = {"reports": reports, "repeated_receptions": repeats, "imported_reports": imported,
              "counted_strikes": count("lightning_reports",
                                       f"origin<>'imported' AND (provenance_json='{{}}' OR NOT ({journal._REPEAT}))"),
              "sessions": count("sessions"), "gaps": count("source_gaps"), "locations": count("locations")}
    report_progress(phase="space", done=1, total=3)
    page_size = c.execute("PRAGMA page_size").fetchone()[0]
    pages = c.execute("PRAGMA page_count").fetchone()[0]
    free_pages = c.execute("PRAGMA freelist_count").fetchone()[0]
    distribution = _distribution(c)
    path = Path(path)
    backups = path.parent / BACKUP_DIR
    kept = [p for p in backups.iterdir() if p.is_file() and not p.is_symlink()] if backups.is_dir() else []
    files = {"database_bytes": _file_size(path), "wal_bytes": _file_size(f"{path}-wal"),
             "backup_bytes": sum(_file_size(p) for p in kept),
             "free_disk_bytes": shutil.disk_usage(path.parent).free}
    per_report = None
    if distribution is not None and reports:
        per_report = int((distribution["events"] + distribution["indexes"]) / reports)
    report_progress(phase="forecast", done=2, total=3)
    forecast = _forecast(c, now, per_report, files["free_disk_bytes"])
    hints = []
    if files["wal_bytes"] > 32 * 1024 * 1024:
        hints.append("large_wal")
    if pages and free_pages * 10 > pages:
        hints.append("many_free_pages_no_action_needed")
    if files["free_disk_bytes"] < 2 * files["database_bytes"]:
        hints.append("low_space_for_backup")
    return {"measured": {"schema_version": c.execute("PRAGMA user_version").fetchone()[0], "files": files,
                         "page_size": page_size, "pages": pages, "free_pages": free_pages,
                         "free_page_bytes": free_pages * page_size, "counts": counts,
                         "distribution_bytes": distribution},
            "estimated": {"bytes_per_report": per_report, "forecast": forecast},
            "hints": hints}


def check_database(c):
    """The complete check; reads everything, changes nothing."""
    report_progress(phase="integrity")
    integrity = [r[0] for r in c.execute("PRAGMA integrity_check(20)")]
    report_progress(phase="foreign_keys")
    broken = c.execute("PRAGMA foreign_key_check").fetchmany(20)
    return {"ok": integrity == ["ok"] and not broken, "integrity_errors": 0 if integrity == ["ok"] else len(integrity),
            "foreign_key_errors": len(broken)}


def check_backups(directory):
    """Verify every backup and count files that belong to none; nothing is removed."""
    directory = Path(directory)
    files = sorted(p for p in directory.iterdir() if p.is_file() and not p.is_symlink()) if directory.is_dir() else []
    backups = [p for p in files if p.name.startswith("monitored_areas-v") and p.name.endswith(".sqlite3")]
    ok, broken = 0, []
    for number, path in enumerate(backups):
        report_progress(phase="verifying", done=number, total=len(backups))
        try:
            verify_backup(path)
            ok += 1
        except (MigrationBlocked, OSError, ValueError, sqlite3.Error):
            broken.append(path.name)  # generated names only: timestamps and hashes
    names = {p.name for p in backups}
    unknown = 0
    for path in files:
        base = path.name
        for suffix in (".json", ".auto", "-wal", "-shm", "-journal"):
            base = base[:-len(suffix)] if base.endswith(suffix) else base
        if not (base in names or base.startswith("replaced-") or path.name == "auto-backup.json"):
            unknown += 1
    return {"verified": ok, "broken": broken, "unrecognised_files": unknown, "removed": 0}


def preview(action, path):
    """What an action would do, before it is confirmed."""
    if action not in ACTIONS:
        raise ValueError("action")
    writes = action == "checkpoint"
    return {"action": action, "changes_database": writes, "deletes_data": False,
            "category": "write_ahead_log" if writes else "read_only_check",
            "effect": "move_log_into_database" if writes else "none",
            "expected_freed_bytes": None,  # a passive checkpoint promises no space
            "wal_bytes": _file_size(f"{path}-wal"), "backup_required": False,
            "capture_impact": "none" if writes else "disk_and_processor_load",
            "requires_confirmation": writes, "cancellable": False}


def checkpoint(c):
    """Passive: never waits for readers or writers."""
    busy, frames, moved = c.execute("PRAGMA wal_checkpoint(PASSIVE)").fetchone()
    return {"complete": busy == 0 and frames == moved, "log_frames": frames, "moved_frames": moved}
