"""Capture schema: V10 when capture is switched on, V11 only when push is switched on too."""
from __future__ import annotations

import sqlite3

from .backup import MigrationBlocked, check_integrity, create_backup
from .schema import (CAPTURE_SCHEMA_VERSION, PUSH_SCHEMA_VERSION, DDL_V10_ADDITIONS, DDL_V11_ADDITIONS, _expected_v9,
                     _expected_v10, _expected_v11, _objects)


def upgrade_capture_schema(conn: sqlite3.Connection, db_path, *, push=False, free_bytes=None):
    """Raise V9 to V10 (capture) or V11 (push) after a verified backup.

    Return the backup path, or None if nothing had to change. A newer schema is
    kept when push is switched off again; nothing is ever migrated back.
    """
    try:
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        target = PUSH_SCHEMA_VERSION if push else CAPTURE_SCHEMA_VERSION
        if version in (CAPTURE_SCHEMA_VERSION, PUSH_SCHEMA_VERSION) and version >= target:
            return None
        if _objects(conn) != (_expected_v10() if version == 10 else _expected_v9()):
            raise MigrationBlocked("unexpected_schema")
        backup = create_backup(conn, db_path, free_bytes=free_bytes)
        additions = [] if version == 10 else [DDL_V10_ADDITIONS]
        if push:
            additions.append(DDL_V11_ADDITIONS)
        conn.execute("BEGIN IMMEDIATE")
        try:
            for group in additions:
                for statement in group.values():
                    conn.execute(statement)
            conn.execute(f"PRAGMA user_version={target}")
            if _objects(conn) != (_expected_v11() if push else _expected_v10()):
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
