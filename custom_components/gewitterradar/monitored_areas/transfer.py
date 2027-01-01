"""Export of own locations, preview and writing import of such a file (MA-044/045).

Only locations linked to the asking profile are read or compared. Notification
device keys, users and profile ids never leave the database, and none are taken
from a file. The preview writes nothing.

Writing import, stage 1: only new locations are created, always with monitoring,
push, event bus and HA entities off. Existing locations are never changed or
merged. Stored reports and closed gaps may be taken over into those new
locations, marked as imported; they create no session, message or event.
"""
from __future__ import annotations

import hashlib
import json
import math
from uuid import UUID, uuid4

from .journal import _REPEAT, REPEAT_SPAN_US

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
        entry["summary"] = _summary(c, location_id, entry["gaps"])
        found.append(entry)
    return {"read_only": True, "format": FORMAT, "format_version": FORMAT_VERSION,
            "schema_version": c.execute("PRAGMA user_version").fetchone()[0], "created_at": now,
            # Reports arriving after this moment are not part of the package.
            "until": now, "locations": found}


def _summary(c, location_id, gaps):
    """What the history covers; counted and repeated reports as the journal shows them."""
    counted, total, repeats, imported, first, last = {}, 0, 0, 0, None, None
    for source, observed, lat, lon, received, marked, origin in c.execute(
            f"SELECT source_key,observed_at,strike_lat,strike_lon,received_at,{_REPEAT},origin "
            "FROM lightning_reports WHERE location_id=? ORDER BY received_at,report_id", (location_id,)):
        total += 1
        imported += origin == "imported"
        first = received if first is None else first
        last = received
        repeat = bool(marked)
        if observed is not None:
            key = (source, observed, round(lat, 5), round(lon, 5))
            before = counted.get(key)
            if before is not None and received - before <= REPEAT_SPAN_US:
                repeat = True
            elif not repeat:
                counted[key] = received
        repeats += repeat
    return {"first_received_at": first, "last_received_at": last, "counted": total - repeats,
            "repeats": repeats, "imported": imported, "gaps": len(gaps),
            "open_gaps": sum(g["ended_at"] is None for g in gaps),
            "incomplete_import": any(g["cause"] == INCOMPLETE for g in gaps)}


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
    if not isinstance(name, str) or not 0 < len(name.strip()) <= 120:
        found.append("name")
    if not number("lat", -90, 90) or not number("lon", -180, 180):
        found.append("coordinates")
    if not number("record_radius_m", 0, 100_000) or not number("alarm_radius_m", 0, 100_000):
        found.append("radius")
    return found


def preview(c, *, actor_user_id, profile_id, package, is_admin=False):
    """What an import would meet. Compares by coordinates, never by name."""
    if (not isinstance(package, dict) or set(package) != {"format", "format_version", "locations"}
            or package["format"] != FORMAT or not isinstance(package["locations"], list)
            or not 1 <= len(package["locations"]) <= MAX_LOCATIONS
            or not all(isinstance(e, dict) for e in package["locations"])):
        raise ValueError("package")
    if package["format_version"] != FORMAT_VERSION:
        raise ValueError("format_version")
    own = _own(c, actor_user_id, profile_id)
    everything = [dict(zip(("location_id", "name", "lat", "lon"), row)) for row in c.execute(
        "SELECT location_id,name,lat,lon FROM locations")]
    existing = [place for place in everything if place["location_id"] in own]
    others = [place for place in everything if place["location_id"] not in own]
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
        if state == "same_place":
            resume = _resumable(c, actor_user_id, match["location_id"])
            if resume is not None:
                result[-1]["resume"] = resume
        # Only administrators may learn that another profile already watches this spot
        # (no name); sharing that location avoids a second, separate history.
        if is_admin and state in ("new", "nearby"):
            result[-1]["elsewhere"] = any(_metres(entry, other) <= SAME_PLACE_M for other in others)
    return {"read_only": True, "changes_made": False, "locations": result}


