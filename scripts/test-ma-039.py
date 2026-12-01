"""MA-039 real SQLite ACL-copy transactions and integration-based discovery."""
import importlib.util
import sys
import types
import unittest
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("ma022", ROOT / "scripts/test-ma-022-profiles.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
catalog_spec = importlib.util.spec_from_file_location("catalog", ROOT / "custom_components/gewitterradar/tracker_catalog.py")
catalog = importlib.util.module_from_spec(catalog_spec)
catalog_spec.loader.exec_module(catalog)


class Copy(base.Profiles):
    async def setup_copy(self):
        await self.verified_source()
        self.location, _ = await self.create()
        self.data = dict(source_user_id="alice", source_profile_id=self.alice_profile,
                         target_user_id="bob", target_profile_id=self.bob_profile, mode="append")
        async def guard(identities, action):
            for user, profile in identities:
                if not await self.vault.async_profile_belongs_to(user, profile):
                    raise base.api_mod.ApiError("profile_not_found")
            return await action()
        self.vault.async_profile_transaction = guard

    async def copy(self, commit=False, admin=True, request_id=None, **patch):
        data = {**self.data, **patch}
        req = {"profile_id": self.alice_profile, "payload": data}
        if commit:
            req["request_id"] = request_id or str(uuid4())
        return await self.api.dispatch(actor_user_id="alice", is_admin=admin,
                                       op="profile_copy_commit" if commit else "profile_copy_preview", request=req)

    async def test_append_preview_commit_and_retry(self):
        await self.setup_copy()
        preview = await self.copy()
        self.assertEqual([r["name"] for r in preview["add"]], ["Havanna"])
        self.assertEqual(preview["add"][0]["location_id"], self.location)
        self.assertEqual(preview["expected_target_ids"], [self.location])
        self.assertEqual(preview["expires_in_seconds"], 120)
        nonce, rid = preview["nonce"], str(uuid4())
        result = await self.copy(True, nonce=nonce, explicit_final=False, request_id=rid)
        self.assertEqual(result["added"], 1)
        self.assertEqual(result["target_location_ids"], [self.location])
        self.assertEqual(result, await self.copy(True, nonce=nonce, explicit_final=False, request_id=rid))
        self.assertEqual((await self.call("preferences_get", {"location_id": self.location}, actor="bob"))["preferences"]["push_enabled"], 0)
        self.assertEqual((await self.copy())["add"], [])
        with self.assertRaisesRegex(base.api_mod.ApiError, "forbidden"):
            await self.copy(True, admin=False, nonce=nonce, explicit_final=False, request_id=rid)

    async def test_invalid_identity_mode_and_authorization(self):
        await self.setup_copy()
        for patch, code in [({"admin": False}, "forbidden"),
                            ({"target_user_id": "alice", "target_profile_id": self.alice_profile}, "target_is_source"),
                            ({"target_profile_id": self.carol_profile}, "profile_not_found"),
                            ({"mode": "admin"}, "invalid_request")]:
            with self.assertRaisesRegex(Exception, code):
                await self.copy(**patch)

    async def test_stale_preview_and_replace_confirmation(self):
        await self.setup_copy()
        preview = await self.copy()
        await self.create()
        with self.assertRaisesRegex(base.api_mod.ApiError, "copy_preview_stale"):
            await self.copy(True, nonce=preview["nonce"], explicit_final=False)
        preview = await self.copy(mode="replace")
        with self.assertRaisesRegex(base.api_mod.ApiError, "confirmation_required"):
            await self.copy(True, mode="replace", nonce=preview["nonce"], explicit_final=False)
        result = await self.copy(True, mode="replace", nonce=preview["nonce"], explicit_final=True)
        self.assertEqual(result["added"], 2)

    async def test_expired_preview_and_missing_vault_transaction_guard(self):
        await self.setup_copy()
        preview = await self.copy()
        nonce = preview["nonce"]
        proof = self.api._profile_copy.pending[nonce]
        self.api._profile_copy.pending[nonce] = proof[:-1] + (0,)
        with self.assertRaisesRegex(base.api_mod.ApiError, "copy_preview_stale"):
            await self.copy(True, nonce=nonce, explicit_final=False)
        preview = await self.copy()
        self.vault.async_profile_transaction = None
        with self.assertRaisesRegex(base.api_mod.ApiError, "profile_not_found"):
            await self.copy(True, nonce=preview["nonce"], explicit_final=False)

    async def test_replace_protects_last_link_and_other_profiles(self):
        await self.setup_copy()
        other = await self.call("location_create", {"name": "Bob", "lat": 0, "lon": 0}, actor="bob", request_id=str(uuid4()))
        preview = await self.copy(mode="replace")
        self.assertEqual([r["name"] for r in preview["blocked"]], ["Bob"])
        self.assertEqual(preview["blocked"][0]["location_id"], other["location"]["location_id"])
        with self.assertRaisesRegex(base.api_mod.ApiError, "last_link_confirmation_required"):
            await self.copy(True, mode="replace", nonce=preview["nonce"], explicit_final=True)
        await self.call("links_share", {"location_id": other["location"]["location_id"], "target_user_id": "carol", "target_profile_id": self.carol_profile}, actor="bob", revision=1, request_id=str(uuid4()))
        preview = await self.copy(mode="replace")
        result = await self.copy(True, mode="replace", nonce=preview["nonce"], explicit_final=True)
        self.assertEqual((result["added"], result["removed"]), (1, 1))
        self.assertEqual((await self.call("links_list", {"location_id": other["location"]["location_id"]}, actor="carol"))["shared_link_count"], 1)

    async def test_failed_commit_rolls_back_every_link(self):
        await self.setup_copy()
        await self.create()
        preview = await self.copy()
        def trigger(c):
            c.execute("CREATE TRIGGER fail_copy BEFORE INSERT ON profile_links WHEN NEW.ha_user_id='bob' AND (SELECT count(*) FROM profile_links WHERE ha_user_id='bob')>0 BEGIN SELECT RAISE(ABORT,'test rollback'); END")
        await self.api._repo._write(trigger)
        with self.assertRaises(Exception):
            await self.copy(True, nonce=preview["nonce"], explicit_final=False)
        count = await self.db.async_execute(lambda c: c.execute("SELECT count(*) FROM profile_links WHERE ha_user_id='bob'").fetchone()[0], kind="read")
        self.assertEqual(count, 0)


class Catalog(unittest.TestCase):
    def test_real_entries_duplicate_refs_and_missing_entities(self):
        N = types.SimpleNamespace
        entries = [N(entry_id="a", domain="blitzortung", title="Zuhause", data={"location_entity": "device_tracker.phone"}),
                   N(entry_id="b", domain="blitzortung", title="Zuhause", data={"location_entity": "device_tracker.phone"}),
                   N(entry_id="c", domain="blitzortung", title="GPS", data={"latitude": 0, "longitude": 0}),
                   N(entry_id="gr", domain="gewitterradar", title="GR", data={})]
        registry = [N(entity_id="device_tracker.blitzortung_fake", config_entry_id="gr", name="Zuhause", device_id=None),
                    N(entity_id="device_tracker.phone", config_entry_id=None, name="Telefon", device_id="device")]
        result = catalog.tracker_catalog(entries, registry, {})
        self.assertEqual(len(result["locations"]), 3)
        self.assertEqual(len(result["candidates"]), 2)
        by_id = {r["entityId"]: r for r in result["candidates"]}
        self.assertEqual(by_id["device_tracker.phone"]["sourceEntryIds"], ["a", "b"])
        self.assertFalse(by_id["device_tracker.phone"]["available"])
        self.assertEqual(by_id["device_tracker.blitzortung_fake"]["category"], "gewitterradar")
        entries[0].data["location_entity"] = "person.chris"
        updated = catalog.tracker_catalog(entries, registry, {})
        self.assertTrue(any(r["entityId"] == "person.chris" and r["category"] == "blitzortung" for r in updated["candidates"]))


if __name__ == "__main__":
    unittest.main()
