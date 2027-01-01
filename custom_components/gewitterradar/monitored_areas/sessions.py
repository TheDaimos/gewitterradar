"""MA-033/034 (B1): persistent history sessions and per-profile alarm windows.

All functions run inside the caller's transaction on the database thread.
Only observed quiet time counts: a session or window closes after its full
quiet period without any data gap of that location. A gap or restart therefore
restarts the wait and can never produce an all-clear by itself. Times are
reception times in microseconds. Nothing is notified from here.
"""
from __future__ import annotations

from uuid import uuid4

from .storage.repositories import _insert

HISTORY_QUIET_MINUTES = 15  # shared history session per location; not configurable
_MINUTE_US = 60_000_000


def _gap_state(c, location_id, since):
    """(a gap is open, latest end of a gap that reaches past since)."""
    is_open, ended = c.execute(
        "SELECT COALESCE(max(ended_at IS NULL),0), max(ended_at) FROM source_gaps "
        "WHERE location_id=? AND (ended_at IS NULL OR ended_at>?)", (location_id, since)).fetchone()
    return bool(is_open), ended


def _verdict(c, row, quiet_minutes, now):
    """'closed', 'interrupted' or 'open' for a strike or check at time now."""
    quiet = quiet_minutes * _MINUTE_US
    is_open, ended = _gap_state(c, row["location_id"], row["last_event_at"])
    if not is_open and now - max(row["last_event_at"], ended or 0) >= quiet:
        return "closed", ended
    return "open", ended if not is_open else now


def _finish(c, table, key, row, status, now):
    c.execute(f"UPDATE {table} SET status=?,closed_at=?,gap_seen=?,revision=revision+1 WHERE {key}=?",
              (status, max(now, row["last_event_at"]) if status == "closed" else None,
               row["gap_seen"], row[key]))


def _rows(cursor):
    names = [d[0] for d in cursor.description]
    return [dict(zip(names, r)) for r in cursor.fetchall()]


def _continue(c, table, key, row, quiet_minutes, received):
    """Decide whether a new strike extends row; finish row otherwise."""
    status, ended = _verdict(c, row, quiet_minutes, received)
    gap = ended is not None
    row["gap_seen"] = int(row["gap_seen"] or gap)
    if status == "open" and gap and received - row["last_event_at"] >= quiet_minutes * _MINUTE_US:
        # Longer ago than the quiet period, with unobserved time: end unknown.
        status = "interrupted"
    if status == "open":
        return True
    _finish(c, table, key, row, status, received)
    return False


def interrupt_open(c):
    """End every open session and alarm window without a known end (no message follows)."""
    for table in ("sessions", "alarm_windows"):
        c.execute(f"UPDATE {table} SET status='interrupted', closed_at=NULL, gap_seen=1, "
                  "revision=revision+1 WHERE status='open'")


def record_history(c, location_id, report_id, received, distance):
    """Attach a newly stored report to the location's shared history session."""
    rows = _rows(c.execute("SELECT * FROM sessions WHERE location_id=? AND status='open'", (location_id,)))
    if rows and _continue(c, "sessions", "session_id", rows[0], HISTORY_QUIET_MINUTES, received):
        row, session_id = rows[0], rows[0]["session_id"]
        c.execute("UPDATE sessions SET last_event_at=max(last_event_at,?),event_count=event_count+1,"
                  "min_distance_m=min(COALESCE(min_distance_m,?),?),gap_seen=?,revision=revision+1 "
                  "WHERE session_id=?", (received, distance, distance, row["gap_seen"], session_id))
    else:
        session_id = str(uuid4())
        is_open, _ = _gap_state(c, location_id, received)
        _insert(c, "sessions", {"session_id": session_id, "location_id": location_id,
            "started_at": received, "last_event_at": received, "event_count": 1,
            "min_distance_m": distance, "gap_seen": int(is_open)})
    _insert(c, "session_reports", {"location_id": location_id, "session_id": session_id,
                                   "report_id": report_id})


def attach_repeat(c, location_id, report_id, original_report_id):
    """Keep a repeated delivery next to its original without touching the session."""
    c.execute("INSERT INTO session_reports (location_id,session_id,report_id) "
              "SELECT location_id,session_id,? FROM session_reports "
              "WHERE location_id=? AND report_id=?", (report_id, location_id, original_report_id))


def record_alarm(c, location_id, links, received):
    """Open or extend the alarm window of every linked profile. links: (link_id, quiet)."""
    for link_id, quiet in links:
        rows = _rows(c.execute(
            "SELECT w.*, ? AS location_id FROM alarm_windows w WHERE link_id=? AND status='open'",
            (location_id, link_id)))
        if rows and _continue(c, "alarm_windows", "window_id", rows[0], quiet, received):
            c.execute("UPDATE alarm_windows SET last_event_at=max(last_event_at,?),gap_seen=?,"
                      "revision=revision+1 WHERE window_id=?",
                      (received, rows[0]["gap_seen"], rows[0]["window_id"]))
        else:
            is_open, _ = _gap_state(c, location_id, received)
            _insert(c, "alarm_windows", {"window_id": str(uuid4()), "link_id": link_id,
                "started_at": received, "last_event_at": received, "gap_seen": int(is_open)})


def evaluate(c, recording, alarming, observed, links_of, now):
    """Periodic closing.

    recording / alarming: location ids still meant to keep history / alarm
    windows; observed: those covered right now;
    links_of(location_id) -> [(link_id, quiet_minutes)].
    Returns the number of closed rows.
    """
    closed = 0
    sources = (
        ("sessions", "session_id", "SELECT s.* FROM sessions s WHERE status='open'"),
        ("alarm_windows", "window_id", "SELECT w.*, p.location_id FROM alarm_windows w "
                                       "JOIN profile_links p USING(link_id) WHERE w.status='open'"),
    )
    for table, key, query in sources:
        for row in _rows(c.execute(query)):
            location = row["location_id"]
            active = recording if table == "sessions" else alarming
            quiet = HISTORY_QUIET_MINUTES
            if table == "alarm_windows":
                quiet = dict(links_of(location)).get(row["link_id"]) if location in active else None
            if location not in active or quiet is None:
                _finish(c, table, key, row, "interrupted", now)  # monitoring ended, not the storm
                continue
            is_open, ended = _gap_state(c, location, row["last_event_at"])
            gap_seen = int(row["gap_seen"] or is_open or ended is not None)
            status, _ = _verdict(c, row, quiet, now)
            if location in observed and status == "closed":
                _finish(c, table, key, {**row, "gap_seen": gap_seen}, "closed", now)
                closed += 1
            elif gap_seen != row["gap_seen"]:
                c.execute(f"UPDATE {table} SET gap_seen=1,revision=revision+1 WHERE {key}=?", (row[key],))
    return closed
