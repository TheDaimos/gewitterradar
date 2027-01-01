"""MA B3: plan and send push messages for monitored locations.

Planning runs inside the transaction that records the cause, so a message is
stored together with it and only once per (profile link, device, dedupe key). Sending
claims one message before the Companion app is called: after a crash or a failed
write it is never sent a second time (at most once). No message is an all-clear.
"""
from __future__ import annotations

import asyncio
import json
import logging
from uuid import uuid4

from .ha_events import LATE_US

_LOGGER = logging.getLogger(__name__)

# Sending limit only: the chosen mode is never changed and every strike stays recorded.
# Held back messages are stored as such and announced with the next message that goes out.
STRIKE_LIMIT = 30                            # default per profile, location and minute
STRIKE_WINDOW_US = 60 * 1_000_000
# Identical normalised strike data within this time of the counted strike is not counted or
# announced again. A chosen protection time, not a proof of source identity.
REPEAT_WINDOW_US = 120 * 1_000_000
TEST_INTERVAL_US = 30 * 1_000_000
SOURCE_DEBOUNCE_US = 5 * 60 * 1_000_000      # confirmed outage before a status message
STALE_US = 5 * 60 * 1_000_000                # older pending messages are no longer news
STRIKE_STALE_US = 60 * 1_000_000             # bounds the queue to one window of strike messages
RECENT_US = 10 * 60 * 1_000_000
KEEP_US = 30 * 24 * 3600 * 1_000_000
SEND_TIMEOUT = 15
STORAGE_WARNING = ("GewitterRadar kann Blitzereignisse derzeit nicht speichern. Die Überwachung ist "
                   "eingeschränkt; verlasse dich nicht auf Blitzmeldungen.")

_PREFS = """SELECT p.link_id, pr.* FROM profile_links p JOIN profile_preferences pr USING(link_id)
 WHERE p.location_id=? AND pr.push_enabled=1
   AND EXISTS(SELECT 1 FROM notification_targets t WHERE t.link_id=p.link_id)
   AND NOT EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=p.link_id)"""


def _rows(cursor):
    names = [d[0] for d in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def _targets(c, link_id):
    return [r[0] for r in c.execute(
        "SELECT target_key FROM notification_targets WHERE link_id=? ORDER BY 1", (link_id,))]


def _add(c, link_id, kind, dedupe_key, now, *, targets=None, window_id=None, gap_id=None,
         detail=None, skipped=None, ttl=STALE_US):
    """One row per device; return the ids of the rows that are new."""
    detail = dict(detail or {})
    if skipped:
        detail["reason"] = skipped
    added = []
    for key in _targets(c, link_id) if targets is None else targets:
        delivery_id = str(uuid4())
        cursor = c.execute(
            "INSERT OR IGNORE INTO notification_outbox (delivery_id,link_id,target_key,kind,dedupe_key,"
            "window_id,gap_id,created_at,expires_at,status,finished_at,detail_json) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (delivery_id, link_id, key, kind, dedupe_key, window_id, gap_id, now, now + ttl,
             "skipped" if skipped else "pending", now if skipped else None, json.dumps(detail)))
        if cursor.rowcount == 1:
            added.append(delivery_id)
    return added


def strike_key(strike):
    """The same physical strike from two sources has one key, as far as it can be told."""
    if strike.get("observed_at") is None:
        return strike["replay_key"]
    return f"{strike['observed_at']}:{strike['strike_lat']:.5f}:{strike['strike_lon']:.5f}"


