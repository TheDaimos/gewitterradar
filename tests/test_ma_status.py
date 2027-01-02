"""Master order VI: the consumer status stays exact while it reads beside the capture."""
import asyncio
import importlib
import random
import time
import unittest

import test_ma_analysis as base

api_mod, uid = base.api_mod, base.uid
consumer = importlib.import_module("_majournal.monitored_areas.consumer")
journal = importlib.import_module("_majournal.monitored_areas.journal")
HOUR = consumer.HOUR_US

# The counting rule before master order VI, kept here as the reference.
REFERENCE = ("SELECT count(DISTINCT CASE WHEN observed_at IS NULL THEN report_id ELSE "
             "source_key||'|'||observed_at||'|'||round(strike_lat,5)||'|'||round(strike_lon,5) END) "
             "FROM lightning_reports WHERE location_id=? AND received_at>=? AND received_at<? "
             "AND COALESCE(observed_at,received_at)>=? AND COALESCE(observed_at,received_at)<? "
             f"AND origin<>'imported' AND NOT ({journal._REPEAT})")


def insert(c, location, observed, received, *, source="a", lat=26.0, origin="live", provenance="{}"):
    c.execute(
        "INSERT INTO lightning_reports(report_id,location_id,source_key,observed_at,received_at,time_quality,"
        "strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,alarm_radius_m,"
        "location_revision,origin,provenance_json) VALUES(?,?,?,?,?,?,?,-66,26,-66,5,1000,1000,1,?,?)",
        (uid(), location, source, observed, received, "observed" if observed else "received_only",
         lat, origin, provenance))
    c.commit()


class StatusTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await base.AnalysisTests.asyncSetUp(self)
        await self.db.async_execute(lambda c: (c.execute(
            "UPDATE locations SET monitor_enabled=1,record_enabled=1"), c.commit()))

    call = base.AnalysisTests.call

    async def status(self, actor="alice", profile="one", hours=24):
        return await self.api.dispatch(actor_user_id=actor, is_admin=False, op="consumer_status",
                                       request={"profile_id": profile, "payload": {"hours": hours}})

    async def row(self):
        return next(r for r in (await self.status())["locations"] if r["location_id"] == self.loc)

    async def add(self, *args, **kwargs):
        await self.db.async_execute(lambda c: insert(c, self.loc, *args, **kwargs))

    async def test_counting_matches_the_previous_rule_on_mixed_data(self):
        rnd, now = random.Random(6), time.time_ns() // 1000
        def fill(c):
            for _ in range(1500):
                observed = None if rnd.random() < .2 else now - rnd.randrange(40) * HOUR - rnd.randrange(3)
                insert(c, self.loc, observed, now - rnd.randrange(40) * HOUR,
                       source=rnd.choice("ab"), lat=rnd.choice((26.0, 26.000001, 26.1)),
                       origin=rnd.choice(("live", "live", "live", "imported")),
                       provenance=rnd.choice(('{}', '{}', '{"repeat_status":"same_normalized_event"}',
                                              '{"other":1}')))
        await self.db.async_execute(fill)
        span = journal.REPEAT_SPAN_US
        for hours in (1, 6, 24, 30):
            start = now - hours * HOUR
            reference, counted = await self.db.async_execute(lambda c: (
                c.execute(REFERENCE, (self.loc, start - span, now + 1 + span, start, now + 1)).fetchone()[0],
                consumer._strikes(c, self.loc, start, now + 1)))
            self.assertEqual(counted, reference, hours)
            self.assertGreater(counted, 0)

    async def test_a_new_strike_is_visible_at_once_and_an_unchanged_result_is_reused(self):
        now = time.time_ns() // 1000
        await self.add(now - 5, now - 5)
        self.assertEqual((await self.row())["period_strikes"], 1)
        counts = []
        original = consumer._strikes
        consumer._strikes = lambda *a: counts.append(1) or original(*a)
        self.addCleanup(setattr, consumer, "_strikes", original)
        self.assertEqual((await self.row())["period_strikes"], 1)
        self.assertEqual(counts, [])            # nothing changed for this location
        await self.add(now - 4, now - 4)
        row = await self.row()
        self.assertEqual((row["period_strikes"], row["last_strike_at"]), (2, now - 4))
        self.assertEqual(len(counts), 1)

    async def test_waiting_requests_share_one_read_and_other_profiles_do_not(self):
        reads = []
        original = self.db.async_read
        async def read(op, **kwargs):
            reads.append(kwargs)
            await asyncio.sleep(0.05)
            return await original(op, **kwargs)
        self.db.async_read = read
        answers = await asyncio.gather(*(self.status() for _ in range(25)))
        self.assertEqual(len(reads), 1)
        self.assertTrue(all(a == answers[0] for a in answers))
        await asyncio.gather(self.status(hours=1), self.status(hours=2))
        self.assertEqual(len(reads), 3)

    async def test_a_client_that_leaves_does_not_break_the_others(self):
        first = asyncio.ensure_future(self.status())
        second = asyncio.ensure_future(self.status())
        await asyncio.sleep(0)
        first.cancel()
        self.assertTrue((await second)["locations"])

    async def test_the_status_does_not_block_the_capture_thread(self):
        release = asyncio.Event()
        loop = asyncio.get_running_loop()
        original = consumer.evaluate
        def slow(c, **kwargs):
            asyncio.run_coroutine_threadsafe(release.wait(), loop).result(5)
            return original(c, **kwargs)
        consumer.evaluate = slow
        self.addCleanup(setattr, consumer, "evaluate", original)
        pending = asyncio.ensure_future(self.status())
        await asyncio.sleep(0.05)
        await asyncio.wait_for(self.add(1, 1), 1)      # written while the status still reads
        release.set()
        await pending

    async def test_an_imported_only_history_is_walked_only_once(self):
        now = time.time_ns() // 1000
        await self.add(now - 5, now - 5, origin="imported")
        self.assertIsNone((await self.row())["last_strike_at"])
        self.assertIn(("last", self.loc), self.db.memo)


