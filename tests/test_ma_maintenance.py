"""Backup, check and restore with throw-away databases only. Standard library only."""
import asyncio
import hashlib
import importlib
import json
import os
import sqlite3
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

import test_ma_analysis as base

api_mod, uid = base.api_mod, base.uid
maintenance = importlib.import_module("_majournal.monitored_areas.maintenance")
recovery = importlib.import_module("_majournal.monitored_areas.storage.recovery_tool")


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

    async def test_only_a_chosen_backup_is_deleted_and_never_the_last_sound_one(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        first = (await self.admin("backup_create"))["name"]
        directory = self.db._path.parent / "backups"
        with self.refused("last_verified_backup"):
            await self.admin("backup_delete", {"name": first, "confirm": first})
        second = (await self.admin("backup_create"))["name"]
        with self.refused("confirmation_required"):
            await self.admin("backup_delete", {"name": first, "confirm": second})
        with self.refused("backup_not_found"):
            await self.admin("backup_delete", {"name": "../monitored_areas.sqlite3",
                                               "confirm": "../monitored_areas.sqlite3"})
        # With the newer one damaged, the older one is the only sound copy and stays.
        with open(directory / second, "ab") as handle:
            handle.write(b"x")
        with self.refused("last_verified_backup"):
            await self.admin("backup_delete", {"name": first, "confirm": first})
        await self.admin("backup_delete", {"name": second, "confirm": second})
        self.assertFalse(list(directory.glob(second + "*")))
        third = (await self.admin("backup_create"))["name"]
        await self.admin("backup_delete", {"name": first, "confirm": first})
        self.assertFalse(list(directory.glob(first + "*")))
        self.assertEqual([b["name"] for b in (await self.admin("backup_list"))["backups"]], [third])
        self.assertTrue(self.db._path.is_file())
        self.assertEqual((await self.count(), self.events), (1, []))

    async def test_missing_metadata_newer_schema_and_failed_writing_change_nothing(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        directory = self.db._path.parent / "backups"
        name = (await self.admin("backup_create"))["name"]
        with mock.patch("os.rename", side_effect=PermissionError):
            with self.refused("backup_failed"):
                await self.admin("backup_create")
        self.assertFalse(list(directory.glob("*.partial*")))
        manifest = directory / f"{name}.json"
        kept = manifest.read_text(encoding="utf-8")
        manifest.unlink()
        with self.refused("backup_not_found"):
            await self.admin("backup_restore", {"name": name, "confirm": name})
        conn = sqlite3.connect(directory / name)
        conn.execute("PRAGMA user_version=9999")
        conn.close()
        changed = json.loads(kept)
        changed.update(schema_version=9999,
                       sha256=hashlib.sha256((directory / name).read_bytes()).hexdigest())
        manifest.write_text(json.dumps(changed), encoding="utf-8")
        with self.refused("backup_newer_than_database"):
            await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertEqual((await self.count(), self.events), (1, []))

    async def test_the_diagnostics_report_names_nobody_and_no_place(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        await self.admin("backup_create")
        report = await self.admin("diagnostics_report")
        text = json.dumps(report)
        [(name, lat)] = await self.db.async_execute(lambda c: c.execute(
            "SELECT name,lat FROM locations WHERE location_id=?", (self.loc,)).fetchall(), kind="read")
        for private in (self.loc, f'"{name}"', str(lat), "alice", '"one"', "monitored_areas-v", "notify."):
            self.assertNotIn(private, text, private)
        self.assertEqual((report["integrity"], report["rows"]["lightning_reports"], report["backups"]["count"]),
                         ("ok", 1, 1))
        self.assertEqual([p["place"] for p in report["places"]], list(range(1, len(report["places"]) + 1)))

    async def test_only_administrators(self):
        for op in maintenance.OPS:
            with self.refused("forbidden"):
                await self.call(op, {})

    async def test_daily_backup_is_opt_in_and_keeps_seven_automatic_ones(self):
        now = datetime.now(timezone.utc)
        self.assertIsNone(await self.api.maintenance.async_auto_backup(now))
        self.assertFalse((await self.admin("maintenance_status"))["auto_backup"])
        manual = (await self.admin("backup_create"))["name"]
        await self.admin("backup_auto_set", {"enabled": True})
        self.assertIsNotNone(await self.api.maintenance.async_auto_backup(now))
        self.assertIsNone(await self.api.maintenance.async_auto_backup(now))
        for day in range(1, 10):
            await self.api.maintenance.async_auto_backup(now + timedelta(days=day * 2))
        listed = (await self.admin("backup_list"))["backups"]
        self.assertEqual(sum(b["automatic"] for b in listed), 7)
        self.assertIn(manual, [b["name"] for b in listed])
        await self.admin("backup_auto_set", {"enabled": False})
        self.assertIsNone(await self.api.maintenance.async_auto_backup(now + timedelta(days=40)))

    async def test_space_is_reported_and_an_automatic_backup_leaves_room_free(self):
        await self.admin("backup_create")
        space = (await self.admin("maintenance_status"))["space"]
        for key in ("database_bytes", "backup_bytes", "free_bytes", "backup_needs_bytes"):
            self.assertGreater(space[key], 0, key)
        await self.admin("backup_auto_set", {"enabled": True})
        with mock.patch.object(maintenance, "AUTO_SPARE", 1 << 60):
            self.assertIsNone(await self.api.maintenance.async_auto_backup())
        self.assertEqual((await self.admin("maintenance_status"))["auto_error"], "insufficient_space")

    async def test_unload_and_lost_caller_cannot_interrupt_a_restore(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        await self.strike(self.loc, base.us(2026, 12, 2))
        entered, release = asyncio.Event(), asyncio.Event()

        async def stop():
            entered.set()
            await release.wait()

        self.api.maintenance._stop_writers = stop
        caller = asyncio.ensure_future(self.admin("backup_restore", {"name": name, "confirm": name}))
        await entered.wait()
        with self.refused("maintenance_running"):
            await self.admin("journal_days", {"location_id": self.loc})
        with self.refused("maintenance_busy"):
            await self.admin("backup_create")
        caller.cancel()  # the browser connection is gone
        closing = asyncio.ensure_future(self.api.maintenance.async_close())
        await asyncio.sleep(0.05)
        self.assertFalse(closing.done())
        release.set()
        await closing
        self.assertTrue(self.db.running)
        self.assertEqual(await self.count(), 1)
        self.assertNotIn("start", self.events)  # no capture restart while unloading
        with self.refused("maintenance_unavailable"):
            await self.admin("backup_create")

    async def test_crash_while_swapping_never_leaves_the_database_missing(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        await self.strike(self.loc, base.us(2026, 12, 2))
        real = os.replace

        def fail(source, target):
            if str(target) == str(self.db._path):
                raise OSError("interrupted")
            real(source, target)

        with mock.patch.object(recovery.os, "replace", fail), self.refused("restore_failed"):
            await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertTrue(self.db._path.is_file())
        self.assertEqual(await self.count(), 2)
        self.assertEqual(list(self.db._path.parent.glob("*.partial")), [])

    async def test_a_restored_database_that_does_not_open_is_rolled_back(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]
        await self.strike(self.loc, base.us(2026, 12, 2))
        real, calls = self.db.async_start, []

        async def start():
            calls.append(1)
            if len(calls) == 1:
                raise RuntimeError("cannot open")
            await real()

        with mock.patch.object(self.db, "async_start", start), self.refused("restore_rolled_back"):
            await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertEqual(await self.count(), 2)
        self.assertEqual(self.events, ["stop", "start"])

    async def test_a_database_that_cannot_be_copied_can_still_be_replaced(self):
        await self.strike(self.loc, base.us(2026, 12, 1))
        name = (await self.admin("backup_create"))["name"]

        def broken():
            raise maintenance.MigrationBlocked("integrity_check_failed")

        with mock.patch.object(self.api.maintenance, "_copy_database", broken):
            done = await self.admin("backup_restore", {"name": name, "confirm": name})
        self.assertIsNone(done["safety_backup"])
        self.assertTrue((self.db._path.parent / "backups" / done["preserved_previous"]).is_file())

    async def test_restore_never_keeps_waiting_messages(self):
        path = self.db._root / "copy.sqlite3"
        conn = sqlite3.connect(path)
        conn.execute("CREATE TABLE notification_outbox(status TEXT, kind TEXT, detail_json TEXT)")
        conn.executemany("INSERT INTO notification_outbox VALUES (?,?,'{}')",
                         [("pending", "strike"), ("sending", "first"), ("accepted", "source_lost")])
        conn.commit()
        conn.close()
        recovery._quiesce(path)
        conn = sqlite3.connect(path)
        rows = conn.execute("SELECT status, json_extract(detail_json,'$.reason'), "
                            "json_extract(detail_json,'$.restored') FROM notification_outbox").fetchall()
        self.assertEqual(rows, [("skipped", "restored", None), ("unknown", "restored", None),
                                ("accepted", None, 1)])
        conn.close()


if __name__ == "__main__":
    unittest.main()


def test_findings_use_one_format_and_name_nothing():
    from custom_components.gewitterradar.monitored_areas.maintenance import diagnostic_findings

    places = [{"place": 1, "monitoring": True, "paused": False, "open_gaps": ["source_unavailable"]},
              {"place": 2, "monitoring": False, "paused": False, "open_gaps": ["pause"]}]
    space = {"free_bytes": 1, "backup_needs_bytes": 2}
    found = diagnostic_findings("2027-01-02T00:00:00+00:00", {"running": False, "storage_failing": True,
                                "push_error": "vault_unavailable"}, "integrity_check_failed", places,
                                "backup_failed", space)
    assert [f["code"] for f in found] == [
        "capture_not_running", "storage_write_failing", "push_unavailable", "integrity_check_failed",
        "monitoring_gap_open", "automatic_backup_failed", "insufficient_space"]
    assert {tuple(f) for f in found} == {("category", "code", "severity", "observed_at", "since", "component",
                                          "state_change", "cause", "recovery", "place")}
    assert diagnostic_findings("x", {"running": True}, "ok", [], None,
                               {"free_bytes": 2, "backup_needs_bytes": 1}) == []
