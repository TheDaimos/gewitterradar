"""Schema V12: 100 km limits, report origin, event switch and location state."""
import sqlite3
from uuid import uuid4

import pytest

from custom_components.gewitterradar.monitored_areas.storage import capture_schema, schema
from custom_components.gewitterradar.monitored_areas.storage.backup import verify_backup


def uid():
    return str(uuid4())


def legacy(path, version):
    """A populated database exactly as V4.14.76 creates it."""
    conn = sqlite3.connect(path, isolation_level=None)
    conn.execute("PRAGMA foreign_keys=ON")
    schema.initialize_schema(conn)
    for number, group in ((10, schema.DDL_V10_ADDITIONS), (11, schema.DDL_V11_ADDITIONS)):
        if version >= number:
            for statement in group.values():
                conn.execute(statement)
            conn.execute(f"PRAGMA user_version={number}")
    location = uid()
    conn.execute("INSERT INTO locations(location_id,name,lat,lon,created_at,updated_at,record_radius_m,"
                 "alarm_radius_linked,alarm_radius_m) VALUES(?,'Test',10,20,1,1,50000,0,20000)", (location,))
    report = uid()
    conn.execute("INSERT INTO lightning_reports(report_id,location_id,source_key,received_at,time_quality,"
                 "strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,alarm_radius_m,"
                 "location_revision) VALUES(?,?,'blitzortung',5,'unknown',10,20,10,20,100,50000,20000,1)",
                 (report, location))
    conn.execute("INSERT INTO source_gaps(gap_id,source_key,location_id,started_at,ended_at,cause) "
                 "VALUES(?,'blitzortung',?,1,2,'restart')", (uid(), location))
    return conn, location, report


def dump(conn):
    return {table: conn.execute(f"SELECT * FROM {table} ORDER BY 1").fetchall()
            for table in ("locations", "lightning_reports", "source_gaps")}


@pytest.mark.parametrize("version", [9, 10, 11])
def test_upgrade_keeps_every_value_and_relaxes_only_the_limits(tmp_path, version):
    conn, location, report = legacy(tmp_path / "ma.sqlite3", version)
    before = dump(conn)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE locations SET record_radius_m=100000")
    backup = capture_schema.upgrade_to_current(conn, tmp_path / "ma.sqlite3")
    assert verify_backup(backup)["schema_version"] == version
    assert conn.execute("PRAGMA user_version").fetchone()[0] == 12
    added = {"locations": (0,), "lightning_reports": ("live",), "source_gaps": ("unrecorded", "{}")}
    assert dump(conn) == {table: [row + added[table] for row in rows] for table, rows in before.items()}
    for table, key, value in (("locations", "location_id", location), ("lightning_reports", "report_id", report)):
        extra = ",alarm_radius_m=100000,record_radius_m=100000"
        conn.execute(f"UPDATE {table} SET {extra[1:]} WHERE {key}=?", (value,))
        for column in ("record_radius_m", "alarm_radius_m"):
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(f"UPDATE {table} SET {column}=100001 WHERE {key}=?", (value,))
    assert conn.execute("SELECT record_radius_m,events_enabled FROM locations").fetchone() == (100000, 0)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE lightning_reports SET origin='other'")
    # Indexes and foreign keys survived; the reopened file is canonical.
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("DELETE FROM locations")
    conn.close()
    again = sqlite3.connect(tmp_path / "ma.sqlite3", isolation_level=None)
    schema.initialize_schema(again)
    assert again.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    again.close()


def test_interrupted_upgrade_leaves_the_old_database(tmp_path):
    """The process dies before the commit: nothing of V12 may remain."""
    path = tmp_path / "ma.sqlite3"
    conn, _, _ = legacy(path, 11)
    conn.execute("PRAGMA journal_mode=WAL")
    before = dump(conn)
    conn.execute("BEGIN IMMEDIATE")
    schema.apply_v12(conn)
    copy = tmp_path / "crashed.sqlite3"          # the files as a power cut would leave them
    copy.write_bytes(path.read_bytes())
    wal = path.with_name("ma.sqlite3-wal")
    if wal.exists():
        (tmp_path / "crashed.sqlite3-wal").write_bytes(wal.read_bytes())
    conn.rollback()
    conn.close()
    crashed = sqlite3.connect(copy, isolation_level=None)
    schema.initialize_schema(crashed)
    assert crashed.execute("PRAGMA user_version").fetchone()[0] == 11 and dump(crashed) == before
    crashed.close()
