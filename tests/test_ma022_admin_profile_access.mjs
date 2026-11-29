// V4.14.30: authenticated HA-admin recovery of cross-profile SQLite links.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const get=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=get('frontend/modules/monitored-areas/location-port.js');
const ui=get('frontend/modules/monitored-areas/profile-sharing.js');
const controls=get('frontend/modules/ui/controls.js');
const backend=get('custom_components/gewitterradar/monitored_areas/api.py');
const modeCode=get('custom_components/gewitterradar/monitored_areas/finalization.py');
const {createLocationPort}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const place='6ab3f741-d65b-4ee2-83d9-4ad3cd11c0a9';
const link='3cf44f63-eaf0-431a-b1a3-4f4a54b7eeea';
const receipt='97ba8c7d-16ad-48b3-aae9-a70d1bdc6b28';
const user='admin-user';
const profile='0123456789abcdef0123456789abcdef';
const seen=[];
const hass={callWS:async message=>{
 seen.push(message);
 if(message.type.endsWith('/status'))return {capabilities:{saved_places_mode:'migration_pending'}};
 if(message.type.endsWith('/share_targets'))return message.request.payload.target_user_id?
   {profiles:[{id:profile,name:'Desktop'}]}:{users:[{id:user,name:'Administrator'}]};
 if(message.type.endsWith('/admin_places_list'))return {read_only:true,cutover_verified:true,places:[{
   location_id:place,name:'Brindisi',lat:40.6333,lon:17.9333,
   revision:5,link_count:1,linked_to_current:false
 }],has_more:false,next_cursor:null};
 if(message.type.endsWith('/admin_grant'))return {location_id:place,link_id:link,location_revision:6};
 throw Error('unexpected command '+message.type);
}};
const unavailable=()=>{throw Error('MA_LEGACY_ONLY')};
const port=createLocationPort({hass,profileId:profile,legacy:{listPlaces:unavailable,saveCandidate:unavailable}});
assert.equal(await port.reconcileMode(),'migration_pending');
assert.equal((await port.listShareTargets(null))[0].id,user,'Admin directory available with no owned links');
assert.equal((await port.listShareTargets(user))[0].name,'Desktop');
const inventory=await port.listAdminPlaces('Brin');
assert.equal(inventory.places[0].linked_to_current,false);
assert.equal(inventory.places[0].link_count,1);
const grant=await port.adminGrant(place,user,profile,5,receipt);
assert.equal(grant.location_revision,6);
assert.deepEqual(seen.at(-1).request.payload,{
 location_id:place,target_user_id:user,target_profile_id:profile,explicit_final:true
});
assert.equal(seen.at(-1).request.expected_revision,5);
assert.equal(seen.at(-1).request.request_id,receipt);
await assert.rejects(port.adminGrant(place,user,'bad',5,receipt),/MA_INVALID_TARGET/);
await assert.rejects(port.adminGrant(place,user,profile,0,receipt),/MA_INVALID_REQUEST/);
await assert.rejects(port.listAdminPlaces('', 'forged'),/MA_INVALID_REQUEST/);
assert.match(ui,/adminSelected=new Map/);
assert.match(ui,/if\(!globalThis\.confirm\?\.\(question\)\)return/);
assert.match(ui,/if\(admin\)void loadAdminPlaces\(\)/);
assert.match(controls,/isAdmin:!!this\._hass\?\.user\?\.is_admin/);
assert.match(backend,/if is_admin is not True:/);
assert.match(backend,/if op=="admin_grant":/);
assert.match(backend,/if op=="admin_places_list":/);
assert.match(backend,/await self\._links\.require_profile\(target_user,target_profile\)/);
assert.match(modeCode,/FROM profile_links WHERE ha_user_id=/);
assert.match(modeCode,/FROM migration_finalizations WHERE state='verified' LIMIT 1/);
assert.doesNotMatch(ui,/callWS\(|localStorage|todo\.remove_item|innerHTML/);
console.log('PASS admin SQLite inventory, verified profile grant, revision, receipt and fail-closed UI');
