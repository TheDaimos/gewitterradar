"""Stable read-only status of a profile's own locations for later consumers.

Contract version 1 (docs/MA_CONSUMER_SCHNITTSTELLE_V1.md). Fields are only
added within a version. Missing knowledge is None, never a harmless default.
"""
from __future__ import annotations

from . import journal, states

CONTRACT = 1
HOUR_US = 3600 * 1_000_000
MAX_HOURS = 720
# Capture states that mean the location is not being observed although it should be.
_DISRUPTED = {"source_unavailable", "source_lost", "source_disconnected", "source_missing", "status_unknown",
              "coverage_lost", "no_event_entities"}


def arguments(payload):
    if not isinstance(payload, dict) or not set(payload) <= {"hours"}:
        raise ValueError("payload")
    hours = payload.get("hours", 24)
    if type(hours) is not int or not 1 <= hours <= MAX_HOURS:
        raise ValueError("hours")
    return hours


def _own_window(c, link_id):
    if link_id is None:  # entity view: nothing personal
        return None
    # The table only exists once capture has run; before that the state is unknown.
    if not c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='alarm_windows'").fetchone():
        return None
    return c.execute("SELECT 1 FROM alarm_windows WHERE link_id=? AND status='open'",
                     (link_id,)).fetchone() is not None


def _strikes(c, location_id, start, end):
    """Counted own strikes of [start, end), computed by SQLite.

    This runs on the capture thread for every status refresh, so a storm with many
    reports must not be loaded into Python. Imported history is no statement about
    current monitoring.
    """
    bounds = (location_id, max(0, start - journal.REPEAT_SPAN_US), end + journal.REPEAT_SPAN_US, start, end)
    return c.execute(
        "SELECT count(DISTINCT CASE WHEN observed_at IS NULL THEN report_id ELSE "
        "source_key||'|'||observed_at||'|'||round(strike_lat,5)||'|'||round(strike_lon,5) END) "
        "FROM lightning_reports WHERE location_id=? AND received_at>=? AND received_at<? "
        "AND COALESCE(observed_at,received_at)>=? AND COALESCE(observed_at,received_at)<? "
        f"AND origin<>'imported' AND NOT ({journal._REPEAT})", bounds).fetchone()[0]


def _one(c, location_id, link_id, hours, now, capture):
    name, monitor, paused, recording, events = c.execute(
        "SELECT name,monitor_enabled,paused,record_enabled,events_enabled FROM locations WHERE location_id=?",
        (location_id,)).fetchone()
    monitoring = "off" if not monitor else "paused" if paused else "on"
    state = None if capture is None else capture["locations"].get(location_id)
    if monitoring != "on":
        covered = None
    elif capture is None or not capture["listening"]:
        covered = False
    else:
        covered = state == "covered"
    disrupted = None if monitoring != "on" else bool(
        capture is None or not capture["listening"] or capture["storage_failing"] or state in _DISRUPTED)
    # Coverage and source are separate statements; without an observation both are unknown.
    seen = monitoring == "on" and capture is not None and capture["listening"] and state is not None
    cause = None if not seen or state == "covered" else state
    start = now - hours * HOUR_US
    gaps = c.execute(
        "SELECT count(*) FROM source_gaps WHERE (location_id=? OR location_id IS NULL) "
        "AND started_at<? AND (ended_at IS NULL OR ended_at>?)", (location_id, now + 1, start)).fetchone()[0]
    counted = _strikes(c, location_id, start, now + 1)
    last = c.execute(
        f"SELECT COALESCE(observed_at,received_at),distance_m FROM lightning_reports "
        f"WHERE location_id=? AND origin='live' AND NOT ({journal._REPEAT}) ORDER BY received_at DESC LIMIT 1",
        (location_id,)).fetchone()
    return {
        "location_id": location_id, "name": name,
        "monitoring": monitoring,
        "recording": bool(recording),
        "coverage_state": state,
        "covered": covered,
        "source_disrupted": disrupted,
        "paused": bool(paused),
        "coverage": states.coverage_of(cause) if seen else "unknown",
        "source_state": states.source_of(cause) if seen else "unknown",
        "events_enabled": bool(events),
        "last_strike_at": None if last is None else last[0],
        "last_strike_distance_m": None if last is None else last[1],
        "storm_session_active": c.execute(
            "SELECT 1 FROM sessions WHERE location_id=? AND status='open'", (location_id,)).fetchone() is not None,
        "period_hours": hours,
        # Without recording nothing is stored, so there is no count to report.
        "period_strikes": counted if recording else None,
        "period_has_gap": bool(gaps),
        # Only this profile's own window; other profiles' windows stay private.
        "own_alarm_window_open": _own_window(c, link_id),
    }


def evaluate(c, *, actor_user_id, profile_id, hours, now, capture):
    links = c.execute(
        "SELECT p.location_id,p.link_id FROM profile_links p WHERE p.ha_user_id=? AND p.vault_profile_id=? "
        "AND NOT EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=p.link_id) "
        "ORDER BY p.location_id", (actor_user_id, profile_id)).fetchall()
    return {"read_only": True, "contract": CONTRACT, "generated_at": now,
            "locations": [_one(c, location_id, link_id, hours, now, capture) for location_id, link_id in links]}
