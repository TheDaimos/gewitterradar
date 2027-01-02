"""The incremental count always equals the reference computation."""
import random
import sqlite3

import pytest

from custom_components.gewitterradar.monitored_areas import consumer, counters

HOUR = 3600 * 10**6
REPEAT = '{"repeat_status":"same_normalized_event"}'


def database():
    c = sqlite3.connect(":memory:")
    c.execute("CREATE TABLE lightning_reports (report_id TEXT PRIMARY KEY,location_id TEXT,source_key TEXT,"
              "observed_at INTEGER,received_at INTEGER,strike_lat REAL,strike_lon REAL,origin TEXT,provenance_json TEXT)")
    c.execute("CREATE INDEX r ON lightning_reports(location_id,received_at,report_id)")
    return c


def add(c, rng, number, now, location):
    received = now - rng.randrange(0, 5_000_000)
    observed = rng.choice([None, received - rng.randrange(0, 20 * HOUR) if rng.random() < .2 else received // 10**7 * 10**7])
    c.execute("INSERT INTO lightning_reports VALUES (?,?,?,?,?,?,?,?,?)",
              (f"id{number}", location, rng.choice("ab"), observed, received,
               rng.choice([1.0, 1.000001, 2.5]), rng.choice([3.0, 3.5]),
               rng.choice(["live"] * 8 + ["imported"]), rng.choice(["{}"] * 8 + [REPEAT])))


@pytest.mark.parametrize("seed", range(6))
def test_counts_match_while_reports_arrive_and_leave(seed, monkeypatch):
    monkeypatch.setattr(counters, "BUILD_ABOVE", 20)
    rng, c, cache = random.Random(seed), database(), counters.Counters()
    now, number, revision, used = 100 * 24 * HOUR, 0, {"x": 1, "y": 1}, 0
    for step in range(120):
        now += rng.choice([1_000_000, 60_000_000, HOUR, 5 * HOUR])
        for _ in range(rng.randrange(0, 40)):
            number += 1
            add(c, rng, number, now, rng.choice("xy"))
        if step in (50, 90):  # history reset: rows go, the revision rises; row ids are reused
            c.execute("DELETE FROM lightning_reports WHERE location_id='x'")
            revision["x"] += 1
        for location in "xy":
            hours = rng.choice([1, 24])
            start, end = now - hours * HOUR, now + 1
            found = consumer._period_strikes(c, location, start, end, now, hours, None, cache, revision[location])
            assert found == consumer._strikes(c, location, start, end), (step, location, hours)
        used += len(cache._places)
    assert used  # the buckets were really in use


def test_without_memory_the_reference_is_used(monkeypatch):
    monkeypatch.setattr(counters, "BUILD_ABOVE", 0)
    monkeypatch.setattr(counters, "MAX_ENTRIES", 1)
    rng, c, cache = random.Random(1), database(), counters.Counters()
    now = 100 * 24 * HOUR
    for number in range(30):
        add(c, rng, number, now, "x")
    found = consumer._period_strikes(c, "x", now - 24 * HOUR, now + 1, now, 24, None, cache, 1)
    assert found == consumer._strikes(c, "x", now - 24 * HOUR, now + 1) and not cache._places
