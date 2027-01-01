"""Read-only evaluations over stored reports, sessions and data gaps (MA-039/040).

Callers have already authorised every location. Nothing here writes. Counting
follows the journal: repeats are reported separately, double and multiple
strikes are counted strikes. A period is never called complete: only recorded
gaps are known, times without monitoring (off, paused) leave no trace.
"""
from __future__ import annotations

from collections import Counter, deque
from datetime import date, datetime, time as clock, timedelta

from . import journal

MAX_LOCATIONS = 10
MAX_REPORTS = 200_000          # frequent places use the newest ones of the period
MAX_EVALUATED = 3_000_000      # one request, all chosen locations together
PIECE_REPORTS = 40_000         # loaded at once
_PIECE_US = 31 * 24 * 3600 * 1_000_000
_PIECE_MIN_US = 3600 * 1_000_000
MAX_BUCKETS = 800
RECENT_SESSIONS = 50
HOTSPOT_MIN = 3
HOTSPOT_RADIUS_M = 1000
GRANULARITIES = ("day", "week", "month", "year")
DISTANCE_STEPS_M = (1000, 5000, 10_000, 20_000, 50_000, 100_000)
_FIRST_DAY = date(2000, 1, 1)


RangeTooLarge = journal.RangeTooLarge


def _local(micros, tz):
    return (journal._EPOCH + timedelta(microseconds=micros)).astimezone(tz)


def _midnight(day, tz):
    return journal._micros(datetime.combine(day, clock(), tz))


def _period(day, granularity):
    """(key, first day, first day of the following period) containing day."""
    if granularity == "day":
        return day.isoformat(), day, day + timedelta(days=1)
    if granularity == "week":
        first = day - timedelta(days=day.weekday())
        year, week, _ = first.isocalendar()
        return f"{year}-W{week:02d}", first, first + timedelta(days=7)
    if granularity == "month":
        first = day.replace(day=1)
        return f"{first.year}-{first.month:02d}", first, (first + timedelta(days=32)).replace(day=1)
    return str(day.year), date(day.year, 1, 1), date(day.year + 1, 1, 1)


def arguments(payload):
    """Validate the client payload; raise ValueError on anything unexpected."""
    allowed = {"location_ids", "time_zone", "granularity", "from_day", "to_day", "max_distance_m"}
    if not isinstance(payload, dict) or not set(payload) <= allowed:
        raise ValueError("payload")
    ids = payload.get("location_ids")
    if (not isinstance(ids, list) or not 1 <= len(ids) <= MAX_LOCATIONS
            or not all(isinstance(i, str) for i in ids) or len(set(ids)) != len(ids)):
        raise ValueError("location_ids")
    journal.zone(payload.get("time_zone"))
    granularity = payload.get("granularity", "day")
    if granularity not in GRANULARITIES:
        raise ValueError("granularity")
    days = {}
    for name in ("from_day", "to_day"):
        value = payload.get(name)
        if value is not None:
            if not isinstance(value, str) or len(value) != 10:
                raise ValueError(name)
            days[name] = date.fromisoformat(value)
            if not _FIRST_DAY <= days[name] <= date(2200, 1, 1):
                raise ValueError(name)
    if len(days) == 2 and days["from_day"] > days["to_day"]:
        raise ValueError("range")
    distance = payload.get("max_distance_m")
    if distance is not None and (type(distance) is not int or not 0 <= distance <= 50_000_000):
        raise ValueError("max_distance_m")
    return {"location_ids": list(ids), "time_zone": payload["time_zone"], "granularity": granularity,
            "max_distance_m": distance, **days}


def _merged(intervals):
    merged = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged


def _count(c, location_id, start, end):
    margin = journal.REPEAT_SPAN_US
    return c.execute("SELECT count(*) FROM lightning_reports WHERE location_id=? AND received_at>=? "
                     "AND received_at<?", (location_id, max(0, start - margin), end + margin)).fetchone()[0]