if __name__ == "__main__":
    unittest.main()


class ContractTests(StatusTests):
    FIELDS = {"location_id", "name", "monitoring", "recording", "coverage_state", "covered", "source_disrupted",
              "paused", "coverage", "source_state", "events_enabled", "last_strike_at", "last_strike_distance_m",
              "storm_session_active", "session_state", "capture_state", "state_since", "last_gap",
              "period_hours", "period_strikes", "period_has_gap", "own_alarm_window_open"}

    async def test_every_field_is_present_and_documented(self):
        from pathlib import Path
        answer = await self.status()
        self.assertEqual(set(answer), {"read_only", "contract", "generated_at", "locations"})
        self.assertEqual(set(answer["locations"][0]), self.FIELDS)
        document = (Path(__file__).parents[1] / "docs/MA_CONSUMER_SCHNITTSTELLE_V1.md").read_text()
        self.assertEqual([f for f in sorted(self.FIELDS) if f"`{f}`" not in document], [])

    async def test_capture_and_source_problems_are_never_reported_as_quiet(self):
        live = {"locations": {self.loc: "covered"}, "listening": True, "storage_failing": False}
        cases = [(live, "ready"), (dict(live, storage_failing=True), "failed"),
                 (dict(live, listening=False), "interrupted"),
                 (dict(live, locations={self.loc: "source_unavailable"}), "interrupted"),
                 (dict(live, locations={self.loc: "not_covered"}), "limited"), (None, "interrupted")]
        for capture, expected in cases:
            row = await self.db.async_execute(
                lambda c: consumer._one(c, self.loc, None, 24, time.time_ns() // 1000, capture), kind="read")
            self.assertEqual(row["capture_state"], expected)
            self.assertEqual(row["session_state"], "none")
