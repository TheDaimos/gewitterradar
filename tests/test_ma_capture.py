"""MA-028/029/032: lightning capture on synthetic locations in a real HA core."""
import asyncio
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import pytest
from homeassistant.config_entries import ConfigEntryState
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gewitterradar.const import DEFAULT_OPTIONS, DOMAIN
from custom_components.gewitterradar.monitored_areas.capture import Capture
from custom_components.gewitterradar.monitored_areas.event_store import EventStore
from custom_components.gewitterradar.monitored_areas.sources import coverage_status, read_sources
from custom_components.gewitterradar.monitored_areas.storage.database import Database
from custom_components.gewitterradar.monitored_areas.storage.errors import DatabaseUnavailable
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

# Synthetic points in open water; no user data.
A = (0.0, -30.0)
B = (10.0, -40.0)
WHEN = datetime(2026, 12, 31, 12, 0, 0, tzinfo=timezone.utc)


def _db(hass):
    return Database(hass.config.path("gewitterradar", "monitored_areas", "monitored_areas.sqlite3"),
                    config_root=hass.config.config_dir)


@pytest.fixture
async def db(hass, tmp_path):
    hass.config.config_dir = str(tmp_path)
    database = _db(hass)
    await database.async_start()
    yield database
    await database.async_stop()


async def sql(database, statement, args=()):
    def op(c):
        rows = c.execute(statement, args).fetchall()
        c.commit()
        return rows
    return await database.async_execute(op, kind="write")


async def confirm_cutover(database, user="test-user", profile="test-profile", state="verified"):
    await sql(database, "INSERT INTO migration_finalizations (finalization_id,actor_user_id,vault_profile_id,"
              "source_entity_id,source_digest,item_count,state,created_at,updated_at) VALUES (?,?,?,?,?,0,?,1,1)",
              (str(uuid4()), user, profile, "todo.synthetic", "0" * 64, state))


async def add_location(database, point, name="Test", *, radius=10000, alarm=None, linked=True,
                       user="test-user", profile="test-profile", **extra):
    location_id = str(uuid4())
    data = dict(location_id=location_id, name=name, lat=point[0], lon=point[1], location_origin="gr_manual",
                created_at=1, updated_at=1, monitor_enabled=1, record_enabled=1, record_radius_m=radius,
                alarm_radius_m=radius if alarm is None else alarm, alarm_radius_linked=1 if alarm is None else 0)
    data.update(extra)
    link = dict(link_id=str(uuid4()), location_id=location_id, ha_user_id=user, vault_profile_id=profile)
    await Repositories(database).create_location(data, link=link if linked else None)
    return location_id


def add_source(hass, point, radius_km=200.0, *, connected=True, tracked=100, state=ConfigEntryState.LOADED):
    entry = MockConfigEntry(domain="blitzortung", title="synthetic")
    entry.add_to_hass(hass)
    entry.mock_state(hass, state)
    entry.runtime_data = SimpleNamespace(is_connected=connected, max_tracked_lightnings=tracked,
                                         latitude=point[0], longitude=point[1], radius=radius_km)
    return entry


def strike(hass, point, *, when=WHEN, source="blitzortung", distance=1.0, entity=None):
    entity = entity or f"geo_location.lightning_strike_{uuid4().hex}"
    hass.states.async_set(entity, str(distance), {
        "source": source, "latitude": point[0], "longitude": point[1], "publication_date": when,
        "external_id": entity.rsplit("_", 1)[1], "unit_of_measurement": "km"})
    return entity


async def settle(hass, capture):
    await hass.async_block_till_done()
    await capture.async_drain()


async def started(hass, database, **kwargs):
    capture = Capture(hass, Repositories(database), **kwargs)
    await capture.async_start()
    await hass.async_block_till_done()
    await capture.async_check()
    return capture


async def reports(database, location_id):
    return await sql(database, "SELECT distance_m,strike_lat,strike_lon FROM lightning_reports "
                               "WHERE location_id=? ORDER BY distance_m", (location_id,))