def _load(c, location_id, start, end):
    """Reports whose time lies in [start, end), with repeats and groups marked."""
    margin = journal.REPEAT_SPAN_US
    if _count(c, location_id, start, end) > MAX_REPORTS:
        raise RangeTooLarge("range_too_large")
    entries = []
    for row in c.execute(f"SELECT {','.join(journal._NAMES)},{journal._REPEAT} FROM lightning_reports "
                         "WHERE location_id=? AND received_at>=? AND received_at<?",
                         (location_id, max(0, start - margin), end + margin)):
        entry = dict(zip(journal._NAMES, row))
        entry["repeat"] = bool(row[-1])
        entries.append(entry)
    journal._mark_repeats(entries)
    journal._mark_groups(entries)
    return [e for e in entries if start <= journal._moment(e) < end]


def _pieces(c, location_id, start, end):
    """The reports of [start, end), oldest piece first, never all of them at once.

    Each piece is loaded with its neighbours, so repeats and groups stay exact.
    """
    margin = journal.REPEAT_SPAN_US
    low, high = c.execute("SELECT min(received_at), max(received_at) FROM lightning_reports WHERE location_id=? "
                          "AND received_at>=? AND received_at<?",
                          (location_id, max(0, start - margin), end + margin)).fetchone()
    if low is None:
        return
    position, last = max(start, low - margin), min(end, high + margin)
    while position < last:
        # Skip stretches without any report.
        following = c.execute("SELECT min(received_at) FROM lightning_reports WHERE location_id=? "
                              "AND received_at>=?", (location_id, max(0, position - margin))).fetchone()[0]
        if following is None:
            return
        position = max(position, following - margin)
        if position >= last:
            return
        span = _PIECE_US
        while span > _PIECE_MIN_US and _count(c, location_id, position, min(last, position + span)) > PIECE_REPORTS:
            span //= 2
        stop = min(last, position + span)
        yield _load(c, location_id, position, stop)
        position = stop


def _empty(key, start, end):
    return {"key": key, "start": start, "end": end, "counted": 0, "repeats": 0, "double": 0,
            "multiple": 0, "min_distance_m": None, "gap_us": 0, "sessions": 0}


