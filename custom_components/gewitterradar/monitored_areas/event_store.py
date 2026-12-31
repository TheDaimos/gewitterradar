"""MA-029/032: transactional capture writes on the existing repositories."""
from __future__ import annotations

import logging
from uuid import uuid4

from .storage.repositories import Repositories, _insert

SOURCE_KEY = "blitzortung"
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
_WATCHED = ("locations", "profile_links", "archived_profile_links", "migration_finalizations")
_TRIGGERS = tuple((f"gr_ma_watch_{table}_{op.lower()}", table, op)
                  for table in _WATCHED for op in ("INSERT", "UPDATE", "DELETE"))


def _rows(cursor):
    names = [d[0] for d in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def _locations(c):
    return _rows(c.execute(
        f"SELECT l.*, ({_CONFIRMED}) AS confirmed FROM locations l "
        "WHERE l.monitor_enabled=1 ORDER BY l.location_id"))


def recordable(location) -> bool:
    return bool(location["confirmed"] and not location["paused"] and location["record_enabled"])


class EventStore:
    def __init__(self, repositories: Repositories):
        self._repo = repositories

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
        entity processed twice adds nothing. Another entity with identical
        publication time and position is kept and marked as possible duplicate.
        """
        def op(c):
            inserted = replayed = duplicates = 0
            for location in _locations(c):
                if not recordable(location):
                    continue
                distance = matcher(location)
                if distance is None or distance > location["record_radius_m"]:
                    continue
                loc = location["location_id"]
                if c.execute("SELECT 1 FROM lightning_reports WHERE location_id=? AND source_key=? "
                             "AND replay_key=?", (loc, SOURCE_KEY, strike["replay_key"])).fetchone():
                    replayed += 1
                    continue
                siblings = [] if strike["observed_at"] is None else [r[0] for r in c.execute(
                    "SELECT report_id FROM lightning_reports WHERE location_id=? AND observed_at=? "
                    "AND strike_lat=? AND strike_lon=?",
                    (loc, strike["observed_at"], strike["strike_lat"], strike["strike_lon"]))]
                report_id = str(uuid4())
                provenance = strike["provenance"](location)
                _insert(c, "lightning_reports", {
                    "report_id": report_id, "location_id": loc, "source_key": SOURCE_KEY,
                    **{k: strike[k] for k in ("source_event_id", "replay_key", "observed_at",
                                             "received_at", "time_quality", "strike_lat", "strike_lon")},
                    "location_lat": location["lat"], "location_lon": location["lon"],
                    "distance_m": distance, "record_radius_m": location["record_radius_m"],
                    "alarm_radius_m": location["alarm_radius_m"],
                    "location_revision": location["revision"], "provenance_json": provenance})
                inserted += 1
                for other in siblings:
                    a, b = sorted((report_id, other))
                    _insert(c, "possible_duplicates", {
                        "location_id": loc, "report_a": a, "report_b": b,
                        "reason": "identical_publication_time_and_position",
                        "evidence_json": "{}", "rule_version": 1})
                    duplicates += 1
            return inserted, replayed, duplicates
        return await self._repo._write(op)

    async def sync_gaps(self, states, *, since):
        """states: location_id -> cause, or None when no gap may stay open."""
        now_states = dict(states)
        def op(c):
            open_gaps = {r[1]: r[0] for r in c.execute(
                "SELECT gap_id,location_id FROM source_gaps WHERE source_key=? AND ended_at IS NULL",
                (SOURCE_KEY,))}
            end = since["now"]
            for location, gap in open_gaps.items():
                if now_states.get(location) is None:
                    c.execute("UPDATE source_gaps SET ended_at=max(started_at,?) WHERE gap_id=?", (end, gap))
            for location, cause in now_states.items():
                if cause is not None and location not in open_gaps:
                    _insert(c, "source_gaps", {"gap_id": str(uuid4()), "source_key": SOURCE_KEY,
                        "location_id": location, "started_at": since["start"], "cause": cause})
        await self._repo._write(op)

    async def add_closed_gap(self, location_ids, cause, started_at, ended_at):
        def op(c):
            for location in location_ids:
                _insert(c, "source_gaps", {"gap_id": str(uuid4()), "source_key": SOURCE_KEY,
                    "location_id": location, "started_at": started_at,
                    "ended_at": max(started_at, ended_at), "cause": cause})
        await self._repo._write(op)

    async def open_restart_gaps(self):
        """Turn the time since the last confirmed heartbeat into a visible gap."""
        def op(c):
            row = c.execute("SELECT last_observed_at,clean_shutdown FROM runtime_checkpoint "
                            "WHERE singleton=1").fetchone()
            if row is None or row[0] is None:
                return 0
            last, clean = row
            opened = 0
            for location in _locations(c):
                if not recordable(location) or location["created_at"] > last:
                    continue
                loc = location["location_id"]
                if c.execute("SELECT 1 FROM source_gaps WHERE location_id=? AND source_key=? "
                             "AND ended_at IS NULL", (loc, SOURCE_KEY)).fetchone():
                    continue
                _insert(c, "source_gaps", {"gap_id": str(uuid4()), "source_key": SOURCE_KEY,
                    "location_id": loc, "started_at": last,
                    "cause": "restart" if clean else "unclean_stop"})
                opened += 1
            return opened
        return await self._repo._write(op)

    async def heartbeat(self, now, *, clean):
        def op(c):
            c.execute("INSERT INTO runtime_checkpoint (singleton,last_observed_at,clean_shutdown,generation) "
                      "VALUES (1,?,?,1) ON CONFLICT(singleton) DO UPDATE SET last_observed_at=excluded.last_observed_at,"
                      "clean_shutdown=excluded.clean_shutdown,generation=generation+1", (now, int(clean)))
        await self._repo._write(op)