def plan_strike(c, location_id, received, key, distance, limit=None, *, age_us=0):
    """Call after the alarm windows were updated for this strike."""
    limit = STRIKE_LIMIT if limit is None else limit
    detail = {"distance_m": round(distance), "strike": key}
    if age_us > LATE_US:
        detail["age_min"] = round(age_us / 60_000_000)
    for pref in _rows(c.execute(_PREFS, (location_id,))):
        link_id, mode = pref["link_id"], pref["notification_mode"]
        window = c.execute("SELECT window_id FROM alarm_windows WHERE link_id=? AND status='open'",
                           (link_id,)).fetchone()
        if window is None:
            continue
        window_id = window[0]
        if mode in ("storm", "both"):
            if _add(c, link_id, "first", f"first:{window_id}", received, window_id=window_id, detail=detail):
                continue
            if mode == "storm":
                continue
        if c.execute("SELECT 1 FROM notification_outbox WHERE link_id=? AND created_at>=? "
                     "AND json_extract(detail_json,'$.strike')=?",
                     (link_id, received - REPEAT_WINDOW_US, key)).fetchone():
            continue
        recent = c.execute(
            "SELECT count(DISTINCT dedupe_key) FROM notification_outbox WHERE link_id=? "
            "AND kind IN ('first','strike') AND created_at>? "
            "AND json_extract(detail_json,'$.reason') IS NOT 'overload'",
            (link_id, received - STRIKE_WINDOW_US)).fetchone()[0]
        overload = "overload" if recent >= limit else None
        first_in_episode = overload and c.execute(
            "SELECT 1 FROM notification_outbox WHERE link_id=? AND created_at>? "
            "AND json_extract(detail_json,'$.reason')='overload'",
            (link_id, received - STRIKE_WINDOW_US)).fetchone() is None
        if _add(c, link_id, "strike", f"strike:{key}@{received}", received, window_id=window_id,
                detail=detail, skipped=overload, ttl=STRIKE_STALE_US) and first_in_episode:
            _LOGGER.warning("Monitored Areas sending limit of %s strike messages per minute reached; "
                            "further messages are not sent, the strikes are still recorded", limit)


def plan_closures(c, now):
    """Only for windows without any data gap, and only to devices that got an announcement."""
    for row in _rows(c.execute(
            "SELECT w.window_id, w.link_id FROM alarm_windows w JOIN profile_preferences pr USING(link_id) "
            "WHERE w.status='closed' AND w.gap_seen=0 AND w.closed_at>? "
            "AND pr.push_enabled=1 AND pr.closure_enabled=1 "
            "AND NOT EXISTS(SELECT 1 FROM alarm_windows n WHERE n.link_id=w.link_id AND n.started_at>w.started_at)",
            (now - RECENT_US,))):
        announced = [r[0] for r in c.execute(
            "SELECT DISTINCT o.target_key FROM notification_outbox o JOIN notification_targets t "
            "ON t.link_id=o.link_id AND t.target_key=o.target_key "
            "WHERE o.window_id=? AND o.kind IN ('first','strike') AND o.status='accepted'", (row["window_id"],))]
        _add(c, row["link_id"], "closure", f"closure:{row['window_id']}", now,
             targets=announced, window_id=row["window_id"])


def plan_source(c, down_since, observed, now):
    """down_since: location -> time since which its source is confirmed unavailable."""
    for location_id, since in down_since.items():
        if now - since < SOURCE_DEBOUNCE_US:
            continue
        gap = c.execute("SELECT gap_id,started_at FROM source_gaps WHERE location_id=? AND ended_at IS NULL",
                        (location_id,)).fetchone()
        if gap is None:
            continue
        # A change of cause splits the gap; it stays one outage and one message.
        seen = {gap[0]}
        while (before := c.execute(
                "SELECT gap_id,started_at FROM source_gaps WHERE location_id=? AND ended_at=? "
                "AND cause IN ('source_unavailable','source_disconnected','no_event_entities')",
                (location_id, gap[1])).fetchone()) and before[0] not in seen:
            gap = before
            seen.add(gap[0])
        for pref in _rows(c.execute(_PREFS, (location_id,))):
            if pref["status_push"]:
                _add(c, pref["link_id"], "source_lost", f"lost:{gap[0]}", now, gap_id=gap[0])
    for location_id in observed:                      # reconnected and covered again
        for pref in _rows(c.execute(_PREFS, (location_id,))):
            if not pref["status_push"]:
                continue
            lost = c.execute(
                "SELECT n.gap_id, n.target_key FROM notification_outbox n JOIN source_gaps g ON g.gap_id=n.gap_id "
                "WHERE n.link_id=? AND n.kind='source_lost' AND n.status='accepted' "
                "AND json_extract(n.detail_json,'$.restored') IS NULL "
                "AND g.location_id=? AND g.ended_at IS NOT NULL AND n.created_at>?",
                (pref["link_id"], location_id, now - KEEP_US)).fetchall()
            for gap_id, key in lost:
                _add(c, pref["link_id"], "source_restored", f"restored:{gap_id}", now,
                     targets=[key], gap_id=gap_id)


