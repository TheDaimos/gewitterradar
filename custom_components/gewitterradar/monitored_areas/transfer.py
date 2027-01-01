"""Read-only export of own locations and preview of an export file (MA-044/045).

Only locations linked to the asking profile are read or compared. Notification
device keys, users and profile ids never leave the database. The preview reads
nothing from disk and writes nothing; taking data over is not implemented.
"""
from __future__ import annotations

import math

FORMAT = "gewitterradar-ma-export"
FORMAT_VERSION = 1
MAX_LOCATIONS = 100
EVENT_PAGE = 2000
SAME_PLACE_M = 5        # only rounding differences
NEARBY_M = 200          # worth mentioning, never merged
_LOCATION = ("name", "lat", "lon", "record_radius_m", "alarm_radius_m", "alarm_radius_linked", "mode",
             "monitor_enabled", "paused", "record_enabled")
_SETTINGS = ("push_enabled", "critical_enabled", "closure_enabled", "status_push", "notification_mode",
             "quiet_minutes")
_EVENT = ("source_key", "observed_at", "received_at", "time_quality", "strike_lat", "strike_lon",
          "location_lat", "location_lon", "distance_m", "record_radius_m", "alarm_radius_m", "provenance_json")
_OWN = ("SELECT l.location_id,p.link_id FROM locations l JOIN profile_links p ON p.location_id=l.location_id "
        "WHERE p.ha_user_id=? AND p.vault_profile_id=?")


class NotOwned(LookupError):
    pass


def _own(c, actor_user_id, profile_id):
    return dict(c.execute(_OWN, (actor_user_id, profile_id)))


def manifest(c, *, actor_user_id, profile_id, location_ids, now):
    own = _own(c, actor_user_id, profile_id)
    if any(i not in own for i in location_ids):
        raise NotOwned("not_found")
    found = []
    for location_id in location_ids:
        row = c.execute(f"SELECT {','.join(_LOCATION)} FROM locations WHERE location_id=?", (location_id,)).fetchone()
        entry = {"location_id": location_id, **dict(zip(_LOCATION, row))}
        settings = c.execute(f"SELECT {','.join(_SETTINGS)} FROM profile_preferences WHERE link_id=?",
                             (own[location_id],)).fetchone()
        entry["own_settings"] = None if settings is None else dict(zip(_SETTINGS, settings))
        entry["own_notify_target_count"] = c.execute(
            "SELECT count(*) FROM notification_targets WHERE link_id=?", (own[location_id],)).fetchone()[0]
        tracker = c.execute("SELECT display_name,actual_entity_id FROM tracker_refs WHERE location_id=?",
                            (location_id,)).fetchone()
        entry["tracker"] = None if tracker is None else {"display_name": tracker[0], "entity_id": tracker[1]}
        entry["report_count"] = c.execute(
            "SELECT count(*) FROM lightning_reports WHERE location_id=?", (location_id,)).fetchone()[0]
        entry["sessions"] = [dict(zip(("started_at", "last_event_at", "status", "event_count", "min_distance_m",
                                       "gap_seen"), s)) for s in c.execute(
            "SELECT started_at,last_event_at,status,event_count,min_distance_m,gap_seen FROM sessions "
            "WHERE location_id=? ORDER BY started_at", (location_id,))]
        entry["gaps"] = [dict(zip(("started_at", "ended_at", "cause"), g)) for g in c.execute(
            "SELECT started_at,ended_at,cause FROM source_gaps WHERE location_id=? OR location_id IS NULL "
            "ORDER BY started_at", (location_id,))]
        found.append(entry)
    return {"read_only": True, "format": FORMAT, "format_version": FORMAT_VERSION,
            "schema_version": c.execute("PRAGMA user_version").fetchone()[0], "created_at": now,
            # Reports arriving after this moment are not part of the package.
            "until": now, "locations": found}


def events(c, *, actor_user_id, profile_id, location_id, until, after=None, limit=EVENT_PAGE):
    """Stored reports, unchanged, oldest reception first."""
    if location_id not in _own(c, actor_user_id, profile_id):
        raise NotOwned("not_found")
    moment, report = after or (-1, "")
    rows = c.execute(
        f"SELECT report_id,{','.join(_EVENT)} FROM lightning_reports WHERE location_id=? AND received_at<=? "
        "AND (received_at>? OR (received_at=? AND report_id>?)) ORDER BY received_at,report_id LIMIT ?",
        (location_id, until, moment, moment, report, limit)).fetchall()
    entries = [dict(zip(("report_id", *_EVENT), row)) for row in rows]
    return {"read_only": True, "entries": entries,
            "next": [entries[-1]["received_at"], entries[-1]["report_id"]] if len(entries) == limit else None}


def _metres(a, b):
    mean = math.radians((a["lat"] + b["lat"]) / 2)
    east = ((b["lon"] - a["lon"] + 180) % 360 - 180) * math.cos(mean)
    return math.hypot(b["lat"] - a["lat"], east) * 111_195


def _problems(entry):
    def number(key, low, high):
        value = entry.get(key)
        return type(value) in (int, float) and math.isfinite(value) and low <= value <= high

    found = []
    name = entry.get("name")
    if not isinstance(name, str) or not 0 < len(name.strip()) <= 200:
        found.append("name")
    if not number("lat", -90, 90) or not number("lon", -180, 180):
        found.append("coordinates")
    if not number("record_radius_m", 0, 100_000) or not number("alarm_radius_m", 0, 100_000):
        found.append("radius")
    return found


def preview(c, *, actor_user_id, profile_id, package):
    """What an import would meet. Compares by coordinates, never by name."""
    if (not isinstance(package, dict) or set(package) != {"format", "format_version", "locations"}
            or package["format"] != FORMAT or not isinstance(package["locations"], list)
            or not 1 <= len(package["locations"]) <= MAX_LOCATIONS
            or not all(isinstance(e, dict) for e in package["locations"])):
        raise ValueError("package")
    if package["format_version"] != FORMAT_VERSION:
        raise ValueError("format_version")
    own = _own(c, actor_user_id, profile_id)
    existing = [dict(zip(("location_id", "name", "lat", "lon"), row)) for row in c.execute(
        "SELECT location_id,name,lat,lon FROM locations") if row[0] in own]
    result = []
    for entry in package["locations"]:
        problems = _problems(entry)
        match, distance = None, None
        if not problems:
            near = min(existing, key=lambda other: _metres(entry, other), default=None)
            if near is not None and _metres(entry, near) <= NEARBY_M:
                match, distance = near, round(_metres(entry, near))
        state = ("invalid" if problems else "new" if match is None
                 else "same_place" if distance <= SAME_PLACE_M else "nearby")
        result.append({"name": str(entry.get("name", ""))[:200], "state": state, "problems": problems,
                       "match_name": None if match is None else match["name"], "distance_m": distance,
                       "report_count": entry.get("report_count") if type(entry.get("report_count")) is int else None})
    return {"read_only": True, "changes_made": False, "locations": result}
