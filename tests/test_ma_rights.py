"""Negative sweep: somebody without a link to a location can neither read nor change it."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_ma_analysis as base

uid, us, api_mod = base.uid, base.us, base.api_mod
SECRET = "Geheimort"


class RightsTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await base.AnalysisTests.asyncSetUp(self)
        made = await self.call("location_create", {"name": SECRET, "lat": 12.3456, "lon": -45.6789}, request_id=uid())
        self.secret = made["location"]["location_id"]
        await self.strike(self.secret, us(2026, 6, 1), point=(12.3456, -45.6789))
        self.link = (await self.db.async_execute(
            lambda c: c.execute("SELECT link_id FROM profile_links WHERE location_id=?", (self.secret,)).fetchone(),
            kind="read"))[0]

    call = base.AnalysisTests.call
    strike = base.AnalysisTests.strike

    async def dump(self):
        def op(c):
            return {t: c.execute(f"SELECT * FROM {t} ORDER BY rowid").fetchall()
                    for (t,) in c.execute("SELECT name FROM sqlite_master WHERE type='table' "
                                          "AND name NOT LIKE 'sqlite_%' AND name!='request_receipts'").fetchall()}
        return await self.db.async_execute(op, kind="read")

    async def attempt(self, op, payload, *, admin=False, revision=None):
        request = {"profile_id": "two", "request_id": uid(), "payload": payload}
        if revision is not None:
            request["expected_revision"] = revision
        try:
            return await self.api.dispatch(actor_user_id="bob", is_admin=admin, op=op, request=request)
        except api_mod.ApiError as exc:
            return {"error": str(exc)}

    async def test_a_stranger_reads_and_changes_nothing(self):
        loc, link = self.secret, self.link
        before = await self.dump()
        one = {"location_id": loc}
        pair = {"location_id": loc, "link_id": link}
        cases = [
            ("locations_list", {}), ("places_list", {"query": SECRET}), ("location_get", one),
            ("journal_list", one), ("journal_days", {**one, "time_zone": "UTC"}),
            ("journal_page", {**one, "time_zone": "UTC", "day": "2026-06-01"}),
            ("analysis", {"location_ids": [loc], "time_zone": "UTC"}), ("consumer_status", {}),
            ("consumer_status", one), ("export_manifest", {"location_ids": [loc]}),
            ("export_events", {**one, "until": us(2027, 1, 1)}), ("links_list", one), ("preferences_get", pair),
            ("notification_settings_get", pair), ("admin_places_list", {}), ("entities_get", one),
            ("events_get", one), ("links_remove_preview", pair), ("history_reset_preview", one),
            ("location_update", {**one, "name": "x"}), ("monitoring_update", {**one, "paused": True}),
            ("location_archive", one), ("location_restore", one),
            ("links_share", {**pair, "target_user_id": "bob", "target_profile_id": "two"}),
            ("links_transfer", {**pair, "target_user_id": "bob", "target_profile_id": "two"}),
            ("links_remove", pair), ("admin_grant", {**one, "target_user_id": "bob", "target_profile_id": "two"}),
            ("preferences_update", {**pair, "push_enabled": True}), ("notification_test", pair),
            ("notification_settings_set", {**pair, "targets": [], "push_enabled": True}),
            ("entities_set", {**one, "enabled": True}), ("events_set", {**one, "enabled": True}),
            ("import_events", {**one, "import_request_id": uid(), "reports": []}),
            ("import_commit", {"package": {}, "take": [0]}), ("history_reset_commit", {**one, "explicit_final": True}),
            ("backup_create", {}), ("backup_list", {}),
            ("profile_access_list", {}), ("status", {}), ("share_targets", {}), ("tracker_name_check", one),
            ("blitzortung_inventory", one), ("migration_preview", {}), ("migration_commit", {}),
            ("migration_finalize_preview", {}), ("migration_finalize_commit", {}),
            ("profile_copy_preview", {"source_user_id": "alice", "source_profile_id": "one",
                                      "target_user_id": "bob", "target_profile_id": "two"}),
            ("profile_copy_commit", {}), ("import_preview", {"package": {}}), ("maintenance_status", {}),
            ("backup_check", {"name": "x"}), ("backup_restore", {"name": "x", "confirm": "x"}),
            ("backup_auto_set", {"enabled": True}), ("backup_delete", {"name": "x", "confirm": "x"}),
            ("replaced_delete", {"name": "x", "confirm": "x"}), ("diagnostics_report", {}),
            ("diagnostics_catalog", {}), ("diagnostics_bundle", {}), ("database_analysis", {}),
            ("maintenance_preview", {"action": "checkpoint"}),
            ("maintenance_run", {"action": "checkpoint", "confirm": True}),
            ("operation_get", {"operation_id": uid()}), ("operation_list", {}),
            ("operation_cancel", {"operation_id": uid()}),
        ]
        # A new operation must be added here before it ships.
        # location_create is open to everyone: it only adds an own location.
        self.assertEqual(sorted(set(api_mod.OPS) - {op for op, _ in cases} - {"location_create"}), [])
        for op, payload in cases:
            answer = json.dumps(await self.attempt(op, payload, revision=1), default=str)
            with self.subTest(op=op):
                for value in (SECRET, "12.3456", "45.6789"):
                    # A search term given by the caller may come back, data may not.
                    self.assertNotIn(value, answer)
        self.assertEqual(await self.dump(), before)

    async def test_an_administrator_without_a_link_still_cannot_read_the_history(self):
        for op, payload in (("location_get", {"location_id": self.secret}),
                            ("journal_list", {"location_id": self.secret}),
                            ("export_events", {"location_id": self.secret, "until": us(2027, 1, 1)}),
                            ("analysis", {"location_ids": [self.secret], "time_zone": "UTC"})):
            with self.subTest(op=op):
                self.assertIn("error", await self.attempt(op, payload, admin=True))

    async def test_a_removed_share_leaves_the_status_at_once(self):
        async def status():
            answer = await self.attempt("consumer_status", {})
            return [item["location_id"] for item in answer["locations"]]

        self.assertEqual(await status(), [])
        def share(c):
            c.execute("INSERT INTO profile_links (link_id,location_id,ha_user_id,vault_profile_id) VALUES (?,?,?,?)",
                      (uid(), self.secret, "bob", "two"))
            c.commit()
        await self.db.async_execute(share, kind="write")
        self.assertEqual(await status(), [self.secret])  # no stale "nothing" from before
        link = (await self.db.async_execute(lambda c: c.execute(
            "SELECT link_id FROM profile_links WHERE ha_user_id='bob'").fetchone(), kind="read"))
        revision = (await self.db.async_execute(lambda c: c.execute(
            "SELECT revision FROM locations WHERE location_id=?", (self.secret,)).fetchone(), kind="read"))[0]
        removed = await self.attempt("links_remove", {"location_id": self.secret, "link_id": link[0]},
                                     revision=revision)
        self.assertNotIn("error", removed)
        self.assertEqual(await status(), [])
