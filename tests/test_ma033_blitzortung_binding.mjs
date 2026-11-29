// V4.14.33 actual HA entity ID mapping – not merely a read-only dropdown.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const ui=read('frontend/modules/weather/consumer-client.js');
const native=read('custom_components/gewitterradar/__init__.py');
const sources=read('frontend/modules/sources/blitzortung.js');
const access=read('frontend/modules/ui/i18n-settings.js');
const setter=read('frontend/modules/ui/scroll-guard.js');
const constants=read('custom_components/gewitterradar/const.py');

for(const phrase of ['Blitzortung-Location','Blitzzähler für GewitterRadar','Zuordnung speichern & Blitzortung neu laden'])
  assert.ok(ui.includes(phrase),phrase);
assert.match(ui,/snapshot\.trackerCandidates/);
assert.match(ui,/snapshot\.selectedSourceEntryId/);
assert.match(ui,/snapshot\.counterBindings/);
assert.match(ui,/sourcePicker\.addEventListener\('change',renderEntry\)/);
assert.match(ui,/this\._hass\?\.user\?\.is_admin!==true/);
assert.match(ui,/await confirmPremium\(t\.location,prompt\)/);
assert.match(ui,/type:'gewitterradar\/blitzortung_assign'/);
assert.match(ui,/tracker_entity_id:trackerPicker\.value/);
assert.match(ui,/expected_location_entity:entry\.locationEntity\|\|''/);
assert.match(ui,/counter_entity_id:counterPicker\.value/);
assert.match(ui,/await this\._blitzortungEnsureBinding\?\.\(\{force:true\}\)/);
assert.match(ui,/await this\._refreshBlitzortungSources\?\.\(\)/);
assert.match(native,/@websocket_api\.require_admin\n@websocket_api\.websocket_command/);
assert.match(native,/type": "gewitterradar\/source_binding"/);
assert.match(native,/type": "gewitterradar\/blitzortung_assign"/);
assert.match(native,/entry_id, tracker_id = msg/);
assert.match(native,/if old_location != expected:/);
assert.match(native,/if await hass\.config_entries\.async_reload\(entry_id\) is False:/);
assert.match(native,/hass\.config_entries\.async_update_entry\(remote, data=old_data\)/);
assert.match(native,/entity\.id == registry_id/);
assert.match(native,/entity\.domain == "sensor"/);
assert.match(native,/result\["counterEntityId"\] = result\["bindings"\]\.get\(/); // source resolves current entity by stable UUID
assert.match(native,/"trackerCandidates": _available_reference_trackers\(hass, include_other=True\)/);
assert.match(access,/__blitzortungBindingCounterEntity \|\| this\._config\.counter_entity/);
assert.match(setter,/_blitzortungEnsureBinding/);
assert.match(sources,/hass\.callWS\(\{type:"gewitterradar\/source_binding"\}\)/);
assert.match(constants,/CONF_BLITZORTUNG_COUNTER_REGISTRY_ID/);
console.log('PASS MA-033 persisted, confirmed Blitzortung location repair and counter-ID alias recovery');
