"""MA-029/032: transactional capture writes on the existing repositories."""
from __future__ import annotations

import hashlib
import json
import logging
from collections import OrderedDict
from uuid import UUID, uuid4

from . import ha_events, journal, notifications, sessions, states
from .storage.repositories import Repositories, _insert

SOURCE_KEY = "blitzortung"
SAME_EVENT = "same_normalized_event"
# The short lived repeat state uses the existing idempotency receipts: one hash and
# time per counted strike and location, no strike data. It survives a restart also
# for locations without raw recording.
_GUARD_ACTOR = "gewitterradar:repeat-guard"      # never a Home Assistant user id
# The source redelivers a strike minutes later. Identical strike time (microseconds)
# and position cannot be a second strike, so the protection lasts a day.
REPEAT_GUARD_US = journal.REPEAT_SPAN_US
_PURGE_EVERY_US = 3600 * 1_000_000
LONG_STANDSTILL_US = 3600 * 1_000_000
_LOGGER = logging.getLogger(__name__)

# Mirrors the finalization mode(): a location counts only if one of its active
# profile links belongs to a confirmed SQLite cutover.
_CONFIRMED = """EXISTS(SELECT 1 FROM migration_finalizations WHERE state='verified')
 AND EXISTS(SELECT 1 FROM profile_links p WHERE p.location_id=l.location_id
   AND NOT EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=p.link_id)
   AND (EXISTS(SELECT 1 FROM migration_finalizations v WHERE v.state='verified'
          AND v.actor_user_id=p.ha_user_id AND v.vault_profile_id=p.vault_profile_id)
        OR NOT EXISTS(SELECT 1 FROM migration_finalizations u WHERE u.state<>'verified'
          AND u.actor_user_id=p.ha_user_id AND u.vault_profile_id=p.vault_profile_id)))"""


# Tables whose changes can alter which locations are actively monitored.
_WATCHED = ("locations", "profile_links", "profile_preferences", "archived_profile_links",
            "migration_finalizations")
_TRIGGERS = tuple((f"gr_ma_watch_{table}_{op.lower()}", table, op)
                  for table in _WATCHED for op in ("INSERT", "UPDATE", "DELETE"))


