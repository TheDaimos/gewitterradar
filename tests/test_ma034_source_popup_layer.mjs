// MA-034 source popup UX: Settings portal, Chevron return and verified binding colors.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../frontend/modules/weather/consumer-client.js',import.meta.url),'utf8');

assert.match(source,/root\.getElementById\('settings-backdrop'\)/);
assert.match(source,/const portal=settingsLayer\?\.classList\.contains\('open'\)\?settingsLayer:/);
assert.match(source,/portal\.append\(overlay\)/);
assert.doesNotMatch(source,/\(root\.getElementById\('map-fullscreen-dialog'\)\?\.open\?root\.getElementById/);
assert.match(source,/const backButton=node\('button'\)/);
assert.match(source,/backButton\.className='gr-source-back'/);
assert.match(source,/backButton\.append\(backChevron,node\('span',t\.back\)\)/);
assert.match(source,/backButton\.addEventListener\('click',close\)/);
assert.match(source,/head\.append\(backButton,heading,closeButton\)/);
assert.match(source,/\.gr-source-back\{display:flex/);
assert.match(source,/\.gr-source-dialog\{width:min\(590px,100%\)/);
assert.match(source,/linear-gradient\(142deg,#ffe4a3/);
assert.match(source,/backdrop-filter:blur\(8px\)/);
assert.match(source,/event\.key==='Tab'/);
assert.match(source,/event\.key==='Escape'/);
assert.match(source,/selected\.dataset\.level=matched&&valid\?'ok':valid\?'warning':'error'/);
assert.match(source,/\.gr-source-tracker-state\[data-level=ok\]\{color:#9fe2b6/);
assert.match(source,/\[data-level=warning\]/);
assert.match(source,/\[data-level=error\]/);
assert.match(source,/type:'gewitterradar\/blitzortung_assign'/);
assert.match(source,/this\._weatherRouterDiscovery\?\.\(\{refresh:true\}\)/);
console.log('PASS MA-034 weather source portal above Settings, Chevron back, metallic frame and validated tracker colors');
