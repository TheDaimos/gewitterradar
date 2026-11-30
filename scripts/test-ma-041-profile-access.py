"""Read-only target-profile inventory reuses the existing authenticated MA API."""
import importlib.util
from pathlib import Path
import unittest
from uuid import uuid4

spec = importlib.util.spec_from_file_location("ma022", Path(__file__).with_name("test-ma-022-profiles.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)


class ProfileAccess(base.Profiles):
    async def inventory(self, user="alice", profile=None, admin=False, query="", **extra):
        return await self.api.dispatch(actor_user_id="alice", is_admin=admin, op="profile_access_list",
            request={"profile_id": self.alice_profile, "payload": {
                "target_user_id": user, "target_profile_id": profile or getattr(self, user + "_profile"),
                "query": query, **extra}})

    async def test_owner_inventory_and_admin_target_are_distinct(self):
        location, _ = await self.create()
        bob = await self.call("location_create", {"name": "Bobs Ort", "lat": 1, "lon": 2},
                              actor="bob", request_id=str(uuid4()))
        own = await self.inventory()
        self.assertEqual([p["uid"] for p in own["places"]], [location])
        self.assertTrue(own["places"][0]["linked_to_profile"])
        with self.assertRaisesRegex(base.api_mod.ApiError, "forbidden"):
            await self.inventory("bob")
        target = await self.inventory("bob", admin=True)
        rows = {p["uid"]: p for p in target["places"]}
        self.assertFalse(rows[location]["linked_to_profile"])
        self.assertTrue(rows[bob["location"]["location_id"]]["linked_to_profile"])
        self.assertTrue(all(p["can_grant"] for p in rows.values()))

    async def test_unverified_target_and_browser_admin_claim_fail_closed(self):
        await self.create()
        with self.assertRaisesRegex(Exception, "profile_not_found"):
            await self.inventory("bob", self.carol_profile, admin=True)
        with self.assertRaisesRegex(base.api_mod.ApiError, "invalid_request"):
            await self.inventory(is_admin=True)

    async def test_read_has_no_receipt_or_rights_side_effects(self):
        location, _ = await self.create()
        async def counts():
            return await self.db.async_execute(lambda c: tuple(c.execute("SELECT count(*) FROM " + table).fetchone()[0]
                for table in ("profile_links", "profile_preferences", "request_receipts")), kind="read")
        before = await counts()
        filtered = await self.inventory(query="HAV")
        self.assertEqual(filtered["places"][0]["uid"], location)
        self.assertEqual((await self.inventory(query="%"))["places"], [])
        self.assertEqual(await counts(), before)

    async def test_pagination_and_literal_search_do_not_drop_locations(self):
        ids = sorted(str(uuid4()) for _ in range(1002))
        def seed(c):
            c.executemany("INSERT INTO locations(location_id,name,lat,lon,created_at,updated_at) VALUES(?,?,0,0,0,0)",
                          [(key, "Ähnliche Orte " + str(index)) for index, key in enumerate(ids)])
        await self.db.async_execute(seed, kind="write")
        first = await self.inventory(admin=True, query="ÄHNLICHE")
        second = await self.inventory(admin=True, query="ähnliche", cursor=first["next_cursor"])
        self.assertEqual(len(first["places"]), 1000)
        self.assertEqual(len(second["places"]), 2)
        self.assertIsNone(second["next_cursor"])
        self.assertEqual([p["uid"] for p in first["places"] + second["places"]], ids)
        with self.assertRaises(base.api_mod.ApiError):
            await self.inventory(admin=True, cursor="invalid")


if __name__ == "__main__":
    unittest.main()