def _resumable(c, actor_user_id, location_id):
    """An interrupted import of this administrator that can be completed."""
    mark = c.execute("SELECT started_at,ended_at,evidence_json FROM source_gaps WHERE location_id=? "
                     "AND source_key='import' AND cause=?", (location_id, INCOMPLETE)).fetchone()
    if mark is None:
        return None
    for request_id, result in c.execute("SELECT request_id,result_json FROM request_receipts "
                                        "WHERE actor_user_id=? AND operation='import_commit'", (actor_user_id,)):
        if any(made.get("location_id") == location_id for made in json.loads(result)["created"]):
            return {"location_id": location_id, "import_request_id": request_id,
                    "expected": json.loads(mark[2])["expected"], "first": mark[0], "last": mark[1]}
    return None


MODES = ("strikes", "storm", "both")
MAX_GAPS = 5000
EVENT_BATCH = 1000
MAX_TIME_US = 4_102_444_800_000_000      # year 2100; later values cannot be shown as dates
INCOMPLETE = "import_incomplete"
_TIME_QUALITY = ("observed", "received_only", "estimated", "unknown")


def _flag(value, default=0):
    return value if type(value) is int and value in (0, 1) else default


def _time(value):
    return type(value) is int and 0 <= value <= MAX_TIME_US


def apply(c, *, actor_user_id, profile_id, package, take, now):
    """Create the chosen entries as new locations. All or nothing."""
    entries = package.get("locations") if isinstance(package, dict) else None
    gaps = [e.pop("gaps", None) if isinstance(e, dict) else None for e in entries or []]
    found = preview(c, actor_user_id=actor_user_id, profile_id=profile_id, package=package)["locations"]
    if (not isinstance(take, list) or not take or len(set(map(str, take))) != len(take)
            or any(type(i) is not int or not 0 <= i < len(found) for i in take)):
        raise ValueError("choice")
    created, taken = [], []
    for index in sorted(take):
        entry, state = entries[index], found[index]["state"]
        # The same coordinates mean "use the existing one": nothing is created or changed.
        if state not in ("new", "nearby") or any(_metres(entry, other) <= SAME_PLACE_M for other in taken):
            raise ValueError("choice")
        taken.append(entry)
        location_id, link_id = str(uuid4()), str(uuid4())
        record, alarm = round(entry["record_radius_m"]), round(entry["alarm_radius_m"])
        linked = _flag(entry.get("alarm_radius_linked"), 1) and record == alarm
        c.execute("INSERT INTO locations (location_id,name,location_origin,lat,lon,created_at,updated_at,"
                  "record_enabled,mode,record_radius_m,alarm_radius_linked,alarm_radius_m) "
                  "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                  (location_id, entry["name"].strip(), "gr_manual", entry["lat"], entry["lon"], now, now,
                   _flag(entry.get("record_enabled")), entry.get("mode") if entry.get("mode") in MODES else "both",
                   record, int(linked), alarm))
        c.execute("INSERT INTO profile_links (link_id,location_id,ha_user_id,vault_profile_id) VALUES(?,?,?,?)",
                  (link_id, location_id, actor_user_id, profile_id))
        own = entry.get("own_settings") if isinstance(entry.get("own_settings"), dict) else {}
        quiet = own.get("quiet_minutes")
        c.execute("INSERT INTO profile_preferences (link_id,critical_enabled,closure_enabled,status_push,"
                  "notification_mode,quiet_minutes) VALUES(?,?,?,?,?,?)",
                  (link_id, _flag(own.get("critical_enabled")), _flag(own.get("closure_enabled")),
                   _flag(own.get("status_push")),
                   own.get("notification_mode") if own.get("notification_mode") in MODES else "both",
                   quiet if type(quiet) is int and quiet in range(15, 61, 5) else 15))
        _gaps(c, location_id, gaps[index])
        _expect(c, location_id, entry.get("incoming"))
        created.append({"index": index, "location_id": location_id})
    return {"created": created}


def _gaps(c, location_id, gaps):
    """Recorded gaps of the file. An open one stays unknown and is not imported."""
    if gaps is None:
        return
    if not isinstance(gaps, list) or len(gaps) > MAX_GAPS:
        raise ValueError("gaps")
    for gap in gaps:
        if not isinstance(gap, dict) or not _time(gap.get("started_at")):
            raise ValueError("gaps")
        ended, cause = gap.get("ended_at"), gap.get("cause")
        if ended is None:
            continue
        if not _time(ended) or ended < gap["started_at"] or not isinstance(cause, str) or not 0 < len(cause) <= 60:
            raise ValueError("gaps")
        c.execute("INSERT INTO source_gaps (gap_id,source_key,location_id,started_at,ended_at,cause,"
                  "coverage_confidence,start_quality,evidence_json) VALUES(?,?,?,?,?,?,?,?,?)",
                  (str(uuid4()), "ha.geo_location", location_id, gap["started_at"], ended, cause,
                   "unknown", "unrecorded", '{"imported":true}'))


