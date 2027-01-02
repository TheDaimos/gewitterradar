"""Consistent SQLite backups for schema changes and recovery. Standard library only."""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

BACKUP_DIR = "backups"
RESERVE_BYTES = 8 * 1024 * 1024
STALE_PARTIAL_S = 24 * 3600


class MigrationBlocked(RuntimeError):
    """Stable code; the original database is unchanged when this is raised."""

    def __init__(self, code):
        super().__init__(code)
        self.code = code


def check_integrity(conn):
    if conn.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise MigrationBlocked("integrity_check_failed")
    if conn.execute("PRAGMA foreign_key_check").fetchone() is not None:
        raise MigrationBlocked("foreign_key_check_failed")


def row_counts(conn):
    names = [r[0] for r in conn.execute(
        "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
    return {name: conn.execute(f'SELECT count(*) FROM "{name}"').fetchone()[0] for name in names}


def file_sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def _sync(path):
    fd = os.open(path, os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def required_bytes(db_path):
    """Room for the backup plus the write-ahead log of the following change."""
    size = sum(p.stat().st_size for p in (Path(db_path), Path(f"{db_path}-wal")) if p.exists())
    return 2 * size + RESERVE_BYTES


def _drop_stale_partials(directory):
    """Only unfinished files of an aborted attempt; a complete backup is never touched."""
    limit = datetime.now(timezone.utc).timestamp() - STALE_PARTIAL_S
    for leftover in directory.glob("monitored_areas-v*.sqlite3.partial*"):
        try:
            if not leftover.is_symlink() and leftover.stat().st_mtime < limit:
                leftover.unlink()
        except OSError:
            continue


def create_backup(conn, db_path, *, free_bytes=None, origin="manual"):
    """Write a new verified backup beside the database; never overwrite or delete one."""
    partial = None
    try:
        # The finished copy is checked completely below; a damaged source shows there.
        directory = Path(db_path).parent / BACKUP_DIR
        if directory.is_symlink():
            raise MigrationBlocked("backup_path_invalid")
        directory.mkdir(mode=0o700, exist_ok=True)
        _drop_stale_partials(directory)
        free = free_bytes if free_bytes is not None else shutil.disk_usage(directory).free
        if free < required_bytes(db_path):
            raise MigrationBlocked("insufficient_space")
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        created = datetime.now(timezone.utc)
        final = directory / f"monitored_areas-v{version}-{created:%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}.sqlite3"
        partial = Path(f"{final}.partial")
        if final.exists() or partial.exists():
            raise MigrationBlocked("backup_exists")
        target = sqlite3.connect(partial)
        try:
            from ..operations import report_progress

            def copied(_status, remaining, total):
                report_progress(done=total - remaining, total=total)

            report_progress(phase="copying")
            conn.backup(target, pages=4096, progress=copied, sleep=0)
            report_progress(phase="verifying")
            target.execute("PRAGMA journal_mode=DELETE")
            check_integrity(target)
            counts = row_counts(target)
            if target.execute("PRAGMA user_version").fetchone()[0] != version or counts != row_counts(conn):
                raise MigrationBlocked("backup_mismatch")
        finally:
            target.close()
        _sync(partial)
        os.rename(partial, final)
        partial = None
        with open(f"{final}.json", "x", encoding="utf-8") as handle:
            json.dump({"schema_version": version, "created_at": created.isoformat(),
                       "sha256": file_sha256(final), "rows": counts, "origin": origin}, handle)
            handle.flush()
            os.fsync(handle.fileno())
        _sync(directory)
        return final
    except MigrationBlocked:
        raise
    except (OSError, sqlite3.Error) as exc:
        raise MigrationBlocked("backup_failed") from exc
    finally:
        if partial is not None and partial.exists():
            partial.unlink()  # only the unfinished file of this attempt


def verify_backup(path):
    """Return the manifest of an unchanged, intact backup."""
    path = Path(path)
    try:
        if path.is_symlink():
            raise MigrationBlocked("backup_path_invalid")
        manifest = json.loads(Path(f"{path}.json").read_text(encoding="utf-8"))
        if file_sha256(path) != manifest["sha256"]:
            raise MigrationBlocked("backup_checksum_mismatch")
        conn = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro&immutable=1", uri=True)
        try:
            check_integrity(conn)
            if conn.execute("PRAGMA user_version").fetchone()[0] != manifest["schema_version"]:
                raise MigrationBlocked("backup_mismatch")
        finally:
            conn.close()
        return manifest
    except MigrationBlocked:
        raise
    except (OSError, ValueError, KeyError, sqlite3.Error) as exc:
        raise MigrationBlocked("backup_unreadable") from exc
