"""Optional Monitored Areas thunderstorm state per location."""

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .monitored_areas.entity_base import MonitoredAreaEntity


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Remember the callback; the entity manager adds entities on demand."""
    entry.runtime_data.ma_adders["binary_sensor"] = async_add_entities


class MonitoredAreaActive(MonitoredAreaEntity, BinarySensorEntity):
    """On while the location's storm session is open; unknown if not observed."""

    @property
    def is_on(self):
        return self._manager.value(self._location_id, self._kind)
