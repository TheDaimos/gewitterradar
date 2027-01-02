import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const asset='assets/gewitterradar-close-round-gold-hires.png';
const bytes=readFileSync(new URL('../frontend/'+asset,import.meta.url));
assert.deepEqual(bytes,readFileSync(new URL('../artwork/location-search/hires/gewitterradar-close-premium-v1.png',import.meta.url)));
assert.equal(bytes.readUInt32BE(16),1254);assert.equal(bytes.readUInt32BE(20),1254);
const inventory=JSON.parse(read('frontend/assets.json')).find(a=>a.file===asset);
assert.equal(inventory.sha256,createHash('sha256').update(bytes).digest('hex'));
for(const name of readdirSync(new URL('../frontend/modules/monitored-areas/',import.meta.url)).filter(n=>n.endsWith('.js'))){
 const source=read('frontend/modules/monitored-areas/'+name);
 // B+ helpers mount within the manager; they do not own an independent Close-X.
 if(['bplus-navigation.js','bplus-location.js','bplus-context.js','bplus-settings.js','bplus-statistics.js','bplus-timeline.js'].includes(name)){
  assert.doesNotMatch(source,/gewitterradar-about-close-premium\.webp|getElementById\(['"]settings-close['"]\)/);
  continue;
 }
 assert.doesNotMatch(source,/gewitterradar-about-close-premium\.webp/);
 assert.doesNotMatch(source,/getElementById\(['"]settings-close['"]\)/,'stale host close icon: '+name);
 if(!['location-port.js','tracker-filter.js','blitzortung-setup.js','world-atlas.js','profile-copy.js','notification-settings.js','activation-settings.js','journal.js','journal-export.js','analysis.js','analysis-export.js','zip.js','loading.js','transfer.js','column-profile.js','i18n.js','pdf-fonts.js','ha-entities.js','maintenance.js','premium-dialog.js','mobile-workspace.js'].includes(name))assert.ok(source.includes('gewitterradar-close-round-gold-hires.png'),name);
 if(['tracker-filter.js','blitzortung-setup.js','profile-copy.js'].includes(name))assert.ok(source.includes('premiumDialog'),name+' delegates the canonical close control');
 if(name==='premium-dialog.js')assert.ok(source.includes('PREMIUM_CLOSE'),name);
}
const manager=read('frontend/modules/monitored-areas/location-manager.js');
assert.match(manager,/\.gr-ma-topic-head>strong,\.gr-ma-rename-head>strong\{grid-column:1;grid-row:1/);
assert.match(manager,/\.gr-ma-rename-head>\.gr-ma-nav-back\{grid-column:1\/-1;grid-row:2/);
assert.match(manager,/\.gr-ma-rename-panel\{overflow:hidden;display:flex;flex-direction:column\}/);
const base=read('frontend/modules/core/base-context.js');
assert.match(base,/const ABOUT_CLOSE_IMAGE = new URL\('\.\.\/\.\.\/assets\/gewitterradar-close-round-gold-hires\.png'/);
assert.ok(read('frontend/modules/weather/premium-ui.js').includes(asset));
assert.ok(read('frontend/modules/weather/consumer-client.js').includes(asset));
console.log('PASS MA-037 original 1254px round asset, inventory, every MA close, shared controls and two-row headers');