async def gaps(database, location_id):
    return await sql(database, "SELECT cause,started_at,ended_at FROM source_gaps WHERE location_id=? "
                               "ORDER BY started_at,cause", (location_id,))


async def test_two_distant_and_shared_locations(hass, db):
    await confirm_cutover(db)
    add_source(hass, A); add_source(hass, B)
    home = await add_location(db, A, "home", radius=10000)
    near = await add_location(db, (A[0] + 0.05, A[1]), "near", radius=2000)   # ~5.5 km away
    far = await add_location(db, B, "far", radius=10000)
    capture = await started(hass, db)
    assert capture.locations == {home: "covered", near: "covered", far: "covered"}

    strike(hass, (A[0] + 0.05, A[1]))     # both A-side locations
    strike(hass, (A[0] - 0.05, A[1]))     # only the wide one
    strike(hass, (A[0] + 0.5, A[1]))      # outside every radius
    strike(hass, B)                        # only the distant one
    await settle(hass, capture)

    assert [round(r[0]) for r in await reports(db, home)] == [5529, 5529]
    assert [round(r[0]) for r in await reports(db, near)] == [0]
    assert [round(r[0]) for r in await reports(db, far)] == [0]
    assert capture.counters["received"] == 4 and capture.counters["stored"] == 4
    await capture.async_stop()


