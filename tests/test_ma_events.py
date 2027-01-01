"""V12 event bus: opt-in per location, contract 1, rate limit with a kept count."""
from datetime import timedelta

from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.gewitterradar.monitored_areas import ha_events

from .test_ma_capture import A, add_location, add_source, confirm_cutover, db, sql, settle, started, strike  # noqa: F401

FIELDS = {"version", "location_id", "location_name", "at"}


def bus(hass):
    return {name: async_capture_events(hass, ha_events.PREFIX + name) for name in (
        ha_events.STRIKE, ha_events.SESSION_STARTED, ha_events.SESSION_ENDED,
        ha_events.DISRUPTED, ha_events.RESTORED)}


async def hit(hass, capture, *, age=0):
    strike(hass, A, when=(dt_util.utcnow() - timedelta(seconds=age)).isoformat())
    await settle(hass, capture)
    await hass.async_block_till_done()


def later(hass, seconds):
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))


async def test_events_only_when_switched_on_limited_and_counted(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A)
    capture = await started(hass, db)
    await capture.async_check()
    seen = bus(hass)
    await hit(hass, capture)
    assert not any(seen.values())                                    # default is off
    await sql(db, "UPDATE locations SET events_enabled=1")
    await sql(db, "UPDATE sessions SET status='closed',closed_at=last_event_at")
    for number in (2, 3, 4):
        await hit(hass, capture, age=number)
    await hass.async_block_till_done()
    [first] = seen["strike"]
    assert set(first.data) == FIELDS | {"distance_m", "suppressed", "stream", "sequence"}
    assert (first.data["version"], first.data["location_id"], first.data["suppressed"]) == (1, home, 0)
    assert len(seen["session_started"]) == 1
    later(hass, 11)
    await hass.async_block_till_done()
    assert [e.data["suppressed"] for e in seen["strike"]] == [0, 1]  # two held: this one and one more
    # Every strike is still counted in the history.
    assert await sql(db, "SELECT event_count FROM sessions WHERE status='open'") == [(3,)]
    await hit(hass, capture)
    assert len(seen["strike"]) == 2                               # held again
    await capture.async_stop()                                       # a held strike is not lost
    await hass.async_block_till_done()
    assert [e.data["suppressed"] for e in seen["strike"]] == [0, 1, 0]
    assert not seen["monitoring_disrupted"]
    # A consumer that saw every event of one stream sees consecutive numbers.
    every = [e.data for events in seen.values() for e in events]
    assert len({e["stream"] for e in every}) == 1
    assert sorted(e["sequence"] for e in every) == list(range(1, len(every) + 1))


async def test_late_delivery_is_stored_but_not_announced(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A)
    await sql(db, "UPDATE locations SET events_enabled=1")
    capture = await started(hass, db)
    seen = bus(hass)
    await hit(hass, capture, age=600)
    assert await sql(db, "SELECT count(*) FROM lightning_reports") == [(1,)]
    assert not seen["strike"] and not seen["session_started"]
    await capture.async_stop()
