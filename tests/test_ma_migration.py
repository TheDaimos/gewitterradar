"""MA V10: backup before migration, blocked cases and a rehearsed restore."""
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
        lambda c: capture_schema.upgrade_capture_schema(c, database._path, **kwargs), kind="write")


async def version(database):
    return (await sql(database, "PRAGMA user_version"))[0][0]


async def counts(database):
    return await database.async_execute(backup.row_counts, kind="read")


def backups(database):
    return sorted((Path(database._path).parent / "backups").glob("monitored_areas-v*.sqlite3"))


async def seed(database):
    await confirm_cutover(database)
    return await add_location(database, A)


async def test_new_database_stays_v9_until_capture_needs_v10(db):  # noqa: F811
    assert await version(db) == 9


async def test_migration_keeps_data_and_writes_verified_backup_once(db):  # noqa: F811
    await seed(db)
    before = await counts(db)
    path = await upgrade(db)
    assert await version(db) == 10
    after = await counts(db)
    assert after.pop("alarm_windows") == 0 and after == before
    manifest = backup.verify_backup(path)
    assert manifest["schema_version"] == 9 and manifest["rows"] == before
    assert await upgrade(db) is None and backups(db) == [path]
    await db.async_stop()
    await db.async_start()                                   # V10 reopens
    assert await version(db) == 10


@pytest.mark.parametrize("case,code", [("space", "insufficient_space"), ("path", "backup_failed"),
                                       ("foreign_key", "foreign_key_check_failed")])
async def test_failed_backup_means_no_migration(db, case, code):  # noqa: F811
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


async def test_damaged_database_is_not_migrated(db):  # noqa: F811
    await seed(db)
    await db.async_stop()
    path = Path(db._path)
    raw = bytearray(path.read_bytes())
    for page in range(2, len(raw) // 4096, 2):
        raw[page * 4096:page * 4096 + 200] = b"\xff" * 200
    path.write_bytes(bytes(raw))
    conn = sqlite3.connect(path)
    with pytest.raises((backup.MigrationBlocked, sqlite3.DatabaseError)):
        capture_schema.upgrade_capture_schema(conn, path)
    conn.close()
    assert not list((path.parent / "backups").glob("*.sqlite3"))
    conn = sqlite3.connect(path)
    with pytest.raises(sqlite3.DatabaseError):
        assert conn.execute("PRAGMA user_version").fetchone()[0] == 9
        backup.check_integrity(conn)
        raise sqlite3.DatabaseError("only reached if intact")
    conn.close()


async def test_failed_migration_rolls_back(db, monkeypatch):  # noqa: F811
    await seed(db)
    before = await counts(db)
    monkeypatch.setattr(capture_schema, "DDL_V10_ADDITIONS",
                        {**capture_schema.DDL_V10_ADDITIONS, "broken": "CREATE TABLE ("})
    with pytest.raises(backup.MigrationBlocked) as caught:
        await upgrade(db)
    assert caught.value.code == "migration_failed"
    assert await version(db) == 9 and await counts(db) == before
    assert len(backups(db)) == 1


async def test_unknown_newer_version_is_left_untouched(db):  # noqa: F811
    await seed(db)
    await sql(db, "PRAGMA user_version=11")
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


async def test_restore_of_v9_backup(db, hass):  # noqa: F811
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
    old = sqlite3.connect(replaced)
    assert old.execute("PRAGMA user_version").fetchone()[0] == 10
    assert old.execute("SELECT name FROM locations").fetchone()[0] == "after backup"
    old.close()
    assert saved.exists()


async def test_changed_backup_is_refused(db, hass):  # noqa: F811
    await seed(db)
    saved = await upgrade(db)
    await db.async_stop()
    saved.write_bytes(saved.read_bytes() + b"x")
    original = Path(db._path).read_bytes()
    assert recovery_tool.main(["restore", hass.config.config_dir, saved.name, "--confirm", saved.name]) == 1
    assert Path(db._path).read_bytes() == original
    await db.async_start()


@pytest.mark.parametrize("capture_on,blocked,expected", [
    (False, False, 9), (True, False, 10), (True, True, 9)])
async def test_runtime_migrates_only_for_capture_and_survives_blocked_migration(
        hass, tmp_path, monkeypatch, capture_on, blocked, expected):
    hass.config.config_dir = str(tmp_path)
    if blocked:
        monkeypatch.setattr(backup.shutil, "disk_usage", lambda path: type("U", (), {"free": 0})())
    entry = MockConfigEntry(domain=DOMAIN, title="Gewitterradar", options={
        **DEFAULT_OPTIONS, "monitored_areas_enabled": True, "monitored_areas_capture_enabled": capture_on})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)    # GewitterRadar itself loads
    await hass.async_block_till_done()
    runtime = entry.runtime_data.monitored_areas
    path = tmp_path / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"
    reader = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
    assert reader.execute("PRAGMA user_version").fetchone()[0] == expected
    reader.close()
    if blocked:
        assert runtime.capture_error == "insufficient_space" and runtime.status == "error"
        assert runtime.api is None and runtime.database is None and runtime.capture is None
    else:
        assert runtime.status != "error" and runtime.api is not None
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
