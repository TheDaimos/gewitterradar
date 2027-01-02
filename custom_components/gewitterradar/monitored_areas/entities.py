"""Optional HA entities per location (MA-046/047). Default off.

Entities are visible to every Home Assistant user, so nothing personal (links,
alarm windows) appears here and only an admin may switch them on. Switching off
disables registry entries; it never deletes them and never touches entries that
a user disabled. Unknown is reported as unknown, never as "no thunderstorm".
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import slugify

from . import consumer

_LOGGER = logging.getLogger(__name__)

INTEGRATION = "gewitterradar"
PREFIX = "gr_ma_"
INTERVAL = timedelta(seconds=30)
PERIOD_HOURS = 24
# kind -> (platform, object id stem, shown name)
KINDS = {
    "counter": ("sensor", "gr_counter_lightning", "GR Blitze 24 h"),
    "latitude": ("sensor", "gr_location_latitude", "GR Breite"),
    "longitude": ("sensor", "gr_location_longitude", "GR Länge"),
    "last": ("sensor", "gr_lightning_last", "GR Letzter Blitz"),
    "distance": ("sensor", "gr_lightning_distance", "GR Blitzentfernung"),
    "status": ("sensor", "gr_monitor_status", "GR Überwachung"),
    "active": ("binary_sensor", "gr_lightning_active", "GR Gewitter aktiv"),
}
STATUS = ("covered", "paused", "off", "disrupted", "not_covered")
ATTRIBUTES = ("coverage", "source_state", "coverage_state", "recording", "period_has_gap", "events_enabled")


def unique_id(location_id, kind):
    return f"{PREFIX}{location_id}_{kind}"


def values(row, lat, lon):
    """Entity values for one consumer status row. None means unknown."""
    if row["monitoring"] != "on":
        status = row["monitoring"]
    elif row["source_disrupted"]:
        status = "disrupted"
    elif row["coverage"] == "unknown":
        status = None          # neither covered nor not covered is proven
    else:
        status = "covered" if row["covered"] else "not_covered"
    if row["storm_session_active"]:
        active = True
    else:
        # "No thunderstorm" is only claimed while the location is really observed and recorded.
        active = False if status == "covered" and row["recording"] else None
    last = row["last_strike_at"]
    return {
        "counter": row["period_strikes"],
        "latitude": lat, "longitude": lon,
        "last": None if last is None else datetime.fromtimestamp(last / 1e6, timezone.utc),
        "distance": row["last_strike_distance_m"],
        "status": status,
        "active": active,
        "attributes": {k: row.get(k) for k in ATTRIBUTES},
    }


def read(c, *, now, capture, memo=None):
    """All locations that ever had entities, with current values for the enabled ones."""
    result = {}
    for location_id, name, lat, lon, enabled in c.execute(
            "SELECT location_id,name,lat,lon,entities_enabled FROM locations").fetchall():
        found = None
        if enabled:
            row = consumer._one(c, location_id, None, PERIOD_HOURS, now, capture, memo)
            found = values(row, lat, lon)
        result[location_id] = {"name": name, "enabled": bool(enabled), "values": found}
    return result


class EntityManager:
    """Keeps the optional entities in step with the database."""

    def __init__(self, hass, runtime, adders, factories):
        self._hass = hass
        self._runtime = runtime
        self._adders = adders          # platform -> async_add_entities
        self._factories = factories    # platform -> entity class
        self._entities = {}
        self._unsub = None
        self.data = {}

    async def async_start(self):
        self._unsub = async_track_time_interval(self._hass, self.async_refresh, INTERVAL)
        await self.async_refresh()

    def async_stop(self):
        if self._unsub is not None:
            self._unsub()
            self._unsub = None
        self._entities.clear()

    async def async_refresh(self, _now=None):
        try:
            await self._refresh()
        except Exception:
            _LOGGER.exception("Monitored Areas entities could not be updated")
            self.data = {}
            self._write_states()

    async def _refresh(self):
        database, capture = self._runtime.database, self._runtime.capture
        maintenance = getattr(self._runtime, "maintenance", None)
        if database is None:
            return
        if maintenance is not None and maintenance.restoring:
            self.data = {}              # unknown, not "quiet", while the database is replaced
            self._write_states()
            return
        live = None if capture is None else {"locations": dict(capture.locations),
            "listening": capture.listening, "storage_failing": capture.storage_failing}
        now = round(datetime.now(timezone.utc).timestamp() * 1_000_000)
        memo = database.memo
        self.data = await database.async_read(
            lambda c: read(c, now=now, capture=live, memo=memo), status=True)
        registry = er.async_get(self._hass)
        new = {}
        for location_id, item in self.data.items():
            for kind, (platform, stem, label) in KINDS.items():
                uid = unique_id(location_id, kind)
                entity_id = registry.async_get_entity_id(platform, INTEGRATION, uid)
                entry = None if entity_id is None else registry.async_get(entity_id)
                if not item["enabled"]:
                    self._entities.pop(uid, None)
                    if entry is not None and entry.disabled_by is None:
                        registry.async_update_entity(entity_id, disabled_by=er.RegistryEntryDisabler.INTEGRATION)
                    continue
                if entry is not None and entry.disabled_by is er.RegistryEntryDisabler.INTEGRATION:
                    registry.async_update_entity(entity_id, disabled_by=None)
                elif entry is not None and entry.disabled_by is not None:
                    continue           # disabled by the user or by HA: respect it
                if uid not in self._entities and platform in self._adders:
                    entity = self._factories[platform](
                        self, location_id, kind, f"{platform}.{stem}_{slugify(item['name'])}",
                        f"{label} {item['name']}")
                    self._entities[uid] = entity
                    new.setdefault(platform, []).append(entity)
        for platform, entities in new.items():
            self._adders[platform](entities)
        self._write_states()

    def _write_states(self):
        for entity in self._entities.values():
            if entity.hass is not None:
                entity.async_write_ha_state()

    def value(self, location_id, kind):
        item = self.data.get(location_id)
        return None if item is None or item["values"] is None else item["values"][kind]

    def available(self, location_id):
        item = self.data.get(location_id)
        return bool(item and item["enabled"])
