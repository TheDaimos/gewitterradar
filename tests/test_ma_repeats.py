"""Repeated deliveries of one source message: kept raw, counted once (synthetic)."""
from datetime import datetime, timedelta, timezone

import pytest

from custom_components.gewitterradar.monitored_areas import notifications as n
from custom_components.gewitterradar.monitored_areas.event_store import EventStore
from custom_components.gewitterradar.monitored_areas.storage.errors import DatabaseUnavailable
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

from .test_ma_capture import (  # noqa: F401
    A, B, WHEN, add_location, add_source, confirm_cutover, db, settle, sql, started, strike)
from .test_ma_push import env  # noqa: F401

SEC = 1_000_000
T0 = int(WHEN.timestamp()) * SEC


def message(entity, *, at=T0, observed=T0 - 4 * SEC, point=A):
    return {"replay_key": entity, "source_event_id": entity, "observed_at": observed, "received_at": at,
            "time_quality": "observed" if observed is not None else "received_only",
            "strike_lat": point[0], "strike_lon": point[1], "candidates": [],
            "provenance": lambda _location: "{}"}


def near(point):
    return lambda location: 100.0 if abs(location["lat"] - point[0]) < 1 else None


async def state(database):
    return {
        "raw": (await sql(database, "SELECT count(*) FROM lightning_reports"))[0][0],
        "sessions": await sql(database, "SELECT event_count,last_event_at-?,revision FROM sessions", (T0,)),
        "windows": await sql(database, "SELECT last_event_at-?,revision FROM alarm_windows", (T0,)),
        "marked": (await sql(database, "SELECT count(*) FROM possible_duplicates"))[0][0],
    }


@pytest.fixture
async def store(db):  # noqa: F811
    result = EventStore(Repositories(db))
    await result.ensure_capture_schema()
    await confirm_cutover(db)
    return result


@pytest.mark.parametrize("delay", [0.1, 53, 120])
async def test_repeat_is_kept_but_changes_nothing(db, store, delay):  # noqa: F811
    await add_location(db, A)
    assert await store.store_strike(message("e1"), near(A)) == (1, 0, 0, 0)
    before = await state(db)
    assert await store.store_strike(message("e2", at=T0 + int(delay * SEC)), near(A)) == (1, 0, 0, 1)
    after = await state(db)
    assert (after["raw"], after["marked"]) == (2, 1)
    assert after["sessions"] == before["sessions"] == [(1, 0, 1)]
    assert after["windows"] == before["windows"] == [(0, 1)]
    assert (await sql(db, "SELECT count(*) FROM session_reports"))[0][0] == 2


async def test_repeat_after_restart_uses_the_stored_report(db, store):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    fresh = EventStore(Repositories(db))                       # nothing in memory
    assert await fresh.store_strike(message("e2", at=T0 + 53 * SEC), near(A)) == (1, 0, 0, 1)
    assert (await state(db))["sessions"] == [(1, 0, 1)]
    assert (await state(db))["windows"] == [(0, 1)]


async def test_alarm_only_location_is_protected_across_restart(db, store):  # noqa: F811
    await add_location(db, A, record_enabled=0)
    await store.store_strike(message("e1"), near(A))
    assert await store.store_strike(message("e2", at=T0 + 53 * SEC), near(A)) == (0, 0, 0, 1)
    assert await state(db) == {"raw": 0, "sessions": [], "windows": [(0, 1)], "marked": 0}
    fresh = EventStore(Repositories(db))                       # survives a restart
    assert await fresh.store_strike(message("e3", at=T0 + 90 * SEC), near(A)) == (0, 0, 0, 1)
    assert (await state(db))["windows"] == [(0, 1)]
    assert await fresh.store_strike(message("e4", at=T0 + 349 * SEC), near(A)) == (0, 0, 0, 1)
    assert (await state(db))["windows"] == [(0, 1)]


@pytest.mark.parametrize("second", [
    {"observed": T0 - 4 * SEC + 1},                            # one microsecond later
    {"point": (A[0] + 0.00001, A[1])},                         # about one metre away
])
async def test_different_messages_are_both_counted(db, store, second):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    assert await store.store_strike(message("e2", at=T0 + SEC, **second), near(A)) == (1, 0, 0, 0)
    assert (await state(db))["sessions"] == [(2, SEC, 2)]


async def test_without_source_time_nothing_is_merged(db, store):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1", observed=None), near(A))
    assert await store.store_strike(message("e2", observed=None, at=T0 + 100_000), near(A)) == (1, 0, 0, 0)
    assert (await state(db))["sessions"] == [(2, 100_000, 2)]


async def test_each_location_decides_for_itself(db, store):  # noqa: F811
    first = await add_location(db, A, "one")
    await add_location(db, A, "two", record_enabled=0)
    await store.store_strike(message("e1"), near(A))
    later = await add_location(db, A, "three")                 # never saw the first delivery
    assert await store.store_strike(message("e2", at=T0 + SEC), near(A)) == (2, 0, 0, 2)
    rows = dict(await sql(db, "SELECT location_id,event_count FROM sessions"))
    assert rows == {first: 1, later: 1}


