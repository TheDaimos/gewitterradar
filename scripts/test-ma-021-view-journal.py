"""MA-021 read-only SQLite journal and revision-checked monitoring configuration."""
import importlib
from pathlib import Path
import sys
import tempfile
import types
import unittest
from uuid import uuid4

ROOT=Path(__file__).resolve().parents[1]
pkg=types.ModuleType("_ma021")
pkg.__path__=[str(ROOT/"custom_components/gewitterradar")]
sys.modules[pkg.__name__]=pkg
Database=importlib.import_module("_ma021.monitored_areas.storage.database").Database
api_mod=importlib.import_module("_ma021.monitored_areas.api")
Api=api_mod.Api

def uid():return str(uuid4())

class Vault:
    async def async_profile_belongs_to(self,user,profile):
        return (user,profile) in {("alice","profile-one"),("bob","profile-two")}

class JournalTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base=Path(tmp.name)
        self.db=Database(base/"gewitterradar/monitored_areas/monitored_areas.sqlite3",
                         config_root=base)
        await self.db.async_start()
        self.api=Api(self.db,Vault())
        self.one=(await self.call("location_create",{"name":"Havanna",
            "lat":23.1136,"lon":-82.3666},request_id=uid()))["location"]["location_id"]

    async def asyncTearDown(self):
        await self.db.async_stop()

    async def call(self,op,payload=None,*,actor="alice",profile="profile-one",revision=None,request_id=None):
        request={"profile_id":profile,"payload":payload or {}}
        if revision is not None:request["expected_revision"]=revision
        if request_id:request["request_id"]=request_id
        return await self.api.dispatch(actor_user_id=actor,is_admin=False,op=op,request=request)

    async def test_history_private_and_bounded(self):
        first=await self.call("journal_list",{"location_id":self.one})
        self.assertEqual(first,{"entries":[],"limit":50,"read_only":True})
        with self.assertRaisesRegex(api_mod.ApiError,"not_found"):
            await self.call("journal_list",{"location_id":self.one},
                actor="bob",profile="profile-two")
        report_id=uid()
        def write(c):
            c.execute("""INSERT INTO lightning_reports(
                report_id,location_id,source_key,observed_at,received_at,time_quality,
                strike_lat,strike_lon,location_lat,location_lon,distance_m,
                record_radius_m,alarm_radius_m,location_revision
                ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (report_id,self.one,"blitzortung",1760000000000000,1760000000000000,
                 "observed",23.1,-82.3,23.1136,-82.3666,1234.0,10000,10000,1))
        await self.api._repo._write(write)
        result=await self.call("journal_list",{"location_id":self.one})
        self.assertEqual(len(result["entries"]),1)
        self.assertEqual(result["entries"][0]["report_id"],report_id)
        self.assertEqual(result["entries"][0]["distance_m"],1234.0)
        self.assertNotIn("provenance_json",result["entries"][0])
        with self.assertRaisesRegex(api_mod.ApiError,"not_found"):
            await self.call("journal_list",{"location_id":self.one},
                actor="bob",profile="profile-two")
        with self.assertRaisesRegex(api_mod.ApiError,"invalid_request"):
            await self.call("journal_list",{"location_id":self.one,"limit":500})

    async def test_configuration_requires_revision_ack(self):
        result=await self.call("monitoring_update",{
            "location_id":self.one,"monitor_enabled":1,"paused":0,
            "record_enabled":1,"mode":"strikes","record_radius_m":25000,
            "alarm_radius_linked":1,"alarm_radius_m":25000
        },revision=1,request_id=uid())
        location=result["location"]
        self.assertEqual(location["revision"],2)
        self.assertEqual(location["record_radius_m"],25000)
        self.assertEqual(location["alarm_radius_m"],25000)
        with self.assertRaisesRegex(api_mod.sql.RevisionConflict,"revision_conflict"):
            await self.call("monitoring_update",{
                "location_id":self.one,"record_radius_m":1000,
                "alarm_radius_m":1000
            },revision=1,request_id=uid())
        with self.assertRaisesRegex(api_mod.ApiError,"not_found"):
            await self.call("monitoring_update",{"location_id":self.one,
                "paused":1},actor="bob",profile="profile-two",revision=2,request_id=uid())

if __name__=="__main__":
    unittest.main(verbosity=2)
