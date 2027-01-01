"""Storing a strike must not get slower with the size of the history.

Without the explicit index SQLite once walked every report of a location to find
the one with the same publication time (18 instead of 360 strikes per second
with 35,000 reports).
"""
from homeassistant.util import dt as dt_util

from .test_ma_capture import (A, add_location, add_source, confirm_cutover, db, settle,  # noqa: F401
                              started, strike)


async def test_storing_uses_narrow_index_searches(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A)
    capture = await started(hass, db)
    seen = []
    await db.async_execute(lambda c: c.set_trace_callback(seen.append), kind="read")
    for number in range(2):
        strike(hass, A, when=dt_util.utcnow().isoformat(), entity=f"geo_location.lightning_strike_{number}")
        await settle(hass, capture)

    def plans(c):
        c.set_trace_callback(None)
        return {q: " ".join(r[3] for r in c.execute("EXPLAIN QUERY PLAN " + q))
                for q in seen if q.startswith("SELECT") and "lightning_reports" in q}
    found = await db.async_execute(plans, kind="read")
    assert len(found) >= 2
    assert any("observed_at=" in q.replace(" ", "") for q in found)
    for query, plan in found.items():
        assert "SCAN lightning_reports" not in plan, query
        # Searching by location alone means reading its whole history.
        assert "(location_id=?)" not in plan, query
        if "observed_at=" in query.replace(" ", ""):
            assert "idx_reports_observed" in plan, query
    await capture.async_stop()
