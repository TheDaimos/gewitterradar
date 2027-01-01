"""V11 -> V12 on real files: bounds, relations, a killed process, retry and restore."""
import asyncio
import os
import sqlite3
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from uuid import uuid4

from custom_components.gewitterradar.monitored_areas.storage import backup, capture_schema, schema
from custom_components.gewitterradar.monitored_areas.storage.recovery_tool import restore

ROOT = Path(__file__).resolve().parents[1]


def v11(path):
    conn = sqlite3.connect(path, isolation_level=None)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    for statement in schema._expected_v11().values():
        conn.execute(statement)
    conn.execute("PRAGMA user_version=11")
    return conn


def place(conn, radius):
    location = str(uuid4())
    conn.execute("INSERT INTO locations (location_id,name,lat,lon,created_at,updated_at,record_radius_m,"
                 "alarm_radius_m) VALUES (?,'Testort',10,20,1,1,?,?)", (location, radius, radius))
    return location


def report(conn, location, distance, radius=50_000):
    conn.execute("INSERT INTO lightning_reports (report_id,location_id,source_key,received_at,time_quality,"
                 "strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,alarm_radius_m,"
                 "location_revision,provenance_json) VALUES (?,?,'blitzortung',1,'received_only',10,20,10,20,"
                 "?,?,?,1,'{}')", (str(uuid4()), location, distance, radius, radius))


def snapshot(conn):
    tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY 1")]
    return {t: conn.execute(f"SELECT * FROM {t}").fetchall() for t in tables}


def shape(conn):
    names = [r[0] for r in conn.execute("SELECT name FROM sqlite_schema WHERE type='table'")]
    return ({t: conn.execute(f"PRAGMA foreign_key_list({t})").fetchall() for t in names},
            {t: sorted(r[1] for r in conn.execute(f"PRAGMA index_list({t})")) for t in names})


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.config = Path(self.temp.name)
        self.path = self.config / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"
        self.path.parent.mkdir(parents=True)
        self.conn = v11(self.path)
        self.location = place(self.conn, 50_000)
        report(self.conn, self.location, 49_999.5)

    def tearDown(self):
        self.conn.close()
        self.temp.cleanup()

    def test_bounds_are_enforced_before_and_after(self):
        with self.assertRaises(sqlite3.IntegrityError):
            place(self.conn, 50_001)
        rows, relations = snapshot(self.conn), shape(self.conn)
        made = capture_schema.upgrade_to_current(self.conn, self.path)
        self.assertTrue(made.is_file())
        after = snapshot(self.conn)
        for table, old in rows.items():     # new columns are appended; old values stay
            self.assertEqual([r[:len(old[0])] for r in after[table]] if old else after[table], old, table)
        foreign, indexes = shape(self.conn)
        for table in relations[0]:
            self.assertEqual(foreign[table], relations[0][table], table)
            self.assertLessEqual(set(relations[1][table]), set(indexes[table]), table)
        for radius in (0, 50_000, 50_001, 100_000):
            place(self.conn, radius)
        for distance in (0, 50_000, 50_001, 100_000):
            report(self.conn, self.location, distance)
        for radius in (-1, 100_001):
            with self.assertRaises(sqlite3.IntegrityError):
                place(self.conn, radius)
            with self.assertRaises(sqlite3.IntegrityError):
                report(self.conn, self.location, 10, radius)
        report(self.conn, self.location, 100_000, 100_000)
        with self.assertRaises(sqlite3.IntegrityError):
            report(self.conn, str(uuid4()), 10)      # foreign key still enforced
        # A second connection sees the same rules, and a second run changes nothing.
        with sqlite3.connect(self.path) as other:
            self.assertEqual(other.execute("PRAGMA integrity_check").fetchall(), [("ok",)])
        self.assertIsNone(capture_schema.upgrade_to_current(self.conn, self.path))

    def test_a_killed_process_leaves_version_11_and_a_retry_works(self):
        before = snapshot(self.conn)
        self.conn.close()
        script = textwrap.dedent(f"""
            import os, sqlite3, sys
            sys.path[:0] = [{str(ROOT)!r}, {str(ROOT / 'tests')!r}]
            from custom_components.gewitterradar.monitored_areas.storage import capture_schema, schema
            original = schema.apply_v12
            def die(conn):
                original(conn)          # everything written, nothing committed
                os._exit(9)
            capture_schema.apply_v12 = die
            conn = sqlite3.connect({str(self.path)!r}, isolation_level=None)
            capture_schema.upgrade_to_current(conn, {str(self.path)!r})
        """)
        self.assertEqual(subprocess.run([sys.executable, "-c", script], cwd=ROOT).returncode, 9)
        self.conn = sqlite3.connect(self.path, isolation_level=None)
        self.assertEqual(self.conn.execute("PRAGMA user_version").fetchone(), (11,))
        self.assertEqual(self.conn.execute("PRAGMA integrity_check").fetchall(), [("ok",)])
        self.assertEqual(snapshot(self.conn), before)
        self.assertIsNotNone(capture_schema.upgrade_to_current(self.conn, self.path))
        self.assertEqual(self.conn.execute("PRAGMA user_version").fetchone(), (12,))

    def test_restoring_a_version_11_backup_can_be_migrated_again(self):
        old = capture_schema.upgrade_to_current(self.conn, self.path)
        place(self.conn, 90_000)
        self.conn.close()
        restore(self.config, old.name)
        self.conn = sqlite3.connect(self.path, isolation_level=None)
        self.assertEqual(self.conn.execute("PRAGMA user_version").fetchone(), (11,))
        capture_schema.upgrade_to_current(self.conn, self.path)
        self.assertEqual(self.conn.execute("SELECT record_radius_m FROM locations").fetchall(), [(50_000,)])

    def test_old_unfinished_backup_files_are_removed_but_no_complete_one(self):
        directory = self.path.parent / backup.BACKUP_DIR
        directory.mkdir()
        keep = directory / "monitored_areas-v11-keep.sqlite3"
        stale = directory / "monitored_areas-v11-old.sqlite3.partial"
        fresh = directory / "monitored_areas-v11-new.sqlite3.partial"
        for item in (keep, stale, fresh):
            item.write_bytes(b"x")
        for item in (keep, stale):
            os.utime(item, (1, 1))
        backup.create_backup(self.conn, self.path)
        self.assertEqual((keep.exists(), stale.exists(), fresh.exists()), (True, False, True))


if __name__ == "__main__":
    unittest.main()
