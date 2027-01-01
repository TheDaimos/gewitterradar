"""Master order V: system diagnostics, backup origin, replaced states, checks and log size."""
import asyncio
import json
import sqlite3
import unittest

import test_ma_analysis as base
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
