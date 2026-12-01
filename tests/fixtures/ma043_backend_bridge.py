"""Synthetic authenticated transport; real Vault logic, disk profiles and SQLite.
No host HA configuration is read. Native HA websocket authorization is tested separately.
"""
import asyncio, importlib, json, os, sys, tempfile, types
from pathlib import Path
from uuid import uuid4
ROOT=Path(__file__).resolve().parents[2]
# Import only domain services; replace unavailable HA framework adapters, not their logic.
for name in ['voluptuous','homeassistant','homeassistant.components','homeassistant.components.websocket_api','homeassistant.helpers','homeassistant.helpers.storage']:
 sys.modules[name]=types.ModuleType(name)
sys.modules['homeassistant.helpers.storage'].Store=object
pkg=types.ModuleType('_ma043');pkg.__path__=[str(ROOT/'custom_components/gewitterradar')];sys.modules[pkg.__name__]=pkg
vault_mod=importlib.import_module('_ma043.settings_vault')
Database=importlib.import_module('_ma043.monitored_areas.storage.database').Database
Api=importlib.import_module('_ma043.monitored_areas.api').Api
KEY='gewitterradar:tracker-filter:v1'
async def main():
 with tempfile.TemporaryDirectory(prefix='gr-ma043-') as folder:
  root=Path(folder);store_dir=root/'vault';store_dir.mkdir()
  def factory(key):
   class DiskStore:
    async def async_load(self):
     path=store_dir/(key+'.json');return json.loads(path.read_text(encoding='utf-8')) if path.exists() else None
    async def async_save(self,value):
     path=store_dir/(key+'.json');tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(value),encoding='utf-8');os.replace(tmp,path)
   return DiskStore()
  vault=vault_mod.SettingsVault(factory)
  async def create(name,legacy=None):
   fields={'name':name,'requestId':uuid4().hex}
   if legacy:fields['legacy']=legacy
   return (await vault.dispatch('chris','create',fields))['profile']
  source=await create('Xiaomi17U',{KEY:'["blitzortung","persons"]'})
  target=await create('iPas');third=await create('Weiteres Profil')
  db=Database(root/'gewitterradar/monitored_areas/monitored_areas.sqlite3',config_root=root);await db.async_start()
  async def active(user):return user=='chris'
  api=Api(db,vault,target_user_active=active)
  async def call(op,payload,profile=source['id'],admin=True,**extra):
   return await api.dispatch(actor_user_id='chris',is_admin=admin,op=op,request={'profile_id':profile,'payload':payload,**extra})
  locations=[]
  for i in range(43):
   result=await call('location_create',{'name':'afrika' if i<2 else 'Ort '+str(i),'lat':float(i),'lon':10.0},request_id=str(uuid4()))
   locations.append(result['location']['location_id'])
  def finalize(c):
   c.execute('INSERT INTO migration_finalizations(finalization_id,actor_user_id,vault_profile_id,source_entity_id,source_digest,item_count,state,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',(str(uuid4()),'chris',source['id'],'todo.gewitterradar_orte','c'*64,43,'verified',1760000000000000,1760000000000000))
  await api._repo._write(finalize)
  before_files={p.name:p.read_bytes() for p in store_dir.iterdir()}
  print(json.dumps({'ready':True,'source':source['id'],'target':target['id'],'third':third['id'],'locations':locations}),flush=True)
  try:
   while True:
    line=await asyncio.to_thread(sys.stdin.readline)
    if not line:break
    msg=json.loads(line)
    try:
     method=msg['method']
     if method=='vault':result=await vault.dispatch('chris',msg['op'],msg.get('request',{}))
     elif method in ('ma','reader'):
      result=await api.dispatch(actor_user_id='chris',is_admin=method=='ma',op=msg['op'],request=msg['request'])
     elif method=='directory':
      result=[{'id':'chris','name':'Chris'}] if msg.get('user') is None else await vault.async_shareable_profiles(msg['user'])
     elif method=='audit':
      counts=await db.async_execute(lambda c:{'source':sorted(r[0] for r in c.execute('SELECT location_id FROM profile_links WHERE ha_user_id=? AND vault_profile_id=?',('chris',source['id']))),'third':sorted(r[0] for r in c.execute('SELECT location_id FROM profile_links WHERE ha_user_id=? AND vault_profile_id=?',('chris',third['id']))),'target':sorted(r[0] for r in c.execute('SELECT location_id FROM profile_links WHERE ha_user_id=? AND vault_profile_id=?',('chris',target['id']))),'links':c.execute('SELECT count(*) FROM profile_links').fetchone()[0],'receipts':c.execute("SELECT count(*) FROM request_receipts WHERE operation='profile_copy_commit'").fetchone()[0]},kind='read')
      result={**counts,'vaultFilesUnchanged':before_files=={p.name:p.read_bytes() for p in store_dir.iterdir()}}
     elif method=='restart_vault':
      vault._loaded.clear();result=await vault.dispatch('chris','get',{'profileId':source['id']})
     elif method=='expire':
      token=msg['nonce'];p=api._profile_copy.pending[token];api._profile_copy.pending[token]=p[:-1]+(0,);result={'expired':True}
     elif method=='stop':break
     else:raise ValueError('unsupported_fixture_method')
     print(json.dumps({'id':msg['id'],'result':result}),flush=True)
    except Exception as error:print(json.dumps({'id':msg['id'],'error':{'code':getattr(error,'code',str(error)),'type':type(error).__name__}}),flush=True)
  finally:await db.async_stop()
asyncio.run(main())
