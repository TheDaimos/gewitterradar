import test from 'node:test';
import assert from 'node:assert/strict';
import {ownedMaContext} from '../frontend/modules/monitored-areas/bplus-context.js';
import {sourceDirty,sourceSelection} from '../frontend/modules/monitored-areas/bplus-settings.js';
const profile='a'.repeat(32),location='00000000-0000-4000-8000-000000000001';
test('existing mode gate, exact profile scope, no invented commands or automatic writes',async()=>{
 const calls=[],owner={_settingsVault:{profile:{id:profile}},_hass:{user:{id:'user'},callWS:async request=>{calls.push(request);return request.type.endsWith('/status')?{capabilities:{saved_places_mode:'db_active'}}:{enabled:false,revision:1};}}};
 const context=ownedMaContext(owner),port=await context.ready();await port.entitiesGet(location);await context.ready();
 assert.deepEqual(calls.map(r=>r.type.split('/').at(-1)),['status','entities_get']);
 assert(calls.every(r=>r.request.profile_id===profile&&r.schema===1));
 owner._settingsVault.profile.id='b'.repeat(32);await assert.rejects(port.entitiesGet(location),/PROFILE_CHANGED/);assert.equal(calls.length,2);
});
test('late response after user/profile/lifetime change is rejected',async()=>{
 let resolve,live=true;const owner={_settingsVault:{profile:{id:profile}},_hass:{user:{id:'user'},callWS:()=>new Promise(r=>resolve=r)}};
 const c=ownedMaContext(owner,()=>live),pending=c.call('diagnostics_catalog');live=false;resolve({categories:[]});await assert.rejects(pending,/PROFILE_CHANGED/);
 await assert.rejects(c.call('entities_set'),/PROFILE_CHANGED/);
});
test('server migration mode never becomes writable due to UI flag',async()=>{
 const owner={_settingsVault:{profile:{id:profile}},_hass:{user:{id:'user'},callWS:async()=>({capabilities:{saved_places_mode:'migration_pending'}})}};
 await assert.rejects(ownedMaContext(owner).ready(),/DB_NOT_ACTIVE/);
});
test('existing shared-source assign has admin gate, expected reference and confirmed response',async()=>{
 const calls=[],owner={_settingsVault:{profile:{id:profile}},_hass:{user:{id:'user',is_admin:false},callWS:async r=>{calls.push(r);return {saved:true}}}};
 const c=ownedMaContext(owner),entry={entryId:'source-one',locationEntity:'device_tracker.old',configType:'entity'},draft={tracker:'device_tracker.new',counter:'sensor.counter'};
 await assert.rejects(c.assignSource(entry,draft),/unauthorized/);assert.equal(calls.length,0);
 owner._hass.user.is_admin=true;await c.assignSource(entry,draft);assert.equal(calls.length,1);
 assert.deepEqual(calls[0],{type:'gewitterradar/blitzortung_assign',entry_id:'source-one',tracker_entity_id:'device_tracker.new',expected_location_entity:'device_tracker.old',counter_entity_id:'sensor.counter',auto_counter:false,allow_coordinates_conversion:false});
 owner._hass.callWS=async()=>({saved:false});await assert.rejects(c.assignSource(entry,draft),/NOT_CONFIRMED/);
 assert.equal(sourceDirty(sourceSelection(entry),{tracker:'device_tracker.old',counter:''}),false);
 assert.equal(sourceDirty(sourceSelection(entry),draft),true);
});