def cleanup(c, now):
    c.execute("DELETE FROM notification_outbox WHERE created_at<?", (now - KEEP_US,))


def add_test(c, link_id, request_id, now):
    """Return the ids of a new test message, or None while the last one is too recent."""
    if c.execute("SELECT 1 FROM notification_outbox WHERE link_id=? AND kind='test' AND created_at>?",
                 (link_id, now - TEST_INTERVAL_US)).fetchone():
        return None
    return _add(c, link_id, "test", f"test:{request_id}", now)


def message_text(kind, name, detail, quiet_minutes):
    title = f"GewitterRadar · {name}"
    distance = detail.get("distance_m")
    where = "" if distance is None else f" Entfernung etwa {distance / 1000:.1f} km.".replace(".", ",", 1)
    held = detail.get("held_back")
    age = detail.get("age_min")
    if age is not None and kind in ("first", "strike"):
        where += f" Achtung: verspätet eingetroffen, der Blitz ist etwa {age} Minuten alt."
    note = f" {held} weitere Blitzmeldungen wurden nicht gesendet (Überlast oder veraltet)." if held else ""
    return title, {
        "first": "Blitz im Alarmbereich registriert." + where,
        "strike": "Weiterer Blitz im Alarmbereich registriert." + where,
        "closure": f"Seit {quiet_minutes} Minuten keine weiteren Blitze im Alarmbereich registriert. "
                   "Das ist keine Entwarnung.",
        "source_lost": "Die Verbindung zur Blitzquelle ist seit mehr als 5 Minuten unterbrochen. "
                       "Derzeit werden keine Blitze erfasst.",
        "source_restored": "Die Verbindung zur Blitzquelle besteht wieder. Für die Unterbrechung liegen keine "
                           "Daten vor; ob seither alles ankommt, ist nicht belegt.",
        "test": "Probealarm. Es wurde kein Blitz registriert.",
    }[kind] + note


def critical_data(os_name):
    if os_name == "ios":
        return {"push": {"sound": {"name": "default", "critical": 1, "volume": 1.0}}}
    return {"ttl": 0, "priority": "high", "channel": "alarm_stream"}


