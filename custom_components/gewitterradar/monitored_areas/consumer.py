"""Stable read-only status of a profile's own locations for later consumers.

Contract version 1 (docs/MA_CONSUMER_SCHNITTSTELLE_V1.md). Fields are only
added within a version. Missing knowledge is None, never a harmless default.
"""
from __future__ import annotations

from . import counters as counting, journal, states

CONTRACT = 1
HOUR_US = 3600 * 1_000_000
MAX_HOURS = 720
# An unchanged result is reused at most this long (a report can leave the period
# by its strike time while its reception time is still inside).
MEMO_US = 10 * 1_000_000
MEMO_ENTRIES = 5000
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


def _remember(memo, key, signature, now, compute):
    """Reuse a result while the reports it was computed from are unchanged."""
    if memo is None:
        return compute()
    found = memo.get(key)
    if found is not None and found[0] == signature and 0 <= now - found[1] < MEMO_US:
        return found[2]
    value = compute()
    if len(memo) >= MEMO_ENTRIES:
        memo.clear()
    memo[key] = (signature, now, value)
    return value


def _strikes(c, location_id, start, end):
    """Counted own strikes of [start, end), computed by SQLite.

    A storm with many reports must not be loaded into Python. Imported history is
    no statement about current monitoring. The grouping is the distinct identity
    of a strike: without strike time every report, otherwise source, time and
    rounded position.
    """
    bounds = (location_id, max(0, start - journal.REPEAT_SPAN_US), end + journal.REPEAT_SPAN_US, start, end)
    return c.execute(
        "SELECT count(*) FROM (SELECT 1 "
        "FROM lightning_reports WHERE location_id=? AND received_at>=? AND received_at<? "
        "AND COALESCE(observed_at,received_at)>=? AND COALESCE(observed_at,received_at)<? "
        f"AND origin<>'imported' AND (provenance_json='{{}}' OR NOT ({journal._REPEAT})) "
        "GROUP BY CASE WHEN observed_at IS NULL THEN report_id END,"
        "CASE WHEN observed_at IS NOT NULL THEN source_key END,observed_at,"
        "CASE WHEN observed_at IS NOT NULL THEN round(strike_lat,5) END,"
        "CASE WHEN observed_at IS NOT NULL THEN round(strike_lon,5) END)", bounds).fetchone()[0]


def _period_strikes(c, location_id, start, end, now, hours, memo, counters=None, revision=None):
    if counters is not None:  # busy place: only what is new is read
        value = counters.count(c, location_id, revision, hours, start, end)
        if value is not None:
            return value
    # Answered from the index alone: reports are never changed, so the same number
    # with the same newest reception means the same reports.
    signature = tuple(c.execute(
        "SELECT count(*),max(received_at) FROM lightning_reports "
        "WHERE location_id=? AND received_at>=? AND received_at<?",
        (location_id, max(0, start - journal.REPEAT_SPAN_US), end + journal.REPEAT_SPAN_US)).fetchone())
    if counters is not None and signature[0] > counting.BUILD_ABOVE:
        value = counters.build(c, location_id, revision, hours, start, end, signature[0])
        if value is not None:
            return value
    return _remember(memo, ("count", location_id, hours), signature, now,
                     lambda: _strikes(c, location_id, start, end))


def _last_strike(c, location_id, now, memo):
    # Without a live report this walks the whole history of the location once.
    newest = c.execute(
        "SELECT received_at,report_id FROM lightning_reports WHERE location_id=? "
        "ORDER BY received_at DESC,report_id DESC LIMIT 1", (location_id,)).fetchone()
    if newest is None:
        return None
    return _remember(memo, ("last", location_id), tuple(newest), now, lambda: c.execute(
        f"SELECT COALESCE(observed_at,received_at),distance_m FROM lightning_reports "
        f"WHERE location_id=? AND origin='live' AND NOT ({journal._REPEAT}) ORDER BY received_at DESC LIMIT 1",
        (location_id,)).fetchone())


def _session_state(c, location_id):
    """none / active / uncertain (unobserved time inside) / closed / interrupted (end unknown)."""
    row = c.execute("SELECT status,gap_seen FROM sessions WHERE location_id=? "
                    "ORDER BY started_at DESC,session_id DESC LIMIT 1", (location_id,)).fetchone()
    if row is None:
        return "none"
    if row[0] == "open":
        return "uncertain" if row[1] else "active"
    return row[0]


def _last_gap(c, location_id):
    rows = [c.execute(
        f"SELECT started_at,ended_at,cause FROM source_gaps WHERE location_id {match} "
        "ORDER BY started_at DESC LIMIT 1", args).fetchone()
        for match, args in (("=?", (location_id,)), ("IS NULL", ()))]
    rows = [r for r in rows if r is not None]
    if not rows:
        return None
    started, ended, cause = max(rows, key=lambda r: r[0])
    return {"started_at": started, "ended_at": ended, "cause": cause}


def _state_since(c, location_id, cause):
    """Since when the current cause is known; only if the stored state says the same."""
    if cause is None or not c.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='location_state'").fetchone():
        return None
    row = c.execute("SELECT cause_since FROM location_state WHERE location_id=? AND cause=?",
                    (location_id, cause)).fetchone()
    return None if row is None else row[0]


def _capture_state(monitoring, capture, state, recording):
    if monitoring != "on":
        return None
    if capture is not None and capture["storage_failing"]:
        return "failed"
    if capture is None or not capture["listening"] or state in _DISRUPTED:
        return "interrupted"
    return "ready" if state == "covered" and recording else "limited"


def _one(c, location_id, link_id, hours, now, capture, memo=None, counters=None):
    name, monitor, paused, recording, events, revision = c.execute(
        "SELECT name,monitor_enabled,paused,record_enabled,events_enabled,revision FROM locations WHERE location_id=?",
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
    # Without recording nothing is stored, so there is no count to report.
    counted = (_period_strikes(c, location_id, start, now + 1, now, hours, memo, counters, revision)
               if recording else None)
    last = _last_strike(c, location_id, now, memo)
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
        "session_state": _session_state(c, location_id),
        "capture_state": _capture_state(monitoring, capture, state, recording),
        "state_since": _state_since(c, location_id, cause),
        "last_gap": _last_gap(c, location_id),
        "period_hours": hours,
        "period_strikes": counted,
        "period_has_gap": bool(gaps),
        # Only this profile's own window; other profiles' windows stay private.
        "own_alarm_window_open": _own_window(c, link_id),
    }


def evaluate(c, *, actor_user_id, profile_id, hours, now, capture, memo=None, counters=None):
    links = c.execute(
        "SELECT p.location_id,p.link_id FROM profile_links p WHERE p.ha_user_id=? AND p.vault_profile_id=? "
        "AND NOT EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=p.link_id) "
        "ORDER BY p.location_id", (actor_user_id, profile_id)).fetchall()
    return {"read_only": True, "contract": CONTRACT, "generated_at": now,
            "locations": [_one(c, location_id, link_id, hours, now, capture, memo, counters)
                          for location_id, link_id in links]}