def _expect(c, location_id, incoming):
    """Mark the history as incomplete until every announced report has arrived.

    The mark is stored with the location, so a closed browser or a failed batch
    cannot make a partial history look complete.
    """
    if incoming is None:
        return
    if (not isinstance(incoming, list) or len(incoming) != 3 or type(incoming[0]) is not int
            or incoming[0] < 0 or not _time(incoming[1]) or not _time(incoming[2]) or incoming[2] < incoming[1]):
        raise ValueError("incoming")
    count, first, last = incoming
    if count:
        c.execute("INSERT INTO source_gaps (gap_id,source_key,location_id,started_at,ended_at,cause,"
                  "coverage_confidence,start_quality,evidence_json) VALUES(?,?,?,?,?,?,?,?,?)",
                  (str(uuid4()), "import", location_id, first, last, INCOMPLETE, "unknown", "unrecorded",
                   json.dumps({"expected": count})))


def _report_id(location_id, original):
    """Stable per location and original report, so a repeated batch adds nothing."""
    digest = hashlib.sha256(f"{location_id}|{original}".encode()).digest()[:16]
    return str(UUID(bytes=digest, version=4))


def add_reports(c, *, location_id, reports):
    """Insert one batch of stored reports into a location created by an import."""
    if not isinstance(reports, list) or not 1 <= len(reports) <= EVENT_BATCH:
        raise ValueError("reports")
    added = 0
    for row in reports:
        if not isinstance(row, dict) or set(row) != {"report_id", *_EVENT}:
            raise ValueError("reports")

        def number(key, low, high, kinds=(int, float)):
            value = row[key]
            if type(value) not in kinds or not math.isfinite(value) or not low <= value <= high:
                raise ValueError("reports")
            return value

        original, source = row["report_id"], row["source_key"]
        if (not isinstance(original, str) or not 0 < len(original) <= 60 or not isinstance(source, str)
                or not 0 < len(source.strip()) <= 100 or row["time_quality"] not in _TIME_QUALITY
                or not _time(row["received_at"])
                or row["observed_at"] is not None and not _time(row["observed_at"])):
            raise ValueError("reports")
        try:
            provenance = json.loads(row["provenance_json"])
        except (TypeError, ValueError) as exc:
            raise ValueError("reports") from exc
        if not isinstance(provenance, dict) or len(row["provenance_json"]) > 4000:
            raise ValueError("reports")
        provenance["imported_from"] = original
        added += c.execute(
            "INSERT OR IGNORE INTO lightning_reports (report_id,location_id,source_key,observed_at,received_at,"
            "time_quality,strike_lat,strike_lon,location_lat,location_lon,distance_m,record_radius_m,"
            "alarm_radius_m,location_revision,provenance_json,origin) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,'imported')",
            (_report_id(location_id, original), location_id, source, row["observed_at"], row["received_at"],
             row["time_quality"], number("strike_lat", -90, 90), number("strike_lon", -180, 180),
             number("location_lat", -90, 90), number("location_lon", -180, 180),
             number("distance_m", 0, 50_000_000), number("record_radius_m", 0, 100_000, (int,)),
             number("alarm_radius_m", 0, 100_000, (int,)),
             json.dumps(provenance, separators=(",", ":")))).rowcount
    mark = c.execute("SELECT gap_id,evidence_json FROM source_gaps WHERE location_id=? AND source_key='import' "
                     "AND cause=?", (location_id, INCOMPLETE)).fetchone()
    if mark is not None and c.execute(
            "SELECT count(*) FROM lightning_reports WHERE location_id=? AND origin='imported'",
            (location_id,)).fetchone()[0] >= json.loads(mark[1])["expected"]:
        c.execute("DELETE FROM source_gaps WHERE gap_id=?", (mark[0],))
    return {"added": added, "received": len(reports)}