class Notifier:
    def __init__(self, hass, repositories, *, vault, user_active, resolve_target, clock, limit=None):
        self.limit = STRIKE_LIMIT if limit is None else limit
        self._hass = hass
        self._repo = repositories
        self._vault = vault
        self._user_active = user_active      # async user_id -> bool
        self._resolve = resolve_target       # (user_id, key) -> (service, os) or None
        self._clock = clock
        self._lock = asyncio.Lock()
        self._tasks: set = set()
        # Kept in memory so a storage failure can still be reported.
        self._recipients: list = []
        self._storage_warned = False
        self.failures = 0

    async def async_start(self):
        """A message claimed before a restart has an unknown outcome and is not repeated."""
        def op(c):
            c.execute("UPDATE notification_outbox SET status='unknown', finished_at=?, "
                      "detail_json=json_set(detail_json,'$.reason','interrupted') WHERE status='sending'",
                      (self._clock(),))
        await self._repo._write(op)

    def wake(self):
        """Send in the background; capture never waits for a push service."""
        if len(self._tasks) >= 2:  # one sending and one waiting see every stored message
            return
        task = self._hass.async_create_task(self.async_process(), "gewitterradar-ma-notify")
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    async def async_stop(self):
        if self._tasks:
            done, pending = await asyncio.wait(set(self._tasks), timeout=SEND_TIMEOUT)
            for task in pending:
                task.cancel()

    async def async_process(self):
        async with self._lock:
            try:
                while item := await self._claim():
                    status, detail = await self._deliver(item)
                    await self._finish(item["delivery_id"], status, detail)
            except Exception as err:  # without a stored claim nothing is sent
                self.failures += 1
                _LOGGER.error("Monitored Areas notifications failed (%s)", type(err).__name__)

    async def _claim(self):
        """Take exactly one message, so only that one is ever in an unclear state."""
        def op(c):
            now = self._clock()
            c.execute("UPDATE notification_outbox SET status='skipped', finished_at=?, "
                      "detail_json=json_set(detail_json,'$.reason','stale') "
                      "WHERE status='pending' AND expires_at<?", (now, now))
            items = _rows(c.execute(
                "SELECT n.delivery_id, n.link_id, n.target_key, n.kind, n.window_id, n.detail_json, "
                "p.ha_user_id, p.vault_profile_id, l.name, l.paused, l.monitor_enabled, l.alarm_radius_m, "
                "pr.push_enabled, pr.notification_mode, pr.critical_enabled, pr.closure_enabled, "
                "pr.status_push, pr.quiet_minutes, w.status AS window_status, "
                "EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=n.link_id) AS archived, "
                "EXISTS(SELECT 1 FROM notification_targets t WHERE t.link_id=n.link_id "
                "AND t.target_key=n.target_key) AS selected "
                "FROM notification_outbox n JOIN profile_links p USING(link_id) "
                "JOIN locations l USING(location_id) JOIN profile_preferences pr USING(link_id) "
                "LEFT JOIN alarm_windows w ON w.window_id=n.window_id "
                "WHERE n.status='pending' ORDER BY n.created_at, n.rowid LIMIT 1"))
            if not items:
                return None
            item = items[0]
            c.execute("UPDATE notification_outbox SET status='sending' WHERE delivery_id=?",
                      (item["delivery_id"],))
            if item["kind"] in ("first", "strike"):
                held = ("link_id=? AND target_key=? AND kind IN ('first','strike') AND status='skipped' "
                        "AND json_extract(detail_json,'$.reason') IN ('overload','stale') "
                        "AND json_extract(detail_json,'$.reported') IS NULL")
                who = (item["link_id"], item["target_key"])
                item["held_back"] = c.execute(
                    f"SELECT count(*) FROM notification_outbox WHERE {held}", who).fetchone()[0]
                item["held_ids"] = [r[0] for r in c.execute(
                    f"SELECT delivery_id FROM notification_outbox WHERE {held}", who)]
                item["announced"] = c.execute(
                    "SELECT 1 FROM notification_outbox WHERE link_id=? AND target_key=? AND window_id=? "
                    "AND kind IN ('first','strike') AND status IN ('accepted','unknown')",
                    (*who, item["window_id"])).fetchone() is not None
            return item
        return await self._repo._write(op)

    async def _refusal(self, item):
        """Everything is checked again right before sending."""
        kind = item["kind"]
        if await self._user_active(item["ha_user_id"]) is not True:
            return "user_inactive"
        if await self._vault.async_profile_belongs_to(item["ha_user_id"], item["vault_profile_id"]) is not True:
            return "profile_not_verified"
        if item["archived"]:
            return "link_archived"
        if not item["selected"]:
            return "target_removed"
        if kind == "test":
            return None
        if not item["push_enabled"]:
            return "push_disabled"
        if not item["monitor_enabled"] or item["paused"]:
            return "not_monitored"
        if kind == "first" and item["notification_mode"] not in ("storm", "both"):
            return "mode_changed"
        if kind == "strike" and item["notification_mode"] not in ("strikes", "both"):
            return "mode_changed"
        if kind in ("first", "strike"):
            distance = json.loads(item["detail_json"]).get("distance_m")
            if distance is not None and distance > round(item["alarm_radius_m"]):
                return "outside_radius"
            if item["window_id"] is not None and item["window_status"] in (None, "closed"):
                return "window_closed"
        if kind == "closure" and not item["closure_enabled"]:
            return "closure_disabled"
        if kind.startswith("source_") and not item["status_push"]:
            return "status_disabled"
        return None

    async def _deliver(self, item):
        """Exactly one call per row; 'accepted' means Home Assistant took it, not that it arrived."""
        detail = json.loads(item["detail_json"])
        try:
            reason = await self._refusal(item)
            if reason:
                return "skipped", {**detail, "reason": reason}
            target = self._resolve(item["ha_user_id"], item["target_key"])
            if target is None:
                return "skipped", {**detail, "reason": "no_usable_target"}
            if item.get("held_back"):
                detail["held_back"] = item["held_back"]
            title, message = message_text(item["kind"], item["name"], detail, item["quiet_minutes"])
            service, os_name = target
            data = {"title": title, "message": message}
            # Critical only once per alarm, so it cannot stand in for the normal daily limit.
            if item["critical_enabled"] and (item["kind"] == "test" or (
                    item["kind"] in ("first", "strike") and not item["announced"])):
                if os_name in ("ios", "android"):
                    data["data"] = critical_data(os_name)
        except Exception as err:  # nothing was called yet
            self.failures += 1
            return "failed", {**detail, "reason": type(err).__name__}
        try:
            async with asyncio.timeout(SEND_TIMEOUT):
                await self._hass.services.async_call("notify", service, data, blocking=True)
        except TimeoutError:
            status, detail["reason"] = "unknown", "timeout"
        except Exception as err:  # recorded, never retried: a retry could double it
            limited = getattr(err, "translation_key", None) == "rate_limit_exceeded_sending_notification"
            status, detail["reason"] = "failed", "rate_limit" if limited else type(err).__name__
        else:
            if item.get("held_ids"):
                await self._reported(item["held_ids"])
            return "accepted", detail
        self.failures += 1
        _LOGGER.warning("Monitored Areas push %s: %s (%s)", item["kind"], status, detail["reason"])
        return status, detail

    async def _reported(self, delivery_ids):
        def op(c):
            c.executemany("UPDATE notification_outbox SET detail_json=json_set(detail_json,'$.reported',1) "
                          "WHERE delivery_id=?", [(i,) for i in delivery_ids])
        await self._repo._write(op)

    async def _finish(self, delivery_id, status, detail):
        def op(c):
            c.execute("UPDATE notification_outbox SET status=?, finished_at=?, detail_json=? WHERE delivery_id=?",
                      (status, self._clock(), json.dumps(detail, sort_keys=True), delivery_id))
        await self._repo._write(op)

    async def result(self, delivery_ids):
        """Summary of one message over all its devices."""
        def op(c):
            return [(row[0], json.loads(row[1])) for i in delivery_ids for row in c.execute(
                "SELECT status, detail_json FROM notification_outbox WHERE delivery_id=?", (i,))]
        rows = await self._repo._db.async_execute(op, kind="read")
        statuses = [s for s, _ in rows]
        accepted = statuses.count("accepted")
        if not rows:
            status, reason = "skipped", "no_usable_target"
        else:
            if accepted:
                status = "accepted" if accepted == len(rows) else "partial"
            elif "unknown" in statuses or "sending" in statuses:
                status = "unknown"
            else:
                status = "failed" if "failed" in statuses else "skipped"
            reason = next((d.get("reason") for s, d in rows if s != "accepted"), None)
        return {"status": status, "reason": reason, "accepted": accepted, "targets": len(rows)}

    async def summary(self):
        """Counts of the last 24 hours; 'strikes' counts lightning messages per device only."""
        def op(c):
            since = self._clock() - 24 * 3600 * 1_000_000
            rows = c.execute(
                "SELECT kind, status, json_extract(detail_json,'$.reason'), count(*), max(created_at) "
                "FROM notification_outbox WHERE created_at>? GROUP BY 1,2,3", (since,)).fetchall()
            return rows
        rows = await self._repo._db.async_execute(op, kind="read")
        counts = dict.fromkeys(("pending", "sending", "accepted", "failed", "unknown", "skipped"), 0)
        strikes = dict.fromkeys(("qualified", "accepted", "held_back", "failed", "unknown",
                                 "pending", "not_sent_other"), 0)
        held, last_limit = 0, None
        for kind, status, reason, number, newest in rows:
            counts[status] += number
            limited = status == "skipped" and reason in ("overload", "stale")
            if limited:
                held += number
            if reason == "overload":
                last_limit = newest if last_limit is None else max(last_limit, newest)
            if kind not in ("first", "strike"):
                continue
            strikes["qualified"] += number
            bucket = ("held_back" if limited else "not_sent_other" if status == "skipped"
                      else "pending" if status in ("pending", "sending") else status)
            strikes[bucket] += number
        return {**counts, "held_back": held, "strikes": strikes,
                "limit_per_minute": self.limit, "last_limit_at": last_limit}

    async def usage(self, link_id, target_keys):
        """Own send attempts per device since 00:00 UTC, never a remaining device budget."""
        def op(c):
            now = self._clock()
            midnight = now - now % (24 * 3600 * 1_000_000)
            attempts = {key: c.execute(
                "SELECT count(*) FROM notification_outbox WHERE target_key=? AND created_at>=? "
                "AND status IN ('sending','accepted','failed','unknown')", (key, midnight)).fetchone()[0]
                for key in target_keys}
            held = c.execute(
                "SELECT count(*) FROM notification_outbox WHERE link_id=? AND created_at>? AND status='skipped' "
                "AND json_extract(detail_json,'$.reason') IN ('overload','stale')",
                (link_id, now - 24 * 3600 * 1_000_000)).fetchone()[0]
            return {"attempts_today": attempts, "held_back_24h": held}
        return await self._repo._db.async_execute(op, kind="read")

    async def remember_recipients(self):
        """Refresh, while the database works, who asked for status messages."""
        def op(c):
            return c.execute(
                "SELECT DISTINCT p.ha_user_id, p.vault_profile_id, t.target_key FROM profile_links p "
                "JOIN profile_preferences pr USING(link_id) JOIN notification_targets t USING(link_id) "
                "JOIN locations l USING(location_id) WHERE pr.push_enabled=1 AND pr.status_push=1 "
                "AND l.monitor_enabled=1 AND l.paused=0 "
                "AND NOT EXISTS(SELECT 1 FROM archived_profile_links a WHERE a.link_id=p.link_id)").fetchall()
        try:
            self._recipients = [tuple(r) for r in await self._repo._db.async_execute(op, kind="read")]
            self._storage_warned = False
        except Exception:  # keep the last known list
            _LOGGER.debug("Monitored Areas could not refresh warning recipients")

    async def warn_storage(self):
        """Once per failure, without touching the database."""
        if self._storage_warned:
            return
        self._storage_warned = True
        warned: set = set()
        for user, profile, key in self._recipients:
            try:
                if (user, key) in warned or await self._user_active(user) is not True:
                    continue
                if await self._vault.async_profile_belongs_to(user, profile) is not True:
                    continue
                target = self._resolve(user, key)
                if target is None:
                    continue
                warned.add((user, key))
                async with asyncio.timeout(SEND_TIMEOUT):
                    await self._hass.services.async_call(
                        "notify", target[0], {"title": "GewitterRadar", "message": STORAGE_WARNING},
                        blocking=True)
            except Exception as err:
                self.failures += 1
                _LOGGER.warning("Monitored Areas storage warning not delivered (%s)", type(err).__name__)
