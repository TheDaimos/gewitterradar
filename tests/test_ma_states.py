"""V12 state model: never covered, lost, paused, switched off; debounce only events."""
from homeassistant.config_entries import ConfigEntryState

from custom_components.gewitterradar.monitored_areas import states

from .test_ma_capture import A, add_location, add_source, confirm_cutover, db, sql, started  # noqa: F401

MINUTE = 60 * 1_000_000


def row(**kwargs):
    return {"covered_at": 1, "source_fingerprint": "s1", "geometry_fingerprint": "g1", "cause": None, **kwargs}


def test_loss_is_only_claimed_with_evidence():
    assert states.decide("not_covered", None, "g1", "s1") == "not_covered"          # never covered
    assert states.decide("not_covered", row(covered_at=None), "g1", "s2") == "not_covered"
    assert states.decide("not_covered", row(), "g2", "s1") == "not_covered"         # user changed the place
    assert states.decide("not_covered", row(), "g1", "s1") == "not_covered"         # sources unchanged
    assert states.decide("not_covered", row(), "g1", "s2") == "coverage_lost"
    assert states.decide("no_source", row(), "g1", "s2") == "coverage_lost"
    assert states.decide("not_covered", row(), "g1", None) == "coverage_unknown"
    assert states.decide("not_covered", row(cause="coverage_lost"), "g1", "s2") == "coverage_lost"
    assert states.decide("covered", row(), "g1", "s2") is None
    assert states.coverage_of("source_unavailable") == "covered"
    assert states.coverage_of("paused") == states.coverage_of("coverage_unknown") == "unknown"
    assert states.source_of("not_covered") == "unknown"
    assert states.source_of("source_unavailable") == "disrupted"


async def gaps(database, location):
    return await sql(database, "SELECT cause,ended_at IS NULL,start_quality FROM source_gaps "
                               "WHERE location_id=? ORDER BY started_at,rowid", (location,))


async def test_pause_and_switch_off_are_visible_and_survive_a_restart(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    await capture.async_check()
    assert await gaps(db, home) == []
    await sql(db, "UPDATE locations SET paused=1")
    await capture.async_check()
    await capture.async_stop()
    capture = await started(hass, db)
    await capture.async_check()
    assert await gaps(db, home) == [("paused", 1, "observed")]      # the restart is no failure
    await sql(db, "UPDATE locations SET paused=0, monitor_enabled=0")
    await capture.async_check()
    assert await gaps(db, home) == [("paused", 0, "observed"), ("disabled", 1, "observed")]
    await capture.async_check()
    assert len(await gaps(db, home)) == 2
    await sql(db, "UPDATE locations SET monitor_enabled=1")
    await capture.async_check()
    assert [g[1] for g in await gaps(db, home)] == [0, 0]
    await capture.async_stop()


async def test_never_observed_location_gets_no_switch_off_gap(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    await sql(db, "UPDATE locations SET monitor_enabled=0")
    capture = await started(hass, db)
    await capture.async_check()
    assert await gaps(db, home) == []
    await capture.async_stop()


async def apply(capture, location, status, now, source="s1"):
    return (await capture._store.apply_states(
        {location: {"status": status, "geometry": "g1", "source": source, "evidence": {}}},
        now=now, last_healthy=now - 1))[1]


async def test_events_are_debounced_but_the_history_is_not(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    # The store is driven with artificial times below; the running health check
    # would write real ones in between.
    await capture.async_stop()
    await sql(db, "DELETE FROM source_gaps")
    await sql(db, "DELETE FROM location_state")
    await sql(db, "UPDATE locations SET events_enabled=1")
    t = 10_000 * MINUTE
    assert await apply(capture, home, "covered", t) == []
    # A short outage: recorded, never announced.
    assert await apply(capture, home, "source_unavailable", t + MINUTE) == []
    assert await apply(capture, home, "covered", t + MINUTE + 5) == []
    assert await gaps(db, home) == [("source_unavailable", 0, "earliest")]
    # A long one: announced once with its real start, restored once when proven.
    assert await apply(capture, home, "source_unavailable", t + 5 * MINUTE) == []
    [event] = await apply(capture, home, "source_unavailable", t + 7 * MINUTE)
    assert (event["type"], event["at"], event["cause"]) == ("monitoring_disrupted", t + 5 * MINUTE, "source_unavailable")
    assert await apply(capture, home, "source_unavailable", t + 9 * MINUTE) == []
    assert await apply(capture, home, "coverage_unknown", t + 10 * MINUTE) == []   # not a recovery
    [event] = await apply(capture, home, "covered", t + 11 * MINUTE)
    assert event["type"] == "monitoring_restored"


async def test_never_covered_and_intentional_states_announce_nothing(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    # The store is driven with artificial times below; the running health check
    # would write real ones in between.
    await capture.async_stop()
    await sql(db, "DELETE FROM source_gaps")
    await sql(db, "DELETE FROM location_state")
    await sql(db, "UPDATE locations SET events_enabled=1")
    t = 10_000 * MINUTE
    for status in ("not_covered", "source_unavailable", "paused"):
        for minute in (1, 5):
            t += minute * MINUTE
            assert await apply(capture, home, status, t) == [], status
    assert (await gaps(db, home))[0][0] == "not_covered"


async def test_unloaded_source_keeps_coverage_unknown_instead_of_lost(hass, db):  # noqa: F811
    await confirm_cutover(db)
    entry = add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    await capture.async_check()
    entry.mock_state(hass, ConfigEntryState.NOT_LOADED)
    await capture.async_check()
    assert capture.locations == {home: "source_unavailable"}
    await capture.async_stop()
