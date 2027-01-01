"""MA V12: backup before migration, blocked cases and a rehearsed restore."""
import sqlite3
from pathlib import Path

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gewitterradar.const import DEFAULT_OPTIONS, DOMAIN
from custom_components.gewitterradar.monitored_areas.event_store import EventStore
from custom_components.gewitterradar.monitored_areas.storage import backup, capture_schema, recovery_tool
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

from .test_ma_capture import A, _db, add_location, confirm_cutover, db, sql  # noqa: F401


async def upgrade(database, **kwargs):
    return await database.async_execute(
        lambda c: capture_schema.upgrade_to_current(c, database._path, **kwargs), kind="write")


@pytest.fixture
async def old(db, monkeypatch):  # noqa: F811
    """A database as V4.14.67 left it (V9): the open does not upgrade it."""
    from custom_components.gewitterradar.monitored_areas.storage import database as database_module

    await db.async_stop()
    Path(db._path).unlink()
    real = database_module.upgrade_to_current
    monkeypatch.setattr(database_module, "upgrade_to_current", lambda *a, **k: None)
    await db.async_start()
    yield db
    monkeypatch.setattr(database_module, "upgrade_to_current", real)


async def version(database):
    return (await sql(database, "PRAGMA user_version"))[0][0]


async def counts(database):
    return await database.async_execute(backup.row_counts, kind="read")


def backups(database):
    return sorted((Path(database._path).parent / "backups").glob("monitored_areas-v*.sqlite3"))


async def seed(database):
    await confirm_cutover(database)
    return await add_location(database, A)


async def test_new_database_is_current_without_a_backup(db):  # noqa: F811
    assert await version(db) == 12 and backups(db) == []


async def test_migration_keeps_data_and_writes_verified_backup_once(old):
    await seed(old)
    before = await counts(old)
    path = await upgrade(old)
    assert await version(old) == 12
    after = await counts(old)
    assert {k: after.pop(k) for k in ("alarm_windows", "notification_outbox", "location_state")} == {
        "alarm_windows": 0, "notification_outbox": 0, "location_state": 0} and after == before
    manifest = backup.verify_backup(path)
    assert manifest["schema_version"] == 9 and manifest["rows"] == before
    assert await upgrade(old) is None and backups(old) == [path]
    await old.async_stop()
    await old.async_start()                                   # V12 reopens
    assert await version(old) == 12


@pytest.mark.parametrize("case,code", [("space", "insufficient_space"), ("path", "backup_failed"),
                                       ("foreign_key", "foreign_key_check_failed")])
async def test_failed_backup_means_no_migration(old, case, code):
    db = old
    await seed(db)
    directory = Path(db._path).parent / "backups"
    if case == "path":
        directory.write_text("not a directory")
    if case == "foreign_key":
        def orphan(c):
            c.execute("PRAGMA foreign_keys=OFF")
            c.execute("UPDATE profile_links SET location_id='00000000-0000-4000-8000-000000000000'")
            c.commit()
            c.execute("PRAGMA foreign_keys=ON")
        await db.async_execute(orphan, kind="write")
    before = await counts(db)
    with pytest.raises(backup.MigrationBlocked) as caught:
        await upgrade(db, **({"free_bytes": 1024} if case == "space" else {}))
    assert caught.value.code == code
    assert await version(db) == 9 and await counts(db) == before
    assert case == "path" or backups(db) == []


