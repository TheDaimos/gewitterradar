"""MA-033/034: history sessions and alarm windows with a controlled clock."""
from uuid import uuid4

import pytest
from homeassistant.helpers.dispatcher import async_dispatcher_send

from custom_components.gewitterradar.monitored_areas import capture as capture_module
from custom_components.gewitterradar.monitored_areas.event_store import EventStore
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

from .test_ma_capture import (A, add_location, add_source, confirm_cutover, db, gaps, settle, sql,  # noqa: F401
                              started, strike)

MIN = 60_000_000
T0 = 1_000 * MIN


async def feed(database, minute, *, distance=100.0, entity=None):
    entity = entity or str(uuid4())
    await EventStore(Repositories(database)).store_strike({
        "replay_key": entity, "source_event_id": None, "observed_at": T0 + int(minute * MIN),
        "received_at": T0 + int(minute * MIN), "time_quality": "observed",
        "strike_lat": A[0], "strike_lon": A[1], "provenance": lambda location: "{}",
    }, lambda location: distance)


async def check(database, location, minute, *, observed=True):
    return await EventStore(Repositories(database)).close_quiet(
        [location] if observed else [], T0 + int(minute * MIN))


async def history(database):
    return await sql(database, "SELECT status,(started_at-?)/?,(last_event_at-?)/?,event_count,gap_seen "
                               "FROM sessions ORDER BY started_at", (T0, MIN, T0, MIN))


async def windows(database):
    return await sql(database, "SELECT p.vault_profile_id,w.status,(w.started_at-?)/?,(w.last_event_at-?)/?,"
                               "w.gap_seen FROM alarm_windows w JOIN profile_links p USING(link_id) "
                               "ORDER BY p.vault_profile_id,w.started_at", (T0, MIN, T0, MIN))


async def gap(database, location, start, end=None):
    await sql(database, "INSERT INTO source_gaps (gap_id,source_key,location_id,started_at,ended_at,cause) "
                        "VALUES (?,'blitzortung',?,?,?,'source_unavailable')",
              (str(uuid4()), location, T0 + start * MIN, None if end is None else T0 + end * MIN))


async def add_profile(database, location, profile, quiet):
    link = str(uuid4())
    await Repositories(database).create_link(
        dict(link_id=link, location_id=location, ha_user_id="test-user-2", vault_profile_id=profile),
        preferences=dict(link_id=link, quiet_minutes=quiet))
    return link


@pytest.fixture
async def home(db):  # noqa: F811
    await EventStore(Repositories(db)).ensure_capture_schema()
    await confirm_cutover(db)
    return await add_location(db, A, radius=10000)


async def test_new_strike_restarts_history_quiet(db, home):  # noqa: F811
    await feed(db, 0)
    await feed(db, 10)
    assert await check(db, home, 24.9) == 0
    assert await check(db, home, 25) == 2          # session and the default 15 min window
    assert await history(db) == [("closed", 0, 10, 2, 0)]
    await feed(db, 26)
    assert [row[0] for row in await history(db)] == ["closed", "open"]


async def test_late_strike_before_check_starts_new_session(db, home):  # noqa: F811
    await feed(db, 0)
    await feed(db, 16)
    assert await history(db) == [("closed", 0, 0, 1, 0), ("open", 16, 16, 1, 0)]


async def test_two_profiles_have_independent_windows(db, home):  # noqa: F811
    await add_profile(db, home, "test-profile-2", 45)
    await feed(db, 0)
    await check(db, home, 15)
    assert [row[:2] for row in await windows(db)] == [("test-profile", "closed"), ("test-profile-2", "open")]
    assert (await history(db))[0][0] == "closed"
    await feed(db, 30)
    await check(db, home, 46)
    assert await windows(db) == [("test-profile", "closed", 0, 0, 0), ("test-profile", "closed", 30, 30, 0),
                                 ("test-profile-2", "open", 0, 30, 0)]
    await check(db, home, 75)
    assert (await windows(db))[-1][1] == "closed"