async def test_existing_and_foreign_entities_are_not_events(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    old = strike(hass, A)
    await hass.async_block_till_done()
    capture = await started(hass, db)
    strike(hass, A, entity=old, distance=2.0)          # update of an existing entity
    strike(hass, A, source="other")                    # not Blitzortung
    hass.states.async_set("geo_location.lightning_strike_gewitterradar_setup", "1", {})
    await settle(hass, capture)
    assert await reports(db, home) == []
    assert capture.counters["received"] == 0
    await capture.async_stop()


async def test_replay_and_possible_duplicate(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    entity = strike(hass, A)
    await settle(hass, capture)
    hass.states.async_remove(entity)
    strike(hass, A, entity=entity)                      # same entity delivered again
    await settle(hass, capture)
    assert len(await reports(db, home)) == 1 and capture.counters["replayed"] == 1
    strike(hass, A)                                     # other entity, same time and place
    await settle(hass, capture)
    assert len(await reports(db, home)) == 2
    assert await sql(db, "SELECT reason FROM possible_duplicates") == [("same_normalized_event",)]
    strike(hass, A, when=WHEN + timedelta(microseconds=1))
    await settle(hass, capture)
    assert capture.counters["same_normalized_event"] == 1 and capture.counters["possible_duplicates"] == 0
    await capture.async_stop()


async def test_gate_pause_recording_and_migration(hass, db):
    add_source(hass, A)
    unconfirmed = await add_location(db, A, "unconfirmed")
    capture = await started(hass, db)
    strike(hass, A)
    await settle(hass, capture)
    assert capture.locations == {unconfirmed: "migration_unconfirmed"}
    assert await reports(db, unconfirmed) == [] and await gaps(db, unconfirmed) == []

    await confirm_cutover(db)                                   # confirms test-user/test-profile
    pending = await add_location(db, A, "pending", user="other", profile="other")
    await confirm_cutover(db, "other", "other", state="blocked")
    loose = await add_location(db, A, "unlinked", linked=False)
    paused = await add_location(db, A, "paused", paused=1)
    silent = await add_location(db, A, "silent", record_enabled=0)
    off = await add_location(db, A, "off", monitor_enabled=0)
    await capture.async_check()
    strike(hass, A, when=WHEN + timedelta(seconds=1))
    await settle(hass, capture)
    assert capture.locations == {unconfirmed: "covered", pending: "migration_unconfirmed",
                                 loose: "migration_unconfirmed", paused: "paused", silent: "covered"}
    assert len(await reports(db, unconfirmed)) == 1
    for location in (pending, loose, paused, silent, off):
        assert await reports(db, location) == []
    await capture.async_stop()


async def test_coverage_states(hass, db):
    assert coverage_status(read_sources(hass), *A, 10000) == "no_source"
    entry = add_source(hass, A, 50.0)
    state = lambda r=10000, p=A: coverage_status(read_sources(hass), *p, r)
    assert state() == "covered"
    assert state(50000) == "not_covered"                     # circle reaches the source edge
    assert state(10000, (A[0] + 0.4, A[1])) == "not_covered"  # ~44 km + 10 km
    entry.runtime_data.connected = True
    entry.runtime_data.is_connected = False
    assert state() == "source_unavailable"
    entry.runtime_data.is_connected, entry.runtime_data.max_tracked_lightnings = True, 0
    assert state() == "no_event_entities"
    entry.runtime_data = SimpleNamespace()
    assert state() == "coverage_unknown"
    entry.mock_state(hass, ConfigEntryState.SETUP_RETRY)
    assert state() == "source_unavailable"


async def test_outage_opens_and_closes_persistent_gap(hass, db):
    await confirm_cutover(db)
    entry = add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    assert await gaps(db, home) == []
    await capture.async_check()                                # silence is not an outage
    assert await gaps(db, home) == []
    entry.runtime_data.is_connected = False
    await capture.async_check()
    await capture.async_check()
    [(cause, start, end)] = await gaps(db, home)
    assert cause == "source_unavailable" and end is None
    entry.runtime_data.is_connected = True
    await capture.async_check()
    [(_, _, end)] = await gaps(db, home)
    assert end >= start
    await capture.async_stop()


@pytest.mark.parametrize("clean", [True, False])
async def test_restart_records_gap_and_resumes(hass, db, clean):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    if clean:
        await capture.async_stop()
    else:                                                      # process dies: no shutdown write
        for unsub in capture._unsubs:
            unsub()
        capture._set_listening(False)
        capture._worker.cancel()
    strike(hass, A)                                            # during downtime: never captured
    await hass.async_block_till_done()
    await db.async_stop()
    again = _db(hass)
    await again.async_start()
    second = await started(hass, again)
    [(cause, start, end)] = await gaps(again, home)
    assert cause == ("restart" if clean else "unclean_stop") and end >= start
    strike(hass, A, when=WHEN + timedelta(seconds=5))
    await settle(hass, second)
    assert len(await reports(again, home)) == 1
    await second.async_stop()
    await again.async_stop()


async def test_unload_removes_listener_and_reregisters_once(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    before = hass.bus.async_listeners().get("state_changed", 0)
    capture = await started(hass, db)
    await capture.async_start()                                 # second start is a no-op
    await capture.async_check()
    assert hass.bus.async_listeners()["state_changed"] == before + 1
    await capture.async_stop()
    await capture.async_stop()
    assert hass.bus.async_listeners().get("state_changed", 0) == before and not capture.listening
    strike(hass, A)
    await hass.async_block_till_done()
    assert await reports(db, home) == []
    capture = await started(hass, db)
    strike(hass, A, when=WHEN + timedelta(seconds=1))
    await settle(hass, capture)
    assert len(await reports(db, home)) == 1 and capture.counters["stored"] == 1
    await capture.async_stop()


async def test_storage_failure_keeps_event_until_recovery(hass, db, monkeypatch, caplog):
    from custom_components.gewitterradar.monitored_areas import capture as module
    monkeypatch.setattr(module, "RETRY_DELAYS", (0.01,))
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    real, failures = EventStore.store_strike, [DatabaseUnavailable(), DatabaseUnavailable()]

    async def flaky(self, *args):
        if failures:
            raise failures.pop()
        return await real(self, *args)

    monkeypatch.setattr(EventStore, "store_strike", flaky)
    strike(hass, A)
    await settle(hass, capture)
    assert len(await reports(db, home)) == 1 and not capture.storage_failing
    assert "storage failed (storage_unavailable)" in caplog.text
    await capture.async_stop()


async def test_stop_with_unstored_events_leaves_heartbeat_unclean(hass, db, monkeypatch, caplog):
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A)
    capture = await started(hass, db)

    async def broken(self, *args):
        raise DatabaseUnavailable()

    monkeypatch.setattr(EventStore, "store_strike", broken)
    strike(hass, A)
    await hass.async_block_till_done()
    await capture.async_stop()
    assert "1 lightning reports not stored" in caplog.text
    assert (await Repositories(db).get_checkpoint())["clean_shutdown"] == 0


async def test_unexpected_error_is_counted_and_becomes_a_gap(hass, db, monkeypatch):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)

    async def bug(self, *args):
        raise TypeError("synthetic")

    monkeypatch.setattr(EventStore, "store_strike", bug)
    strike(hass, A)
    await settle(hass, capture)
    await capture.async_check()
    assert capture.counters["rejected"] == 1
    assert [g[0] for g in await gaps(db, home)] == ["events_lost"]
    await capture.async_stop()


async def test_single_failed_check_recovers_without_events(hass, db, monkeypatch):
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A)
    capture = await started(hass, db)
    real, failures = EventStore.locations, [DatabaseUnavailable()]

    async def flaky(self):
        if failures:
            raise failures.pop()
        return await real(self)

    monkeypatch.setattr(EventStore, "locations", flaky)
    await capture.async_check()
    assert capture.storage_failing
    await capture.async_check()
    assert not capture.storage_failing
    await capture.async_stop()
    assert (await Repositories(db).get_checkpoint())["clean_shutdown"] == 1


