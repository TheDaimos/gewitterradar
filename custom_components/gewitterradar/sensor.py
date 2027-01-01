"""Optional Monitored Areas sensors; none exist until a location enables them."""

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .monitored_areas.entity_base import MonitoredAreaEntity


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Remember the callback; the entity manager adds entities on demand."""
    entry.runtime_data.ma_adders["sensor"] = async_add_entities


class MonitoredAreaSensor(MonitoredAreaEntity, SensorEntity):
    """One read-only value of a monitored location."""

    def __init__(self, manager, location_id, kind, entity_id, name):
        super().__init__(manager, location_id, kind, entity_id, name)
        if kind == "last":
            self._attr_device_class = SensorDeviceClass.TIMESTAMP
        elif kind == "distance":
            self._attr_device_class = SensorDeviceClass.DISTANCE
            self._attr_native_unit_of_measurement = "m"
            self._attr_suggested_display_precision = 0
        elif kind in ("latitude", "longitude"):
            self._attr_native_unit_of_measurement = "°"
        elif kind == "status":
            self._attr_device_class = SensorDeviceClass.ENUM
            self._attr_options = ["covered", "paused", "off", "disrupted", "not_covered"]

    @property
    def extra_state_attributes(self):
        # Why the status is what it is; see docs/MA_CONSUMER_SCHNITTSTELLE_V1.md.
        return self._manager.value(self._location_id, "attributes") if self._kind == "status" else None

    @property
    def native_value(self):
        return self._manager.value(self._location_id, self._kind)
