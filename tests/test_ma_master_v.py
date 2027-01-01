"""Master order V: system diagnostics, backup origin, replaced states, checks and log size."""
import asyncio
import json
import sqlite3
import unittest
from unittest import mock

import test_ma_analysis as base
import test_ma_import as imports
import test_ma_maintenance as mt

api_mod, maintenance = base.api_mod, mt.maintenance


class MasterVTests(mt.MaintenanceTests):
    async def foreign(self, op, is_admin=True):
        """An administrator (or not) without any linked profile."""
        return await self.api.dispatch(actor_user_id="zoe", is_admin=is_admin, op=op, request={})

    async def test_an_admin_without_profile_reads_the_system_but_changes_nothing(self):
        for op in ("maintenance_status", "backup_list", "diagnostics_report"):
            self.assertTrue(await self.foreign(op))
            with self.assertRaises(Exception):
                await self.foreign(op, is_admin=False)
        with self.assertRaises(Exception):
            await self.foreign("backup_create")

    async def test_backups_name_their_origin_and_replaced_states_can_be_removed(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        done = await self.admin("backup_restore", {"name": name, "confirm": name})
        listed = await self.admin("backup_list")
        origins = {b["name"]: b["origin"] for b in listed["backups"]}
        self.assertEqual((origins[name], origins[done["safety_backup"]]), ("manual", "pre_restore"))
        old = done["preserved_previous"]
        self.assertEqual([r["name"] for r in listed["replaced"]], [old])
        with self.refused("confirmation_required"):
            await self.admin("replaced_delete", {"name": old, "confirm": "yes"})
        with self.refused("backup_not_found"):
            await self.admin("replaced_delete", {"name": name, "confirm": name})
        await self.admin("replaced_delete", {"name": old, "confirm": old})
        self.assertEqual((await self.admin("backup_list"))["replaced"], [])

    async def test_a_replaced_state_stays_without_a_verified_backup(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        old = (await self.admin("backup_restore", {"name": name, "confirm": name}))["preserved_previous"]
        for path in (self.db._path.parent / "backups").glob("monitored_areas-*.sqlite3"):
            path.write_bytes(b"damaged")
        with self.refused("last_verified_backup"):
            await self.admin("replaced_delete", {"name": old, "confirm": old})

    async def test_a_broken_reference_is_reported(self):
        def orphan(c):
            c.execute("PRAGMA foreign_keys=OFF")
            c.execute("DELETE FROM locations")
            c.commit()
            c.execute("PRAGMA foreign_keys=ON")
        await self.db.async_execute(orphan)
        self.assertEqual((await self.admin("maintenance_status"))["integrity"], "foreign_key_check_failed")

    async def test_import_capture_analysis_export_and_backup_run_together(self):
        request = base.uid()

        async def run(op, payload, request_id=None):
            return await self.api.dispatch(actor_user_id="alice", is_admin=True, op=op, request={
                "profile_id": "one", "request_id": request_id or base.uid(), "payload": payload})
        data = imports.package({"name": "Neu", "lat": 40.0, "lon": 5.0})
        location = (await run("import_commit", {"package": data, "take": [0]}, request))["created"][0]["location_id"]

        async def imported():
            for block in range(8):
                await run("import_events", {"import_request_id": request, "location_id": location,
                                            "reports": [imports.report(block * 100 + n) for n in range(100)]})

        async def captured():
            for n in range(200):
                await self.strike(self.loc, base.us(2026, 12, 1) + n * 1_000_000)

        async def read():
            for _ in range(15):
                await run("analysis", {"location_ids": [self.loc, location], "time_zone": "UTC"})
                await run("export_manifest", {"location_ids": [self.loc, location]})

        async def save():
            for _ in range(3):
                name = (await self.admin("backup_create"))["name"]
                self.assertTrue((await self.admin("backup_check", {"name": name}))["ok"])

        await asyncio.gather(imported(), captured(), read(), save())
        self.assertEqual(await self.count(), 1000)
        state = await self.db.async_execute(lambda c: (
            c.execute("PRAGMA integrity_check").fetchall(), c.execute("PRAGMA foreign_key_check").fetchall(),
            c.execute("SELECT count(*) FROM sessions").fetchone()[0],
            c.execute("SELECT count(*) FROM alarm_windows").fetchone()[0],
            c.execute("SELECT count(*) FROM notification_outbox").fetchone()[0]), kind="read")
        # Imported history is inert: no session, alarm window or message comes from it.
        self.assertEqual(state, ([("ok",)], [], 0, 0, 0))

    async def test_a_full_size_import_batch_is_accepted_but_other_requests_stay_small(self):
        request = base.uid()

        async def run(op, payload, request_id=None):
            return await self.api.dispatch(actor_user_id="alice", is_admin=True, op=op, request={
                "profile_id": "one", "request_id": request_id or base.uid(), "payload": payload})
        data = imports.package({"name": "Neu", "lat": 40.0, "lon": 5.0, "gaps": [
            {"started_at": n * 10, "ended_at": n * 10 + 5, "cause": "paused"} for n in range(1, 400)]})
        location = (await run("import_commit", {"package": data, "take": [0]}, request))["created"][0]["location_id"]
        batch = {"import_request_id": request, "location_id": location,
                 "reports": [imports.report(n) for n in range(500)]}
        self.assertEqual((await run("import_events", batch))["added"], 500)
        with self.assertRaisesRegex(api_mod.ApiError, "invalid_request"):
            await run("location_create", {"name": "x" * 20000, "lat": 1.0, "lon": 1.0})

    async def test_a_second_maintenance_task_is_refused_while_one_runs(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        results = await asyncio.gather(self.admin("backup_create"), self.admin("backup_create"),
                                       return_exceptions=True)
        self.assertEqual(sorted(getattr(r, "code", "ok") if isinstance(r, Exception) else "ok" for r in results),
                         ["maintenance_busy", "ok"])

    async def test_a_file_error_during_restore_changes_nothing_and_capture_returns(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        await self.strike(self.loc, base.us(2026, 12, 2))
        with mock.patch.object(maintenance, "restore", side_effect=PermissionError("synthetic")):
            with self.refused("restore_failed"):
                await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertEqual(await self.count(), 2)
        self.assertEqual(self.events, ["stop", "start"])

    async def test_the_log_is_cut_back_after_a_long_reader_ends(self):
        path = self.db._path
        reader = sqlite3.connect(path)
        reader.execute("BEGIN")
        reader.execute("SELECT count(*) FROM locations").fetchone()

        def fill(c):
            c.execute("CREATE TABLE IF NOT EXISTS t_fill(x BLOB)")
            for _ in range(90):
                c.execute("INSERT INTO t_fill VALUES (zeroblob(1048576))")
        await self.db.async_execute(fill)
        wal = path.with_name(path.name + "-wal")
        grown = wal.stat().st_size
        self.assertGreater(grown, 80 * 1024 * 1024)
        reader.close()

        def touch(c):
            c.execute("PRAGMA wal_checkpoint(RESTART)").fetchall()
            c.execute("INSERT INTO t_fill VALUES (1)")
        await self.db.async_execute(touch)
        self.assertLessEqual(wal.stat().st_size, 64 * 1024 * 1024 + 65536)


for _name in [n for n in dir(mt.MaintenanceTests) if n.startswith("test_")]:
    setattr(MasterVTests, _name, None)  # the inherited tests run in their own module


if __name__ == "__main__":
    unittest.main()
