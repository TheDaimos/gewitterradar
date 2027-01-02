"""Optional per-location entities in a real Home Assistant test instance (synthetic)."""
import pytest
from homeassistant.helpers import entity_registry as er

from custom_components.gewitterradar.monitored_areas import entities as ent

ROW = {"monitoring": "on", "source_disrupted": False, "covered": True, "recording": True,
       "storm_session_active": False, "last_strike_at": None, "last_strike_distance_m": None,
       "period_strikes": 0, "coverage": "covered"}


@pytest.mark.parametrize("change,status,active", [
    ({}, "covered", False),
    ({"monitoring": "paused"}, "paused", None),
    ({"monitoring": "off"}, "off", None),
    ({"source_disrupted": True}, "disrupted", None),
    ({"covered": False, "coverage": "not_covered"}, "not_covered", None),
    ({"covered": False, "coverage": "unknown"}, None, None),
    ({"recording": False}, "covered", None),
    ({"source_disrupted": True, "storm_session_active": True}, "disrupted", True),
])
def test_quiet_is_only_claimed_when_observed(change, status, active):
    found = ent.values({**ROW, **change}, 1.0, 2.0)
    assert (found["status"], found["active"]) == (status, active)


class Runtime:
    capture = None

    def __init__(self, data):
        self.database = self
        self.data = data

    memo: dict = {}

    async def async_read(self, _op, status=False):
        return self.data


class Fake:
    def __init__(self, manager, location_id, kind, entity_id, name):
        self.hass, self.entity_id = None, entity_id


async def test_off_disables_without_deleting_and_respects_the_user(hass):
    location = "00000000-0000-4000-8000-000000000001"
    item = {"name": "Ferien Haus", "enabled": True,
            "values": ent.values(ROW, 1.0, 2.0)}
    runtime = Runtime({location: item})
    added = []
    registry = er.async_get(hass)

    def add(platform):
        def inner(new):
            for entity in new:
                added.append(entity.entity_id)
        return inner

    manager = ent.EntityManager(hass, runtime, {p: add(p) for p in ("sensor", "binary_sensor")},
                                {"sensor": Fake, "binary_sensor": Fake})
    await manager.async_refresh()
    assert "sensor.gr_counter_lightning_ferien_haus" in added
    assert "binary_sensor.gr_lightning_active_ferien_haus" in added
    assert len(added) == 7
    for kind, (platform, stem, _) in ent.KINDS.items():
        registry.async_get_or_create(platform, "gewitterradar", ent.unique_id(location, kind),
                                     suggested_object_id=f"{stem}_ferien_haus")
    mine = registry.async_get_entity_id("sensor", "gewitterradar", ent.unique_id(location, "last"))
    registry.async_update_entity(mine, disabled_by=er.RegistryEntryDisabler.USER)
    counter = "sensor.gr_counter_lightning_ferien_haus"

    item.update(enabled=False, values=None)
    await manager.async_refresh()
    assert registry.async_get(counter).disabled_by is er.RegistryEntryDisabler.INTEGRATION
    assert registry.async_get(mine).disabled_by is er.RegistryEntryDisabler.USER

    item.update(enabled=True, values=ent.values(ROW, 1.0, 2.0))
    await manager.async_refresh()
    assert registry.async_get(counter).disabled_by is None
    assert registry.async_get(mine).disabled_by is er.RegistryEntryDisabler.USER


async def test_real_platform_accepts_every_entity(hass):
    from pytest_homeassistant_custom_component.common import MockEntityPlatform

    from custom_components.gewitterradar.binary_sensor import MonitoredAreaActive
    from custom_components.gewitterradar.sensor import MonitoredAreaSensor

    location = "00000000-0000-4000-8000-000000000002"
    row = {**ROW, "last_strike_at": 1_798_000_000_000_000, "last_strike_distance_m": 1500.0}
    runtime = Runtime({location: {"name": "Haus", "enabled": True, "values": ent.values(row, 1.5, 2.5)}})
    platforms = {name: MockEntityPlatform(hass, domain=name, platform_name="gewitterradar")
                 for name in ("sensor", "binary_sensor")}
    added = []

    def adder(name):
        def add(new):
            added.append(hass.async_create_task(platforms[name].async_add_entities(new)))
        return add

    manager = ent.EntityManager(hass, runtime, {name: adder(name) for name in platforms},
                                {"sensor": MonitoredAreaSensor, "binary_sensor": MonitoredAreaActive})
    await manager.async_refresh()
    for task in added:
        await task
    assert hass.states.get("sensor.gr_monitor_status_haus").state == "covered"
    assert hass.states.get("sensor.gr_counter_lightning_haus").state == "0"
    assert hass.states.get("sensor.gr_lightning_distance_haus").state == "1500.0"
    assert hass.states.get("sensor.gr_lightning_last_haus").state.startswith("2026-")
    assert hass.states.get("binary_sensor.gr_lightning_active_haus").state == "off"
    runtime.data[location].update(values=ent.values({**row, "monitoring": "paused"}, 1.5, 2.5))
    await manager.async_refresh()
    assert hass.states.get("binary_sensor.gr_lightning_active_haus").state == "unknown"


async def test_values_become_unknown_while_the_database_is_restored(hass):
    class Maintenance:
        restoring = False

    location = "00000000-0000-4000-8000-000000000003"
    runtime = Runtime({location: {"name": "Haus", "enabled": True, "values": ent.values(ROW, 1.0, 2.0)}})
    runtime.maintenance = Maintenance()
    manager = ent.EntityManager(hass, runtime, {}, {})
    await manager.async_refresh()
    assert manager.available(location)
    Maintenance.restoring = True
    await manager.async_refresh()
    assert not manager.available(location)
    assert manager.value(location, "active") is None
