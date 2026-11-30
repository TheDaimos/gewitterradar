"""MA-035 native multi-location GPS tracker and CounterSensor persistence.

Executes extracted production function AST using deterministic Home Assistant
contract fakes. This is not a live Home Assistant integration test.
"""
import ast
import asyncio
import math
import re
import types
import unicodedata
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NATIVE = (ROOT / "custom_components/gewitterradar/__init__.py").read_text()
TRACKERS = (ROOT / "custom_components/gewitterradar/device_tracker.py").read_text()


def extract(source, functions, classes=()):
    tree = ast.parse(source)
    chosen = []
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in functions:
            node.decorator_list = []
            node.returns = None
            for item in node.args.args:
                item.annotation = None
            chosen.append(node)
        if isinstance(node, ast.ClassDef) and node.name in classes:
            chosen.append(node)
    return ast.Module(body=chosen, type_ignores=[])


class State:
    def __init__(self, entity_id, state="not_home", lat=50.1, lon=10.4):
        self.entity_id, self.state = entity_id, state
        self.attributes = {"latitude":lat,"longitude":lon}


class States:
    def __init__(self):
        self.items = {
            "device_tracker.gewitterradar":State("device_tracker.gewitterradar")
        }
    def get(self, entity_id):return self.items.get(entity_id)
    def async_all(self, domain):
        return [v for k,v in self.items.items() if k.startswith(domain+".")]


class Entry:
    def __init__(self, id, domain, name):
        self.entry_id, self.domain, self.title = id, domain, name
        self.data = {"config_type":"entity","location_entity":"device_tracker.old","keep":"unchanged"}
        self.options = {}


class RegistryEntry:
    def __init__(self, id, entity, source, unique_id, domain="sensor"):
        self.id,self.entity_id,self.config_entry_id,self.unique_id,self.domain = (
            id,entity,source,unique_id,domain
        )
        self.disabled_by = None


class Registry:
    def __init__(self):
        self.items = [
            RegistryEntry("stable-counter","sensor.lightning_count","remote",
                          "remote-lightning_counter")
        ]
    def async_get_entity_id(self,domain,platform,unique_id):
        return next((e.entity_id for e in self.items
                     if e.domain==domain and e.unique_id==unique_id),None)


class Er:
    @staticmethod
    def async_get(hass):return hass.registry
    @staticmethod
    def async_entries_for_config_entry(registry,entry_id):
        return [e for e in registry.items if e.config_entry_id==entry_id]


class ConfigEntries:
    def __init__(self,hass):
        self.hass = hass
        self.own = Entry("own","gewitterradar","GewitterRadar")
        self.remotes = {"remote":Entry("remote","blitzortung","Hamburg"),
                        "second":Entry("second","blitzortung","Hamburg")}
        self.reloads = []
        self.fail_next_reload = False
    def async_get_entry(self,id):
        return self.own if id=="own" else self.remotes.get(id)
    def async_update_entry(self,entry,**kwargs):
        if "options" in kwargs:entry.options=dict(kwargs["options"])
        if "data" in kwargs:entry.data=dict(kwargs["data"])
    async def async_reload(self,entry_id):
        self.reloads.append(entry_id)
        if self.fail_next_reload:
            self.fail_next_reload=False
            return False
        if entry_id=="own":
            # Simulate the real device_tracker platform instantiating the
            # ConfigEntry-provided entities and publishing their states.
            items=self.own.options.get("blitzortung_managed_trackers",{})
            self.hass.registry.items=[
                row for row in self.hass.registry.items if row.domain!="device_tracker"
            ]
            self.hass.states.items={
                key:val for key,val in self.hass.states.items.items()
                if not key.startswith("device_tracker.gewitterradar_")
            }
            for source_id,record in sorted(items.items()):
                unique_id=f"own_blitzortung_{source_id}_tracker"
                suggest="gewitterradar" if record.get("use_primary_name") else "gewitterradar_"+record["slug"]
                eid="device_tracker."+suggest
                if eid in self.hass.states.items:
                    eid += "_2"
                self.hass.registry.items.append(
                    RegistryEntry(source_id+"-tracker",eid,"own",unique_id,"device_tracker")
                )
                self.hass.states.items[eid]=State(eid,lat=record["latitude"],lon=record["longitude"])
        return True


