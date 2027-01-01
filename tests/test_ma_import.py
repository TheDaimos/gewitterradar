"""Writing import stage 1: new places only, atomic, backup first, imported history is inert."""
import unittest

import test_ma_analysis as base
import test_ma_maintenance as maint

uid, us, api_mod = base.uid, base.us, base.api_mod

PLACE = {"record_radius_m": 80000, "alarm_radius_m": 80000, "monitor_enabled": 1, "record_enabled": 1,
         "own_settings": {"push_enabled": 1, "closure_enabled": 1, "quiet_minutes": 20}, "own_notify_target_count": 2,
         "tracker": {"display_name": "x", "entity_id": "device_tracker.x"}, "entities_enabled": 1, "events_enabled": 1}


def package(*places):
    return {"format": "gewitterradar-ma-export", "format_version": 1,
            "locations": [{**PLACE, **p} for p in places]}


def report(number, **extra):
    at = us(2026, 6, 1) + number
    return {"report_id": f"r{number}", "source_key": "ha.geo_location", "observed_at": at, "received_at": at,
            "time_quality": "observed", "strike_lat": 40.0, "strike_lon": 5.0, "location_lat": 40.0,
            "location_lon": 5.0, "distance_m": 100, "record_radius_m": 80000, "alarm_radius_m": 80000,
            "provenance_json": "{}", **extra}


