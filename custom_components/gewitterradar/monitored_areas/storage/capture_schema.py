"""Schema upgrades after a verified backup: V12 when the database is opened."""
from __future__ import annotations

import sqlite3

from .backup import MigrationBlocked, check_integrity, create_backup
from .schema import (CAPTURE_SCHEMA_VERSION, PUSH_SCHEMA_VERSION, _expected_v9,
                     _expected_v10, _expected_v11, _expected_v12, _objects,
                     CURRENT_SCHEMA_VERSION, UnsupportedSchema, apply_v12)


def upgrade_to_current(conn: sqlite3.Connection, db_path, *, fresh=False, free_bytes=None):
    """Raise V9, V10 or V11 to V12 after a verified backup; all or nothing.

    fresh: the database was created in this run and holds nothing to back up.
    Return the backup path, or None if no backup was made.
    """
    try:
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if version == CURRENT_SCHEMA_VERSION:
            return None
        expected = {9: _expected_v9, CAPTURE_SCHEMA_VERSION: _expected_v10, PUSH_SCHEMA_VERSION: _expected_v11}
        if version not in expected or _objects(conn) != expected[version]():
            raise MigrationBlocked("unexpected_schema")
        backup = None if fresh else create_backup(conn, db_path, free_bytes=free_bytes,
                                                   origin="pre_migration")
        conn.execute("BEGIN IMMEDIATE")
        try:
            apply_v12(conn)
            if _objects(conn) != _expected_v12():
                raise MigrationBlocked("unexpected_schema")
            check_integrity(conn)  # also checks every row against the new limits
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        return backup
    except MigrationBlocked:
        raise
    except (OSError, sqlite3.Error, UnsupportedSchema) as exc:
        raise MigrationBlocked("migration_failed") from exc