def _rows(cursor):
    names = [d[0] for d in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def _locations(c):
    return _rows(c.execute(
        f"SELECT l.*, ({_CONFIRMED}) AS confirmed FROM locations l "
        "WHERE l.monitor_enabled=1 ORDER BY l.location_id"))


# Confirmed, non-archived profiles of one location with their own quiet time.
_LINKS = """SELECT p.link_id, COALESCE(pr.quiet_minutes,15) FROM profile_links p
 LEFT JOIN profile_preferences pr ON pr.link_id=p.link_id
 WHERE p.location_id=? AND NOT EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=p.link_id)
   AND EXISTS(SELECT 1 FROM migration_finalizations WHERE state='verified')
   AND (EXISTS(SELECT 1 FROM migration_finalizations v WHERE v.state='verified'
          AND v.actor_user_id=p.ha_user_id AND v.vault_profile_id=p.vault_profile_id)
        OR NOT EXISTS(SELECT 1 FROM migration_finalizations u WHERE u.state<>'verified'
          AND u.actor_user_id=p.ha_user_id AND u.vault_profile_id=p.vault_profile_id))
 ORDER BY p.link_id"""


def _links(c, location_id):
    return [tuple(row) for row in c.execute(_LINKS, (location_id,))]


def monitored(location) -> bool:
    """Alarm state may be kept (the query already applies the master switch)."""
    return bool(location["confirmed"] and not location["paused"])


def recordable(location) -> bool:
    """Raw reports and history sessions may be kept."""
    return bool(monitored(location) and location["record_enabled"])


def _announcing(c):
    """location_id -> name for locations whose events are switched on."""
    return dict(c.execute("SELECT location_id,name FROM locations WHERE events_enabled=1"))


def _open_sessions(c, names):
    return {location: session for location, session in c.execute(
        "SELECT location_id,session_id FROM sessions WHERE status='open'") if location in names}


def _session_events(c, names, before, at, *, late=False):
    """Compare the open history sessions with those before this transaction."""
    after = _open_sessions(c, names)
    found = []
    for location, session in before.items():
        if after.get(location) != session:
            status, count, nearest, last, gap = c.execute(
                "SELECT status,event_count,min_distance_m,last_event_at,gap_seen FROM sessions "
                "WHERE session_id=?", (session,)).fetchone()
            found.append({"type": ha_events.SESSION_ENDED, "location_id": location,
                          "location_name": names[location], "at": at, "status": status,
                          "event_count": count, "min_distance_m": nearest, "gap_seen": bool(gap),
                          "last_event_at": ha_events._iso(last)})
    if not late:
        found += [{"type": ha_events.SESSION_STARTED, "location_id": location,
                   "location_name": names[location], "at": at}
                  for location, session in after.items() if before.get(location) != session]
    return found


def _guard_id(content):
    digest = hashlib.sha256(content.encode()).hexdigest()
    return str(UUID(hex=digest[:32], version=4)), digest


def _purge_guards(c, now):
    c.execute("DELETE FROM request_receipts WHERE actor_user_id=? AND created_at<?",
              (_GUARD_ACTOR, now - REPEAT_GUARD_US))


def _counted_at(c, content, now):
    """Time the same normalised strike was last counted, if still protected."""
    row = c.execute("SELECT created_at FROM request_receipts WHERE actor_user_id=? AND request_id=?",
                    (_GUARD_ACTOR, _guard_id(content)[0])).fetchone()
    if row is None or abs(now - row[0]) > REPEAT_GUARD_US:
        return None
    return row[0]


def _remember(c, content, now):
    request_id, digest = _guard_id(content)
    c.execute("INSERT INTO request_receipts (actor_user_id,request_id,operation,payload_hash,result_json,created_at) "
              "VALUES (?,?,'repeat_guard',?,'{}',?) ON CONFLICT(actor_user_id,request_id) "
              "DO UPDATE SET created_at=excluded.created_at", (_GUARD_ACTOR, request_id, digest, now))


class EventStore:
    def __init__(self, repositories: Repositories):
        self._repo = repositories
        # Replay keys of strikes that only moved alarm windows and were not stored.
        self._alarm_only: OrderedDict = OrderedDict()
        self._purged_at = 0
        self.notify = False  # plan push messages together with their cause
        # Event bus messages of committed transactions; fired by the caller.
        self.pending_events: list = []
        self.strike_limit = None

    async def watch_changes(self, changed):
        """Report writes to watched tables through connection-local triggers.

        Nothing is added to the database file. changed() runs on the database
        thread and must only hand over to the event loop.
        """
        def notify():
            try:  # a failing notification must never fail the user's write
                changed()
            except Exception:
                _LOGGER.exception("Monitored Areas change notification failed")

        def op(c):
            c.create_function("gr_ma_changed", 0, notify)
            for name, table, verb in _TRIGGERS:
                c.execute(f"CREATE TEMP TRIGGER IF NOT EXISTS {name} AFTER {verb} ON {table} "
                          "BEGIN SELECT gr_ma_changed(); END")
        await self._repo._db.async_execute(op, kind="write")

    async def unwatch_changes(self):
        def op(c):
            for name, _, _ in _TRIGGERS:
                c.execute(f"DROP TRIGGER IF EXISTS temp.{name}")
        await self._repo._db.async_execute(op, kind="write")

    async def locations(self):
        return await self._repo._db.async_execute(_locations, kind="read")

    async def store_strike(self, strike, matcher):
        """Store one source strike for every matching location in one transaction.

        replay_key identifies the delivering entity instance only, so the same
        entity processed twice adds nothing.

        same_normalized_event: another entity with identical publication time and
        position within REPEAT_GUARD_US of the counted strike. This compares
        normalised entity data, not the source payload, and there is no source
        event id, so it is no proof of an identical message or physical strike.
        Such a delivery is kept as a raw report and marked, but it is not counted,
        does not open or extend a session or alarm window and sends no message.
        Identical data after the window is counted and only marked as a possible
        duplicate. Without a publication time nothing is compared.

        Returns (inserted, replayed, possible_duplicates, same_normalized_event);
        the last two count matching locations.
        """
        def op(c):
            inserted = replayed = possible = repeated = 0
            unstored.clear()
            received = strike["received_at"]
            guards_purged = False
            announced.clear()
            names = _announcing(c)
            before = _open_sessions(c, names)
            observed = strike["observed_at"]
            late = observed is not None and received - observed > ha_events.LATE_US
            for location in _locations(c):
                if not monitored(location):
                    continue
                distance = matcher(location)
                if distance is None:
                    continue
                loc = location["location_id"]
                in_record = bool(location["record_enabled"]) and distance <= location["record_radius_m"]
                in_alarm = distance <= location["alarm_radius_m"]
                if not (in_record or in_alarm):
                    continue
                if c.execute("SELECT 1 FROM lightning_reports WHERE location_id=? AND source_key=? "
                             "AND replay_key=?", (loc, SOURCE_KEY, strike["replay_key"])).fetchone():
                    replayed += 1
                    continue
                key = (loc, strike["replay_key"])
                if not in_record:
                    if key in self._alarm_only:
                        replayed += 1
                        continue
                    unstored.append(key)
                anchor = None
                if strike["observed_at"] is not None:
                    if not guards_purged:
                        if abs(received - self._purged_at) >= _PURGE_EVERY_US:
                            _purge_guards(c, received)
                            self._purged_at = received
                        guards_purged = True
                    content = f"{loc}|{strike['observed_at']}|{strike['strike_lat']:.5f}|{strike['strike_lon']:.5f}"
                    anchor = _counted_at(c, content, received)
                    if anchor is None:
                        _remember(c, content, received)
                repeat = anchor is not None
                if repeat:
                    repeated += 1
                if in_alarm and not repeat:
                    sessions.record_alarm(c, loc, _links(c, loc), received)
                    if self.notify:
                        notifications.plan_strike(c, loc, received, notifications.strike_key(strike), distance,
                                                  self.strike_limit,
                                                  age_us=0 if observed is None else received - observed)
                if not repeat and not late and loc in names:
                    announced.append({"type": ha_events.STRIKE, "location_id": loc, "location_name": names[loc],
                                      "at": received if observed is None else observed,
                                      "distance_m": round(distance)})
                if not in_record:
                    continue
                earlier = None
                if strike["observed_at"] is not None:
                    # A repeat points at the counted report, anything else at the latest one.
                    earlier = c.execute(
                        "SELECT report_id FROM lightning_reports INDEXED BY idx_reports_observed "
                        "WHERE location_id=? AND observed_at=? "
                        "AND strike_lat=? AND strike_lon=? AND source_key=? AND received_at>=? "
                        f"ORDER BY received_at {'ASC' if repeat else 'DESC'}, report_id LIMIT 1",
                        (loc, strike["observed_at"], strike["strike_lat"], strike["strike_lon"], SOURCE_KEY,
                         anchor if repeat else 0)).fetchone()
                report_id = str(uuid4())
                provenance = strike["provenance"](location)
                if repeat:
                    provenance = json.dumps({**json.loads(provenance), "repeat_status": SAME_EVENT},
                                            separators=(",", ":"))
                _insert(c, "lightning_reports", {
                    "report_id": report_id, "location_id": loc, "source_key": SOURCE_KEY,
                    **{k: strike[k] for k in ("source_event_id", "replay_key", "observed_at",
                                             "received_at", "time_quality", "strike_lat", "strike_lon")},
                    "location_lat": location["lat"], "location_lon": location["lon"],
                    "distance_m": distance, "record_radius_m": location["record_radius_m"],
                    "alarm_radius_m": location["alarm_radius_m"],
                    "location_revision": location["revision"], "provenance_json": provenance})
                inserted += 1
                if not repeat:
                    sessions.record_history(c, loc, report_id, received, distance)
                if earlier is None:      # e.g. recording was off when the strike was counted
                    continue
                if repeat:
                    sessions.attach_repeat(c, loc, report_id, earlier[0])
                else:
                    possible += 1
                a, b = sorted((report_id, earlier[0]))
                evidence = {"payload_compared": False, "repeat_window_s": REPEAT_GUARD_US // 1_000_000}
                if repeat:
                    evidence.update(counted=earlier[0], not_counted=report_id)
                _insert(c, "possible_duplicates", {
                    "location_id": loc, "report_a": a, "report_b": b,
                    "reason": SAME_EVENT if repeat else "identical_publication_time_and_position",
                    "evidence_json": json.dumps(evidence, separators=(",", ":")),
                    "rule_version": 2})
            announced[:0] = _session_events(c, names, before, received, late=late)
            return inserted, replayed, possible, repeated
        unstored: list = []
        announced: list = []
        result = await self._repo._write(op)
        self.pending_events += announced
        for key in unstored:
            self._alarm_only[key] = None
        while len(self._alarm_only) > 4000:
            self._alarm_only.popitem(last=False)
        return result

    async def close_quiet(self, observed, now, *, down_since=None):
        """Close history sessions and alarm windows after fully observed quiet."""
        def op(c):
            rows = _locations(c)
            names = _announcing(c)
            before = _open_sessions(c, names)
            closed = sessions.evaluate(
                c, {r["location_id"] for r in rows if recordable(r)},
                {r["location_id"] for r in rows if monitored(r)},
                set(observed), lambda loc: _links(c, loc), now)
            if self.notify:
                notifications.plan_closures(c, now)
                notifications.plan_source(c, down_since or {}, observed, now)
                notifications.cleanup(c, now)
            announced[:] = _session_events(c, names, before, now)
            return closed
        announced: list = []
        closed = await self._repo._write(op)
        self.pending_events += announced
        return closed

    async def apply_states(self, observations, *, now, last_healthy):
        """Store what was just observed; return (causes, outage events).

        observations: location_id -> {status, geometry, source, evidence} for all
        confirmed, switched-on locations. A gap starts when the outage is seen,
        never after a debounce; only the events wait.
        """
        def op(c):
            previous = {row["location_id"]: row for row in _rows(c.execute("SELECT * FROM location_state"))}
            # Switched off after it had been observed: visible, and no failure.
            for row in _rows(c.execute(
                    "SELECT location_id FROM locations WHERE monitor_enabled=0 AND location_id IN "
                    "(SELECT location_id FROM location_state)")):
                observations[row["location_id"]] = {"status": states.DISABLED, "geometry": None,
                                                    "source": None, "evidence": {}}
            open_gaps = {row["location_id"]: row for row in _rows(c.execute(
                "SELECT gap_id,location_id,cause FROM source_gaps WHERE source_key=? AND ended_at IS NULL",
                (SOURCE_KEY,)))}
            events = {row["location_id"]: row["events_enabled"]
                      for row in _rows(c.execute("SELECT location_id,events_enabled FROM locations"))}
            causes = {}
            for location, gap in open_gaps.items():
                if location not in observations:
                    c.execute("UPDATE source_gaps SET ended_at=max(started_at,?) WHERE gap_id=?",
                              (now, gap["gap_id"]))
            announce = []
            for location, seen in observations.items():
                row = previous.get(location)
                status = seen["status"]
                cause = states.decide(status, row, seen["geometry"], seen["source"])
                causes[location] = cause
                gap = open_gaps.get(location)
                if gap is not None and gap["cause"] != cause:
                    c.execute("UPDATE source_gaps SET ended_at=max(started_at,?) WHERE gap_id=?",
                              (now, gap["gap_id"]))
                if cause is not None and (gap is None or gap["cause"] != cause):
                    # A fresh outage may have begun right after the last good check.
                    seen_now = gap is not None or cause in states.INTENTIONAL or last_healthy is None
                    _insert(c, "source_gaps", {"gap_id": str(uuid4()), "source_key": SOURCE_KEY,
                        "location_id": location, "started_at": now if seen_now else last_healthy,
                        "cause": cause, "start_quality": "observed" if seen_now and gap is not None
                        or cause in states.INTENTIONAL else "earliest",
                        "evidence_json": json.dumps(seen["evidence"], separators=(",", ":"), sort_keys=True)})
                new = {"covered_at": None, "source_fingerprint": None, "geometry_fingerprint": None,
                       "disruption_announced": 0} if row is None else dict(row)
                since = new.get("cause_since")
                if cause is None:
                    new.update(covered_at=now, source_fingerprint=seen["source"],
                               geometry_fingerprint=seen["geometry"])
                    since = None
                    if new["disruption_announced"]:
                        announce.append({"type": "restored", "location_id": location, "at": now})
                        new["disruption_announced"] = 0
                elif cause == states.DISABLED:
                    new.update(covered_at=None, disruption_announced=0)
                    since = now
                else:
                    if new["covered_at"] is not None and new["geometry_fingerprint"] != seen["geometry"] \
                            and seen["geometry"] is not None:
                        new["covered_at"] = None      # the user changed the location
                    old = new.get("cause")
                    if old != cause and not (old in states.ANNOUNCED and cause in states.ANNOUNCED):
                        since = now
                    if (cause in states.ANNOUNCED and new["covered_at"] is not None
                            and not new["disruption_announced"] and events.get(location)
                            and now - since >= states.EVENT_DEBOUNCE_US):
                        announce.append({"type": "disrupted", "location_id": location, "at": since,
                                         "cause": cause})
                        new["disruption_announced"] = 1
                c.execute(
                    "INSERT INTO location_state (location_id,covered_at,source_fingerprint,geometry_fingerprint,"
                    "cause,cause_since,disruption_announced) VALUES (?,?,?,?,?,?,?) ON CONFLICT(location_id) "
                    "DO UPDATE SET covered_at=excluded.covered_at,source_fingerprint=excluded.source_fingerprint,"
                    "geometry_fingerprint=excluded.geometry_fingerprint,cause=excluded.cause,"
                    "cause_since=excluded.cause_since,disruption_announced=excluded.disruption_announced",
                    (location, new["covered_at"], new["source_fingerprint"], new["geometry_fingerprint"],
                     cause, since, new["disruption_announced"]))
            names = _announcing(c)
            return causes, [{**item, "type": ha_events.DISRUPTED if item["type"] == "disrupted"
                             else ha_events.RESTORED, "location_name": names[item["location_id"]]}
                            for item in announce if item["location_id"] in names]
        causes, announce = await self._repo._write(op)
        self.pending_events += announce
        return causes, announce

    async def add_closed_gap(self, location_ids, cause, started_at, ended_at, *, quality="observed"):
        def op(c):
            for location in location_ids:
                _insert(c, "source_gaps", {"gap_id": str(uuid4()), "source_key": SOURCE_KEY,
                    "location_id": location, "started_at": started_at,
                    "ended_at": max(started_at, ended_at), "cause": cause, "start_quality": quality})
        await self._repo._write(op)

    async def open_restart_gaps(self, now):
        """Turn the time since the last confirmed heartbeat into a visible gap.

        After a long standstill (also a system or VM backup restored by other means)
        the open state belongs to the past: it ends as interrupted, without events or
        messages, and an old outage is not announced as recovered.
        """
        def op(c):
            row = c.execute("SELECT last_observed_at,clean_shutdown FROM runtime_checkpoint "
                            "WHERE singleton=1").fetchone()
            if row is None or row[0] is None:
                return 0
            last, clean = row
            if now - last >= LONG_STANDSTILL_US:
                sessions.interrupt_open(c)
                c.execute("UPDATE location_state SET covered_at=NULL, disruption_announced=0")
                c.execute("UPDATE notification_outbox SET detail_json=json_set(detail_json,'$.restored',1) "
                          "WHERE kind='source_lost'")
            opened = 0
            for location in _locations(c):
                if not monitored(location) or location["created_at"] > last:
                    continue
                loc = location["location_id"]
                if c.execute("SELECT 1 FROM source_gaps WHERE location_id=? AND source_key=? "
                             "AND ended_at IS NULL", (loc, SOURCE_KEY)).fetchone():
                    continue
                _insert(c, "source_gaps", {"gap_id": str(uuid4()), "source_key": SOURCE_KEY,
                    "location_id": loc, "started_at": last,
                    "cause": "restart" if clean else "unclean_stop", "start_quality": "earliest"})
                opened += 1
            return opened
        return await self._repo._write(op)

    async def heartbeat(self, now, *, clean):
        def op(c):
            c.execute("INSERT INTO runtime_checkpoint (singleton,last_observed_at,clean_shutdown,generation) "
                      "VALUES (1,?,?,1) ON CONFLICT(singleton) DO UPDATE SET last_observed_at=excluded.last_observed_at,"
                      "clean_shutdown=excluded.clean_shutdown,generation=generation+1", (now, int(clean)))
        await self._repo._write(op)
