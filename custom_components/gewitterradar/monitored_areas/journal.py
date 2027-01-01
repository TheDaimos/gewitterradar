"""Read-only lightning journal: day summaries and pages of stored reports.

Callers have already authorised the location. Nothing here writes. `until` is the
reception time of a snapshot, so that paging stays stable while strikes arrive.

Status, repeats and frequent strike places are derived while reading. Stored
reports are never changed.

Only the time window that is shown gets loaded. All deliveries of one strike carry
the same published time, so repeats are exact inside such a window. Frequent
strike places are the exception: they need the history and are capped.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import datetime, time as clock, timedelta, timezone
from zoneinfo import ZoneInfo

PAGE_MAX = 500
_EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
_REPEAT = "COALESCE(json_extract(provenance_json,'$.repeat_status'),'')='same_normalized_event'"
# Same published strike time and position delivered again within this span.
REPEAT_SPAN_US = 24 * 3600 * 1_000_000
# Separate strikes this close together in time and place are shown as one group.
GROUP_US = 1_000_000
GROUP_M = 1000
HOTSPOT_LIMIT = 100
DAYS_DEFAULT, DAYS_MAX = 30, 90
DAYS_SCANNED = 200                 # days looked at per request when filters hide most of them
WINDOW_MAX_US = 32 * 24 * 3600 * 1_000_000
MAX_REPORTS = 200_000
_MARGIN_US = 60 * 1_000_000        # neighbours that can belong to the same group


class RangeTooLarge(ValueError):
    """More reports than one evaluation may load."""


def _micros(moment):
    return (moment - _EPOCH) // timedelta(microseconds=1)


def zone(name):
    if not isinstance(name, str) or not 0 < len(name) <= 64:
        raise ValueError("invalid time zone")
    try:
        return ZoneInfo(name)
    except Exception as exc:
        raise ValueError("invalid time zone") from exc


_NAMES = ("report_id", "source_key", "observed_at", "received_at", "distance_m",
          "strike_lat", "strike_lon", "location_lat", "location_lon", "record_radius_m", "origin")
SORTS = {
    "time_desc": (lambda e: (_moment(e), e["received_at"], e["report_id"]), True),
    "time_asc": (lambda e: (_moment(e), e["received_at"], e["report_id"]), False),
    "distance_asc": (lambda e: (e["distance_m"], -_moment(e), e["report_id"]), False),
    "distance_desc": (lambda e: (-e["distance_m"], -_moment(e), e["report_id"]), False),
}
# One snapshot is read again for every page of it; keep the last one.
_CACHE: dict = {}
_SPOTS: dict = {}     # clustering a long history takes seconds; pages must not repeat it


class _Strike:
    """The few fields frequent places need; half the memory of a dictionary."""

    __slots__ = ("report_id", "source_key", "observed_at", "received_at", "strike_lat", "strike_lon", "repeat")
    __getitem__ = object.__getattribute__
    __setitem__ = object.__setattr__

    def __init__(self, report_id, source_key, observed_at, received_at, strike_lat, strike_lon, repeat=False):
        self.report_id, self.source_key = report_id, source_key
        self.observed_at, self.received_at = observed_at, received_at
        self.strike_lat, self.strike_lon, self.repeat = strike_lat, strike_lon, repeat


def _moment(entry):
    return entry["received_at"] if entry["observed_at"] is None else entry["observed_at"]


def _metres(a, b):
    mean = math.radians((a["strike_lat"] + b["strike_lat"]) / 2)
    east = ((b["strike_lon"] - a["strike_lon"] + 180) % 360 - 180) * math.cos(mean)
    return math.hypot(b["strike_lat"] - a["strike_lat"], east) * 111_195


def _mark_repeats(entries):
    counted = {}
    for entry in sorted(entries, key=lambda e: (e["received_at"], e["report_id"])):
        if entry["observed_at"] is None:
            continue
        key = (entry["source_key"], entry["observed_at"],
               round(entry["strike_lat"], 5), round(entry["strike_lon"], 5))
        first = counted.get(key)
        if first is not None and entry["received_at"] - first <= REPEAT_SPAN_US:
            entry["repeat"] = True
        elif not entry["repeat"]:
            counted[key] = entry["received_at"]


def _mark_groups(entries):
    """single, double or multiple for counted strikes; repeat otherwise."""
    strikes = sorted((e for e in entries if not e["repeat"]), key=_moment)
    parent = list(range(len(strikes)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    low = 0
    for i, strike in enumerate(strikes):
        while _moment(strike) - _moment(strikes[low]) > GROUP_US:
            low += 1
        if strike["observed_at"] is None:
            continue
        for j in range(low, i):
            if (strikes[j]["observed_at"] is not None and root(i) != root(j)
                    and _metres(strike, strikes[j]) <= GROUP_M):
                parent[root(j)] = root(i)
    size = defaultdict(int)
    for i in range(len(strikes)):
        size[root(i)] += 1
    for i, strike in enumerate(strikes):
        strike["status"] = {1: "counted", 2: "double"}.get(size[root(i)], "multiple")
    for entry in entries:
        if entry["repeat"]:
            entry["status"] = "repeat"


def _entries(rows):
    entries = []
    for row in rows:
        entry = dict(zip(_NAMES, row))
        entry["repeat"] = bool(row[-1])
        entries.append(entry)
    _mark_repeats(entries)
    _mark_groups(entries)
    return entries


def _cached(c, key, load):
    """Keep the last window: the next page of the same view reads it again."""
    path = c.execute("PRAGMA database_list").fetchone()[2]
    key = (path, *key)
    if path and key in _CACHE:
        return _CACHE[key]
    value = load()
    _CACHE.clear()
    if path:
        _CACHE[key] = value
    return value


def _window(c, location_id, start, end, until):
    """Reports whose time lies in [start, end)."""
    low, high = max(0, start - _MARGIN_US), end + _MARGIN_US
    observed = "location_id=? AND observed_at>=? AND observed_at<? AND received_at<=?"
    unobserved = "location_id=? AND observed_at IS NULL AND received_at>=? AND received_at<? AND received_at<=?"
    bounds = (location_id, low, high, until)
    count = sum(c.execute(f"SELECT count(*) FROM lightning_reports WHERE {where}", bounds).fetchone()[0]
                for where in (observed, unobserved))
    if count > MAX_REPORTS:
        raise RangeTooLarge("range_too_large")

    def load():
        select = f"SELECT {','.join(_NAMES)},{_REPEAT} FROM lightning_reports WHERE "
        entries = _entries(c.execute(f"{select}{observed} UNION ALL {select}{unobserved}", bounds + bounds))
        return [e for e in entries if start <= _moment(e) < end]

    return _cached(c, (location_id, start, end, until, count), load)


def _latest(c, location_id, before, until):
    """Time of the newest report older than before, or None."""
    found = [c.execute(
        "SELECT max(observed_at) FROM lightning_reports WHERE location_id=? AND observed_at<? AND received_at<=?",
        (location_id, before, until)).fetchone()[0], c.execute(
        "SELECT max(received_at) FROM lightning_reports INDEXED BY idx_reports_observed "
        "WHERE location_id=? AND observed_at IS NULL "
        "AND received_at<? AND received_at<=?", (location_id, before, until)).fetchone()[0]]
    return max((value for value in found if value is not None), default=None)


def _history(c, location_id, until):
    """The newest reports for frequent strike places; True when older ones are left out."""
    count = c.execute("SELECT count(*) FROM lightning_reports WHERE location_id=? AND received_at<=?",
                      (location_id, until)).fetchone()[0]
    def load():
        # Only what places need; the journal columns would double the memory.
        source = {}     # one shared string per source instead of one per row
        entries = [_Strike(r[0], source.setdefault(r[1], r[1]), r[2], r[3], r[4], r[5], bool(r[6]))
                   for r in c.execute(
                       "SELECT report_id,source_key,observed_at,received_at,strike_lat,strike_lon,"
                       f"{_REPEAT} FROM lightning_reports WHERE location_id=? AND received_at<=? "
                       "ORDER BY received_at DESC LIMIT ?", (location_id, until, MAX_REPORTS))]
        _mark_repeats(entries)
        return entries

    entries = _cached(c, (location_id, "history", until, count), load)
    return entries, count > MAX_REPORTS


def _hotspots(entries, min_hits, radius_m, tz):
    """Places struck on several separate occasions. Strikes within one second are one hit."""
    strikes = [e for e in entries if not e["repeat"]]
    if not strikes:
        return [], set()
    step_lat = radius_m / 111_195
    widest = max(abs(e["strike_lat"]) for e in strikes)
    step_lon = step_lat / max(0.05, math.cos(math.radians(min(widest, 89))))
    cell = lambda e: (math.floor(e["strike_lat"] / step_lat), math.floor(e["strike_lon"] / step_lon))
    grid = defaultdict(list)
    for index, strike in enumerate(strikes):
        grid[cell(strike)].append(index)
    near = lambda key: ((key[0] + y, key[1] + x) for y in (-1, 0, 1) for x in (-1, 0, 1))
    density = {key: sum(len(grid.get(n, ())) for n in near(key)) for key in list(grid)}
    order = sorted(range(len(strikes)), key=lambda i: (-density[cell(strikes[i])], _moment(strikes[i]),
                                                       strikes[i]["report_id"]))
    used, found, members = set(), [], set()
    for seed in order:
        if seed in used:
            continue
        cluster = []
        for key in near(cell(strikes[seed])):
            bucket = grid.get(key)
            if not bucket:
                continue
            rest = []
            for i in bucket:
                (cluster if _metres(strikes[seed], strikes[i]) <= radius_m else rest).append(i)
            grid[key] = rest
        used.update(cluster)
        moments = sorted(_moment(strikes[i]) for i in cluster)
        hits, last = 0, None
        for moment in moments:
            if last is None or moment - last > GROUP_US:
                hits += 1
            last = moment
        if hits < min_hits:
            continue
        members.update(strikes[i]["report_id"] for i in cluster)
        found.append({
            "lat": round(sum(strikes[i]["strike_lat"] for i in cluster) / len(cluster), 5),
            "lon": round(sum(strikes[i]["strike_lon"] for i in cluster) / len(cluster), 5),
            "hits": hits, "strikes": len(cluster),
            "days": len({(_EPOCH + timedelta(microseconds=m)).astimezone(tz).date() for m in moments}),
            "first_at": moments[0], "last_at": moments[-1]})
    found.sort(key=lambda h: (-h["hits"], -h["days"], -h["last_at"]))
    return found, members


def _select(entries, max_distance_m, hide_repeats, members=None):
    return [e for e in entries
            if (max_distance_m is None or e["distance_m"] <= max_distance_m)
            and not (hide_repeats and e["repeat"])
            and (members is None or e["report_id"] in members)]


def _places(c, location_id, until, min_hits, radius_m, tz):
    history, capped = _history(c, location_id, until)
    path = c.execute("PRAGMA database_list").fetchone()[2]
    count = c.execute("SELECT count(*) FROM lightning_reports WHERE location_id=? AND received_at<=?",
                      (location_id, until)).fetchone()[0]
    key = (path, location_id, until, count, min_hits, radius_m, str(tz))
    found = _SPOTS.get(key) if path else None
    if found is None:
        found = _hotspots(history, min_hits, radius_m, tz)
        _SPOTS.clear()
        if path:
            _SPOTS[key] = found
    return (*found, capped)


def days(c, location_id, time_zone, max_distance_m=None, hide_repeats=False,
         hotspot_min=None, hotspot_radius_m=1000, until=None, before=None, limit=DAYS_DEFAULT):
    """Local calendar days with reports, newest first, plus location and gaps.

    At most `limit` days per call; `next` continues with older ones.
    """
    tz = zone(time_zone)
    if until is None:
        until = c.execute("SELECT COALESCE(max(received_at),0) FROM lightning_reports WHERE location_id=?",
                          (location_id,)).fetchone()[0]
    hotspots, members, capped = [], None, False
    if hotspot_min is not None:
        hotspots, members, capped = _places(c, location_id, until, hotspot_min, hotspot_radius_m, tz)
    found, cursor, scanned = [], 2**62 if before is None else before, 0
    while len(found) < limit and scanned < DAYS_SCANNED:
        newest = _latest(c, location_id, cursor, until)
        if newest is None:
            break
        day = (_EPOCH + timedelta(microseconds=newest)).astimezone(tz).date()
        start = _micros(datetime.combine(day, clock(), tz))
        end = _micros(datetime.combine(day + timedelta(days=1), clock(), tz))
        chosen = _select(_window(c, location_id, start, end, until), max_distance_m, hide_repeats, members)
        if chosen:
            found.append({"day": day.isoformat(), "start": start, "end": end, "count": len(chosen),
                          "repeats": sum(e["repeat"] for e in chosen),
                          "min_distance_m": min(e["distance_m"] for e in chosen)})
        cursor, scanned = start, scanned + 1
    location = c.execute(
        "SELECT name,lat,lon,record_radius_m,alarm_radius_m FROM locations WHERE location_id=?",
        (location_id,)).fetchone()
    gaps = [{"started_at": a, "ended_at": b, "cause": cause} for a, b, cause in c.execute(
        "SELECT started_at,ended_at,cause FROM source_gaps WHERE location_id=? OR location_id IS NULL "
        "ORDER BY started_at DESC LIMIT 500", (location_id,))]
    return {"days": found, "until": until,
            "next": None if _latest(c, location_id, cursor, until) is None else cursor,
            "location": dict(zip(("name", "lat", "lon", "record_radius_m", "alarm_radius_m"), location)),
            "gaps": gaps, "hotspots": hotspots[:HOTSPOT_LIMIT], "hotspot_total": len(hotspots),
            "hotspot_capped": capped, "read_only": True}


def page(c, location_id, *, start, end, until, sort="time_desc", offset=0, limit=100,
         max_distance_m=None, hide_repeats=False, hotspot_min=None, hotspot_radius_m=1000,
         time_zone=None):
    """One page of the reports whose time lies in [start, end)."""
    members = None
    if hotspot_min is not None:
        tz = zone(time_zone) if time_zone else timezone.utc
        members = _places(c, location_id, until, hotspot_min, hotspot_radius_m, tz)[1]
    chosen = _select(_window(c, location_id, start, end, until), max_distance_m, hide_repeats, members)
    key, reverse = SORTS[sort]
    chosen = sorted(chosen, key=key, reverse=reverse)
    return {"entries": [dict(e) for e in chosen[offset:offset + limit]], "total": len(chosen),
            "offset": offset, "read_only": True}


def arguments(op, payload):
    """Validate the client payload; raise ValueError on anything unexpected."""
    def integer(name, low, high, default=None):
        value = payload.get(name, default)
        if type(value) is not int or not low <= value <= high:
            raise ValueError(name)
        return value

    result = {"hide_repeats": payload.get("hide_repeats", False),
              "max_distance_m": payload.get("max_distance_m")}
    if type(result["hide_repeats"]) is not bool:
        raise ValueError("hide_repeats")
    if result["max_distance_m"] is not None:
        result["max_distance_m"] = integer("max_distance_m", 0, 50_000_000)
    allowed = {"location_id", "hide_repeats", "max_distance_m", "hotspot_min", "hotspot_radius_m"}
    if payload.get("hotspot_min") is not None:
        result["hotspot_min"] = integer("hotspot_min", 2, 100)
        result["hotspot_radius_m"] = integer("hotspot_radius_m", 100, 5000, 1000)
    elif "hotspot_radius_m" in payload:
        raise ValueError("hotspot_radius_m")
    if op == "journal_days":
        allowed |= {"time_zone", "until", "before", "limit"}
        zone(payload.get("time_zone"))
        result["time_zone"] = payload["time_zone"]
        for name in ("until", "before"):
            if name in payload:
                result[name] = integer(name, 0, 2**62)
        result["limit"] = integer("limit", 1, DAYS_MAX, DAYS_DEFAULT)
    else:
        allowed |= {"start", "end", "until", "sort", "offset", "limit"}
        for name in ("start", "end", "until"):
            result[name] = integer(name, 0, 2**53)
        result["offset"] = integer("offset", 0, 10_000_000, 0)
        result["limit"] = integer("limit", 1, PAGE_MAX, 100)
        if result["end"] - result["start"] > WINDOW_MAX_US:
            raise ValueError("window")
        result["sort"] = payload.get("sort", "time_desc")
        if result["sort"] not in SORTS:
            raise ValueError("sort")
    if not set(payload) <= allowed or "location_id" not in payload:
        raise ValueError("payload")
    return result