async def test_many_repeats_stay_linear(db, store):  # noqa: F811
    await add_location(db, A)
    for index in range(600):
        await store.store_strike(message(f"e{index}", at=T0 + index * 100_000,
                                         observed=T0 + (index // 2)), near(A))
    result = await state(db)
    assert result["raw"] == 600 and result["marked"] == 300
    assert result["sessions"][0][0] == 300
    plan = await sql(db, "EXPLAIN QUERY PLAN SELECT report_id FROM lightning_reports WHERE location_id='x' "
                         "AND observed_at=1 AND strike_lat=1 AND strike_lon=1")
    assert "idx_reports_observed" in str(plan)


async def test_failed_write_remembers_nothing(db, store, monkeypatch):  # noqa: F811
    await add_location(db, A, record_enabled=0)
    write = store._repo._write

    async def fail(_op):
        raise DatabaseUnavailable("database_unavailable")

    monkeypatch.setattr(store._repo, "_write", fail)
    with pytest.raises(DatabaseUnavailable):
        await store.store_strike(message("e1"), near(A))
    monkeypatch.setattr(store._repo, "_write", write)
    assert await store.store_strike(message("e1"), near(A)) == (0, 0, 0, 0)
    assert len((await state(db))["windows"]) == 1


async def test_two_entities_from_overlapping_sources_in_capture(hass, db):  # noqa: F811
    await confirm_cutover(db)
    add_source(hass, A)
    add_source(hass, A, 300.0)
    await add_location(db, A)
    capture = await started(hass, db)
    for _ in range(2):
        strike(hass, A)
        await settle(hass, capture)
    assert capture.counters["received"] == 2 and capture.counters["same_normalized_event"] == 1
    assert (await sql(db, "SELECT event_count FROM sessions")) == [(1,)]
    await capture.async_stop()


@pytest.mark.parametrize("mode", ["strikes", "both", "storm"])
async def test_repeat_plans_no_message(env, mode):  # noqa: F811
    await env.prefs("alice", notification_mode=mode)
    running = await env.capture()
    when = datetime.now(timezone.utc).isoformat()
    for _ in range(3):
        strike(env.hass, A, when=when)
        await settle(env.hass, running)
        await env.hass.async_block_till_done()
    await env.notifier.async_process()
    assert len(env.sent_a) == 1
    assert (await sql(env.db, "SELECT count(*) FROM notification_outbox"))[0][0] == 1
    await running.async_stop()


async def test_recording_switched_on_between_deliveries(db, store):  # noqa: F811
    location = await add_location(db, A, record_enabled=0)
    await store.store_strike(message("e1"), near(A))
    await sql(db, "UPDATE locations SET record_enabled=1 WHERE location_id=?", (location,))
    assert await store.store_strike(message("e2", at=T0 + SEC), near(A)) == (1, 0, 0, 1)
    result = await state(db)
    assert result["raw"] == 1 and result["sessions"] == [] and result["windows"] == [(0, 1)]


async def test_redelivery_minutes_later_is_still_a_repeat(db, store):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    for entity, delay in (("e2", 121), ("e3", 349), ("e4", 23 * 3600)):
        assert await store.store_strike(message(entity, at=T0 + delay * SEC), near(A)) == (1, 0, 0, 1)
    assert len((await state(db))["sessions"]) == 1
    assert (await state(db))["sessions"][0][0] == 1
    # a second strike at the same place has its own time and counts
    assert await store.store_strike(message("e5", at=T0 + 400 * SEC, observed=T0 - 4 * SEC + 1), near(A)) == (1, 0, 0, 0)


async def test_identical_data_after_a_day_is_counted_and_only_suspected(db, store):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    assert await store.store_strike(message("e2", at=T0 + 86401 * SEC), near(A)) == (1, 0, 1, 0)
    assert await sql(db, "SELECT reason FROM possible_duplicates") == [("identical_publication_time_and_position",)]


async def test_marks_status_and_leaves_history_untouched(db, store):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    before = await sql(db, "SELECT * FROM lightning_reports")
    await store.store_strike(message("e2", at=T0 + 100_000), near(A))
    assert await sql(db, "SELECT * FROM lightning_reports WHERE replay_key='e1'") == before
    assert await sql(db, "SELECT json_extract(provenance_json,'$.repeat_status') FROM lightning_reports "
                         "ORDER BY received_at") == [(None,), ("same_normalized_event",)]
    assert await sql(db, "SELECT reason,json_extract(evidence_json,'$.payload_compared') "
                         "FROM possible_duplicates") == [("same_normalized_event", 0)]


async def test_guard_holds_no_strike_data_and_expires(db, store):  # noqa: F811
    await add_location(db, A, record_enabled=0)
    await store.store_strike(message("e1"), near(A))
    rows = await sql(db, "SELECT operation,result_json FROM request_receipts")
    assert rows == [("repeat_guard", "{}")]
    await store.store_strike(message("e2", at=T0 + 300 * SEC, observed=T0 + 296 * SEC), near(A))
    assert len(await sql(db, "SELECT 1 FROM request_receipts")) == 2
    await store.store_strike(message("e3", at=T0 + 90000 * SEC, observed=T0 + 89996 * SEC), near(A))
    assert len(await sql(db, "SELECT 1 FROM request_receipts")) == 1


@pytest.mark.parametrize("mode", ["strikes", "both"])
async def test_push_dedupe_follows_the_window(env, mode):  # noqa: F811
    await env.prefs("alice", notification_mode=mode)
    link = env.links["alice"]
    now = int(WHEN.timestamp()) * SEC
    await sql(env.db, "INSERT INTO alarm_windows (window_id,link_id,started_at,last_event_at) "
                      "VALUES ('11111111-1111-4111-8111-111111111111',?,?,?)", (link, now, now))
    for offset in (0, 1, 119, 121):
        await env.plan(n.plan_strike, env.location, now + offset * SEC, "same-key", 100.0)
    assert len(await env.rows()) == 2
