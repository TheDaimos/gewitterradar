"""Progress of long running work (contract: technical handoff, section progress).

In memory only: after a restart an unknown id means "state unknown, check
again". A percentage exists only where units are really counted.
"""
from __future__ import annotations

import time
from contextvars import ContextVar
from uuid import uuid4

STATUSES = ("running", "succeeded", "partial", "cancelled", "failed", "unknown")
KEEP, KEEP_SECONDS = 50, 900
_current: ContextVar = ContextVar("gr_operation", default=None)


def _now_us():
    return time.time_ns() // 1000


def report_progress(*, phase=None, done=None, total=None):
    """Called by the work itself (also from asyncio.to_thread); no-op without an operation."""
    operation = _current.get()
    if operation is None:
        return
    if phase is not None:
        if phase != operation.phase:
            operation.done = operation.total = None
        operation.phase = phase
    if done is not None:
        operation.done = done
    if total is not None:
        operation.total = total
    operation.updated_at = _now_us()


class Operation:
    def __init__(self, operation_id, kind, owner, cancellable):
        self.operation_id, self.kind, self.owner, self.cancellable = operation_id, kind, owner, cancellable
        self.started_at = self.updated_at = _now_us()
        self.finished_at = self.error = self.result = self.phase = self.done = self.total = None
        self.status = "running"
        self.cancel_requested = False

    def finish(self, status, *, error=None, result=None):
        if status not in STATUSES:
            raise ValueError(status)
        self.status, self.error, self.result = status, error, result
        self.finished_at = self.updated_at = _now_us()

    def as_dict(self):
        percent = None
        if self.total and self.done is not None:
            percent = min(100, int(self.done * 100 / self.total))
        if self.status == "succeeded" and percent is not None:
            percent = 100
        return {"operation_id": self.operation_id, "type": self.kind, "status": self.status,
                "phase": self.phase, "done": self.done, "total": self.total, "percent": percent,
                "cancellable": self.cancellable and self.status == "running",
                "cancel_requested": self.cancel_requested, "error": self.error, "result": self.result,
                "started_at": self.started_at, "updated_at": self.updated_at, "finished_at": self.finished_at}


class Registry:
    def __init__(self):
        self._items: dict = {}

    def _prune(self):
        limit = _now_us() - KEEP_SECONDS * 1_000_000
        finished = [o for o in self._items.values() if o.finished_at is not None]
        finished.sort(key=lambda o: o.finished_at)
        drop = [o for o in finished if o.finished_at < limit]
        drop += finished[len(drop):][:max(0, len(self._items) - len(drop) - KEEP)]
        for item in drop:
            self._items.pop((item.owner, item.operation_id), None)

    def start(self, kind, owner, *, operation_id=None, cancellable=False):
        self._prune()
        key = (owner, operation_id or str(uuid4()))
        running = self._items.get(key)
        if running is not None and running.status == "running":
            raise ValueError("operation_running")
        operation = self._items[key] = Operation(key[1], kind, owner, cancellable)
        return operation

    def get(self, owner, operation_id):
        return self._items.get((owner, operation_id))

    def list(self, owner):
        self._prune()
        return sorted((o for (who, _), o in self._items.items() if who == owner),
                      key=lambda o: o.started_at, reverse=True)

    def all(self):
        self._prune()
        return sorted(self._items.values(), key=lambda o: o.started_at, reverse=True)

    def cancel(self, owner, operation_id):
        operation = self.get(owner, operation_id)
        if operation is None or not operation.cancellable or operation.status != "running":
            return False
        operation.cancel_requested = True
        return True

    @staticmethod
    def bind(operation):
        return _current.set(operation)

    @staticmethod
    def release(token):
        _current.reset(token)
