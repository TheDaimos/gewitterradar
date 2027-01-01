"""Export of own locations and the read-only import preview. Standard library only."""
import unittest

import test_ma_journal as base

uid, us, api_mod = base.uid, base.us, base.api_mod


class TransferTests(unittest.IsolatedAsyncioTestCase):
    asyncSetUp = base.JournalViewTests.asyncSetUp
    asyncTearDown = base.JournalViewTests.asyncTearDown
    add = base.JournalViewTests.add
    call = base.JournalViewTests.call

    async def tables(self):
        def dump(c):
            return list(c.iterdump())
        return await self.db.async_execute(dump, kind="read")

    async def test_export_pages_unchanged_raw_reports_of_own_locations_only(self):
        manifest = await self.call("export_manifest", {"location_ids": [self.loc]})
        self.assertEqual((manifest["format"], manifest["format_version"]), ("gewitterradar-ma-export", 1))
        entry = manifest["locations"][0]
        self.assertEqual((entry["name"], entry["report_count"]), ("Test", 4))
        self.assertNotIn("alice", str(manifest))
        self.assertNotIn("'one'", str(manifest))
        found = await self.call("export_events", {"location_id": self.loc, "until": us(2028, 1, 1)})
        self.assertEqual((len(found["entries"]), found["next"]), (4, None))
        rest = await self.call("export_events", {"location_id": self.loc, "until": us(2028, 1, 1), "after": [
            found["entries"][1]["received_at"], found["entries"][1]["report_id"]]})
        self.assertEqual(rest["entries"], found["entries"][2:])
        for op, payload in (("export_manifest", {"location_ids": [self.loc]}),
                            ("export_events", {"location_id": self.loc, "until": 1})):
            with self.assertRaisesRegex(api_mod.ApiError, "not_found"):
                await self.call(op, payload, actor="bob", profile="two")

    async def test_preview_compares_by_coordinates_and_changes_nothing(self):
        before = await self.tables()
        place = {"record_radius_m": 10000, "alarm_radius_m": 10000}
        package = {"format": "gewitterradar-ma-export", "format_version": 1, "locations": [
            {"name": "Anderer Name", "lat": 26.00001, "lon": -66.0, **place},
            {"name": "Test", "lat": 26.001, "lon": -66.0, **place},
            {"name": "Test", "lat": 40.0, "lon": 5.0, **place},
            {"name": "", "lat": 400, "lon": 5.0, **place}]}
        result = await self.call("import_preview", package)
        self.assertEqual([e["state"] for e in result["locations"]], ["same_place", "nearby", "new", "invalid"])
        self.assertFalse(result["changes_made"])
        self.assertEqual(await self.tables(), before)
        # another profile learns nothing about places it is not linked to
        other = await self.call("import_preview", package, actor="bob", profile="two")
        self.assertEqual([e["state"] for e in other["locations"]], ["new", "new", "new", "invalid"])
        for bad in ({**package, "format_version": 2}, {"format": "x"}, {**package, "locations": []}):
            with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
                await self.call("import_preview", bad)



class ColumnSettingsTests(unittest.IsolatedAsyncioTestCase):
    asyncSetUp = base.JournalViewTests.asyncSetUp
    asyncTearDown = base.JournalViewTests.asyncTearDown
    add = base.JournalViewTests.add
    call = base.JournalViewTests.call

    async def test_a_column_profile_is_stored_for_the_own_link_only(self):
        current = (await self.call("preferences_get", {"location_id": self.loc}))["preferences"]
        value = '{"csv_export": {"mode": "custom", "columns": ["date", "time"]}}'
        await self.api.dispatch(actor_user_id="alice", is_admin=False, op="preferences_update", request={
            "profile_id": "one", "request_id": uid(), "expected_revision": current["revision"],
            "payload": {"link_id": current["link_id"], "display_settings_json": value}})
        after = (await self.call("preferences_get", {"location_id": self.loc}))["preferences"]
        self.assertEqual(after["display_settings_json"], value)
        with self.assertRaisesRegex(api_mod.ApiError, "not_found"):
            await self.call("preferences_get", {"location_id": self.loc}, actor="bob", profile="two")

if __name__ == "__main__":
    unittest.main()
