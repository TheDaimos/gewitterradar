"""Device tracker platform for Gewitterradar V4.07."""

from __future__ import annotations

from math import isfinite
import re
from typing import Any

from homeassistant.components.device_tracker import TrackerEntity
from homeassistant.components.device_tracker.const import SourceType
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import GewitterradarRuntimeData
from .const import (
    CONF_TRACKER_LATITUDE,
    CONF_TRACKER_LONGITUDE,
    CONF_TRACKER_NAME,
    CONF_BLITZORTUNG_MANAGED_TRACKERS,
    DOMAIN,
    SIGNAL_REFERENCE_COORDINATES_UPDATED,
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry[GewitterradarRuntimeData],
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up native GPS trackers: the reference and opted-in Blitzortung locations."""
    trackers = [GewitterradarReferenceTracker(entry.runtime_data)]
    for source_id, settings in managed_tracker_items(
        entry.options.get(CONF_BLITZORTUNG_MANAGED_TRACKERS, {})
    ):
        trackers.append(GewitterradarBlitzortungLocationTracker(
            entry.runtime_data, source_id, settings))
    async_add_entities(trackers)


def managed_tracker_items(raw: Any) -> list[tuple[str, dict[str, Any]]]:
    """Fail closed for malformed persisted options; no synthetic HA states."""
    if not isinstance(raw, dict):
        return []
    valid = []
    for source_id, value in raw.items():
        if not isinstance(source_id, str) or not isinstance(value, dict):
            continue
        slug, name = value.get("slug"), value.get("name")
        lat, lon = value.get("latitude"), value.get("longitude")
        if (
            not re.fullmatch(r"[a-z0-9_]{1,48}", slug or "")
            or not isinstance(name, str) or not name.strip() or len(name) > 120
            or type(lat) not in (float, int) or type(lon) not in (float, int)
            or not isfinite(lat) or not isfinite(lon)
            or not -90 <= lat <= 90 or not -180 <= lon <= 180
        ):
            continue
        valid.append((source_id, value))
    return sorted(valid, key=lambda x: x[0])


class GewitterradarBlitzortungLocationTracker(TrackerEntity):
    """GR-owned, registry-stable GPS tracker for one Blitzortung ConfigEntry.

    The name is only a suggested HA object ID: entity-registry IDs win after a
    user changes rooms or renames entities, and the UUID-like source entry ID
    remains the stable component of the unique ID.
    """

    _attr_has_entity_name = False
    _attr_should_poll = False
    _attr_source_type = SourceType.GPS
    _attr_location_accuracy = 0

    def __init__(
        self, runtime: GewitterradarRuntimeData, source_id: str, values: dict[str, Any]
    ) -> None:
        self._source_id = source_id
        self._attr_name = "GewitterRadar " + values["name"]
        self._attr_unique_id = f"{runtime.entry.entry_id}_blitzortung_{source_id}_tracker"
        self._attr_suggested_object_id = (
            DOMAIN if values.get("use_primary_name") is True
            else "gewitterradar_" + values["slug"]
        )
        self._latitude = float(values["latitude"])
        self._longitude = float(values["longitude"])

    @property
    def latitude(self) -> float:
        return self._latitude

    @property
    def longitude(self) -> float:
        return self._longitude

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"source_entry_id": self._source_id, "gr_managed_tracker": True}


class GewitterradarReferenceTracker(TrackerEntity):
    """Virtual GPS tracker used as the movable Gewitterradar reference."""

    _attr_name = "Gewitterradar"
    _attr_has_entity_name = False
    _attr_should_poll = False
    _attr_source_type = SourceType.GPS
    _attr_location_accuracy = 0

    def __init__(self, runtime: GewitterradarRuntimeData) -> None:
        """Initialize the tracker."""
        self._runtime = runtime
        self._attr_unique_id = f"{runtime.entry.entry_id}_reference_tracker"
        self._attr_suggested_object_id = DOMAIN

    @property
    def latitude(self) -> float:
        """Return the current product-owned latitude."""
        return float(self._runtime.tracker_value(CONF_TRACKER_LATITUDE))

    @property
    def longitude(self) -> float:
        """Return the current product-owned longitude."""
        return float(self._runtime.tracker_value(CONF_TRACKER_LONGITUDE))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Expose human-readable reference and read-only Blitzortung setup status."""
        return {
            "reference_name": self._runtime.tracker_value(CONF_TRACKER_NAME),
            **self._runtime.blitzortung_status(),
        }

    async def async_added_to_hass(self) -> None:
        """Publish the final entity ID and listen for coordinate moves."""
        await super().async_added_to_hass()
        self._runtime.tracker_entity_id = self.entity_id
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass,
                f"{SIGNAL_REFERENCE_COORDINATES_UPDATED}_{self._runtime.entry.entry_id}",
                self._handle_reference_update,
            )
        )
        self.async_write_ha_state()

    async def async_will_remove_from_hass(self) -> None:
        """Forget the runtime entity ID when the platform is unloaded."""
        if self._runtime.tracker_entity_id == self.entity_id:
            self._runtime.tracker_entity_id = None
        await super().async_will_remove_from_hass()

    @callback
    def _handle_reference_update(self) -> None:
        """Publish changed coordinates and setup status immediately."""
        self.async_write_ha_state()
