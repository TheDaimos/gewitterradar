"""Master order VI: paging at equal times, long readers, and a locked database."""
import asyncio
import importlib
import os
import sqlite3
import unittest

import test_ma_status as status

base, api_mod, uid, insert = status.base, status.api_mod, status.uid, status.insert
transfer = importlib.import_module("_majournal.monitored_areas.transfer")
errors = importlib.import_module("_majournal.monitored_areas.storage.errors")


class ScaleTests(unittest.IsolatedAsyncioTestCase):
    call = base.AnalysisTests.call

    async def asyncSetUp(self):
        await base.AnalysisTests.asyncSetUp(self)

    async def add(self, count, received):
        def op(c):
            for n in range(count):
                insert(c, self.loc, received + n // 7, received + n // 7)  # many equal times
        await self.db.async_execute(op)

    def wal(self):
        path = f"{self.db._path}-wal"
        return os.path.getsize(path) if os.path.exists(path) else 0

    async def test_export_pages_neither_skip_nor_repeat_reports_with_equal_times(self):
        await self.add(100, 1000)
        seen, after = [], None
        while True:
            page = await self.db.async_read(lambda c: transfer.events(
                c, actor_user_id="alice", profile_id="one", location_id=self.loc, until=10**9, after=after, limit=3))
            seen += [(e["received_at"], e["report_id"]) for e in page["entries"]]
            after = page["next"]
            if not after:
                break
        self.assertEqual((len(seen), len(set(seen)), seen), (100, 100, sorted(seen)))

    async def test_a_long_reader_does_not_stop_writes_and_the_log_is_reused_afterwards(self):
        reader = sqlite3.connect(self.db._path, isolation_level=None)
        self.addCleanup(reader.close)
        reader.execute("BEGIN")
        reader.execute("SELECT count(*) FROM lightning_reports").fetchone()
        await self.add(300, 1000)
        first = self.wal()
        await self.add(300, 2000)
        blocked = self.wal()
        self.assertGreater(blocked, first)              # cannot be reset while the reader lives
        self.assertEqual(reader.execute("SELECT count(*) FROM lightning_reports").fetchone()[0], 0)
        reader.execute("COMMIT")
        await self.add(300, 3000)
        await self.add(300, 4000)
        self.assertLessEqual(self.wal(), blocked + first)   # reused, not growing by every batch
        self.assertEqual(await self.db.async_execute(
            lambda c: c.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone()[0]), 0)
        self.assertEqual(self.wal(), 0)

    async def test_a_foreign_write_lock_is_reported_and_the_database_stays_usable(self):
        other = sqlite3.connect(self.db._path, isolation_level=None)
        self.addCleanup(other.close)
        other.execute("BEGIN IMMEDIATE")
        with self.assertRaises(errors.StorageError) as caught:
            await self.db.async_execute(lambda c: insert(c, self.loc, 1, 1), kind="write")
        self.assertEqual(caught.exception.code, "busy")
        # reading goes on while somebody else writes
        self.assertEqual(await self.db.async_read(
            lambda c: c.execute("SELECT count(*) FROM lightning_reports").fetchone()[0]), 0)
        other.execute("ROLLBACK")
        await self.db.async_execute(lambda c: insert(c, self.loc, 2, 2), kind="write")
        self.assertTrue(self.db.status.reusable)

    async def test_a_read_connection_can_never_write(self):
        with self.assertRaises(errors.StorageError):
            await self.db.async_read(lambda c: c.execute("DELETE FROM locations"))
        self.assertTrue(self.db.running)


if __name__ == "__main__":
    unittest.main()