async def test_queue_overflow_is_recorded(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db, queue_limit=2)
    for n in range(5):
        strike(hass, A, when=WHEN + timedelta(seconds=n))
    await settle(hass, capture)
    await capture.async_check()
    assert capture.counters["lost_overflow"] + capture.counters["stored"] == 5
    assert capture.counters["lost_overflow"] > 0
    assert [g[0] for g in await gaps(db, home)] == ["events_lost"]
    await capture.async_stop()


async def test_zero_radius_uses_real_distance_and_is_flagged(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    zero = await add_location(db, A, radius=0)
    capture = await started(hass, db)
    strike(hass, A)
    strike(hass, (A[0] + 0.00001, A[1]), when=WHEN + timedelta(seconds=1))   # ~1.1 m
    await settle(hass, capture)
    assert [r[0] for r in await reports(db, zero)] == [0.0]
    [(provenance,)] = await sql(db, "SELECT provenance_json FROM lightning_reports")
    assert '"zero_radius":"semantics_open"' in provenance
    assert '"attribution":"geographic_plausibility_only"' in provenance
    await capture.async_stop()


def listeners(hass):
    return hass.bus.async_listeners().get("state_changed", 0)


async def test_listener_follows_active_locations_without_manual_check(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    before = listeners(hass)
    capture = await started(hass, db)
    assert not capture.listening and listeners(hass) == before      # no location
    home = await add_location(db, A)
    second = await add_location(db, A, "second")
    await hass.async_block_till_done()
    assert capture.listening and listeners(hass) == before + 1
    assert capture.monitored == sorted((home, second))
    repo = Repositories(db)

    async def change(location, **values):
        current = await repo.get_location(location)
        await repo.update_location(location, current["revision"],
                                   {**values, "updated_at": current["updated_at"] + 1})
        await hass.async_block_till_done()

    await change(second, monitor_enabled=0)
    assert capture.listening and capture.monitored == [home]
    await change(home, paused=1)                                     # last active one paused
    assert not capture.listening and listeners(hass) == before and capture.monitored == []
    await change(home, paused=0)
    assert capture.listening and capture.monitored == [home]
    await change(home, monitor_enabled=0)                            # all deactivated
    assert not capture.listening and listeners(hass) == before and capture.locations == {}
    await change(home, monitor_enabled=1)
    await change(home, lat=B[0], lon=B[1])                           # moved out of coverage
    assert not capture.listening and capture.locations == {home: "not_covered"}
    await change(home, lat=A[0], lon=A[1])
    assert capture.listening
    await capture.async_stop()
    assert listeners(hass) == before


async def test_archived_profile_link_detaches(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    assert capture.monitored == [home]
    await sql(db, "INSERT INTO archived_profile_links (link_id,archived_at) SELECT link_id,1 FROM profile_links")
    await hass.async_block_till_done()
    assert not capture.listening and capture.monitored == []
    await capture.async_stop()


async def test_source_coverage_loss_detaches_and_return_reattaches(hass, db):
    await confirm_cutover(db)
    entry = add_source(hass, A)
    home = await add_location(db, A)
    before = listeners(hass)
    capture = await started(hass, db)
    entry.runtime_data.radius = 5.0                                  # smaller than the location
    await capture.async_check()
    assert not capture.listening and listeners(hass) == before and capture.monitored == []
    assert [g[0] for g in await gaps(db, home)] == ["coverage_lost"]
    entry.runtime_data.radius = 200.0
    await capture.async_check()
    assert capture.monitored == [home]
    entry.runtime_data.is_connected = False                          # temporary outage
    await capture.async_check()
    assert capture.listening and capture.monitored == []
    entry.mock_state(hass, ConfigEntryState.NOT_LOADED)
    hass.config_entries.async_update_entry(entry, title="changed")   # signals without a manual check
    await hass.async_block_till_done()
    assert capture.locations == {home: "source_unavailable"}
    await capture.async_stop()
    assert listeners(hass) == before


async def test_repeated_start_and_unload_leaves_no_listener_or_trigger(hass, db):
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A)
    before = listeners(hass)
    for _ in range(3):
        capture = await started(hass, db)
        await capture.async_start()
        await capture.async_check()
        assert listeners(hass) == before + 1
        await capture.async_stop()
        await capture.async_stop()
        assert listeners(hass) == before
        assert await sql(db, "SELECT count(*) FROM sqlite_temp_master WHERE type='trigger'") == [(0,)]
    await add_location(db, A, "later")                               # no callback left behind
    await hass.async_block_till_done()
    assert listeners(hass) == before


@pytest.mark.parametrize("options,expected", [
    ({}, False),
    ({"monitored_areas_enabled": True}, False),
    ({"monitored_areas_capture_enabled": True}, False),
    ({"monitored_areas_enabled": True, "monitored_areas_capture_enabled": True}, True),
])
async def test_native_opt_in_runs_without_dashboard(hass, tmp_path, options, expected):
    hass.config.config_dir = str(tmp_path)
    entry = MockConfigEntry(domain=DOMAIN, title="Gewitterradar", options={**DEFAULT_OPTIONS, **options})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    runtime = entry.runtime_data.monitored_areas
    capture = None if runtime is None else runtime.capture
    assert (capture is not None) is expected
    if expected:
        assert not capture.listening                             # nothing to monitor yet
        # No vault session, websocket client or panel is needed.
        add_source(hass, A)
        await confirm_cutover(runtime.database)
        home = await add_location(runtime.database, A)
        await hass.async_block_till_done()
        assert capture.listening and capture.monitored == [home]
        strike(hass, A)
        await settle(hass, capture)
        assert len(await reports(runtime.database, home)) == 1
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.NOT_LOADED
    if expected:
        assert not capture.listening


async def test_a_really_full_database_loses_nothing_and_catches_up(hass, db, monkeypatch):
    """SQLite reports "database or disk is full" (page limit), not a stand-in error."""
    from custom_components.gewitterradar.monitored_areas import capture as module
    monkeypatch.setattr(module, "RETRY_DELAYS", (0.01,))
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    await sql(db, "PRAGMA wal_checkpoint(TRUNCATE)")
    pages = (await sql(db, "PRAGMA page_count"))[0][0]
    await sql(db, f"PRAGMA max_page_count={pages}")
    sent = 0
    while not capture.storage_failing and sent < 500:
        strike(hass, (A[0] + sent * 1e-5, A[1]), when=WHEN + timedelta(seconds=sent))
        sent += 1
        await hass.async_block_till_done()
        await asyncio.sleep(0.005)
    assert capture.storage_failing and capture.pending >= 1
    assert (await sql(db, "PRAGMA integrity_check")) == [("ok",)]
    await sql(db, "PRAGMA max_page_count=1073741823")
    await settle(hass, capture)
    assert len(await reports(db, home)) == sent and not capture.storage_failing
    await capture.async_stop()
    assert (await sql(db, "PRAGMA integrity_check")) == [("ok",)]
