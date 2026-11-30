"""V4.14.33: actual backend write contract, rename stability and rollback tests.

Extract the functions from __init__.py without importing Home Assistant in CI.
The tests execute the real function AST with a small, isolated HA contract fake.
"""
import ast
import asyncio
import math
from pathlib import Path
import re
import types
import unittest

SOURCE = Path(__file__).resolve().parents[1] / "custom_components/gewitterradar/__init__.py"
code = SOURCE.read_text(encoding="utf-8")
tree = ast.parse(code)
functions = [
    node for node in tree.body
    if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    and node.name in ("_available_reference_trackers", "_counter_source_binding", "_ws_blitzortung_assign")
]
assert len(functions) == 3
for fn in functions:
    fn.decorator_list = []
    fn.returns = None
    for argument in fn.args.args:
        argument.annotation = None

class State:
    def __init__(self, entity_id, state="home", latitude=53.6, longitude=9.9):
        self.entity_id, self.state = entity_id, state
        self.attributes = {"latitude": latitude, "longitude": longitude}

class States:
    def __init__(self):
        self.by_id = {
            "device_tracker.outside_gewitterradar": State("device_tracker.outside_gewitterradar"),
            "sensor.backyard_strikes": State("sensor.backyard_strikes", state="19"),
        }
    def get(self, entity_id): return self.by_id.get(entity_id)
    def async_all(self, domain):
        return [s for s in self.by_id.values() if s.entity_id.startswith(domain+".")]

class Entry:
    def __init__(self, entry_id, domain="blitzortung", location="device_tracker.gewitterradar"):
        self.entry_id, self.domain = entry_id, domain
        self.data = {"config_type":"entity","location_entity":location,"keep":"safe"}
        self.options = {}

class Entity:
    def __init__(self, entity_id="sensor.backyard_strikes", entity_id_stable="stable-entity-registry-uuid", owner="remote"):
        self.id, self.entity_id, self.config_entry_id = entity_id_stable, entity_id, owner
        self.domain, self.disabled_by = "sensor", None
        self.unique_id="remote-lightning_counter"

class ConfigEntries:
    def __init__(self):
        self.remote=Entry("remote")
        self.own=Entry("own",domain="gewitterradar")
        self.items={"remote":self.remote, "own":self.own}
        self.reloads=[]
        self.fail_next_reload=False
    def async_get_entry(self,id): return self.items.get(id)
    def async_update_entry(self,entry, **kwargs):
        if "data" in kwargs: entry.data=dict(kwargs["data"])
        if "options" in kwargs: entry.options=dict(kwargs["options"])
    async def async_reload(self,entry_id):
        self.reloads.append(entry_id)
        if self.fail_next_reload:
            self.fail_next_reload=False
            return False
        return True

class HA:
    def __init__(self):
        self.states=States()
        self.config_entries=ConfigEntries()
        self.registry=[Entity()]
        self.runtime=types.SimpleNamespace(entry=self.config_entries.own,tracker_entity_id="device_tracker.outside_gewitterradar")

class Er:
    @staticmethod
    def async_get(hass): return hass.registry
    @staticmethod
    def async_entries_for_config_entry(registry,entry_id):
        return [ent for ent in registry if ent.config_entry_id==entry_id]

class Connection:
    def __init__(self):
        self.out=None
    def send_error(self,id,code,msg): self.out={"error":code, "message":msg}
    def send_result(self,id,result): self.out=result

NAMESPACE={
    "Any":object, "HomeAssistant":object, "websocket_api":types.SimpleNamespace(ActiveConnection=object),
    "BLITZORTUNG_DOMAIN":"blitzortung",
    "BLITZORTUNG_LOCATION_ENTITY_KEY":"location_entity",
    "CONF_BLITZORTUNG_SOURCE_ENTRY_ID":"blitzortung_source_entry_id",
    "CONF_BLITZORTUNG_COUNTER_REGISTRY_ID":"blitzortung_counter_registry_id",
    "CONF_BLITZORTUNG_COUNTER_BINDINGS":"blitzortung_counter_bindings",
    "valid_entity_id":lambda value:bool(re.fullmatch(r"[a-z_]+\.[a-z0-9_]+",value)),
    "isfinite":math.isfinite,"er":Er,
    "ServiceValidationError":ValueError,
    "_validate_options":lambda data:None,
}
NAMESPACE["_loaded_runtime"]=lambda hass:hass.runtime
exec(compile(ast.Module(body=functions,type_ignores=[]),str(SOURCE),"exec"),NAMESPACE)
available=NAMESPACE["_available_reference_trackers"]
resolved=NAMESPACE["_counter_source_binding"]
assign=NAMESPACE["_ws_blitzortung_assign"]