async def test_alarm_radius_differs_from_record_radius(db):  # noqa: F811
    await EventStore(Repositories(db)).ensure_capture_schema()
    await confirm_cutover(db)
    wide = await add_location(db, A, radius=1000, alarm=20000)
    await feed(db, 0, distance=5000.0)
    assert await history(db) == [] and [row[1] for row in await windows(db)] == ["open"]
    await check(db, wide, 15)
    narrow_db_rows = await sql(db, "SELECT count(*) FROM lightning_reports")
    assert narrow_db_rows == [(0,)]


async def test_open_gap_never_closes_and_quiet_restarts_afterwards(db, home):  # noqa: F811
    await feed(db, 0)
    await gap(db, home, 5)
    assert await check(db, home, 500, observed=False) == 0
    assert await check(db, home, 500) == 0          # still open gap
    assert (await history(db))[0][::4] == ("open", 1)
    await sql(db, "UPDATE source_gaps SET ended_at=?", (T0 + 500 * MIN,))
    assert await check(db, home, 514) == 0
    assert await check(db, home, 515) == 2
    assert (await history(db))[0][::4] == ("closed", 1)
    assert (await windows(db))[0][1::3] == ("closed", 1)


async def test_short_gap_continues_long_gap_interrupts(db, home):  # noqa: F811
    await feed(db, 0)
    await gap(db, home, 2, 4)
    await feed(db, 8)
    assert await history(db) == [("open", 0, 8, 2, 1)]
    await gap(db, home, 9, 200)
    await feed(db, 201)
    assert await history(db) == [("interrupted", 0, 8, 2, 1), ("open", 201, 201, 1, 0)]
    assert [row[1] for row in await windows(db)] == ["interrupted", "open"]


async def test_not_observed_location_does_not_close(db, home):  # noqa: F811
    await feed(db, 0)
    assert await check(db, home, 60, observed=False) == 0


async def test_pause_interrupts_without_closure(db, home):  # noqa: F811
    await feed(db, 0)
    await sql(db, "UPDATE locations SET paused=1")
    assert await check(db, home, 60) == 0
    assert (await history(db))[0][0] == "interrupted"
    assert (await windows(db))[0][1] == "interrupted"


async def test_replayed_report_does_not_extend(db, home):  # noqa: F811
    await feed(db, 0, entity="same")
    await feed(db, 5, entity="same")
    assert await history(db) == [("open", 0, 0, 1, 0)]
    assert (await windows(db))[0][3] == 0


async def test_state_survives_reopen_and_unlink_removes_window(db, home):  # noqa: F811
    link = await add_profile(db, home, "test-profile-2", 60)
    await feed(db, 0)
    await db.async_stop()
    await db.async_start()
    assert [row[1] for row in await windows(db)] == ["open", "open"]
    await sql(db, "DELETE FROM profile_preferences WHERE link_id=?", (link,))
    await sql(db, "DELETE FROM profile_links WHERE link_id=?", (link,))
    assert [row[0] for row in await windows(db)] == ["test-profile"]


@pytest.mark.parametrize("new_quiet,closes_at", [(15, 20.5), (45, 45)])
async def test_changed_quiet_time_applies_from_last_strike_without_duplicates(db, home, new_quiet, closes_at):  # noqa: F811
    link = await add_profile(db, home, "test-profile-2", 30)
    await feed(db, 0)
    assert await check(db, home, 20) == 2                   # history and default window
    await sql(db, "UPDATE profile_preferences SET quiet_minutes=? WHERE link_id=?", (new_quiet, link))
    if new_quiet > 20:                                      # longer: keeps waiting
        assert await check(db, home, closes_at - 0.1) == 0
    assert await check(db, home, closes_at) == 1            # shorter and overdue: next check
    assert await check(db, home, closes_at + 100) == 0      # closed exactly once
    assert await sql(db, "SELECT status,(closed_at-?)/? FROM alarm_windows WHERE link_id=?",
                     (T0, MIN, link)) == [("closed", int(closes_at))]


