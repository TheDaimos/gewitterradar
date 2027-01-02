"""MA-006: bounded, single-thread-owned SQLite connection; no schema."""
from __future__ import annotations

import asyncio
import logging
from concurrent.futures import Future
from pathlib import Path
from queue import Empty, Queue
import sqlite3
from threading import Lock, Thread
import time
from typing import Callable, TypeVar

from .backup import MigrationBlocked
from .capture_schema import upgrade_to_current
from .schema import initialize_schema, UnsupportedSchema
from .errors import (DatabaseUnavailable, DatabaseOverloaded, StorageError,
                     StorageIntegrityError, StorageState, StorageStatus, classify, fault_status)

T = TypeVar("T")


_LOGGER = logging.getLogger(__name__)

class Database:
    """One event-loop-owned controller and one SQLite-owning worker thread."""

    def __init__(self, path: str | Path, *, config_root: str | Path, queue_size: int = 64):
        if queue_size < 1:
            raise ValueError("queue_size must be positive")
        self._path = Path(path)
        self._root = Path(config_root)
        self._capacity = queue_size
        self._lock = asyncio.Lock()
        self._thread: Thread | None = None
        self._queue: Queue | None = None
        self._closed: Future | None = None
        self._accepting = False
        self._gate = Lock()
        self._status = StorageStatus(StorageState.NOT_STARTED)
        self._readers: set = set()
        self._reader_slots = asyncio.Semaphore(2)
        # Status reads have their own slot, so a long export never delays them.
        self._status_slot = asyncio.Semaphore(1)
        # Reusable status aggregates; emptied whenever the database is (re)opened.
        self.memo: dict = {}
        self.counters = None  # incremental status counting, filled by the status
        self.open_ms = None  # duration of the last successful open, including its check
        # Durations of consumer status reads since start, including waiting; numbers only.
        self.status_latency = {"count": 0, "last_ms": None, "max_ms": None}

    @property
    def status(self) -> StorageStatus:
        with self._gate:
            return self._status

    def _fault(self, code, operation, reusable=False):
        with self._gate:
            self._status = fault_status(code, operation, reusable)
            if not reusable:
                self._accepting = False

    @property
    def path(self) -> Path:
        return self._path

    @property
    def running(self) -> bool:
        return self._accepting

    def _open(self) -> sqlite3.Connection:
        root = self._root.resolve(strict=True)
        expected = root / "gewitterradar" / "monitored_areas" / "monitored_areas.sqlite3"
        if self._path.absolute() != expected or self._path.resolve() != expected:
            raise ValueError("invalid Monitored Areas database path")
        for path in (expected.parent.parent, expected.parent, expected,
                     Path(str(expected) + "-wal"), Path(str(expected) + "-shm"),
                     Path(str(expected) + "-journal")):
            if path.is_symlink():
                raise ValueError("symlink in Monitored Areas database path")
        expected.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(expected, timeout=5, isolation_level=None)
        try:
            conn.execute("PRAGMA busy_timeout=5000")
            conn.execute("PRAGMA foreign_keys=ON")
            if conn.execute("PRAGMA journal_mode=WAL").fetchone()[0].lower() != "wal":
                raise sqlite3.DatabaseError("WAL unavailable")
            conn.execute("PRAGMA synchronous=FULL")
            # A long reader lets the log grow; cut it back once it can be reset.
            conn.execute("PRAGMA journal_size_limit=67108864")
            if tuple(conn.execute("PRAGMA quick_check").fetchall()) != (("ok",),):
                raise StorageIntegrityError("database integrity check failed")
            fresh = conn.execute("PRAGMA user_version").fetchone()[0] == 0
            if fresh and any((expected.parent / "backups").glob("*.sqlite3")):
                _LOGGER.warning("Monitored Areas starts with an empty database although backups exist; "
                                "if this is unexpected, stop and restore a backup")
            initialize_schema(conn, checked=True)
            upgrade_to_current(conn, expected, fresh=fresh)
            return conn
        except BaseException:
            conn.close()
            raise

    def _worker(self, queue: Queue, ready: Future, closed: Future) -> None:
        conn = None
        failure = None
        try:
            began = time.monotonic()
            conn = self._open()
            self.open_ms = round((time.monotonic() - began) * 1000)
            with self._gate:
                self._status = StorageStatus(StorageState.READY, reusable=True)
            ready.set_result(None)
            while True:
                item = queue.get()
                if item is None:
                    break
                op, result, operation = item
                if not result.set_running_or_notify_cancel():
                    continue
                try:
                    value = op(conn)
                    if isinstance(value, (sqlite3.Connection, sqlite3.Cursor)):
                        raise TypeError("SQLite handles must not escape the worker")
                    if conn.in_transaction:
                        conn.rollback()
                        raise RuntimeError("operation left an open transaction")
                    with self._gate:
                        self._status = StorageStatus(StorageState.READY, reusable=True)
                    result.set_result(value)
                except BaseException as exc:
                    code = classify(exc)
                    try:
                        if conn.in_transaction:
                            conn.rollback()
                    except BaseException:
                        code = "storage_unavailable"
                        self._fault(code, "rollback")
                        result.set_exception(StorageError(code,"rollback"))
                        failure = StorageError(code,"rollback")
                        break
                    if code is not None:
                        # BUSY/FULL/READONLY may be retried explicitly by callers.
                        # Other I/O errors close the connection; never silently reopen.
                        reusable = code in ("busy","storage_full","storage_readonly")
                        self._fault(code,operation,reusable)
                        result.set_exception(StorageError(code,operation))
                        if not reusable:
                            failure = StorageError(code,operation)
                            break
                    else:
                        result.set_exception(exc)
        except BaseException as exc:
            code = classify(exc) or "storage_unavailable"
            self._fault(code,"open" if not ready.done() else "worker")
            if not ready.done():
                # Preserve existing typed path/permission/schema errors for callers.
                if isinstance(exc,(ValueError,PermissionError,UnsupportedSchema,MigrationBlocked)):
                    ready.set_exception(exc)
                else:
                    ready.set_exception(StorageError(code,"open"))
            else:
                failure = StorageError(code,"worker")
        finally:
            # Disable admission and drain under the same lock used by submit.
            with self._gate:
                self._accepting = False
                while True:
                    try:
                        item = queue.get_nowait()
                    except Empty:
                        break
                    if item is not None:
                        _, pending, _ = item
                        if pending.set_running_or_notify_cancel():
                            pending.set_exception(DatabaseUnavailable("worker"))
            try:
                if conn is not None:
                    conn.close()
            except BaseException as exc:
                code = classify(exc) or "storage_unavailable"
                self._fault(code,"close")
                failure = StorageError(code,"close")
            if failure is not None:
                closed.set_exception(failure)
            else:
                closed.set_result(None)

    async def _finish(self) -> None:
        thread, queue, closed = self._thread, self._queue, self._closed
        if thread is None:
            return
        with self._gate:
            self._accepting = False
            if not closed.done() and thread.is_alive():
                queue.put_nowait(None)
        try:
            await asyncio.shield(asyncio.wrap_future(closed))
        finally:
            await asyncio.to_thread(thread.join)
            self._thread = self._queue = self._closed = None

    async def async_start(self) -> None:
        self.memo = {}
        self.counters = None  # a restored database must be counted anew
        async with self._lock:
            if self._accepting:
                return
            # Fatal worker exits must be joined before an explicit new start.
            if self._thread is not None:
                try:
                    await self._finish()
                except StorageError:
                    pass
            ready, closed = Future(), Future()
            queue = Queue(maxsize=self._capacity + 1)
            thread = Thread(target=self._worker, args=(queue, ready, closed),
                            name="gewitterradar-ma-sqlite", daemon=False)
            self._thread, self._queue, self._closed = thread, queue, closed
            try:
                thread.start()
            except BaseException:
                self._thread = self._queue = self._closed = None
                self._fault("storage_unavailable","start")
                raise
            try:
                await asyncio.shield(asyncio.wrap_future(ready))
            except BaseException:
                cleanup = asyncio.create_task(self._finish())
                try:
                    await asyncio.shield(cleanup)
                except StorageError:
                    pass
                raise
            with self._gate:
                self._accepting = not closed.done()

    async def async_execute(self, operation: Callable[[sqlite3.Connection], T], *,
                            kind: str = "execute") -> T:
        """Execute trusted short operations; no automatic retries."""
        if kind not in ("execute","read","write"):
            raise ValueError("invalid operation kind")
        with self._gate:
            if not self._accepting or self._closed.done():
                raise DatabaseUnavailable(kind)
            if self._queue.qsize() >= self._capacity:
                self._status = fault_status("busy","queue",True)
                raise DatabaseOverloaded()
            result = Future()
            self._queue.put_nowait((operation,result,kind))
        return await asyncio.wrap_future(result)

    async def async_read(self, operation: Callable[[sqlite3.Connection], T], *,
                         status: bool = False) -> T:
        """Long read on its own read-only connection; capture keeps writing.

        The operation sees one snapshot. async_stop waits for it.
        """
        started = time.monotonic()
        async with self._status_slot if status else self._reader_slots:
            with self._gate:
                if not self._accepting or self._closed.done():
                    raise DatabaseUnavailable("read")

            def run():
                conn = sqlite3.connect(f"{self._path.resolve().as_uri()}?mode=ro", uri=True,
                                       timeout=5, isolation_level=None)
                try:
                    if status:  # many small lookups over the same pages
                        conn.execute("PRAGMA cache_size=-32768")
                    conn.execute("BEGIN")
                    return operation(conn)
                finally:
                    conn.close()

            task = asyncio.ensure_future(asyncio.to_thread(run))
            self._readers.add(task)
            task.add_done_callback(self._readers.discard)
            try:
                result = await asyncio.shield(task)
            except sqlite3.Error as exc:
                code = classify(exc) or "storage_unavailable"
                raise StorageError(code, "read") from exc
            if status:
                spent = round((time.monotonic() - started) * 1000, 1)
                latency = self.status_latency
                latency.update(count=latency["count"] + 1, last_ms=spent,
                               max_ms=max(spent, latency["max_ms"] or 0))
            return result

    async def async_stop(self) -> None:
        async with self._lock:
            if self._thread is None:
                return
            with self._gate:
                self._accepting = False
            while self._readers:
                await asyncio.wait(set(self._readers))
            cleanup = asyncio.create_task(self._finish())
            try:
                await asyncio.shield(cleanup)
            except asyncio.CancelledError:
                await cleanup
                raise
            with self._gate:
                if self._status.state is StorageState.READY:
                    self._status = StorageStatus(StorageState.STOPPED)
                elif self._status.reusable:
                    self._status = StorageStatus(StorageState.STOPPED,self._status.code,
                        self._status.operation,self._status.timestamp_us,False,self._status.manual_intervention)
