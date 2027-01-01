"""Long histories: evaluated piece by piece with the same result (synthetic data only)."""
import random
import sqlite3
from unittest import mock
from uuid import uuid4

from custom_components.gewitterradar.monitored_areas import analysis, consumer, permissions

from .test_ma_capture import A, add_location, confirm_cutover, db  # noqa: F401

DAY = 86_400 * 1_000_000
BASE = 1_790_000_000 * 1_000_000


def _fill(c, location, count=1500):
    random.seed(11)
    previous = None
    for i in range(count):
        if previous and random.random() < .2:
            observed, lat, lon = previous                       # delivered again
            received = observed + random.randrange(1, 3600) * 1_000_000
        else:
            observed = BASE + random.randrange(0, 200) * DAY + random.randrange(0, 4) * 400_000
            lat, lon = A[0] + random.choice((0, .001, .2)), A[1]
            received = observed + 2_000_000
        previous = observed, lat, lon
        c.execute("INSERT INTO lightning_reports (report_id,location_id,source_key,observed_at,received_at,"
                  "time_quality,strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,"
                  "alarm_radius_m,location_revision,provenance_json) "
                  "VALUES (?,?,'blitzortung',?,?,'observed',?,?,?,?,?,50000,50000,1,'{}')",
                  (str(uuid4()), location, observed, received, lat, lon, A[0], A[1], random.random() * 40000))


async def test_pieces_give_the_same_evaluation_and_count(hass, db):  # noqa: F811
    await confirm_cutover(db)
    location = await add_location(db, A, "home")
    await db.async_execute(lambda c: (c.execute("BEGIN"), _fill(c, location), c.execute("COMMIT")) and None,
                           kind="write")
    now = BASE + 210 * DAY

    def run(c):
        return analysis.evaluate(c, location_ids=[location], time_zone="Europe/Berlin", granularity="month",
                                 now=now)["locations"][0]
    with mock.patch.object(analysis, "PIECE_REPORTS", 10 ** 9), mock.patch.object(analysis, "_PIECE_US", 10 ** 18):
        whole = await db.async_execute(run, kind="read")
    with mock.patch.object(analysis, "PIECE_REPORTS", 30):
        pieces = await db.async_execute(run, kind="read")
        with mock.patch.object(analysis, "MAX_REPORTS", 100):
            capped = await db.async_execute(run, kind="read")
    assert pieces == whole and whole["totals"]["repeats"] and whole["totals"]["double"]
    assert capped["totals"] == whole["totals"] and capped["hotspot_capped"] and not whole["hotspot_capped"]

    def count(c):
        return (consumer._strikes(c, location, BASE + 50 * DAY, BASE + 80 * DAY),
                sum(not e["repeat"] for e in analysis._load(c, location, BASE + 50 * DAY, BASE + 80 * DAY)))
    fast, loaded = await db.async_execute(count, kind="read")
    assert fast == loaded > 0


def test_the_deletion_fingerprint_reacts_to_every_row():
    c = sqlite3.connect(":memory:")
    for table in ("lightning_reports", "possible_duplicates", "sessions", "session_reports", "source_gaps"):
        c.execute(f"CREATE TABLE {table} (location_id TEXT, value)")
    c.execute("INSERT INTO sessions VALUES ('a', 1)")
    first = permissions._snapshot_digest(c, "a")
    assert first == permissions._snapshot_digest(c, "a")
    c.execute("UPDATE sessions SET value=2")
    second = permissions._snapshot_digest(c, "a")
    c.execute("DELETE FROM sessions")
    c.execute("INSERT INTO source_gaps VALUES ('a', 2)")     # same row in another table
    assert len({first, second, permissions._snapshot_digest(c, "a")}) == 3