class ImportTests(unittest.IsolatedAsyncioTestCase):
    asyncSetUp = maint.MaintenanceTests.asyncSetUp
    asyncTearDown = maint.MaintenanceTests.asyncTearDown
    call = base.AnalysisTests.call
    strike = base.AnalysisTests.strike

    async def run_op(self, op, payload, *, request_id=None, admin=True, actor="alice", profile="one"):
        return await self.api.dispatch(actor_user_id=actor, is_admin=admin, op=op, request={
            "profile_id": profile, "request_id": request_id or uid(), "payload": payload})

    async def rows(self, sql, *args):
        return await self.db.async_execute(lambda c: c.execute(sql, args).fetchall(), kind="read")

    async def backups(self):
        return len((await self.api.dispatch(actor_user_id="alice", is_admin=True, op="backup_list",
                                            request={"profile_id": "one", "payload": {}}))["backups"])

    async def test_new_places_start_switched_off_and_existing_ones_stay(self):
        old = await self.rows("SELECT * FROM locations")
        data = package(
            {"name": "Vorhanden", "lat": 26.0, "lon": -66.0},
            {"name": "Neu", "lat": 40.0, "lon": 5.0,
             "gaps": [{"started_at": 10, "ended_at": 20, "cause": "source_unavailable"},
                      {"started_at": 30, "ended_at": None, "cause": "paused"}]})
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):   # existing place cannot be taken
            await self.run_op("import_commit", {"package": data, "take": [0, 1]})
        self.assertEqual((await self.rows("SELECT * FROM locations"), await self.backups()), (old, 0))
        with self.assertRaisesRegex(api_mod.ApiError, "forbidden"):
            await self.run_op("import_commit", {"package": data, "take": [1]}, admin=False)
        request = uid()
        made = await self.run_op("import_commit", {"package": data, "take": [1]}, request_id=request)
        again = await self.run_op("import_commit", {"package": data, "take": [1]}, request_id=request)
        self.assertEqual((made, await self.backups()), (again, 1))
        [entry] = made["created"]
        location = entry["location_id"]
        self.assertEqual(await self.rows(
            "SELECT monitor_enabled,paused,entities_enabled,events_enabled,record_enabled,record_radius_m "
            "FROM locations WHERE location_id=?", location), [(0, 0, 0, 0, 1, 80000)])
        self.assertEqual(await self.rows(
            "SELECT push_enabled,closure_enabled,quiet_minutes FROM profile_preferences p JOIN profile_links l "
            "USING(link_id) WHERE l.location_id=?", location), [(0, 1, 20)])
        self.assertEqual(await self.rows("SELECT count(*) FROM notification_targets"), [(0,)])
        self.assertEqual(await self.rows("SELECT started_at,ended_at,cause FROM source_gaps WHERE location_id=?",
                                         location), [(10, 20, "source_unavailable")])
        self.assertEqual([r for r in await self.rows("SELECT * FROM locations") if r[0] != location], old)

        batch = {"import_request_id": request, "location_id": location, "reports": [report(1), report(2)]}
        self.assertEqual((await self.run_op("import_events", batch))["added"], 2)
        self.assertEqual((await self.run_op("import_events", batch))["added"], 0)    # repeated batch adds nothing
        self.assertEqual(await self.rows("SELECT DISTINCT origin,replay_key FROM lightning_reports WHERE "
                                         "location_id=?", location), [("imported", None)])
        self.assertEqual(await self.rows("SELECT count(*) FROM sessions WHERE location_id=?", location), [(0,)])
        status = (await self.run_op("consumer_status", {}))["locations"]
        [row] = [r for r in status if r["location_id"] == location]
        self.assertIsNone(row["last_strike_at"])
        # never into an existing history, never for another user, no partial batch
        with self.assertRaisesRegex(api_mod.ApiError, "not_found"):
            await self.run_op("import_events", {**batch, "location_id": self.loc})
        with self.assertRaisesRegex(api_mod.ApiError, "not_found"):
            await self.run_op("import_events", batch, actor="bob", profile="two")
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
            await self.run_op("import_events", {**batch, "reports": [report(3), report(4, distance_m=-1)]})
        self.assertEqual(await self.rows("SELECT count(*) FROM lightning_reports WHERE location_id=?",
                                         location), [(2,)])

    async def test_a_place_with_gaps_but_no_reports_can_still_be_deleted(self):
        data = package({"name": "Neu", "lat": 40.0, "lon": 5.0,
                        "gaps": [{"started_at": 10, "ended_at": 20, "cause": "source_unavailable"}]})
        [entry] = (await self.run_op("import_commit", {"package": data, "take": [0]}))["created"]
        location = entry["location_id"]
        [(link, revision)] = await self.rows(
            "SELECT l.link_id,p.revision FROM profile_links l JOIN locations p USING(location_id) "
            "WHERE location_id=?", location)
        proof = await self.run_op("links_remove_preview", {"location_id": location, "link_id": link})
        gone = await self.api.dispatch(actor_user_id="alice", is_admin=True, op="links_remove", request={
            "profile_id": "one", "request_id": uid(), "expected_revision": revision,
            "payload": {"location_id": location, "link_id": link, "explicit_final": True,
                        "confirmation_nonce": proof["nonce"]}})
        self.assertTrue(gone["location_deleted"])
        self.assertEqual(await self.rows("SELECT count(*) FROM source_gaps WHERE location_id=?", location), [(0,)])

    async def test_a_history_stays_marked_incomplete_until_everything_arrived(self):
        data = package({"name": "Neu", "lat": 40.0, "lon": 5.0, "incoming": [2, 100, 200]})
        request = uid()
        [entry] = (await self.run_op("import_commit", {"package": data, "take": [0]},
                                     request_id=request))["created"]
        location = entry["location_id"]
        mark = "SELECT cause,started_at,ended_at FROM source_gaps WHERE location_id=?"
        self.assertEqual(await self.rows(mark, location), [("import_incomplete", 100, 200)])
        batch = {"import_request_id": request, "location_id": location}
        await self.run_op("import_events", {**batch, "reports": [report(1)]})
        self.assertEqual(len(await self.rows(mark, location)), 1)        # a closed browser stops here
        await self.run_op("import_events", {**batch, "reports": [report(2)]})
        self.assertEqual(await self.rows(mark, location), [])

    async def test_an_interrupted_import_is_offered_again_and_completed_without_doubles(self):
        two = [report(1), report(2)]
        data = package({"name": "Neu", "lat": 40.0, "lon": 5.0,
                        "incoming": [2, two[0]["received_at"], two[1]["received_at"]]})
        request = uid()
        [entry] = (await self.run_op("import_commit", {"package": data, "take": [0]},
                                     request_id=request))["created"]
        batch = {"import_request_id": request, "location_id": entry["location_id"]}
        await self.run_op("import_events", {**batch, "reports": two[:1]})      # connection lost here
        probe = package({"name": "Neu", "lat": 40.0, "lon": 5.0})
        [found] = (await self.run_op("import_preview", probe))["locations"]
        self.assertEqual(found["resume"], {"location_id": entry["location_id"], "import_request_id": request,
                                           "expected": 2, "first": two[0]["received_at"],
                                           "last": two[1]["received_at"]})
        self.assertEqual((await self.run_op("import_events", {**batch, "reports": two}))["added"], 1)
        [found] = (await self.run_op("import_preview", probe))["locations"]
        self.assertNotIn("resume", found)
        summary = (await self.run_op("export_manifest", {"location_ids": [entry["location_id"]]}))
        summary = summary["locations"][0]["summary"]
        self.assertEqual((summary["counted"], summary["repeats"], summary["imported"],
                          summary["incomplete_import"]), (2, 0, 2, False))

    async def test_an_administrator_is_told_about_the_same_spot_in_another_profile_without_names(self):
        probe = package({"name": "Egal", "lat": 26.0, "lon": -66.0})
        seen = (await self.run_op("import_preview", probe, actor="bob", profile="two"))["locations"][0]
        self.assertEqual((seen["state"], seen["elsewhere"], seen["match_name"]), ("new", True, None))
        plain = (await self.run_op("import_preview", probe, actor="bob", profile="two", admin=False))
        self.assertNotIn("elsewhere", plain["locations"][0])

    async def test_impossible_times_and_counts_are_refused(self):
        for incoming in ([1, 200, 100], [1, 0, 2**61], [-1, 0, 0], "x"):
            with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
                await self.run_op("import_commit", {"package": package(
                    {"name": "Neu", "lat": 40.0, "lon": 5.0, "incoming": incoming}), "take": [0]})
        request = uid()
        [entry] = (await self.run_op("import_commit", {"package": package(
            {"name": "Neu", "lat": 40.0, "lon": 5.0}), "take": [0]}, request_id=request))["created"]
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
            await self.run_op("import_events", {"import_request_id": request, "location_id": entry["location_id"],
                                                "reports": [report(1, received_at=2**61)]})

    async def test_without_backup_nothing_is_written(self):
        async def broken(automatic=False):
            raise api_mod.maintenance.MaintenanceError("insufficient_space")
        self.api.maintenance._create = broken
        before = await self.rows("SELECT count(*) FROM locations")
        with self.assertRaisesRegex(api_mod.ApiError, "backup_failed"):
            await self.run_op("import_commit", {"package": package({"name": "Neu", "lat": 40.0, "lon": 5.0}),
                                                "take": [0]})
        self.assertEqual(await self.rows("SELECT count(*) FROM locations"), before)


if __name__ == "__main__":
    unittest.main()