class HA:
    def __init__(self):
        self.registry=Registry()
        self.states=States()
        self.data={}
        self.config_entries=ConfigEntries(self)
        self.runtime=types.SimpleNamespace(entry=self.config_entries.own,
                                           tracker_entity_id="device_tracker.gewitterradar")


class Connection:
    def __init__(self):self.out=None
    def send_error(self,id,code,message):self.out={"error":code,"message":message}
    def send_result(self,id,result):self.out=result


GLOBALS={
 "Any":object,"HomeAssistant":object,
 "websocket_api":types.SimpleNamespace(ActiveConnection=object),
 "BLITZORTUNG_DOMAIN":"blitzortung",
 "BLITZORTUNG_LOCATION_ENTITY_KEY":"location_entity",
 "CONF_BLITZORTUNG_MANAGED_TRACKERS":"blitzortung_managed_trackers",
 "CONF_BLITZORTUNG_COUNTER_BINDINGS":"blitzortung_counter_bindings",
 "CONF_BLITZORTUNG_SOURCE_ENTRY_ID":"blitzortung_source_entry_id",
 "CONF_BLITZORTUNG_COUNTER_REGISTRY_ID":"blitzortung_counter_registry_id",
 "DOMAIN":"gewitterradar","isfinite":math.isfinite,"re":re,"unicodedata":unicodedata,
 "er":Er,"asyncio":asyncio,"ServiceValidationError":ValueError,
 "_validate_options":lambda data:None,
 "valid_entity_id":lambda value:bool(re.fullmatch(r"[a-z_]+\.[a-z0-9_]+",value)),
}
GLOBALS["_loaded_runtime"]=lambda hass:hass.runtime
G=extract(NATIVE,("_managed_tracker_slug","_managed_tracker_entity_id",
                  "_available_reference_trackers","_ws_blitzortung_tracker_create",
                  "_counter_source_binding","_ws_blitzortung_assign"))
exec(compile(G,"real_native.py","exec"),GLOBALS)
create=GLOBALS["_ws_blitzortung_tracker_create"]
assign=GLOBALS["_ws_blitzortung_assign"]
resolve=GLOBALS["_counter_source_binding"]
slug=GLOBALS["_managed_tracker_slug"]

TRACKER_GLOBALS={"Any":object,"isfinite":math.isfinite,"re":re}
exec(compile(extract(TRACKERS,("managed_tracker_items",)),"real_tracker.py","exec"),TRACKER_GLOBALS)
valid_items=TRACKER_GLOBALS["managed_tracker_items"]


