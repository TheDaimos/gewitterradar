"""A restored or long unobserved state must never look like news (synthetic data only)."""
import math
import random

from custom_components.gewitterradar.monitored_areas import ha_events
from custom_components.gewitterradar.monitored_areas.geo import beyond, distance_m
from custom_components.gewitterradar.monitored_areas.storage.recovery_tool import restore
from custom_components.gewitterradar.monitored_areas.storage.backup import create_backup

from pytest_homeassistant_custom_component.common import async_capture_events

from .test_ma_capture import (A, WHEN, add_location, add_source, confirm_cutover, db, settle, sql, started,  # noqa: F401
                              strike)


def test_the_prefilter_never_excludes_a_point_inside_the_radius():
    random.seed(7)
    for _ in range(20000):
        lat, lon = random.uniform(-85, 85), random.uniform(-180, 180)
        radius = random.choice((0, 1000, 25000, 50000, 100000))
        bearing, km = random.uniform(0, 2 * math.pi), radius / 1000 * random.uniform(0, 1.2)
        other = (max(-90, min(90, lat + km / 111 * math.cos(bearing))),
                 lon + km / (111 * math.cos(math.radians(lat))) * math.sin(bearing))
        exact = distance_m(lat, lon, *other)
        if exact is not None and exact <= radius:
            assert not beyond(lat, lon, *other, radius), (lat, lon, other, radius, exact)
    assert beyond(0, 0, 10, 10, 100000)
    assert not beyond(0, 179.9, 0, -179.9, 100000)       # across the date line


async def test_restore_ends_old_sessions_without_events_or_messages(hass, db, tmp_path):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    home = await add_location(db, A, "home")
    await sql(db, "UPDATE locations SET events_enabled=1")
    capture = await started(hass, db)
    strike(hass, A, when=WHEN.isoformat())
    await settle(hass, capture)
    await capture.async_stop()
    path = tmp_path / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"

    def backup(c):
        return create_backup(c, path).name
    name = await db.async_execute(backup, kind="write")
    await db.async_stop()
    restore(str(tmp_path), name)
    await db.async_start()

    assert await sql(db, "SELECT status,gap_seen,closed_at FROM sessions") == [("interrupted", 1, None)]
    assert await sql(db, "SELECT status FROM alarm_windows") == [("interrupted",)]
    assert await sql(db, "SELECT count(*) FROM lightning_reports") == [(1,)]
    ended = async_capture_events(hass, ha_events.PREFIX + ha_events.SESSION_ENDED)
    again = await started(hass, db)
    await again.async_check()
    await hass.async_block_till_done()
    assert ended == []
    assert await sql(db, "SELECT count(*) FROM notification_outbox") == [(0,)]
    await again.async_stop()


async def test_a_long_unobserved_session_is_not_reported_as_closed(hass, db):  # noqa: F811
    """E.g. Home Assistant restored from its own backup, or off for hours."""
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A, "home")
    capture = await started(hass, db)
    strike(hass, A, when=WHEN.isoformat())
    await settle(hass, capture)
    await capture.async_stop()
    hour = 3600 * 1_000_000
    for table in ("sessions", "alarm_windows"):
        await sql(db, f"UPDATE {table} SET started_at=started_at-?, last_event_at=last_event_at-?",
                  (5 * hour, 5 * hour))
    await sql(db, "UPDATE runtime_checkpoint SET last_observed_at=last_observed_at-?", (5 * hour,))
    ended = async_capture_events(hass, ha_events.PREFIX + ha_events.SESSION_ENDED)
    again = await started(hass, db)
    await again.async_check()
    await hass.async_block_till_done()
    assert await sql(db, "SELECT status,gap_seen,closed_at FROM sessions") == [("interrupted", 1, None)]
    assert await sql(db, "SELECT status FROM alarm_windows") == [("interrupted",)]
    assert ended == []
    await again.async_stop()


async def test_the_checkpoint_never_passes_a_report_still_in_memory(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A, "home")
    capture = await started(hass, db)
    waiting = {"received_at": 1234, "replay_key": "x"}
    capture._worker.cancel()            # the report stays queued, as under a backlog
    capture._queue.append(waiting)
    await capture.async_check()
    assert await sql(db, "SELECT last_observed_at FROM runtime_checkpoint") == [(1234,)]
    capture._queue.clear()
    await capture.async_stop()