def _location(c, location_id, tz, granularity, start, end, max_distance_m, now):
    name, lat, lon, record, alarm, monitor, paused, recording = c.execute(
        "SELECT name,lat,lon,record_radius_m,alarm_radius_m,monitor_enabled,paused,record_enabled "
        "FROM locations WHERE location_id=?", (location_id,)).fetchone()
    first = c.execute(
        "SELECT min(t) FROM (SELECT min(received_at) AS t FROM lightning_reports WHERE location_id=? "
        "UNION ALL SELECT min(started_at) FROM source_gaps WHERE location_id=?)",
        (location_id, location_id)).fetchone()[0]
    buckets, bounds = {}, [0, 0, None]

    def bucket(moment):
        cached = bounds[2]
        if cached is None or not bounds[0] <= moment < bounds[1]:
            key, begin, after = _period(_local(moment, tz).date(), granularity)
            bounds[0], bounds[1] = _midnight(begin, tz), _midnight(after, tz)
            cached = bounds[2] = buckets.setdefault(key, _empty(key, bounds[0], bounds[1]))
        return cached

    hours, steps = [0] * 24, [0] * (len(DISTANCE_STEPS_M) + 1)
    totals = Counter()
    nearest = None
    strikes, placed = deque(maxlen=MAX_REPORTS), 0     # newest counted strikes, for the places
    for piece in _pieces(c, location_id, start, end):
        for entry in sorted(piece, key=journal._moment):
            if max_distance_m is not None and entry["distance_m"] > max_distance_m:
                continue
            if not entry["repeat"]:
                strikes.append(journal._Strike(*(entry[k] for k in journal._Strike.__slots__[:-1])))
                placed += 1
            moment, distance = journal._moment(entry), entry["distance_m"]
            target = bucket(moment)
            totals["reports"] += 1
            if entry["repeat"]:
                target["repeats"] += 1
                totals["repeats"] += 1
                continue
            target["counted"] += 1
            totals["counted"] += 1
            if entry["status"] in ("double", "multiple"):
                target[entry["status"]] += 1
                totals[entry["status"]] += 1
            if target["min_distance_m"] is None or distance < target["min_distance_m"]:
                target["min_distance_m"] = distance
            if nearest is None or distance < nearest:
                nearest = distance
            hours[_local(moment, tz).hour] += 1
            steps[next((i for i, limit in enumerate(DISTANCE_STEPS_M) if distance <= limit),
                       len(DISTANCE_STEPS_M))] += 1

    # Sessions are shared history of the location; the distance filter does not apply.
    sessions = c.execute(
        "SELECT started_at,last_event_at,status,event_count,min_distance_m,gap_seen FROM sessions "
        "WHERE location_id=? AND last_event_at>=? AND started_at<? ORDER BY started_at DESC",
        (location_id, start, end)).fetchall()
    for row in sessions:
        bucket(max(row[0], start))["sessions"] += 1
    durations = [row[1] - row[0] for row in sessions]

    gap_rows = c.execute(
        "SELECT started_at,ended_at,cause FROM source_gaps WHERE (location_id=? OR location_id IS NULL) "
        "AND started_at<? AND (ended_at IS NULL OR ended_at>?) ORDER BY started_at",
        (location_id, end, start)).fetchall()
    stop = min(end, now)
    clipped = [(max(a, start), min(now if b is None else b, stop)) for a, b, _ in gap_rows]
    merged = _merged([(a, b) for a, b in clipped if b > a])
    for a, b in merged:
        moment = a
        # A very long gap must not create thousands of empty periods.
        for _ in range(MAX_BUCKETS):
            if moment >= b:
                break
            target = bucket(moment)
            target["gap_us"] += min(b, target["end"]) - moment
            moment = target["end"]

    listed = sorted(buckets.values(), key=lambda p: p["start"], reverse=True)
    for period in listed:
        if period["gap_us"]:
            period["coverage"] = "gap"
        elif first is None or period["start"] < first or period["end"] > now:
            period["coverage"] = "partial"
        else:
            period["coverage"] = "no_gap_recorded"
    hotspots = journal._hotspots(list(strikes), HOTSPOT_MIN, HOTSPOT_RADIUS_M, tz)[0]
    return {
        "location_id": location_id, "name": name, "lat": lat, "lon": lon,
        "record_radius_m": record, "alarm_radius_m": alarm,
        "monitor_enabled": bool(monitor), "paused": bool(paused), "record_enabled": bool(recording),
        "recorded_since": first,
        "totals": {**{k: totals[k] for k in ("reports", "counted", "repeats", "double", "multiple")},
                   "min_distance_m": nearest},
        "periods": listed[:MAX_BUCKETS], "periods_truncated": len(listed) > MAX_BUCKETS,
        "hours": hours,
        "distances": [{"up_to_m": limit, "count": count}
                      for limit, count in zip((*DISTANCE_STEPS_M, None), steps)],
        "sessions": {"total": len(sessions), "duration_us": sum(durations),
                     "longest_us": max(durations, default=0),
                     "recent": [dict(zip(("started_at", "last_event_at", "status", "event_count",
                                          "min_distance_m", "gap_seen"), row))
                                for row in sessions[:RECENT_SESSIONS]]},
        "gaps": {"count": len(gap_rows), "total_us": sum(b - a for a, b in merged),
                 "by_cause": dict(Counter(row[2] for row in gap_rows))},
        "hotspots": hotspots[:10], "hotspot_total": len(hotspots),
        "hotspot_capped": placed > len(strikes),
    }


def evaluate(c, *, location_ids, time_zone, granularity, now, from_day=None, to_day=None,
             max_distance_m=None):
    tz = journal.zone(time_zone)
    start = _midnight(from_day or _FIRST_DAY, tz)
    end = _midnight((to_day or _local(now, tz).date()) + timedelta(days=1), tz)
    if sum(_count(c, i, start, end) for i in location_ids) > MAX_EVALUATED:
        raise RangeTooLarge("range_too_large")
    return {"read_only": True, "time_zone": time_zone, "granularity": granularity, "generated_at": now,
            "from_day": None if from_day is None else from_day.isoformat(),
            "to_day": None if to_day is None else to_day.isoformat(),
            "locations": [_location(c, i, tz, granularity, start, end, max_distance_m, now)
                          for i in location_ids]}