class MultiTrackerTests(unittest.IsolatedAsyncioTestCase):
    def message(self,**change):
        return dict({"id":1,"entry_id":"remote","latitude":53.55,"longitude":10.01,
                     "label":"Hamburg","use_primary_name":False},**change)

    async def test_manual_counter_rejects_azimuth_sensor(self):
        hass=HA();conn=Connection()
        hass.registry.items[0].unique_id="remote-azimuth"
        hass.states.items["sensor.lightning_count"]=State("sensor.lightning_count")
        await assign(hass,conn,{"id":1,"entry_id":"remote",
            "tracker_entity_id":"device_tracker.gewitterradar",
            "expected_location_entity":"device_tracker.old",
            "counter_entity_id":"sensor.lightning_count","auto_counter":False})
        self.assertEqual(conn.out["error"],"invalid_counter")
        self.assertEqual(hass.config_entries.reloads,[])

    async def test_person_zone_and_current_counter_keys(self):
        for reference in ("person.chris", "zone.garden"):
            hass=HA();conn=Connection()
            hass.states.items[reference]=State(reference)
            hass.registry.items[0].unique_id="remote-counter"
            msg={"id":1,"entry_id":"remote","tracker_entity_id":reference,
                 "expected_location_entity":"device_tracker.old","counter_entity_id":"","auto_counter":True}
            await assign(hass,conn,msg)
            self.assertTrue(conn.out["saved"])
            self.assertEqual(hass.config_entries.remotes["remote"].data["location_entity"],reference)
            self.assertEqual(resolve(hass)["counterEntityId"],"sensor.lightning_count")
            hass.states.items[reference].state="unavailable"
            msg["expected_location_entity"]=reference
            await assign(hass,conn,msg)
            self.assertEqual(conn.out["error"],"invalid_tracker")

    async def test_real_native_entity_created_and_ready(self):
        hass=HA();conn=Connection()
        await create(hass,conn,self.message())
        self.assertTrue(conn.out["created"])
        self.assertTrue(conn.out["ready"])
        self.assertEqual(conn.out["entityId"],"device_tracker.gewitterradar_hamburg")
        self.assertEqual(hass.config_entries.reloads,["own"])
        item=hass.config_entries.own.options["blitzortung_managed_trackers"]["remote"]
        self.assertEqual(item["latitude"],53.55)
        self.assertEqual(item["longitude"],10.01)
        self.assertEqual(item["slug"],"hamburg")
        self.assertIn("device_tracker.gewitterradar_hamburg",hass.states.items)

    async def test_repeated_create_idempotent(self):
        hass=HA();conn=Connection();await create(hass,conn,self.message())
        await create(hass,conn,self.message(label="Different"))
        self.assertTrue(conn.out["alreadyExists"])
        self.assertEqual(hass.config_entries.reloads,["own"])

    async def test_source_domain_and_coordinate_validation(self):
        hass=HA();conn=Connection()
        await create(hass,conn,self.message(entry_id="own"))
        self.assertEqual(conn.out["error"],"invalid_source")
        await create(hass,conn,self.message(latitude=float("nan")))
        self.assertEqual(conn.out["error"],"invalid_coordinates")
        await create(hass,conn,self.message(longitude=181))
        self.assertEqual(conn.out["error"],"invalid_coordinates")
        await create(hass,conn,self.message(label="  "))
        self.assertEqual(conn.out["error"],"invalid_name")
        self.assertEqual(hass.config_entries.reloads,[])

    async def test_creation_reload_failure_rolls_back_own_entry(self):
        hass=HA();conn=Connection();hass.config_entries.fail_next_reload=True
        await create(hass,conn,self.message())
        self.assertEqual(conn.out["error"],"creation_failed")
        self.assertNotIn("blitzortung_managed_trackers",hass.config_entries.own.options)
        self.assertEqual(hass.config_entries.reloads,["own","own"])

    async def test_two_locations_and_name_collision(self):
        hass=HA();conn=Connection()
        await create(hass,conn,self.message())
        await create(hass,conn,self.message(entry_id="second"))
        self.assertTrue(conn.out["ready"])
        self.assertTrue(conn.out["entityId"].startswith("device_tracker.gewitterradar_hamburg_"))
        self.assertNotEqual(conn.out["entityId"],"device_tracker.gewitterradar_hamburg")
        self.assertEqual(len(hass.config_entries.own.options["blitzortung_managed_trackers"]),2)

    async def test_primary_name_only_when_no_tracker_available(self):
        hass=HA();hass.states.items.clear();conn=Connection()
        await create(hass,conn,self.message(use_primary_name=True))
        self.assertTrue(conn.out["created"])
        self.assertEqual(conn.out["entityId"],"device_tracker.gewitterradar")
        self.assertEqual(conn.out["suggestedEntityId"],"device_tracker.gewitterradar")

    async def test_auto_counter_and_manual_mapping_survive_rename(self):
        hass=HA();conn=Connection()
        hass.states.items["device_tracker.updated"]=State("device_tracker.updated")
        msg={"id":1,"entry_id":"remote","tracker_entity_id":"device_tracker.updated",
             "expected_location_entity":"device_tracker.old",
             "counter_entity_id":"","auto_counter":True}
        await assign(hass,conn,msg)
        self.assertTrue(conn.out["saved"])
        opts=hass.config_entries.own.options
        self.assertEqual(opts["blitzortung_counter_bindings"]["remote"],"stable-counter")
        self.assertEqual(resolve(hass)["counterEntityId"],"sensor.lightning_count")
        hass.registry.items[0].entity_id="sensor.home_lightning_count"
        self.assertEqual(resolve(hass)["counterEntityId"],"sensor.home_lightning_count")

    async def test_coordinates_mode_conversion_requires_admin_opt_in(self):
        hass=HA();conn=Connection()
        remote=hass.config_entries.remotes["remote"]
        remote.data={"config_type":"coordinates","latitude":53.55,"longitude":10.01}
        hass.states.items["device_tracker.new"]=State("device_tracker.new")
        msg={"id":1,"entry_id":"remote","tracker_entity_id":"device_tracker.new",
             "expected_location_entity":"","counter_entity_id":"","auto_counter":True}
        await assign(hass,conn,msg)
        self.assertEqual(conn.out["error"],"conversion_required")
        self.assertEqual(remote.data["config_type"],"coordinates")
        self.assertEqual(hass.config_entries.reloads,[])
        msg["allow_coordinates_conversion"]=True
        await assign(hass,conn,msg)
        self.assertTrue(conn.out["saved"])
        self.assertEqual(remote.data["config_type"],"entity")
        self.assertEqual(remote.data["location_entity"],"device_tracker.new")
        self.assertEqual(remote.data["latitude"],53.55)
        self.assertEqual(remote.data["longitude"],10.01)

    async def test_coordinate_conversion_reload_rollback(self):
        hass=HA();conn=Connection()
        remote=hass.config_entries.remotes["remote"]
        remote.data={"config_type":"coordinates","latitude":53.55,"longitude":10.01}
        hass.states.items["device_tracker.new"]=State("device_tracker.new")
        hass.config_entries.fail_next_reload=True
        await assign(hass,conn,{"id":1,"entry_id":"remote",
            "tracker_entity_id":"device_tracker.new",
            "expected_location_entity":"","counter_entity_id":"",
            "allow_coordinates_conversion":True})
        self.assertEqual(conn.out["error"],"reload_failed")
        self.assertEqual(remote.data,{"config_type":"coordinates",
                                     "latitude":53.55,"longitude":10.01})
        self.assertEqual(len(hass.config_entries.reloads),2)

    def test_native_platform_accepts_only_valid_persisted_options(self):
        one={"remote":{"slug":"hamburg","name":"Hamburg","latitude":53.55,"longitude":10.01}}
        self.assertEqual(len(valid_items(one)),1)
        self.assertEqual(valid_items({"remote":{"slug":"a b","name":"Name","latitude":53,"longitude":10}}),[])
        self.assertEqual(valid_items({"remote":{"slug":"abc","name":"Name","latitude":float("inf"),"longitude":10}}),[])

    def test_slugs_safe_and_admin_guarded(self):
        self.assertEqual(slug("München"),"munchen")
        self.assertEqual(slug("Hamburg / Draußen"),"hamburg_drauen")
        self.assertIn("@websocket_api.require_admin\n@websocket_api.websocket_command({\n    \"type\": \"gewitterradar/blitzortung_tracker_create\"",NATIVE)
        self.assertIn("async_update_entry(own.entry, options=old_options)",NATIVE)


if __name__=="__main__":
    unittest.main()
