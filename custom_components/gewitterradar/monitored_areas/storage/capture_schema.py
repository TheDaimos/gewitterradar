"""Schema V10, applied only when event capture is switched on."""
from __future__ import annotations

import sqlite3

from .backup import MigrationBlocked, check_integrity, create_backup
from .schema import CAPTURE_SCHEMA_VERSION, DDL_V10_ADDITIONS, _expected_v9, _expected_v10, _objects


def upgrade_capture_schema(conn: sqlite3.Connection, db_path, *, free_bytes=None):
    """V9 -> V10 after a verified backup. Return the backup path, or None if current."""
    try:
        if conn.execute("PRAGMA user_version").fetchone()[0] == CAPTURE_SCHEMA_VERSION:
            return None
        if _objects(conn) != _expected_v9():
            raise MigrationBlocked("unexpected_schema")
        backup = create_backup(conn, db_path, free_bytes=free_bytes)
        conn.execute("BEGIN IMMEDIATE")
        try:
            for statement in DDL_V10_ADDITIONS.values():
                conn.execute(statement)
            conn.execute(f"PRAGMA user_version={CAPTURE_SCHEMA_VERSION}")
            if _objects(conn) != _expected_v10():
                raise MigrationBlocked("unexpected_schema")
            check_integrity(conn)
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        return backup
    except MigrationBlocked:
        raise
    except (OSError, sqlite3.Error) as exc:
        raise MigrationBlocked("migration_failed") from exc
