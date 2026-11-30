// MA-031: manager UX compaction leaves selection rights and storage authority unchanged.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../frontend/modules/monitored-areas/location-manager.js',import.meta.url),'utf8');
const manager=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

assert.equal(manager.storageModeCaption('db_active'),'SQLite');
for(const mode of ['legacy','migration_pending','off'])
  assert.equal(manager.storageModeCaption(mode),'Local To-do');

const active=[{uid:'a'},{uid:'b'},{uid:'c'}],archived=[{uid:'d'},{uid:'e'}];
const selected=new Set(['a','c','d']);
assert.equal(manager.countSelectedLocations(active,selected),2);
assert.equal(manager.countSelectedLocations(archived,selected),1);
assert.equal(manager.countSelectedLocations(active.filter(x=>x.uid==='b'),selected),0);

assert.match(source,/filterRow\.append\(filter,sorter\);actionRow\.append\(reloadButton\);/);
assert.match(source,/actionRow\.append\(overviewButton,createButton\)/);
assert.match(source,/actionRow\.append\(profileButton\)/);
assert.match(source,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
assert.match(source,/actionRow\.append\(selectVisibleButton\);selectionToolbar\.append\(clearSelectionButton,archiveSelectedButton,restoreSelectedButton\)/);
assert.doesNotMatch(source,/selectionStatus/);
assert.match(source,/summary\.append\(node\('span',groupSelected\+' '\+t\.selected,'gr-ma-group-selected'\)\)/);
assert.match(source,/const groupSelected=countSelectedLocations\(filtered,selected\)/);
assert.match(source,/footer\.append\(feedback,status\)/);
assert.match(source,/panel\.append\(header,tools,workspace,footer\)/);
assert.match(source,/status\.textContent=storageModeCaption\(plan\.mode\)/);
assert.match(source,/status\.title=plan\.mode==='db_active'\?t\.db:plan\.mode==='migration_pending'\?t\.pending/);
assert.match(source,/\.gr-ma-panel \.gr-ma-storage-mode\{display:block/);
assert.match(source,/@media\(max-width:740px\).*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(source,/const candidates=batchLocationPlan\(/);
assert.match(source,/if\(!window\.confirm\(candidates\.length\+' '\+t\.batchConfirm\)\)return/);
console.log('PASS MA-031 compact manager, storage label, selection per group, responsive toolbar and confirmed batch flow');
