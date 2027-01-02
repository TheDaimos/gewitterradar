"""Incremental strike counts for the consumer status of very busy places.

A cache, never a second truth: it holds nothing that is not in the reports and
is rebuilt whenever it cannot prove that it still matches them. Reports are
never changed; only a history reset deletes them, and that raises the revision
of the place. Rows reuse an identity only together (same strike time), so the
distinct strikes of separate time buckets simply add up.
"""
from __future__ import annotations

import threading

from . import journal

BUCKET_US = 600 * 1_000_000
BUILD_ABOVE = 500           # below this per place the direct query is fast enough
MAX_ENTRIES = 1_000_000     # about 100 MB at most
_COLUMNS = ("report_id,observed_at,received_at,source_key,round(strike_lat,5),round(strike_lon,5)")
_COUNTED = f"origin<>'imported' AND (provenance_json='{{}}' OR NOT ({journal._REPEAT}))"


class _Place:
    __slots__ = ("revision", "start", "floor", "buckets", "size")

    def __init__(self, revision, start):
        self.revision, self.start = revision, start
        self.floor = max(0, start - journal.REPEAT_SPAN_US)
        self.buckets: dict = {}
        self.size = 0

    def add(self, report_id, observed, received, source, lat, lon):
        if received < self.floor:
            return
        at = received if observed is None else observed
        bucket = self.buckets.setdefault(at // BUCKET_US, {})
        identity = hash(report_id if observed is None else (source, observed, lat, lon))
        if identity not in bucket:
            bucket[identity] = at
            self.size += 1

    def count(self, start, end):
        total = 0
        for number in list(self.buckets):
            low, high = number * BUCKET_US, (number + 1) * BUCKET_US
            bucket = self.buckets[number]
            if high <= start:  # left the period for good
                self.size -= len(bucket)
                del self.buckets[number]
            elif low >= start and high <= end:
                total += len(bucket)
            else:
                total += sum(start <= at < end for at in bucket.values())
        self.start, self.floor = start, max(0, start - journal.REPEAT_SPAN_US)
        return total


class Counters:
    def __init__(self):
        self._lock = threading.Lock()
        self._places: dict = {}
        self._mark = None  # (rowid, report_id) of the newest row already counted

    def _clear(self):
        self._places.clear()
        self._mark = None

    def _newest(self, c):
        return c.execute("SELECT rowid,report_id FROM lightning_reports ORDER BY rowid DESC LIMIT 1").fetchone()

    def _advance(self, c):
        """Count what arrived since the last request, once for all places."""
        if self._mark is None:
            self._clear()
            return
        row = c.execute("SELECT report_id FROM lightning_reports WHERE rowid=?", (self._mark[0],)).fetchone()
        if row is None or row[0] != self._mark[1]:  # deleted, replaced or an older snapshot
            self._clear()
            return
        by_location: dict = {}
        for (location, _hours), place in self._places.items():
            by_location.setdefault(location, []).append(place)
        mark = self._mark
        # "+" keeps SQLite on the row id: only the new rows are read.
        for rowid, location, *report in c.execute(
                f"SELECT rowid,location_id,{_COLUMNS} FROM lightning_reports WHERE rowid>? AND +{_COUNTED} "
                "ORDER BY rowid", (mark[0],)):
            for place in by_location.get(location, ()):
                place.add(*report)
        newest = self._newest(c)
        self._mark = (newest[0], newest[1])
        if sum(place.size for place in self._places.values()) > MAX_ENTRIES:
            self._clear()  # the direct query takes over until there is room again

    def count(self, c, location_id, revision, hours, start, end):
        """The count, or None if this place has no cached buckets."""
        with self._lock:
            key = (location_id, hours)
            if key not in self._places:
                return None
            self._advance(c)
            place = self._places.get(key)
            if place is None or place.revision != revision or start < place.start:
                self._places.pop(key, None)
                return None
            return place.count(start, end)

    def build(self, c, location_id, revision, hours, start, end, expected):
        """Read the period once; None if it would need too much memory."""
        with self._lock:
            if self._places:
                self._advance(c)
            used = sum(place.size for place in self._places.values())
            if used + expected > MAX_ENTRIES:
                return None
            newest = self._newest(c)
            if newest is None:
                return None
            place = _Place(revision, start)
            for report in c.execute(
                    f"SELECT {_COLUMNS} FROM lightning_reports WHERE location_id=? AND received_at>=? "
                    f"AND {_COUNTED}", (location_id, place.floor)):
                place.add(*report)
            self._places[(location_id, hours)] = place
            self._mark = (newest[0], newest[1])
            return place.count(start, end)
