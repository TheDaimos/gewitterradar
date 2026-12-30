// Run with: node scripts/test-moon-legend-contract.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const base='custom_components/gewitterradar/frontend/';
const moon=fs.readFileSync(base+'modules/weather/moon-legend.js','utf8');
const model=fs.readFileSync(base+'modules/weather/legend-hub-model.js','utf8');
const hub=fs.readFileSync(base+'modules/weather/legend-hub.js','utf8');
const registry=fs.readFileSync(base+'modules/weather/legend-registry.js','utf8');
assert.match(moon,/weather_router\/consumer\/moon/);
assert.match(moon,/contract_version:1/);
assert.match(moon,/weather_router\.moon\.v1/);
assert.match(moon,/moveend/);
assert.match(moon,/zoomend/);
assert.match(moon,/MOON_MIN_ZOOM=7/);
assert.match(moon,/\.gr-moon-body\[hidden\]/);
assert.match(model,/'other','moon'/);
assert.match(hub,/if\(id==='moon'\)return moonOpen/);
assert.match(hub,/if\(id==='moon'\)\{if\(visible\)openMoon/);
assert.match(registry,/icon:id==='moon'\?moonIcon/);
// V4.14.52: phases and blood moon come from the Dynamic Lunar Engine (two masters × three tiers) instead of 16 phase images.
assert.match(moon,/lunar-engine\/lunar-engine\.js\?v=/);
assert.doesNotMatch(moon,/_512\.png|0[0-7]_[a-z_]+\.png|moon_full_silver_platinum_master/);
const masters=['silver-normal','silver-high','silver-extra','blood-normal','blood-high','blood-extra'];
for(const name of masters)for(const dir of [base,'frontend/','dashboard/dist/'])assert.ok(fs.statSync(dir+'assets/moon/engine/'+name+'.webp').size>0,dir+name);
for(const dir of [base,'frontend/','dashboard/dist/'])assert.deepEqual(fs.readdirSync(dir+'assets/moon').filter(n=>/^0[0-7]_|platinum_master/.test(n)),[],dir+' no per-phase runtime images');
for(const relative of ['modules/weather/moon-legend.js','modules/weather/legend-hub.js','modules/weather/legend-hub-model.js','modules/weather/legend-registry.js']){
 const reference=fs.readFileSync(base+relative);
 for(const dir of ['frontend/','dashboard/dist/'])assert.ok(reference.equals(fs.readFileSync(dir+relative)),relative+' mirrored');
}
console.log('Moon Legend integration/asset checks: OK');

assert.doesNotMatch(moon,/showModal\(/);
assert.match(moon,/setInterval/);
assert.match(moon,/clearInterval/);
assert.match(moon,/normalizeLongitude/);
assert.match(moon,/closeIcon=document.createElement\('img'\)/);
assert.match(moon,/gr-moon-close-platinum-premium-256\.png/);
assert.match(moon,/extraPositions/);

// The eight original 1254 px phase graphics stay preserved in docs/design (not shipped any more); the silver master is the
// full-moon original, losslessly encoded (VP8L) at 1254 px in the extra tier.
const assetManifest=JSON.parse(fs.readFileSync('docs/design/legend-hub/moon/manifest.json','utf8'));
for(const phase of assetManifest.phases){
 const original=phase.phase_id==='full_moon'?'references/moon_full_silver_platinum_master.png':phase.master.path;
 const bytes=fs.readFileSync('docs/design/legend-hub/moon/'+original);
 assert.equal(bytes.readUInt32BE(16),1254);assert.equal(bytes.readUInt32BE(20),1254);assert.equal(bytes[25],6,'RGBA original '+original);
}
const inventory=JSON.parse(fs.readFileSync('frontend/assets.json'));
for(const name of masters)for(const dir of [base,'frontend/','dashboard/dist/']){
 const bytes=fs.readFileSync(dir+'assets/moon/engine/'+name+'.webp'),entry=inventory.find(a=>a.file==='assets/moon/engine/'+name+'.webp');
 assert.equal(bytes.toString('latin1',0,4),'RIFF');assert.equal(bytes.toString('latin1',8,12),'WEBP');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,dir+name);
}
const extra=fs.readFileSync('frontend/assets/moon/engine/silver-extra.webp');
assert.equal(extra.toString('latin1',12,16),'VP8L','lossless silver master');
const bits=extra.readUInt32LE(21);assert.equal((bits&0x3fff)+1,1254);assert.equal(((bits>>14)&0x3fff)+1,1254);
console.log('PASS: originals preserved, two lossless-tier masters, runtime hashes and all three delivery trees');
