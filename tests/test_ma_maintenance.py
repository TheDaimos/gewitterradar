"""Backup, check and restore with throw-away databases only. Standard library only."""
import importlib
import unittest
from datetime import datetime, timedelta, timezone

import test_ma_analysis as base

api_mod, uid = base.api_mod, base.uid
maintenance = importlib.import_module("_majournal.monitored_areas.maintenance")


class MaintenanceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await base.AnalysisTests.asyncSetUp(self)
        self.events = []

        async def stop():
            self.events.append("stop")

        async def start():
            self.events.append("start")

        root = self.db._root
        self.api.maintenance = maintenance.Maintenance(self.db, root, stop_writers=stop, start_writers=start)

    call = base.AnalysisTests.call
    strike = base.AnalysisTests.strike

    async def admin(self, op, payload=None):
        return await self.api.dispatch(actor_user_id="alice", is_admin=True, op=op,
                                       request={"profile_id": "one", "payload": payload or {}})

    async def count(self):
        return await self.db.async_execute(
            lambda c: c.execute("SELECT count(*) FROM lightning_reports").fetchone()[0], kind="read")

    def refused(self, code):
        test = self

        class Check:
            def __enter__(self):
                self.context = test.assertRaises(api_mod.ApiError)
                self.failure = self.context.__enter__()

            def __exit__(self, *exc):
                done = self.context.__exit__(*exc)
                test.assertEqual(self.failure.exception.code, code)
                return done

        return Check()

    async def test_restore_brings_back_the_saved_state_and_keeps_the_replaced_one(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        await self.strike(self.loc, base.us(2026, 12, 2))
        checked = await self.admin("backup_check", {"name": name})
        self.assertEqual((checked["backup_rows"]["lightning_reports"], checked["current_rows"]["lightning_reports"]),
                         (1, 2))
        done = await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertEqual(await self.count(), 1)
        self.assertEqual(self.events, ["stop", "start"])
        directory = self.db._path.parent / "backups"
        self.assertTrue((directory / done["preserved_previous"]).is_file())
        self.assertTrue((directory / done["safety_backup"]).is_file())
        # still usable afterwards
        await self.strike(self.loc, base.us(2026, 12, 3))
        self.assertEqual(await self.count(), 2)

    async def test_damaged_or_unknown_backups_are_refused_without_any_change(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        with self.refused("confirmation_required"):
            await self.admin("backup_restore", {"name": name, "confirm": "yes"})
        with self.refused("backup_not_found"):
            await self.admin("backup_restore", {"name": "../x", "confirm": "../x"})
        with open(self.db._path.parent / "backups" / name, "ab") as handle:
            handle.write(b"x")
        with self.refused("backup_checksum_mismatch"):
            await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertEqual((await self.count(), self.events), (1, []))

    async def test_only_administrators(self):
        for op in maintenance.OPS:
            with self.refused("forbidden"):
                await self.call(op, {})

    async def test_daily_backup_is_default_on_and_keeps_seven_automatic_ones(self):
        manual = (await self.admin("backup_create"))["name"]
        now = datetime.now(timezone.utc)
        self.assertIsNotNone(await self.api.maintenance.async_auto_backup(now))
        self.assertIsNone(await self.api.maintenance.async_auto_backup(now))
        for day in range(1, 10):
            await self.api.maintenance.async_auto_backup(now + timedelta(days=day * 2))
        listed = (await self.admin("backup_list"))["backups"]
        self.assertEqual(sum(b["automatic"] for b in listed), 7)
        self.assertIn(manual, [b["name"] for b in listed])
        await self.admin("backup_auto_set", {"enabled": False})
        self.assertIsNone(await self.api.maintenance.async_auto_backup(now + timedelta(days=40)))
        status = await self.admin("maintenance_status")
        self.assertEqual((status["integrity"], status["auto_backup"]), ("ok", False))


if __name__ == "__main__":
    unittest.main()
