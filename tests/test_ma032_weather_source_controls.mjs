// V4.14.32 P04: premium Eye accordion, source dialogs and scoped tracker inventory.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const eye=read('frontend/modules/weather/display-menu.js');
const router=read('frontend/modules/weather/consumer-client.js');
const tracker=read('frontend/modules/monitored-areas/tracker-settings.js');
const controls=read('frontend/modules/ui/controls.js');

assert.match(eye,/Eye · /);
assert.match(eye,/weather-display-settings-toggle/);
assert.match(eye,/aria-controls","gr-weather-eye-settings-body"/);
assert.match(eye,/toggle\.setAttribute\("aria-expanded",String\(expanded\)\)/);
assert.match(eye,/wrap\.inert=!expanded/);
assert.match(eye,/this\.__weatherEyeAccordionExpanded=expanded/);
assert.match(eye,/grid-template-rows:0fr/);
assert.match(eye,/grid-template-rows:1fr/);
assert.match(eye,/prefers-reduced-motion:reduce/);
assert.match(eye,/while\(legacyHead\.nextSibling\)inside\.append\(legacyHead\.nextSibling\)/);
assert.match(eye,/this\._weatherDisplayBindSynopticOpacities\(block\)/);

for(const kind of ['blitzortung','weatherRouter']){
  assert.match(router,new RegExp('data-weather-source-card="'+kind+'" aria-haspopup="dialog"'));
}
assert.match(router,/_weatherEngineOpenSourceDialog\(type\)/);
assert.match(router,/this\._refreshBlitzortungSources\?\.\(\)/);
assert.match(router,/this\._weatherRouterDiscovery\?\.\(\{refresh:true\}\)/);
assert.match(router,/weatherEngineSourceCards\(\{lightning:/);
assert.match(router,/aria-modal','true/); // checked through explicit role on modal
assert.match(router,/event\.key==='Escape'/);
assert.match(router,/oldSetup\.click\(\)/);
assert.match(router,/legacyBlitzRow\.style\.display='none'/);
assert.doesNotMatch(router,/regular\.querySelector\('\.gr-weather-source-row'\)\?\.remove\(\)/);
assert.match(tracker,/t\.trackerPicker/);
assert.match(tracker,/t\.counterPicker/);
assert.match(tracker,/owner\._hass\?\.states\?\.\[choice\.value\]/);
assert.match(tracker,/dauerhafte Blitzortung-Zuordnung wird nicht verändert/);
assert.match(controls,/weather-engine-blitz-setup/);

console.log('PASS MA-032 Eye accordion, source popups, status refresh and explicitly read-only tracker chooser');
