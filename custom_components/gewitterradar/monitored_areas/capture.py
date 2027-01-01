"""MA-028/029/032: server-side lightning capture, independent of any dashboard.

Listens for newly added Blitzortung geo_location entities. Entities present
before the listener starts are never treated as events.

The listener exists only while at least one active location has a suitable
source. Locations, profile links, cutover state, Blitzortung config entries and
a 30 s check re-evaluate that without a Home Assistant restart.
"""
from __future__ import annotations

import asyncio
import json
import logging
from collections import deque
from datetime import datetime, timedelta, timezone
from math import isfinite

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.const import EVENT_STATE_CHANGED
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.start import async_at_started

from . import states
from .event_store import EventStore, monitored
from .geo import beyond, distance_m, source_filter_km
from .ha_events import Emitter
from .notifications import SOURCE_DEBOUNCE_US as STORAGE_DEBOUNCE_US
from .sources import DOMAIN as SOURCE_DOMAIN, coverage_status, read_sources
from .storage.errors import StorageError

_LOGGER = logging.getLogger(__name__)
PREFIX = "geo_location.lightning_strike_"
HEALTH_INTERVAL = timedelta(seconds=30)
# About 1 KB each: room for short extreme bursts; beyond it the loss is counted and stored as a gap.
QUEUE_LIMIT = 10_000
# A check that is this late cannot vouch for the time in between.
MAX_UNCHECKED_US = 4 * 30 * 1_000_000
# Internal dispatcher signal of the Blitzortung integration; only listened to.
SOURCE_DISCONNECTED = "blitzortung_mqtt_disconnected"
# No heartbeat of the data feed exists, only the broker connection state.
SOURCE_LIVENESS = "unverified"
RETRY_DELAYS = (1, 2, 5, 10, 30)
_KM_PER_MILE = 1.609344
# A temporary source outage keeps the listener so a reconnect loses nothing.
_LISTEN_STATUSES = frozenset({"covered", "source_unavailable"})


def _now_us() -> int:
    return int(datetime.now(timezone.utc).timestamp() * 1_000_000)


def _number(value, low, high):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    value = float(value)
    return value if isfinite(value) and low <= value <= high else None


def _published_us(value):
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return None
    if not isinstance(value, datetime) or value.tzinfo is None:
        return None
    result = round(value.timestamp() * 1_000_000)
    return result if result >= 0 else None


