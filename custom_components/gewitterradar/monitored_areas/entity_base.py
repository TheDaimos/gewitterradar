"""Shared base of the optional Monitored Areas entities."""
from homeassistant.helpers.entity import Entity

from .entities import unique_id


class MonitoredAreaEntity(Entity):
    _attr_should_poll = False

    def __init__(self, manager, location_id, kind, entity_id, name):
        self._manager = manager
        self._location_id = location_id
        self._kind = kind
        self.entity_id = entity_id
        self._attr_unique_id = unique_id(location_id, kind)
        self._attr_name = name

    @property
    def available(self):
        return self._manager.available(self._location_id)
