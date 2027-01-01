#!/usr/bin/env python3
"""Manual recovery of a Monitored Areas backup. Home Assistant must be stopped.

  recovery_tool.py list    CONFIG_DIR
  recovery_tool.py verify  CONFIG_DIR BACKUP_NAME
  recovery_tool.py restore CONFIG_DIR BACKUP_NAME --confirm BACKUP_NAME

Nothing runs automatically. The replaced database is kept, never overwritten.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

try:
    from .backup import BACKUP_DIR, RESERVE_BYTES, MigrationBlocked, _sync, verify_backup
except ImportError:  # run as a plain script
    from backup import BACKUP_DIR, RESERVE_BYTES, MigrationBlocked, _sync, verify_backup

NOTE = "Changes made after created_at of the backup are not contained in the restored state."


def _paths(config_dir):
    base = Path(config_dir) / "gewitterradar" / "monitored_areas"
    return base / "monitored_areas.sqlite3", base / BACKUP_DIR


def _require_unused(db_path):
    """Fail while any other connection is open; also folds the log into the file."""
    conn = sqlite3.connect(db_path, timeout=0, isolation_level=None)
    try:
        conn.execute("PRAGMA locking_mode=EXCLUSIVE")
        conn.execute("BEGIN EXCLUSIVE")
        conn.execute("COMMIT")
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    except sqlite3.OperationalError as exc:
        raise MigrationBlocked("database_in_use") from exc
    except sqlite3.DatabaseError:
        pass  # a damaged database is preserved as it is
    finally:
        conn.close()


def _quiesce(path):
    """Nothing from the time of the backup may act as if it happened now.

    Only operating state of the restored copy changes; raw reports stay as they are.
    Waiting messages are not sent, open sessions and alarm windows end as interrupted
    (their real end is unknown), and an old outage is not announced as recovered.
    """
    conn = sqlite3.connect(path)
    try:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_schema WHERE type='table'")}
        if "notification_outbox" in tables:
            conn.execute("UPDATE notification_outbox SET status='skipped', "
                         "detail_json=json_set(detail_json,'$.reason','restored') WHERE status='pending'")
            conn.execute("UPDATE notification_outbox SET status='unknown', "
                         "detail_json=json_set(detail_json,'$.reason','restored') WHERE status='sending'")
            conn.execute("UPDATE notification_outbox SET detail_json=json_set(detail_json,'$.restored',1) "
                         "WHERE kind='source_lost'")
        for table in ("sessions", "alarm_windows"):
            if table in tables:
                conn.execute(f"UPDATE {table} SET status='interrupted', closed_at=NULL, gap_seen=1, "
                             "revision=revision+1 WHERE status='open'")
        if "location_state" in tables:
            conn.execute("UPDATE location_state SET covered_at=NULL, disruption_announced=0")
        conn.commit()
        conn.execute("PRAGMA journal_mode=DELETE")
    finally:
        conn.close()


def _keep(source, target):
    try:
        os.link(source, target)  # same file, no extra space
    except OSError:
        shutil.copy2(source, target)


def swap(db_path, staged, preserved):
    """Put staged in place of the database. db_path exists at every moment."""
    if db_path.exists():
        _require_unused(db_path)
        _keep(db_path, preserved)
        for suffix in ("-wal", "-shm", "-journal"):
            current = Path(f"{db_path}{suffix}")
            if current.exists():
                os.replace(current, f"{preserved}{suffix}")
    os.replace(staged, db_path)
    _sync(db_path.parent)


def restore(config_dir, name):
    db_path, directory = _paths(config_dir)
    if Path(name).name != name:
        raise MigrationBlocked("backup_path_invalid")
    if db_path.is_symlink() or directory.is_symlink():
        raise MigrationBlocked("backup_path_invalid")
    source = directory / name
    manifest = verify_backup(source)
    stamp = f"{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}"
    staged = db_path.with_name(f"restore-{stamp}.partial")
    for old in db_path.parent.glob("restore-*.partial"):
        old.unlink()  # unfinished copy of an interrupted restore
    if shutil.disk_usage(db_path.parent).free < source.stat().st_size + RESERVE_BYTES:
        raise MigrationBlocked("insufficient_space")
    try:
        shutil.copyfile(source, staged)
        _quiesce(staged)
        _sync(staged)
        preserved = directory / f"replaced-{stamp}.sqlite3" if db_path.exists() else None
        swap(db_path, staged, preserved)
    finally:
        staged.unlink(missing_ok=True)
    report = {"restored_from": name, "schema_version": manifest["schema_version"],
              "backup_created_at": manifest["created_at"],
              "preserved_previous": None if preserved is None else preserved.name, "note": NOTE}
    with open(directory / f"restore-{stamp}.json", "x", encoding="utf-8") as handle:
        json.dump(report, handle)
    return report


def roll_back(config_dir, preserved_name):
    """Put the database that a restore just replaced back; the restored one is dropped."""
    db_path, directory = _paths(config_dir)
    staged = db_path.with_name(f"restore-{uuid4().hex[:8]}.partial")
    shutil.copyfile(directory / preserved_name, staged)
    for suffix in ("-wal", "-shm", "-journal"):
        Path(f"{db_path}{suffix}").unlink(missing_ok=True)
    wal = directory / f"{preserved_name}-wal"
    if wal.exists():
        shutil.copyfile(wal, f"{db_path}-wal")
    os.replace(staged, db_path)
    _sync(db_path.parent)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=("list", "verify", "restore"))
    parser.add_argument("config_dir")
    parser.add_argument("name", nargs="?")
    parser.add_argument("--confirm")
    args = parser.parse_args(argv)
    _, directory = _paths(args.config_dir)
    try:
        if args.command == "list":
            for path in sorted(directory.glob("monitored_areas-v*.sqlite3")):
                print(path.name)
            return 0
        if not args.name:
            parser.error("BACKUP_NAME required")
        if args.command == "verify":
            print(json.dumps(verify_backup(directory / args.name)))
            return 0
        if args.confirm != args.name:
            print("Not restored: repeat the exact name with --confirm.", file=sys.stderr)
            return 2
        print(json.dumps(restore(args.config_dir, args.name)))
        return 0
    except MigrationBlocked as exc:
        print(f"Not done: {exc.code}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