class BindingTests(unittest.IsolatedAsyncioTestCase):
    def message(self,**changes):
        return {"id":1, "entry_id":"remote",
                "tracker_entity_id":"device_tracker.outside_gewitterradar",
                "expected_location_entity":"device_tracker.gewitterradar",
                "counter_entity_id":"sensor.backyard_strikes",**changes}
    async def test_real_tracker_repair_and_counter_persist(self):
        hass=HA();conn=Connection()
        await assign(hass,conn,self.message())
        self.assertTrue(conn.out["saved"])
        self.assertTrue(conn.out["changed"])
        self.assertEqual(hass.config_entries.remote.data["location_entity"],"device_tracker.outside_gewitterradar")
        self.assertEqual(hass.config_entries.remote.data["keep"],"safe")
        self.assertEqual(hass.config_entries.reloads,["remote"])
        self.assertEqual(hass.config_entries.own.options["blitzortung_counter_registry_id"],"stable-entity-registry-uuid")
        self.assertEqual(resolved(hass)["counterEntityId"],"sensor.backyard_strikes")

    async def test_registry_id_survives_sensor_rename(self):
        hass=HA();conn=Connection()
        await assign(hass,conn,self.message())
        hass.registry[0].entity_id="sensor.garten_blitze"
        self.assertEqual(resolved(hass)["counterEntityId"],"sensor.garten_blitze")

    async def test_stale_reference_guard(self):
        hass=HA();conn=Connection()
        await assign(hass,conn,self.message(expected_location_entity="device_tracker.not_current"))
        self.assertEqual(conn.out["error"],"stale_binding")
        self.assertEqual(hass.config_entries.remote.data["location_entity"],"device_tracker.gewitterradar")
        self.assertEqual(hass.config_entries.reloads,[])

    async def test_counter_must_belong_to_selected_blitzortung_entry(self):
        hass=HA();conn=Connection();hass.registry[0].config_entry_id="some_other_entry"
        await assign(hass,conn,self.message())
        self.assertEqual(conn.out["error"],"invalid_counter")
        self.assertEqual(hass.config_entries.reloads,[])

    async def test_foreign_reload_failure_rolls_back(self):
        hass=HA();conn=Connection();hass.config_entries.fail_next_reload=True
        await assign(hass,conn,self.message())
        self.assertEqual(conn.out["error"],"reload_failed")
        self.assertEqual(hass.config_entries.remote.data["location_entity"],"device_tracker.gewitterradar")
        self.assertEqual(hass.config_entries.remote.data["keep"],"safe")
        self.assertEqual(hass.config_entries.own.options,{})
        self.assertEqual(len(hass.config_entries.reloads),2)

    async def test_unavailable_tracker_rejected(self):
        hass=HA();conn=Connection();hass.states.by_id.pop("device_tracker.outside_gewitterradar")
        await assign(hass,conn,self.message())
        self.assertEqual(conn.out["error"],"invalid_tracker")
        self.assertEqual(hass.config_entries.reloads,[])

    async def test_no_counter_reset_keeps_valid_tracker(self):
        hass=HA();conn=Connection()
        await assign(hass,conn,self.message(counter_entity_id=""))
        self.assertTrue(conn.out["saved"])
        self.assertIsNone(resolved(hass)["counterEntityId"])

    def test_tracker_candidates_reject_missing_coordinates(self):
        hass=HA()
        hass.states.by_id["device_tracker.invalid"]=State("device_tracker.invalid",latitude=float("nan"))
        self.assertEqual(available(hass),["device_tracker.outside_gewitterradar"])

    def test_websocket_admin_guard_and_scope(self):
        self.assertIn("@websocket_api.require_admin\n@websocket_api.websocket_command({\n    \"type\": \"gewitterradar/blitzortung_assign\"",code)
        self.assertIn("hass.config_entries.async_update_entry(remote, data=old_data)",code)
        self.assertIn("await hass.config_entries.async_reload(entry_id)",code)
        self.assertNotIn(".storage",code[code.index("async def _ws_blitzortung_assign"):code.index("async def async_setup")])

if __name__=="__main__":
    unittest.main()