async def test_damaged_database_is_not_migrated(old):
    db = old
    await seed(db)
    await db.async_stop()
    path = Path(db._path)
    raw = bytearray(path.read_bytes())
    for page in range(2, len(raw) // 4096, 2):
        raw[page * 4096:page * 4096 + 200] = b"\xff" * 200
    path.write_bytes(bytes(raw))
    conn = sqlite3.connect(path)
    with pytest.raises((backup.MigrationBlocked, sqlite3.DatabaseError)):
        capture_schema.upgrade_to_current(conn, path)
    conn.close()
    assert not list((path.parent / "backups").glob("*.sqlite3"))
    conn = sqlite3.connect(path)
    with pytest.raises(sqlite3.DatabaseError):
        assert conn.execute("PRAGMA user_version").fetchone()[0] == 9
        backup.check_integrity(conn)
        raise sqlite3.DatabaseError("only reached if intact")
    conn.close()


@pytest.mark.parametrize("broken", ["statement", "text"])
async def test_failed_migration_rolls_back(old, monkeypatch, broken):
    await seed(old)
    before = await counts(old)
    real = capture_schema.apply_v12

    def fail(conn):
        real(conn)  # everything applied, including the edited table text
        if broken == "statement":
            conn.execute("CREATE TABLE (")
        conn.execute("CREATE TABLE extra (a)")

    monkeypatch.setattr(capture_schema, "apply_v12", fail)
    with pytest.raises(backup.MigrationBlocked) as caught:
        await upgrade(old)
    assert caught.value.code == ("migration_failed" if broken == "statement" else "unexpected_schema")
    assert await version(old) == 9 and await counts(old) == before
    assert len(backups(old)) == 1
    with pytest.raises(Exception):                      # the old limit is back
        await sql(old, "UPDATE locations SET record_radius_m=100000, alarm_radius_m=100000")


async def test_unknown_newer_version_is_left_untouched(db):  # noqa: F811
    await seed(db)
    await sql(db, "PRAGMA user_version=13")
    await db.async_stop()
    original = Path(db._path).read_bytes()
    again = _db_same(db)
    with pytest.raises(Exception):
        await again.async_start()
    await again.async_stop()
    assert Path(db._path).read_bytes() == original


def _db_same(database):
    from custom_components.gewitterradar.monitored_areas.storage.database import Database
    return Database(database._path, config_root=Path(database._path).parents[2])


async def test_restore_of_v9_backup(old, hass, monkeypatch):
    db = old
    config = hass.config.config_dir
    location = await seed(db)
    saved = await upgrade(db)
    await sql(db, "UPDATE locations SET name='after backup'")
    with pytest.raises(backup.MigrationBlocked) as caught:    # still open: refused
        recovery_tool.restore(config, saved.name)
    assert caught.value.code == "database_in_use"
    await db.async_stop()
    assert recovery_tool.main(["restore", config, saved.name]) == 2   # no confirmation, nothing done
    assert recovery_tool.main(["restore", config, saved.name, "--confirm", saved.name]) == 0
    await db.async_start()
    assert await version(db) == 9
    assert await sql(db, "SELECT location_id,name FROM locations") == [(location, "Test")]
    [replaced] = (Path(db._path).parent / "backups").glob("replaced-*.sqlite3")
    old_file = sqlite3.connect(replaced)
    assert old_file.execute("PRAGMA user_version").fetchone()[0] == 12
    assert old_file.execute("SELECT name FROM locations").fetchone()[0] == "after backup"
    old_file.close()
    assert saved.exists()


async def test_changed_backup_is_refused(old, hass):
    db = old
    await seed(db)
    saved = await upgrade(db)
    await db.async_stop()
    saved.write_bytes(saved.read_bytes() + b"x")
    original = Path(db._path).read_bytes()
    assert recovery_tool.main(["restore", hass.config.config_dir, saved.name, "--confirm", saved.name]) == 1
    assert Path(db._path).read_bytes() == original
    await db.async_start()


@pytest.mark.parametrize("blocked", [False, True])
async def test_runtime_migrates_at_open_and_survives_blocked_migration(hass, tmp_path, monkeypatch, blocked):
    from custom_components.gewitterradar.monitored_areas.storage import database as database_module

    hass.config.config_dir = str(tmp_path)
    path = tmp_path / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"
    real = database_module.upgrade_to_current
    monkeypatch.setattr(database_module, "upgrade_to_current", lambda *a, **k: None)
    first = database_module.Database(path, config_root=tmp_path)
    await first.async_start()                          # leaves a V9 database
    await first.async_stop()
    monkeypatch.setattr(database_module, "upgrade_to_current", real)
    if blocked:
        monkeypatch.setattr(backup.shutil, "disk_usage", lambda path: type("U", (), {"free": 0})())
    entry = MockConfigEntry(domain=DOMAIN, title="Gewitterradar", options={
        **DEFAULT_OPTIONS, "monitored_areas_enabled": True, "monitored_areas_capture_enabled": True})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)    # GewitterRadar itself loads
    await hass.async_block_till_done()
    runtime = entry.runtime_data.monitored_areas
    reader = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
    assert reader.execute("PRAGMA user_version").fetchone()[0] == (9 if blocked else 12)
    reader.close()
    if blocked:
        assert runtime.capture_error == "insufficient_space" and runtime.status == "error"
        assert runtime.api is None and runtime.database is None and runtime.capture is None
    else:
        assert runtime.status != "error" and runtime.api is not None
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
