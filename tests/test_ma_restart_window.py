"""Reports sent while capture is (re)starting are not observed, and that is recorded.

This is the difference between sent and received reports in the soak run: its
feeder sends at once after a restart, before the listener is registered.
"""
import time

from custom_components.gewitterradar.monitored_areas.capture import Capture
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

from .test_ma_capture import add_location, add_source, confirm_cutover, db, settle, started, strike  # noqa: F401


async def test_a_report_before_the_listener_is_not_received_but_lies_in_a_recorded_gap(hass, db):  # noqa: F811
    await confirm_cutover(db)
    await add_location(db, (0.0, -30.0), "S")
    add_source(hass, (0.0, -30.0))
    capture = await started(hass, db)
    strike(hass, (0.0, -30.0))
    await settle(hass, capture)
    assert capture.counters["received"] == 1
    await capture.async_stop()

    capture = Capture(hass, Repositories(db))
    await capture.async_start()
    assert not capture.listening
    early = time.time_ns() // 1000
    strike(hass, (0.0, -30.0))  # no await in between: nobody listens yet
    await hass.async_block_till_done()
    await capture.async_check()
    assert capture.listening and capture.counters["received"] == 0
    strike(hass, (0.0, -30.0))
    await settle(hass, capture)
    assert capture.counters["received"] == 1  # nothing is lost once listening

    gaps = await db.async_execute(lambda c: c.execute(
        "SELECT cause,started_at,ended_at FROM source_gaps ORDER BY started_at").fetchall(), kind="read")
    assert any(start <= early and (end is None or end >= early) for _, start, end in gaps), (early, gaps)
    await capture.async_stop()
