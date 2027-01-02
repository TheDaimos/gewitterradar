// MA-034 / B+ premium Standortdetails: exact coordinate tap-copy, popups, Chevron and rename.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const path=new URL('../frontend/modules/monitored-areas/location-manager.js',import.meta.url);
const source=readFileSync(path,'utf8');
const manager=await import('../frontend/modules/monitored-areas/location-manager.js');

// Real, reusable name validator: no silent overlong or blank backend writes.
const cases=[
  ['  Afrika  ','Afrika',true,true,'Afrika'],
  ['Afrika','Afrika',true,true,'Afrika'],
  ['   ','Afrika',false,false,''],
  ['X'.repeat(120),'Alt',true,false,'X'.repeat(120)],
  ['Y'.repeat(121),'Alt',false,false,'Y'.repeat(121)],
  [null,'Alt',false,false,''],
];
for(const [input,original,valid,unchanged,name] of cases){
  assert.deepEqual(manager.validateLocationRename(input,original),{name,valid,unchanged});
}

// The legacy Chevron stylesheet had double-escaped \\n literals and rendered
// as native gray Back buttons. It must now contain actual line breaks in CSS.
const backStyles=source.match(/const MA_BACK_NAV_STYLES=`([\s\S]*?)`;/)?.[1];
assert.ok(backStyles?.includes('\n.gr-ma-nav-back{'),'Chevron CSS missing real newline');
assert.doesNotMatch(backStyles,/\\\\n/,'invalid double-escaped newline remains');
assert.match(backStyles,/\.gr-ma-nav-back-chevron\{/);
assert.match(backStyles,/border:0!important;box-shadow:none!important;background:transparent!important/);
assert.match(source,/const backNavigation=\(caption,handler\)=>/);
assert.match(source,/const detailBack=backNavigation\(t\.back/);
assert.match(source,/const back=backNavigation\(t\.back,closeTopic\)/);

// Compact modal is a separate overlay above the detail map, not an inset:0
// full-width replacement page. The parent stays available on Back.
assert.match(source,/gr-ma-topic-overlay\{position:fixed!important;inset:0!important/);
assert.match(source,/\.gr-ma-topic-panel\{width:min\(590px,calc\(100vw - 28px\)\)/);
assert.match(source,/const topicPanel=node\('section','', 'gr-ma-topic-panel gr-ma-premium-frame'\)/);
assert.match(source,/topicPanel\.setAttribute\('aria-modal','true'\)/);
assert.match(source,/releaseTopic=mountLocationLayer\(owner,topic,\{anchor:trigger\}\);bindMobileViewport\(topic,\{signal:topicLifetime.signal\}\);topicWindow=topic;back\.focus/);
assert.match(source,/topicWindow\?\.remove\(\);topicWindow=null/);
assert.match(source,/bindPremiumModalKeys\(topic,closeTopic\)/);
assert.match(source,/topic\.addEventListener\('click',event=>\{if\(event\.target===topic\)closeTopic\(\);\}\)/);
assert.match(source,/trigger\?\.focus\?\.\(\{preventScroll:true\}\)/);

// B+ explicitly replaces the scroll icon with the coordinate text itself.
// Existing HTTP fallback and truthful clipboard result remain required.
assert.doesNotMatch(source,/gewitterradar-about-copy-scroll\.webp/);
assert.match(source,/heroMeta\.append\(copyIcon\);heroCopy\.append\(copyNotice\)/);
assert.match(source,/copyIcon\.setAttribute\('aria-label',t\.detailCopy\+': '\+coordinatePair\(data\)\)/);
assert.match(source,/const coordinates=coordinatePair\(data\)/);
assert.match(source,/navigator\?\.clipboard\?\.writeText/);
assert.match(source,/document\.execCommand\?\.\('copy'\)===true/);
assert.match(source,/if\(!copied\)throw Error\('clipboard_unavailable'\)/);
assert.match(source,/copyNotice\.dataset\.error='true'/);
assert.doesNotMatch(source,/action\(t\.detailCopy,\(\)=>void copy\.click\(\)\)/);
assert.doesNotMatch(source,/actions\.append\(copy\)/);

// Four tiles must read and behave as controls, not information plates.
assert.match(source,/action\.className='gr-ma-detail-theme';action\.setAttribute\('aria-haspopup','dialog'\)/);
assert.match(source,/const arrow=node\('span','', 'gr-ma-detail-theme-arrow'\)/);
assert.match(source,/background:linear-gradient\(180deg,#f8dea0/);
assert.match(source,/\.gr-ma-detail-theme:hover/);
assert.match(source,/button:active:not\(:disabled\)/);
assert.match(source,/dataset\.maTapped='true'/);
assert.match(source,/prefers-reduced-motion:reduce/);

// Rename never opens the ugly IP-address browser prompt again. The native
// mutation, revision, HA admin and profile logic are left in place.
assert.doesNotMatch(source,/window\.prompt\(/);
assert.match(source,/const premiumRename=place=>new Promise\(resolve=>/);
assert.match(source,/className='gr-ma-rename-panel gr-ma-premium-frame'/);
assert.match(source,/input\.maxLength=120/);
assert.match(source,/form\.addEventListener\('submit',async event=>/);
assert.match(source,/const check=validateLocationRename\(input\.value,current\)/);
assert.match(source,/const cancel=button\(t\.renameCancel/);
assert.match(source,/const submit=node\('button',t\.renameSave/);
assert.match(source,/bindPremiumModalKeys\(overlay,\(\)=>\{if\(!state\.busy\)finish\(null\);\}\)/);
assert.match(source,/await premiumRename\(place\)/);
assert.match(source,/await rename\(place,check\.name\)/);
assert.match(source,/const response=await updateMonitoring\(place,patch,monitoringRevision\)/);
assert.match(source,/previewTilePlan\(\{lat:data\.latitude,lon:data\.longitude/);
assert.match(source,/setDetailView\(next\)/);

console.log('PASS MA-034/B+ premium location controls, compact overlays, precise coordinate tap-copy, HTTP fallback and native-prompt removal');