async def test_shortened_quiet_cannot_close_across_a_gap(db, home):  # noqa: F811
    link = await add_profile(db, home, "test-profile-2", 60)
    await feed(db, 0)
    await gap(db, home, 20, 40)
    await sql(db, "UPDATE profile_preferences SET quiet_minutes=15 WHERE link_id=?", (link,))
    assert await check(db, home, 50) == 0                   # only 10 observed minutes since the gap
    assert await check(db, home, 55) == 3
    assert [row[1::3] for row in await windows(db)] == [("closed", 1), ("closed", 1)]


async def test_gap_just_before_closure_restarts_quiet(db, home):  # noqa: F811
    await feed(db, 0)
    await gap(db, home, 14, 14.5)
    assert await check(db, home, 15) == 0
    assert await check(db, home, 29.4) == 0
    assert await check(db, home, 29.5) == 2
    assert (await history(db))[0][::4] == ("closed", 1)     # closure names its gap
    assert await sql(db, "SELECT cause FROM source_gaps") == [("source_unavailable",)]


async def test_alarm_without_raw_recording(db):  # noqa: F811
    store = EventStore(Repositories(db))
    await store.ensure_capture_schema()
    await confirm_cutover(db)
    location = await add_location(db, A, radius=10000, record_enabled=0)
    strike_data = {"replay_key": "one", "source_event_id": None, "observed_at": T0, "received_at": T0,
                   "time_quality": "observed", "strike_lat": A[0], "strike_lon": A[1],
                   "provenance": lambda location: "{}"}
    assert await store.store_strike(strike_data, lambda location: 100.0) == (0, 0, 0, 0)
    assert await store.store_strike({**strike_data, "received_at": T0 + 5 * MIN},
                                    lambda location: 100.0) == (0, 1, 0, 0)   # replay does not extend
    for table in ("lightning_reports", "sessions", "session_reports"):
        assert await sql(db, f"SELECT count(*) FROM {table}") == [(0,)]
    assert await windows(db) == [("test-profile", "open", 0, 0, 0)]
    assert await check(db, location, 15) == 1
    await sql(db, "UPDATE locations SET paused=1")
    await feed(db, 30)
    assert len(await windows(db)) == 1                      # paused: no alarm state
    await sql(db, "UPDATE locations SET paused=0,monitor_enabled=0")
    await feed(db, 31)
    assert len(await windows(db)) == 1                      # master switch off


async def test_restart_during_active_session(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    location = await add_location(db, A)
    capture = await started(hass, db)
    strike(hass, A)
    await settle(hass, capture)
    await capture.async_stop()
    await db.async_stop()
    await db.async_start()
    again = await started(hass, db)
    assert [cause for cause, _, _ in await gaps(db, location)] == ["restart"]
    await again.async_check()
    assert [r[0] for r in await history(db)] == ["open"]
    assert [r[1] for r in await windows(db)] == ["open"]
    await again.async_stop()


async def test_unavailable_source_keeps_session_open(hass, db, monkeypatch):  # noqa: F811
    await confirm_cutover(db)
    entry = add_source(hass, A)
    location = await add_location(db, A)
    capture = await started(hass, db)
    strike(hass, A)
    await settle(hass, capture)
    entry.runtime_data.is_connected = False
    later = capture_module._now_us() + 3600 * 1_000_000
    monkeypatch.setattr(capture_module, "_now_us", lambda: later)
    await capture.async_check()
    assert [r[0] for r in await history(db)] == ["open"]
    assert capture.diagnostics["source_liveness"] == "unverified"
    assert "source_unavailable" in [cause for cause, _, _ in await gaps(db, location)]
    await capture.async_stop()


async def test_short_disconnect_between_checks_becomes_a_gap(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    location = await add_location(db, A)
    capture = await started(hass, db)
    async_dispatcher_send(hass, capture_module.SOURCE_DISCONNECTED)
    await hass.async_block_till_done()
    await capture.async_check()                              # connected again meanwhile
    [(cause, start, end)] = await gaps(db, location)
    assert cause == "source_disconnected" and end >= start
    await capture.async_stop()