class Capture:
    def __init__(self, hass, repositories, *, queue_limit: int = QUEUE_LIMIT, notifier=None):
        self._hass = hass
        self.notifier = notifier
        self._emitter = Emitter(hass)
        # location -> since when its source is continuously unavailable
        self._down_since: dict[str, int] = {}
        # Since when the database could not be written or checked.
        self._failing_since: int | None = None
        self._store = EventStore(repositories)
        self._store.notify = notifier is not None
        self._store.strike_limit = getattr(notifier, "limit", None)
        self._limit = queue_limit
        self._queue: deque = deque()
        self._wake = asyncio.Event()
        self._idle = asyncio.Event()
        self._idle.set()
        self._health_lock = asyncio.Lock()
        self._unsubs: list = []
        self._listener = None
        self._stopping = False
        self._check_requested = False
        self._worker: asyncio.Task | None = None
        self._last_healthy: int | None = None
        self._lost_since: int | None = None
        self._lost_until: int | None = None
        self._disconnected_at: int | None = None
        # Reception time of the last strike since the last known interruption.
        self.last_reception_at: int | None = None
        self._flush_lock = asyncio.Lock()
        self.locations: dict[str, str] = {}
        self._write_failed = False
        self._check_failed = False
        self.counters = dict.fromkeys(
            ("received", "stored", "replayed", "possible_duplicates", "same_normalized_event", "invalid",
             "lost_overflow", "rejected"), 0)

    @property
    def listening(self) -> bool:
        return self._listener is not None

    @property
    def monitored(self) -> list[str]:
        """Locations that may be presented as actively monitored."""
        if not self.listening:
            return []
        return sorted(loc for loc, status in self.locations.items() if status == "covered")

    @property
    def storage_failing(self) -> bool:
        return self._write_failed or self._check_failed

    @property
    def diagnostics(self) -> dict:
        """Coverage is configuration geometry and feed liveness cannot be proven."""
        return {"source_liveness": SOURCE_LIVENESS, "locations": dict(self.locations),
                "listening": self.listening, "counters": dict(self.counters)}

    @property
    def pending(self) -> int:
        return len(self._queue)

    async def async_start(self) -> None:
        if self._worker is not None:
            return
        self._stopping = False
        await self._store.open_restart_gaps(_now_us())
        if self.notifier is not None:
            await self.notifier.async_start()
        await self._store.watch_changes(
            lambda: self._hass.loop.call_soon_threadsafe(self._request_check))
        self._worker = self._hass.async_create_background_task(self._run(), "gewitterradar-ma-capture")
        self._unsubs.append(async_dispatcher_connect(
            self._hass, SIGNAL_CONFIG_ENTRY_CHANGED, self._on_config_entry))
        self._unsubs.append(async_dispatcher_connect(
            self._hass, SOURCE_DISCONNECTED, self._on_source_disconnected))
        self._unsubs.append(async_track_time_interval(self._hass, self.async_check, HEALTH_INTERVAL))
        # Sources may still be loading during HA start; judge them afterwards.
        self._unsubs.append(async_at_started(self._hass, self.async_check))

    async def async_stop(self) -> None:
        if self._worker is None:
            return
        self._stopping = True
        self._set_listening(False)
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        try:
            await self._store.unwatch_changes()
        except StorageError:
            pass  # temporary triggers vanish with the connection
        if not self._write_failed:
            try:
                await asyncio.wait_for(self._idle.wait(), 5)
            except TimeoutError:
                pass
        async with self._health_lock:  # let a running check finish first
            worker, self._worker = self._worker, None
        worker.cancel()
        await asyncio.gather(worker, return_exceptions=True)
        if self.notifier is not None:
            await self.notifier.async_stop()
        self._announce()
        self._emitter.close()
        if self._queue or self._write_failed:
            # Do not advance the heartbeat: the next start records the gap.
            _LOGGER.error("Monitored Areas stopped with %d lightning reports not stored", len(self._queue))
            return
        try:
            await self._flush_gaps()
            await self._store.heartbeat(_now_us(), clean=True)
        except Exception:
            _LOGGER.exception("Monitored Areas could not write the shutdown checkpoint")

    @callback
    def _announce(self) -> None:
        """Fire the event bus messages of transactions that are now committed."""
        events, self._store.pending_events = self._store.pending_events, []
        try:
            self._emitter.fire(events)
        except Exception:
            _LOGGER.exception("Monitored Areas could not fire events")

    async def async_drain(self) -> None:
        """Wait until every queued event is handled (used by tests)."""
        await self._idle.wait()

    @callback
    def _set_listening(self, wanted: bool) -> None:
        if not wanted:
            self.last_reception_at = None  # not observing: no proof left
        if wanted and self._listener is None:
            self._listener = self._hass.bus.async_listen(
                EVENT_STATE_CHANGED, self._on_state, event_filter=self._filter)
        elif not wanted and self._listener is not None:
            self._listener()
            self._listener = None

    @callback
    def _request_check(self) -> None:
        """Coalesce change notifications into one pending check."""
        if self._check_requested or self._stopping or self._worker is None:
            return
        self._check_requested = True
        self._hass.async_create_task(self.async_check(), "gewitterradar-ma-check")

    @callback
    def _on_config_entry(self, _change, entry) -> None:
        if entry.domain == SOURCE_DOMAIN:
            self._request_check()

    @callback
    def _on_source_disconnected(self, *_args) -> None:
        # Remembered so that even a short interruption becomes a stored gap.
        self._disconnected_at = self._disconnected_at or _now_us()
        self.last_reception_at = None
        self._request_check()

    @callback
    def _filter(self, data) -> bool:
        return data["entity_id"].startswith(PREFIX) and data.get("old_state") is None

    @callback
    def _on_state(self, event) -> None:
        state = event.data.get("new_state")
        if state is None or state.attributes.get("source") != "blitzortung":
            return
        attrs = state.attributes
        lat = _number(attrs.get("latitude"), -90, 90)
        lon = _number(attrs.get("longitude"), -180, 180)
        if lat is None or lon is None:
            self.counters["invalid"] += 1
            return
        self.counters["received"] += 1
        received = round(event.time_fired_timestamp * 1_000_000)
        self.last_reception_at = received
        if len(self._queue) >= self._limit:
            self.counters["lost_overflow"] += 1
            self._lost_since = self._lost_since or received
            self._lost_until = received
            return
        published = _published_us(attrs.get("publication_date"))
        external = attrs.get("external_id")
        self._queue.append({
            "replay_key": event.data["entity_id"],
            "source_event_id": external if isinstance(external, str) else None,
            "observed_at": published, "received_at": received,
            "time_quality": "observed" if published is not None else "received_only",
            "strike_lat": lat, "strike_lon": lon,
            "candidates": self._candidates(state, lat, lon),
        })
        self._idle.clear()
        self._wake.set()

    def _candidates(self, state, lat, lon) -> list[str]:
        """Sources whose geometry matches the entity's distance value: plausibility only."""
        try:
            shown = float(state.state)
        except (TypeError, ValueError):
            return []
        miles = state.attributes.get("unit_of_measurement") == "mi"
        km = shown * _KM_PER_MILE if miles else shown
        limit = 0.2 if miles else 0.05
        return sorted(s.entry_id for s in read_sources(self._hass)
                      if s.loaded and s.geometry_known
                      and abs(source_filter_km(s.lat, s.lon, lat, lon) - km) <= limit)

    async def _run(self) -> None:
        attempt = 0
        while True:
            if not self._queue:
                self._idle.set()
                self._wake.clear()
                await self._wake.wait()
                continue
            strike = self._queue[0]

            def matcher(location, strike=strike):
                here = location["lat"], location["lon"], strike["strike_lat"], strike["strike_lon"]
                if beyond(*here, max(location["record_radius_m"], location["alarm_radius_m"])):
                    return None
                return distance_m(*here)

            def provenance(location, strike=strike):
                data = {"source_domain": "blitzortung", "attribution": "geographic_plausibility_only",
                        "candidate_entries": strike["candidates"], "distance_method": "wgs84_vincenty",
                        "source_coordinate_decimals": 5, "source_liveness": SOURCE_LIVENESS}
                if location["record_radius_m"] == 0:
                    data["zero_radius"] = "semantics_open"
                return json.dumps(data, separators=(",", ":"))

            try:
                # Known holes must be stored before a session can be judged.
                await self._flush_gaps()
                inserted, replayed, duplicates, repeated = await self._store.store_strike(
                    {**strike, "provenance": provenance}, matcher)
            except StorageError as err:  # keep the event; never discard silently
                if not self._write_failed:
                    _LOGGER.error("Monitored Areas storage failed (%s); retrying", err.code)
                self._write_failed = True
                await asyncio.sleep(RETRY_DELAYS[min(attempt, len(RETRY_DELAYS) - 1)])
                attempt += 1
                continue
            except Exception:
                # Retrying cannot help and would block every later report.
                self.counters["rejected"] += 1
                self._lost_since = self._lost_since or strike["received_at"]
                self._lost_until = strike["received_at"]
                _LOGGER.exception("Monitored Areas could not store a lightning report")
            else:
                self.counters["stored"] += inserted
                self.counters["replayed"] += replayed
                self.counters["possible_duplicates"] += duplicates
                self.counters["same_normalized_event"] += repeated
                self._announce()
                if self.notifier is not None:
                    self.notifier.wake()
                if self._write_failed:
                    _LOGGER.info("Monitored Areas storage recovered")
                self._write_failed = False
                attempt = 0
            self._queue.popleft()

    async def _flush_gaps(self) -> None:
        """Persist losses and source disconnects noticed outside the health check."""
        async with self._flush_lock:
            if self._lost_since is None and self._disconnected_at is None:
                return
            affected = [loc["location_id"] for loc in await self._store.locations() if monitored(loc)]
            if self._lost_since is not None:
                since, until = self._lost_since, self._lost_until
                await self._store.add_closed_gap(affected, "events_lost", since, until)
                if self._lost_since == since and self._lost_until == until:
                    self._lost_since = self._lost_until = None
            if self._disconnected_at is not None:
                since = self._disconnected_at
                await self._store.add_closed_gap(affected, "source_disconnected", since, _now_us())
                self._disconnected_at = None

    async def async_check(self, _now=None) -> None:
        """Evaluate coverage, open/close gaps and advance the heartbeat."""
        async with self._health_lock:
            self._check_requested = False
            if self._worker is None or self._stopping:
                return
            try:
                sources = read_sources(self._hass)
                raw, observations = {}, {}
                fingerprint = states.source_fingerprint(sources)
                for location in await self._store.locations():
                    loc = location["location_id"]
                    if not location["confirmed"]:
                        raw[loc] = "migration_unconfirmed"
                        continue
                    radius = location["alarm_radius_m"]
                    if location["record_enabled"]:
                        radius = max(radius, location["record_radius_m"])
                    raw[loc] = "paused" if location["paused"] else coverage_status(
                        sources, location["lat"], location["lon"], radius)
                    observations[loc] = {
                        "status": raw[loc], "source": fingerprint,
                        "geometry": states.geometry_fingerprint(location["lat"], location["lon"], radius),
                        "evidence": {"check": raw[loc], "sources": len(sources),
                                     "loaded": sum(1 for s in sources if s.loaded),
                                     "connected": sum(1 for s in sources if s.connected is True)}}
                if not self._stopping:
                    self._set_listening(not _LISTEN_STATUSES.isdisjoint(raw.values()))
                now = _now_us()
                causes, changes = await self._store.apply_states(
                    observations, now=now, last_healthy=self._last_healthy)
                self.locations = {loc: status if loc not in causes else causes[loc] or "covered"
                                  for loc, status in raw.items()}
                await self._flush_gaps()
                if (not self._write_failed and self._last_healthy
                        and now - self._last_healthy > MAX_UNCHECKED_US):
                    await self._store.add_closed_gap(
                        [loc for loc, status in raw.items() if status not in ("paused", "migration_unconfirmed")],
                        "observation_unverified", self._last_healthy, now, quality="earliest")
                # Never judge quiet while reports are still waiting to be stored.
                if not self._queue and not self._write_failed:
                    self._down_since = {loc: self._down_since.get(loc, now)
                                        for loc, status in self.locations.items() if status == "source_unavailable"}
                    await self._store.close_quiet(
                        [loc for loc, status in self.locations.items() if status == "covered"], now,
                        down_since=self._down_since)
                    if self.notifier is not None:
                        self.notifier.wake()
                self._announce()
                self._emitter.forget({loc["location_id"] for loc in await self._store.locations()
                                      if loc["events_enabled"]})
                if not self._write_failed:
                    # Reports still waiting in memory are lost if the process dies now: the
                    # checkpoint must not pass them, so the next start records that time.
                    confirmed = min(now, self._queue[0]["received_at"]) if self._queue else now
                    await self._store.heartbeat(confirmed, clean=False)
                    self._last_healthy = now
                self._check_failed = False
            except Exception as err:
                self._check_failed = True
                self.locations = dict.fromkeys(self.locations, "status_unknown")
                _LOGGER.error("Monitored Areas health check failed (%s)", type(err).__name__)
            await self._watch_storage(_now_us())

    async def _watch_storage(self, now):
        """Warn once when strikes cannot be stored for a longer time."""
        if self.notifier is None:
            return
        if not self.storage_failing:
            self._failing_since = None
            await self.notifier.remember_recipients()
            return
        self._failing_since = self._failing_since or now
        if now - self._failing_since >= STORAGE_DEBOUNCE_US:
            await self.notifier.warn_storage()
