"""MA evaluations: periods, gaps, sessions, comparison, privacy. Standard library only."""
import importlib
import tempfile
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_ma_journal as base  # same database and API set-up

api_mod, uid, us = base.api_mod, base.uid, base.us
analysis = importlib.import_module("_majournal.monitored_areas.analysis")


class AnalysisTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.db = base.Database(root / "gewitterradar/monitored_areas/monitored_areas.sqlite3", config_root=root)
        await self.db.async_start()
        self.addAsyncCleanup(self.db.async_stop)
        self.api = api_mod.Api(self.db, base.Vault())
        self.loc = (await self.call("location_create", {"name": "Test", "lat": 26.0, "lon": -66.0},
                                    request_id=uid()))["location"]["location_id"]

    call = base.JournalViewTests.call

    async def strike(self, loc, moment, distance=2000.0, point=(26.0, -66.0)):
        def op(c):
            report = uid()
            c.execute(
                "INSERT INTO lightning_reports(report_id,location_id,source_key,replay_key,observed_at,received_at,"
                "time_quality,strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,"
                "alarm_radius_m,location_revision) VALUES(?,?,'blitzortung',?,?,?,'observed',?,?,26,-66,?,50000,50000,1)",
                (report, loc, uid(), moment, moment + 1_000_000, *point, distance))
        await self.db.async_execute(op, kind="write")

    async def sql(self, statement, values):
        await self.db.async_execute(lambda c: c.execute(statement, values) and None, kind="write")

    async def evaluate(self, **extra):
        payload = {"location_ids": [self.loc], "time_zone": "Europe/Berlin", **extra}
        return await self.call("analysis", payload)

    async def test_periods_follow_local_calendar(self):
        # 23:30 UTC on 31 December is already the new year in Berlin.
        await self.strike(self.loc, us(2026, 12, 31, 23, 30))
        await self.strike(self.loc, us(2026, 12, 31, 12, 0), 12000.0)
        for granularity, keys in (("day", ["2027-01-01", "2026-12-31"]), ("week", ["2026-W53"]),
                                  ("month", ["2027-01", "2026-12"]), ("year", ["2027", "2026"])):
            found = (await self.evaluate(granularity=granularity))["locations"][0]
            self.assertEqual([p["key"] for p in found["periods"]], keys, granularity)
        self.assertEqual(found["totals"]["counted"], 2)
        self.assertEqual(found["totals"]["min_distance_m"], 2000.0)
        self.assertEqual(sum(found["hours"]), 2)
        self.assertEqual([d["count"] for d in found["distances"]], [0, 1, 0, 1, 0, 0, 0])

    async def test_range_repeats_and_groups(self):
        moment = us(2026, 12, 5, 12)
        await self.strike(self.loc, moment)
        await self.strike(self.loc, moment)                       # redelivery
        await self.strike(self.loc, moment + 500_000)             # second strike
        await self.strike(self.loc, us(2026, 11, 1, 12))
        found = (await self.evaluate(from_day="2026-12-01", to_day="2026-12-31"))["locations"][0]
        self.assertEqual(found["totals"], {"reports": 3, "counted": 2, "repeats": 1, "double": 2,
                                           "multiple": 0, "min_distance_m": 2000.0})

    async def test_overlapping_gaps_are_counted_once_and_flag_the_period(self):
        await self.strike(self.loc, us(2026, 12, 5, 12))
        for a, b in ((us(2026, 12, 6, 10), us(2026, 12, 6, 12)), (us(2026, 12, 6, 11), us(2026, 12, 6, 13))):
            await self.sql("INSERT INTO source_gaps(gap_id,source_key,location_id,started_at,ended_at,cause) "
                           "VALUES(?,'blitzortung',?,?,?,'restart')", (uid(), self.loc, a, b))
        found = (await self.evaluate())["locations"][0]
        self.assertEqual(found["gaps"], {"count": 2, "total_us": 3 * 3600 * 1_000_000,
                                         "by_cause": {"restart": 2}})
        day = {p["key"]: p for p in found["periods"]}
        self.assertEqual(day["2026-12-06"]["coverage"], "gap")
        self.assertEqual(day["2026-12-06"]["counted"], 0)
        self.assertEqual(day["2026-12-05"]["coverage"], "partial")  # recording began during the day

    async def test_sessions_are_summed(self):
        start = us(2026, 12, 5, 12)
        await self.sql("INSERT INTO sessions(session_id,location_id,started_at,last_event_at,status,closed_at,"
                       "event_count) VALUES(?,?,?,?,'closed',?,4)", (uid(), self.loc, start,
                       start + 600_000_000, start + 1_500_000_000))
        sessions = (await self.evaluate())["locations"][0]["sessions"]
        self.assertEqual((sessions["total"], sessions["duration_us"], sessions["longest_us"]),
                         (1, 600_000_000, 600_000_000))

    async def test_only_own_locations_and_valid_input(self):
        for bad in ({"location_ids": []}, {"location_ids": [self.loc, self.loc]},
                    {"granularity": "hour"}, {"from_day": "2026-13-01"}, {"extra": 1},
                    {"from_day": "2026-12-02", "to_day": "2026-12-01"}):
            with self.assertRaises(api_mod.ApiError, msg=bad):
                await self.evaluate(**bad)
        with self.assertRaises(Exception):
            await self.call("analysis", {"location_ids": [self.loc], "time_zone": "UTC"},
                            actor="bob", profile="two")
        with self.assertRaises(Exception):
            await self.evaluate(location_ids=[self.loc, uid()])

    async def test_too_many_reports_are_refused(self):
        await self.strike(self.loc, us(2026, 12, 5, 12))
        await self.strike(self.loc, us(2026, 12, 5, 13))
        limit, analysis.MAX_REPORTS = analysis.MAX_REPORTS, 1
        self.addCleanup(setattr, analysis, "MAX_REPORTS", limit)
        with self.assertRaises(api_mod.ApiError) as failure:
            await self.evaluate()
        self.assertEqual(failure.exception.code, "range_too_large")


if __name__ == "__main__":
    unittest.main()
