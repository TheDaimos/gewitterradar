"""Many overlapping locations: boundary, duplicates, late delivery and event numbering."""
from datetime import timedelta

from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.gewitterradar.monitored_areas import ha_events
from custom_components.gewitterradar.monitored_areas.geo import distance_m

from .test_ma_capture import A, add_location, add_source, confirm_cutover, db, settle, sql, started, strike  # noqa: F401

POINT = (A[0], A[1] + 0.05)


async def test_a_hundred_overlapping_locations_store_each_strike_exactly_once(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    exact = int(distance_m(*A, *POINT))
    inside = [await add_location(db, A, f"in{n}", radius=exact + 1 + n, user=f"user{n % 5}",
                                 profile=f"profile{n % 5}") for n in range(50)]
    outside = [await add_location(db, A, f"out{n}", radius=exact - 1 - n) for n in range(50)]
    await sql(db, "UPDATE locations SET events_enabled=1")
    capture = await started(hass, db)
    events = async_capture_events(hass, ha_events.PREFIX + ha_events.STRIKE)
    now = dt_util.utcnow()
    first = strike(hass, POINT, when=now.isoformat())
    await settle(hass, capture)
    # The same strike offered again, and one that arrives late.
    state = hass.states.get(first)
    hass.states.async_remove(first)
    hass.states.async_set(first, state.state, state.attributes)
    strike(hass, (A[0], A[1] + 0.01), when=(now - timedelta(minutes=10)).isoformat())
    await settle(hass, capture)
    counts = dict(await sql(db, "SELECT location_id,COUNT(*) FROM lightning_reports WHERE "
                                "1 GROUP BY location_id"))
    assert all(counts[location] == 2 for location in inside)
    assert all(counts[location] == 1 for location in outside if location in counts)
    assert set(counts) >= set(inside)
    assert await sql(db, "SELECT COUNT(*) FROM sessions WHERE status='open' AND location_id IN "
                         f"({','.join('?' * 50)})", inside) == [(50,)]
    await capture.async_stop()
    await hass.async_block_till_done()
    numbers = {}
    for event in events:
        numbers.setdefault(event.data["stream"], []).append(event.data["sequence"])
    assert numbers
    for values in numbers.values():
        assert values == sorted(set(values))
