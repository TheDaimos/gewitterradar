"""Several synthetic locations, sources and profiles against one real HA core."""
import importlib.util
from datetime import timedelta
from pathlib import Path

from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.gewitterradar.monitored_areas import consumer, ha_events, notifications

from .test_ma_capture import (A, B, WHEN, add_location, add_source, confirm_cutover, db, gaps, reports,  # noqa: F401
                              settle, sql, started, strike)

spec = importlib.util.spec_from_file_location(
    "ma_consumer_example", Path(__file__).resolve().parents[1] / "docs" / "examples" / "ma_consumer_example.py")
example = importlib.util.module_from_spec(spec)
spec.loader.exec_module(example)


async def rows(db, capture):
    state = {**capture.diagnostics, "storage_failing": capture.storage_failing}
    def op(c):
        now = int(dt_util.utcnow().timestamp() * 1e6)
        ids = [r[0] for r in c.execute("SELECT location_id FROM locations")]
        return {i: consumer._one(c, i, None, 24, now, state) for i in ids}
    return await db.async_execute(op, kind="read")


async def test_one_source_lost_pause_and_restart_stay_per_location(hass, db):  # noqa: F811
    await confirm_cutover(db)
    await confirm_cutover(db, "bob", "two")
    first, second = add_source(hass, A), add_source(hass, B)
    home = await add_location(db, A, "home")
    twin = await add_location(db, A, "twin", radius=100000, user="bob", profile="two")
    far = await add_location(db, B, "far")
    resting = await add_location(db, A, "resting", paused=1)
    await sql(db, "UPDATE locations SET events_enabled=1")
    capture = await started(hass, db)
    log = example.EventLog()
    seen = []
    for name in (ha_events.STRIKE, ha_events.SESSION_STARTED, ha_events.SESSION_ENDED):
        seen.append(async_capture_events(hass, ha_events.PREFIX + name))

    strike(hass, A, when=dt_util.utcnow().isoformat())      # one strike, two locations, once each
    await settle(hass, capture)
    assert (len(await reports(db, home)), len(await reports(db, twin))) == (1, 1)
    assert await reports(db, far) == [] and await reports(db, resting) == []
    assert await sql(db, "SELECT count(*) FROM sessions WHERE status='open'") == [(2,)]

    second.runtime_data.is_connected = False                # only the distant source fails
    await capture.async_check()
    assert [g[0] for g in await gaps(db, far)] == ["source_unavailable"]
    assert await gaps(db, home) == [] and await gaps(db, twin) == []
    found = await rows(db, capture)
    assert {k: example.describe(v) for k, v in found.items()} == {
        home: "storm", twin: "storm", far: "disrupted", resting: "paused"}

    await hass.async_block_till_done()
    for event in sorted((e for events in seen for e in events), key=lambda e: e.data["sequence"]):
        log.add(event.event_type, event.data)
    assert log.complete and log.strikes == {home: 1, twin: 1}

    second.runtime_data.is_connected = True
    await capture.async_check()
    await capture.async_stop()                              # restart with open sessions
    again = await started(hass, db)
    assert await sql(db, "SELECT count(*) FROM sessions WHERE status='open'") == [(2,)]
    assert [g[0] for g in await gaps(db, home)] == ["restart"]
    strike(hass, A, when=(dt_util.utcnow() + timedelta(seconds=1)).isoformat())
    await settle(hass, again)
    assert await sql(db, "SELECT event_count,gap_seen FROM sessions WHERE location_id=?", (home,)) == [(2, 1)]

    await sql(db, "UPDATE sessions SET last_event_at=1,started_at=1 WHERE location_id=?", (twin,))
    await sql(db, "UPDATE source_gaps SET ended_at=2,started_at=2 WHERE location_id=? AND ended_at IS NOT NULL",
              (twin,))
    ended = seen[2]
    ended.clear()
    await again.async_check()
    await hass.async_block_till_done()
    [event] = [e for e in ended if e.data["location_id"] == twin]
    assert event.data["last_event_at"].startswith("1970-") and event.data["gap_seen"] is True
    # A new stream after the restart is recognised as possibly incomplete.
    log.add(event.event_type, event.data)
    assert not log.complete
    await again.async_stop()


def test_a_late_strike_is_named_as_late_in_the_push():
    old = notifications.message_text("first", "Ort", {"distance_m": 1500, "age_min": 12}, 15)[1]
    assert "1,5 km" in old and "etwa 12 Minuten alt" in old
    assert "alt." not in notifications.message_text("strike", "Ort", {"distance_m": 1500}, 15)[1]
    assert "alt." not in notifications.message_text("closure", "Ort", {"age_min": 12}, 15)[1]
