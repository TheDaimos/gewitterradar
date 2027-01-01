"""MA consumer status contract v1. Standard library only."""
import importlib
import time
import unittest

import test_ma_analysis as base

api_mod, uid = base.api_mod, base.uid
NOW = time.time_ns() // 1000


class Running:
    def __init__(self, loc, state="covered", listening=True, failing=False):
        self.locations, self.listening, self.storage_failing = {loc: state}, listening, failing


class ConsumerTests(unittest.IsolatedAsyncioTestCase):
    asyncSetUp = base.AnalysisTests.asyncSetUp
    call = base.AnalysisTests.call
    strike = base.AnalysisTests.strike
    sql = base.AnalysisTests.sql

    async def status(self, **payload):
        return (await self.call("consumer_status", payload))["locations"]

    async def monitoring(self, **values):
        for column, value in values.items():
            await self.sql(f"UPDATE locations SET {column}=? WHERE location_id=?", (value, self.loc))

    async def test_unknown_is_never_reported_as_quiet_and_fine(self):
        await self.monitoring(monitor_enabled=1, paused=0, record_enabled=1)
        found = (await self.status())[0]
        self.assertEqual((found["monitoring"], found["covered"], found["source_disrupted"]), ("on", False, True))
        self.assertIsNone(found["last_strike_at"])
        self.api.capture = Running(self.loc)
        found = (await self.status())[0]
        self.assertEqual((found["covered"], found["source_disrupted"], found["period_strikes"]), (True, False, 0))
        self.api.capture = Running(self.loc, "source_unavailable")
        self.assertTrue((await self.status())[0]["source_disrupted"])
        self.api.capture = Running(self.loc, failing=True)
        self.assertTrue((await self.status())[0]["source_disrupted"])

    async def test_alarm_window_is_unknown_before_capture_and_known_after(self):
        self.assertIsNone((await self.status())[0]["own_alarm_window_open"])
        store = importlib.import_module("_majournal.monitored_areas.event_store")
        await store.EventStore(self.api._repo).ensure_capture_schema()
        self.assertFalse((await self.status())[0]["own_alarm_window_open"])

    async def test_entities_are_off_by_default_and_admin_only(self):
        with self.assertRaises(api_mod.ApiError):
            await self.call("entities_get", {"location_id": self.loc})

        async def admin(op, payload, **extra):
            return await self.api.dispatch(actor_user_id="alice", is_admin=True, op=op,
                                           request={"profile_id": "one", "payload": payload, **extra})

        state = await admin("entities_get", {"location_id": self.loc})
        self.assertFalse(state["enabled"])
        changed = await admin("entities_set", {"location_id": self.loc, "enabled": True},
                              request_id=uid(), expected_revision=state["revision"])
        self.assertEqual((changed["enabled"], changed["revision"]), (True, state["revision"] + 1))

    async def test_strikes_sessions_and_gaps_in_period(self):
        await self.monitoring(monitor_enabled=1, paused=0, record_enabled=1)
        hour = 3600 * 1_000_000
        await self.strike(self.loc, NOW - 30 * hour, 9000.0)
        await self.strike(self.loc, NOW - hour, 3000.0)
        await self.strike(self.loc, NOW - hour, 3000.0)  # redelivery
        await self.sql("INSERT INTO sessions(session_id,location_id,started_at,last_event_at,status,event_count) "
                       "VALUES(?,?,?,?,'open',1)", (uid(), self.loc, NOW - hour, NOW - hour))
        await self.sql("INSERT INTO source_gaps(gap_id,source_key,location_id,started_at,ended_at,cause) "
                       "VALUES(?,'blitzortung',?,?,?,'restart')", (uid(), self.loc, NOW - 40 * hour, NOW - 39 * hour))
        found = (await self.status())[0]
        self.assertEqual((found["period_strikes"], found["last_strike_distance_m"], found["storm_session_active"],
                          found["period_has_gap"]), (1, 3000.0, True, False))
        found = (await self.status(hours=48))[0]
        self.assertEqual((found["period_strikes"], found["period_has_gap"]), (2, True))

    async def test_paused_without_recording_and_other_profiles(self):
        await self.monitoring(monitor_enabled=1, paused=1, record_enabled=0)
        found = (await self.status())[0]
        self.assertEqual((found["monitoring"], found["covered"], found["source_disrupted"], found["period_strikes"]),
                         ("paused", None, None, None))
        other = await self.call("consumer_status", {}, actor="bob", profile="two")
        self.assertEqual(other["locations"], [])
        for bad in ({"hours": 0}, {"hours": 721}, {"hours": "24"}, {"location_id": self.loc}):
            with self.assertRaises(api_mod.ApiError, msg=bad):
                await self.status(**bad)


if __name__ == "__main__":
    unittest.main()
