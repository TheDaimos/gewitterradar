"""Read-only lightning journal: day summaries and pages of stored reports.

Callers have already authorised the location. Nothing here writes. `until` is the
reception time of a snapshot, so that paging stays stable while strikes arrive.
"""
from __future__ import annotations

from datetime import datetime, time as clock, timedelta, timezone
from zoneinfo import ZoneInfo

PAGE_MAX = 500
_EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
_TIME = "COALESCE(observed_at,received_at)"
_REPEAT = "COALESCE(json_extract(provenance_json,'$.repeat_status'),'')='same_normalized_event'"
SORTS = {
    "time_desc": f"{_TIME} DESC, received_at DESC, report_id DESC",
    "time_asc": f"{_TIME}, received_at, report_id",
    "distance_asc": f"distance_m, {_TIME} DESC, report_id",
    "distance_desc": f"distance_m DESC, {_TIME} DESC, report_id",
}


def _micros(moment):
    return (moment - _EPOCH) // timedelta(microseconds=1)


def zone(name):
    if not isinstance(name, str) or not 0 < len(name) <= 64:
        raise ValueError("invalid time zone")
    try:
        return ZoneInfo(name)
    except Exception as exc:
        raise ValueError("invalid time zone") from exc


def _filters(location_id, until, max_distance_m, hide_repeats):
    where, args = "location_id=? AND received_at<=?", [location_id, until]
    if max_distance_m is not None:
        where += " AND distance_m<=?"
        args.append(max_distance_m)
    if hide_repeats:
        where += f" AND NOT ({_REPEAT})"
    return where, args


def days(c, location_id, time_zone, max_distance_m=None, hide_repeats=False):
    """Local calendar days with reports, newest first, plus location and gaps."""
    tz = zone(time_zone)
    until = c.execute("SELECT COALESCE(max(received_at),0) FROM lightning_reports WHERE location_id=?",
                      (location_id,)).fetchone()[0]
    where, args = _filters(location_id, until, max_distance_m, hide_repeats)
    found = {}
    current, start, end = None, 0, 0
    for moment, distance, repeat in c.execute(
            f"SELECT {_TIME},distance_m,{_REPEAT} FROM lightning_reports WHERE {where} ORDER BY 1 DESC", args):
        if current is None or not start <= moment < end:
            day = (_EPOCH + timedelta(microseconds=moment)).astimezone(tz).date()
            start = _micros(datetime.combine(day, clock(), tz))
            end = _micros(datetime.combine(day + timedelta(days=1), clock(), tz))
            current = found.setdefault(day.isoformat(), {
                "day": day.isoformat(), "start": start, "end": end,
                "count": 0, "repeats": 0, "min_distance_m": distance})
        current["count"] += 1
        current["repeats"] += int(bool(repeat))
        current["min_distance_m"] = min(current["min_distance_m"], distance)
    location = c.execute(
        "SELECT name,lat,lon,record_radius_m,alarm_radius_m FROM locations WHERE location_id=?",
        (location_id,)).fetchone()
    gaps = [{"started_at": a, "ended_at": b, "cause": cause} for a, b, cause in c.execute(
        "SELECT started_at,ended_at,cause FROM source_gaps WHERE location_id=? OR location_id IS NULL "
        "ORDER BY started_at DESC LIMIT 500", (location_id,))]
    return {"days": sorted(found.values(), key=lambda d: d["day"], reverse=True), "until": until,
            "location": dict(zip(("name", "lat", "lon", "record_radius_m", "alarm_radius_m"), location)),
            "gaps": gaps, "read_only": True}


def page(c, location_id, *, start, end, until, sort="time_desc", offset=0, limit=100,
         max_distance_m=None, hide_repeats=False):
    """One page of the reports whose time lies in [start, end)."""
    where, args = _filters(location_id, until, max_distance_m, hide_repeats)
    where += f" AND {_TIME}>=? AND {_TIME}<?"
    args += [start, end]
    total = c.execute(f"SELECT count(*) FROM lightning_reports WHERE {where}", args).fetchone()[0]
    names = ("report_id", "source_key", "observed_at", "received_at", "distance_m",
             "strike_lat", "strike_lon", "location_lat", "location_lon", "record_radius_m", "repeat")
    rows = c.execute(
        "SELECT report_id,source_key,observed_at,received_at,distance_m,strike_lat,strike_lon,"
        f"location_lat,location_lon,record_radius_m,{_REPEAT} FROM lightning_reports WHERE {where} "
        f"ORDER BY {SORTS[sort]} LIMIT ? OFFSET ?", (*args, limit, offset))
    entries = [dict(zip(names, row)) for row in rows]
    for entry in entries:
        entry["repeat"] = bool(entry["repeat"])
    return {"entries": entries, "total": total, "offset": offset, "read_only": True}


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
    allowed = {"location_id", "hide_repeats", "max_distance_m"}
    if op == "journal_days":
        allowed |= {"time_zone"}
        zone(payload.get("time_zone"))
        result["time_zone"] = payload["time_zone"]
    else:
        allowed |= {"start", "end", "until", "sort", "offset", "limit"}
        for name in ("start", "end", "until"):
            result[name] = integer(name, 0, 2**53)
        result["offset"] = integer("offset", 0, 10_000_000, 0)
        result["limit"] = integer("limit", 1, PAGE_MAX, 100)
        result["sort"] = payload.get("sort", "time_desc")
        if result["sort"] not in SORTS:
            raise ValueError("sort")
    if not set(payload) <= allowed or "location_id" not in payload:
        raise ValueError("payload")
    return result
