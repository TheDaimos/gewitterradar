"""MA journal views: days, pages, filters, privacy. Standard library only."""
import asyncio
import importlib
from pathlib import Path
import sys
import tempfile
import types
import unittest
from datetime import datetime, timezone
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
pkg = types.ModuleType("_majournal")
pkg.__path__ = [str(ROOT / "custom_components/gewitterradar")]
sys.modules[pkg.__name__] = pkg
Database = importlib.import_module("_majournal.monitored_areas.storage.database").Database
api_mod = importlib.import_module("_majournal.monitored_areas.api")


def uid():
    return str(uuid4())


def us(*parts):
    return int(datetime(*parts, tzinfo=timezone.utc).timestamp() * 1_000_000)


class Vault:
    async def async_profile_belongs_to(self, user, profile):
        return (user, profile) in {("alice", "one"), ("bob", "two")}


class JournalViewTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name)
        self.db = Database(base / "gewitterradar/monitored_areas/monitored_areas.sqlite3", config_root=base)
        await self.db.async_start()
        self.api = api_mod.Api(self.db, Vault())
        self.loc = (await self.call("location_create", {"name": "Test", "lat": 26.0, "lon": -66.0},
                                    request_id=uid()))["location"]["location_id"]
        # 23:30 UTC is already the next day in Berlin.
        for moment, distance, repeat in ((us(2026, 12, 31, 12), 900, False), (us(2026, 12, 31, 23, 30), 4000, False),
                                         (us(2027, 1, 1, 10), 2000, False), (us(2027, 1, 1, 10, 0, 0, 1), 2000, True)):
            await self.add(moment, distance, repeat)

    async def asyncTearDown(self):
        await self.db.async_stop()

    async def add(self, moment, distance, repeat, *, received=None, point=(26.1, -66.1)):
        provenance = '{"repeat_status":"same_normalized_event"}' if repeat else "{}"

        def write(c):
            c.execute("""INSERT INTO lightning_reports(report_id,location_id,source_key,observed_at,received_at,
                time_quality,strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,
                alarm_radius_m,location_revision,provenance_json)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                      (uid(), self.loc, "blitzortung", moment, received or moment, "observed", *point, 26.0, -66.0,
                       distance, 50000, 50000, 1, provenance))
        await self.api._repo._write(write)

    async def call(self, op, payload, *, actor="alice", profile="one", request_id=None):
        request = {"profile_id": profile, "payload": payload}
        if request_id:
            request["request_id"] = request_id
        return await self.api.dispatch(actor_user_id=actor, is_admin=False, op=op, request=request)

    async def days(self, **extra):
        return await self.call("journal_days", {"location_id": self.loc, "time_zone": "Europe/Berlin", **extra})

    async def page(self, day, until, **extra):
        return await self.call("journal_page", {"location_id": self.loc, "start": day["start"],
                                                "end": day["end"], "until": until, **extra})

    async def test_local_days_and_filters(self):
        result = await self.days()
        self.assertEqual([(d["day"], d["count"], d["repeats"], d["min_distance_m"]) for d in result["days"]],
                         [("2027-01-01", 3, 1, 2000), ("2026-12-31", 1, 0, 900)])
        self.assertEqual(result["location"]["name"], "Test")
        self.assertEqual((await self.days(hide_repeats=True))["days"][0]["count"], 2)
        self.assertEqual([d["day"] for d in (await self.days(max_distance_m=1000))["days"]], ["2026-12-31"])

    async def test_paging_sorting_and_snapshot(self):
        result = await self.days()
        day, until = result["days"][0], result["until"]
        await self.add(us(2027, 1, 1, 11), 10, False)  # after the snapshot
        first = await self.page(day, until, limit=2, sort="distance_desc")
        self.assertEqual((first["total"], [e["distance_m"] for e in first["entries"]]), (3, [4000, 2000]))
        rest = await self.page(day, until, limit=2, offset=2, sort="distance_desc")
        self.assertEqual(len(rest["entries"]), 1)
        self.assertEqual(sum(e["repeat"] for e in first["entries"] + rest["entries"]), 1)

    async def test_private_and_strict(self):
        for op, payload in (("journal_days", {"location_id": self.loc, "time_zone": "Europe/Berlin"}),
                            ("journal_page", {"location_id": self.loc, "start": 0, "end": 1, "until": 1})):
            with self.assertRaisesRegex(api_mod.ApiError, "not_found"):
                await self.call(op, payload, actor="bob", profile="two")
        for bad in ({"time_zone": "Mars/Base"}, {"time_zone": "Europe/Berlin", "x": 1}):
            with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
                await self.call("journal_days", {"location_id": self.loc, **bad})
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
            await self.page({"start": 0, "end": 1}, 1, sort="distance_m; DROP TABLE locations")

    async def entries(self, result, **extra):
        found = []
        for day in result["days"]:
            found += (await self.page(day, result["until"], limit=500, **extra))["entries"]
        return found

    async def test_status_is_derived_without_changing_rows(self):
        base = us(2027, 1, 2, 12)
        await self.add(base, 100, False, point=(27.0, -66.0))
        await self.add(base, 100, False, received=base + 250_000_000, point=(27.0, -66.0))  # redelivery
        for offset, point in ((60, (27.5, -66.0)), (60.4, (27.505, -66.0))):               # two strikes
            await self.add(base + int(offset * 1e6), 200, False, point=point)
        for offset in (120, 120.1, 120.2):                                                # three strikes
            await self.add(base + int(offset * 1e6), 300, False, point=(28.0, -66.0))
        await self.add(base + 120_300_000, 400, False, point=(28.5, -66.0))                # far away

        def stored(c):
            return c.execute("SELECT count(*) FROM lightning_reports "
                             "WHERE provenance_json LIKE '%same_normalized%'").fetchone()[0]
        before = await self.db.async_execute(stored, kind="read")
        result = await self.days()
        day = result["days"][0]
        self.assertEqual((day["day"], day["count"], day["repeats"]), ("2027-01-02", 8, 1))
        found = (await self.page(day, result["until"], limit=500, sort="time_asc"))["entries"]
        self.assertEqual([e["status"] for e in found],
                         ["counted", "repeat", "double", "double", "multiple", "multiple", "multiple", "counted"])
        self.assertEqual(await self.db.async_execute(stored, kind="read"), before)

    async def test_frequent_strike_places(self):
        for day in (2, 3, 4):                                  # three separate occasions
            await self.add(us(2027, 1, day, 12), 500, False, point=(27.0, -66.0))
            await self.add(us(2027, 1, day, 12, 0, 0, 200_000), 500, False, point=(27.001, -66.0))
        for fraction in (0, 100_000, 200_000):                 # one flash, three strikes
            await self.add(us(2027, 1, 5, 12, 0, 0, fraction), 600, False, point=(28.0, -66.0))
        result = await self.days(hotspot_min=3, hotspot_radius_m=1000)
        # the three separate strikes from setUp form a second place; the single flash does not
        self.assertEqual(result["hotspot_total"], 2)
        spot = result["hotspots"][0]
        self.assertEqual((spot["hits"], spot["strikes"], spot["days"]), (3, 6, 3))
        self.assertAlmostEqual(spot["lat"], 27.0005, places=4)
        self.assertEqual(len(await self.entries(result, hotspot_min=3, hotspot_radius_m=1000)), 9)
        self.assertEqual((await self.days(hotspot_min=4))["days"], [])
        for bad in ({"hotspot_min": 1}, {"hotspot_radius_m": 500}, {"hotspot_min": 3, "hotspot_radius_m": 9}):
            with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
                await self.days(**bad)


if __name__ == "__main__":
    unittest.main()


class JournalScaleTests(JournalViewTests):
    async def test_days_come_in_bounded_pages_with_a_stable_snapshot(self):
        for day in range(2, 12):
            await self.add(us(2027, 1, day, 12), 500, False)
        first = await self.days(limit=5)
        self.assertEqual([d["day"] for d in first["days"]],
                         [f"2027-01-{n:02d}" for n in (11, 10, 9, 8, 7)])
        await self.add(us(2027, 1, 3, 13), 500, False, received=us(2027, 2, 1))  # after the snapshot
        rest = await self.days(limit=90, until=first["until"], before=first["next"])
        self.assertIsNone(rest["next"])
        self.assertEqual(sum(d["count"] for d in first["days"] + rest["days"]), 14)

    async def test_a_late_redelivery_stays_a_repeat_without_loading_the_history(self):
        moment = us(2027, 1, 20, 12)
        await self.add(moment, 100, False)
        await self.add(moment, 100, False, received=moment + 20 * 3600 * 1_000_000)
        day = (await self.days())["days"][0]
        self.assertEqual((day["count"], day["repeats"]), (2, 1))

    async def test_windows_are_limited(self):
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
            await self.page({"start": 0, "end": us(2027, 1, 1)}, 1)
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
            await self.days(limit=1000)

    async def test_stopping_waits_for_a_running_read(self):
        gate, seen = __import__("threading").Event(), []

        def slow(c):
            gate.wait(5)
            seen.append(c.execute("SELECT count(*) FROM lightning_reports").fetchone()[0])

        reading = asyncio.ensure_future(self.db.async_read(slow))
        await asyncio.sleep(0.05)
        await self.add(us(2027, 1, 30), 1, False)  # writing is not blocked by the reader
        stopping = asyncio.ensure_future(self.db.async_stop())
        await asyncio.sleep(0.05)
        self.assertFalse(stopping.done())
        gate.set()
        await stopping
        await reading
        self.assertEqual(len(seen), 1)
