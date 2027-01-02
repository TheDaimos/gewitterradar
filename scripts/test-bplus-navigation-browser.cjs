/* Real production MA modules; synthetic callbacks only. No HA/device acceptance. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const phase=process.argv.includes('--p5')?'p5':process.argv.includes('--p4')?'p4':process.argv.includes('--p3')?'p3':process.argv.includes('--p2')?'p2':'p1';
const root=path.resolve(__dirname,'..'),out=path.join(root,'.bplus-work',phase+'-browser');fs.mkdirSync(out,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function retry(f){let last;for(let i=0;i<100;i++){try{const r=await f();if(r)return r;}catch(e){last=e;}await wait(100);}throw last||Error('timeout');}
(async()=>{
 const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://127.0.0.1').pathname;if(pathname==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;background:#07131c"><div id="host"></div></body></html>');return;}const target=path.resolve(root,'.'+decodeURIComponent(pathname));if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||fs.statSync(target).isDirectory()){res.writeHead(404).end();return;}res.setHeader('content-type',target.endsWith('.js')?'text/javascript':target.endsWith('.webp')?'image/webp':'image/png');res.end(fs.readFileSync(target));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const profile=fs.mkdtempSync(path.join(out,'edge-'));
 const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});let socket;
 const result={kind:'Production manager DOM, headless Edge, synthetic HA callbacks; no HA/physical-device test',checks:[],viewports:[]},exceptions=[];
 try{
  const port=await retry(()=>Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]));const page=await retry(async()=>(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.type==='page'));socket=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});let id=0;const pending=new Map();
  socket.onmessage=({data})=>{const m=JSON.parse(data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p[1](Error(m.error.message)):p[0](m.result);}if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
  const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,[resolve,reject]);socket.send(JSON.stringify({id,method,params}));});
  const js=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const click=selector=>js(`(()=>{const s=f.owner.shadow;if(${JSON.stringify(selector)}.startsWith('.gr-ma-row')){const tab=s.querySelector('.gr-ma-mobile-tabs [role=tab]:first-child');if(tab?.getClientRects().length)tab.click();}const e=s.querySelector(${JSON.stringify(selector)});if(!e||!e.getClientRects().length)throw Error('Missing/hidden '+${JSON.stringify(selector)});e.focus();e.click();})()`);
  const check=async(name,expr)=>{assert.ok(await js(expr),name);result.checks.push(name);};
  await send('Page.enable');await send('Page.bringToFront');await send('Emulation.setFocusEmulationEnabled',{enabled:true});await send('Runtime.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://tile.openstreetmap.org/*']});
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});await retry(()=>js(`!!document.getElementById('host')`));
  await js(`(async()=>{const {openLocationManager}=await import('/frontend/modules/monitored-areas/location-manager.js');const shadow=document.getElementById('host').attachShadow({mode:'open'});window.f={owner:{shadow,_languageValue:()=> 'Deutsch',_hass:{user:{id:'synthetic-user',is_admin:true}},_settingsVault:{profile:{id:'synthetic-profile'}}},reads:0,launches:0};f.removed=[];f.archives=[];f.focused=[];f.places=Array.from({length:35},(_,i)=>({uid:'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),name:i===0?'Beispiel Nord':i===1?'Ein außerordentlich langer Standortname für den responsiven Test':'Testort '+i,latitude:i===0?53.91820123456789:0.1+i/1000,longitude:i===0?9.88310123456789:0.2+i/1000,revision:1}));f.open=()=>openLocationManager(f.owner,{enabled:true,mode:'db_active',places:f.places,removed:[],refresh:async()=>{f.reads++;return {mode:'db_active',places:f.places,removed:f.removed}},readStatus:async()=>f.places.map((p,i)=>({location_id:p.uid,monitoring:i===0?'off':'on',coverage:'covered',source_state:'available',capture_state:'ready',session_state:'none'})),readDetails:async p=>({...p,lat:p.latitude,lon:p.longitude,location_id:p.uid,monitor_enabled:0,record_enabled:0,paused:0,mode:'both',record_radius_m:12500,alarm_radius_m:12500,alarm_radius_linked:1}),verifyContext:()=>true,isAdmin:true,openActivation:async()=>{f.launches++},openProfiles:async()=>{f.launches++},openNotifications:async()=>{f.launches++},openJournal:async()=>{f.launches++},openTransfer:async()=>{f.launches++},createPlace:async()=>{},focus:p=>f.focused.push(p),rename:async()=>{},archive:async p=>{f.archives.push(p.uid);f.places=f.places.filter(q=>q.uid!==p.uid);f.removed.push(p)},restore:async()=>{}});f.open();})()`);
  await check('Starts in actual management overview, no fetch on navigation',`f.owner.shadow.querySelector('.gr-ma-bplus-home').hidden===false&&f.reads===0`);
  await click('.gr-ma-bplus-home [data-bplus-action=locations]');await check('Production list is reached',`f.owner.shadow.querySelectorAll('.gr-ma-row').length===35`);
  if(phase==='p5')await require('../tests/browser/bplus-p5.cjs')({js,click,check,send,out,retry});
  if(['p4','p5'].includes(phase)){
   await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});
   await js(`(()=>{
    f.rpc=[];f.entitiesEnabled=false;f.eventsEnabled=false;f.revision=1;f.assignments=[];f.filterPrefs=null;
    f.source={entries:[{entryId:'source-one',name:'Beispielquelle',locationEntity:'device_tracker.old',configType:'entity',sensors:[{entityId:'sensor.counter',name:'Blitzzähler',isLightningCounter:true,available:true}]}],selectedSourceEntryId:'source-one',counterBindings:{'source-one':{counterEntityId:'sensor.counter'}},trackerCatalog:{candidates:[{entityId:'device_tracker.old',name:'Bisheriger Bezug',label:'Bisheriger Bezug · Blitzortung',category:'blitzortung',available:true},{entityId:'device_tracker.new',name:'Neuer Bezug',label:'Neuer Bezug · Blitzortung',category:'blitzortung',available:true},{entityId:'device_tracker.other',name:'Anderes Gerät',category:'devices',available:true}]}};
    f.owner._hass.states={'device_tracker.old':{state:'home'},'device_tracker.new':{state:'home'},'device_tracker.other':{state:'home'}};
    f.owner._refreshBlitzortungSources=async()=>{};f.owner._blitzortungSourceSnapshot=()=>structuredClone(f.source);f.owner._blitzortungEnsureBinding=async()=>{};
    f.owner._settingsVault.getItem=()=>f.filterPrefs;f.owner._settingsVault.setItem=(key,value)=>{f.filterPrefs=value};f.owner._settingsVault.flush=async()=>true;
    f.owner._hass.callWS=async request=>{f.rpc.push(request);const op=request.type.split('/').at(-1);if(op==='status')return {capabilities:{saved_places_mode:'db_active'}};if(op==='entities_get')return {enabled:f.entitiesEnabled,revision:f.revision};if(op==='events_get')return {enabled:f.eventsEnabled,revision:f.revision};if(op==='entities_set'){if(f.failEntities)throw Error('server error');return new Promise(resolve=>{f.resolveEntity=()=>{f.entitiesEnabled=request.request.payload.enabled;f.revision++;resolve({enabled:f.entitiesEnabled,revision:f.revision})}})};if(op==='events_set'){f.eventsEnabled=request.request.payload.enabled;f.revision++;return {enabled:f.eventsEnabled,revision:f.revision}};if(op==='blitzortung_assign'){f.assignments.push(request);return new Promise(resolve=>{f.resolveAssign=()=>{f.source.entries[0].locationEntity=request.tracker_entity_id;resolve({saved:true})}})};throw Error('Unexpected mocked RPC '+op)};
    f.open();f.owner.shadow.querySelector('.gr-ma-bplus-home [data-bplus-action=locations]').click();
   })()`);
   await click('.gr-ma-row:first-child .gr-ma-place-name');await click('[data-settings=ha]>summary');
   await retry(()=>js(`f.owner.shadow.querySelector('[data-settings=ha] input[type=checkbox]')?.disabled===false`));
   await check('HA entity/events opt-ins are inline, initially confirmed off and recorder collapsed',`(()=>{const h=f.owner.shadow.querySelector('[data-settings=ha]');return h.querySelectorAll('input[type=checkbox]').length===2&&[...h.querySelectorAll('input[type=checkbox]')].every(i=>!i.checked)&&!h.querySelector('details').open&&!f.owner.shadow.querySelector('#gr-ma-entities')})()`);
   await js(`window.confirm=()=>false`);await click('[data-settings=ha] input[type=checkbox]');
   await check('Privacy confirmation cancellation sends no entity mutation',`!f.rpc.some(r=>r.type.endsWith('/entities_set'))&&!f.owner.shadow.querySelector('[data-settings=ha] input[type=checkbox]').checked`);
   await js(`window.confirm=()=>true`);await click('[data-settings=ha] input[type=checkbox]');
   await retry(()=>js(`typeof f.resolveEntity==='function'`));
   await check('Entity write locks both shared-revision controls until HA confirms',`[...f.owner.shadow.querySelectorAll('[data-settings=ha] input[type=checkbox]')].every(i=>i.disabled)&&!f.entitiesEnabled`);
   await js(`f.resolveEntity()`);await retry(()=>js(`!f.owner.shadow.querySelector('[data-settings=ha] input[type=checkbox]').disabled`));
   await check('Confirmed entity state is read back, event opt-in remains independent',`f.entitiesEnabled&&f.owner.shadow.querySelector('[data-settings=ha] input[type=checkbox]').checked&&!f.owner.shadow.querySelectorAll('[data-settings=ha] input[type=checkbox]')[1].checked`);
   await js(`f.failEntities=true`);await click('[data-settings=ha] input[type=checkbox]');await retry(()=>js(`f.owner.shadow.querySelector('[data-settings=ha]').textContent.includes('nicht bestätigt')`));
   await check('Failed entity change restores confirmed state without claiming unchanged storage',`f.owner.shadow.querySelector('[data-settings=ha] input[type=checkbox]').checked&&f.entitiesEnabled`);
   await click('[data-settings=sources]>summary');await retry(()=>js(`!!f.owner.shadow.querySelector('[data-settings=sources] select[aria-label="Quell-Tracker"]')`));
   await check('Source starts with confirmed saved value; no dirty actions or writes',`f.owner.shadow.querySelector('[aria-label="Quell-Tracker"]').value==='device_tracker.old'&&f.owner.shadow.querySelector('.gr-ma-bplus-dirty').hidden&&f.assignments.length===0`);
   await js(`(()=>{const s=f.owner.shadow.querySelector('[aria-label="Quell-Tracker"]');s.value='device_tracker.new';s.dispatchEvent(new Event('change'))})()`);
   await check('Draft changes are explicit and cause no backend mutation',`!f.owner.shadow.querySelector('.gr-ma-bplus-dirty').hidden&&f.assignments.length===0`);
   await click('[data-action=discard-source]');
   await check('Discard restores last confirmed binding without a request',`f.owner.shadow.querySelector('[aria-label="Quell-Tracker"]').value==='device_tracker.old'&&f.assignments.length===0`);
   await js(`(()=>{const s=f.owner.shadow.querySelector('[aria-label="Quell-Tracker"]');s.value='device_tracker.new';s.dispatchEvent(new Event('change'))})()`);await click('[data-action=apply-source]');
   await check('Apply opens actual premium confirmation with global scope, still no write',`f.assignments.length===0&&f.owner.shadow.querySelector('.gr-ma039-overlay').textContent.includes('alle Profile')&&f.owner.shadow.querySelector('#gr-ma-location-manager').inert`);
   await click('.gr-ma039-overlay footer button:last-child');await retry(()=>js(`f.assignments.length===1`));
   await check('No success until assignment response and source readback',`f.source.entries[0].locationEntity==='device_tracker.old'&&!f.owner.shadow.querySelector('[data-settings=sources]').textContent.includes('Auswahl von Home Assistant bestätigt')`);
   await js(`f.resolveAssign()`);await retry(()=>js(`f.owner.shadow.querySelector('[data-settings=sources]').textContent.includes('Auswahl von Home Assistant bestätigt')`));
   await check('Existing assign contract includes exact expected old reference; confirmed draft becomes clean',`f.assignments[0].expected_location_entity==='device_tracker.old'&&f.source.entries[0].locationEntity==='device_tracker.new'&&f.owner.shadow.querySelector('.gr-ma-bplus-dirty').hidden`);
   await click('[data-settings=sources] details>summary');
   await check('Six actual filter categories, default only Blitzortung',`(()=>{const i=[...f.owner.shadow.querySelectorAll('[data-settings=sources] fieldset input')];return i.length===6&&i.filter(n=>n.checked).length===1&&i[0].value==='blitzortung'&&i[0].checked})()`);
   await click('[data-settings=sources] fieldset input[value=blitzortung]');
   await check('Filtering keeps confirmed binding visible and changes no reception',`f.owner.shadow.querySelector('[aria-label="Quell-Tracker"]').value==='device_tracker.new'&&f.assignments.length===1`);
   await js(`f.owner.shadow.querySelectorAll('[data-settings=sources] button').forEach(b=>{if(b.textContent==='Filter im Profil speichern')b.click()})`);await retry(()=>js(`f.owner.shadow.querySelector('[data-settings=sources]').textContent.includes('Filter von Home Assistant bestätigt')`));
   await check('Filter persistence uses existing Vault flush confirmation',`f.filterPrefs==='[]'&&f.assignments.length===1`);
   const settingsShot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'inline-settings.png'),Buffer.from(settingsShot.data,'base64'));
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});await click('.gr-ma-mobile-tabs [role=tab]:last-child');
   await js(`f.owner.shadow.querySelector('[data-settings=sources]').scrollIntoView({block:'start'})`);
   await check('Inline settings have a bounded reachable scroll area on phone',`(()=>{const h=f.owner.shadow.querySelector('.gr-ma-detail-details');return h.clientHeight>180&&h.scrollHeight>h.clientHeight&&h.scrollWidth<=h.clientWidth+1&&getComputedStyle(h).overflowY==='auto'})()`);
   const mobileSettings=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'phone-settings.png'),Buffer.from(mobileSettings.data,'base64'));
   await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});await click('.gr-ma-mobile-tabs [role=tab]:first-child');
   await check('Landscape uses same list/detail tabs and row hitbox is not covered by footer',`(()=>{const s=f.owner.shadow,l=s.querySelector('.gr-ma-list'),b=s.querySelector('.gr-ma-row .gr-ma-place-name');b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect(),at=s.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return l.clientHeight>=90&&(at===b||b.contains(at))&&s.querySelector('.gr-ma-mobile-tabs').getClientRects().length>0})()`);
   const landscapeShot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'landscape-list.png'),Buffer.from(landscapeShot.data,'base64'));
   await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});
   await js(`f.owner._hass.callWS=undefined;f.open();f.owner.shadow.querySelector('.gr-ma-bplus-home [data-bplus-action=locations]').click()`);
  }
  if(['p3','p4','p5'].includes(phase)){
   await click('.gr-ma-row:first-child .gr-ma-place-name');
   await check('Hero uses actual selected record and has significant map area',`(()=>{const s=f.owner.shadow,h=s.querySelector('.gr-ma-hero');return h.getBoundingClientRect().height>=230&&h.querySelector('strong').textContent===f.places[0].name&&h.querySelectorAll('.gr-ma-coordinate-copy').length===1&&!h.querySelector('.gr-ma-coordinate-copy img')&&!s.querySelector('.gr-ma-detail-intro')})()`);
   await check('Detail status is consumer off, never readiness inferred from configuration',`f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-compact-status').dataset.kind==='off'`);
   await js(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:text=>{f.clipboard=text;return new Promise(resolve=>{f.resolveCopy=resolve})}}})`);
   await click('.gr-ma-hero .gr-ma-coordinate-copy');
   await check('No copy success until clipboard actually resolves',`f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-feedback').textContent===''&&f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-copy').getAttribute('aria-busy')==='true'`);
   await js(`f.resolveCopy()`);await retry(()=>js(`f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-feedback').textContent.includes('kopiert')`));
   await check('Tap copies full stored LAT, LON without degree signs or fixed rounding',`f.clipboard==='53.91820123456789, 9.88310123456789'&&f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-copy').textContent===f.clipboard`);
   await js(`navigator.clipboard.writeText=async()=>{throw Error('denied')};document.execCommand=()=>false`);await click('.gr-ma-hero .gr-ma-coordinate-copy');
   await retry(()=>js(`f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-feedback').dataset.error==='true'`));
   await check('Denied clipboard and failed fallback show error, no success',`f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-feedback').textContent.includes('nicht verfügbar')`);
   await js(`document.execCommand=()=>{f.fallbackText=f.owner.shadow.activeElement.value;return true}`);await click('.gr-ma-hero .gr-ma-coordinate-copy');
   await check('HTTP fallback uses same exact value and cleans temporary input',`f.fallbackText===f.clipboard&&!f.owner.shadow.querySelector('textarea')&&f.owner.shadow.querySelector('.gr-ma-hero .gr-ma-coordinate-feedback').dataset.error==='false'`);
   await js(`navigator.clipboard.writeText=async text=>{f.clipboard=text}`);
  }
  if(phase!=='p1'){
   await check('Compact list has no Eye, copy-scroll or coordinates',`!f.owner.shadow.querySelector('.gr-ma-list :is(.gr-ma-status-eye,.gr-ma-row-copy,.gr-ma-row-coordinates)')&&f.owner.shadow.querySelectorAll('.gr-ma-list .gr-ma-row-focus').length===35`);
   await check('Off is subdued and never green, known ready is separate',`f.owner.shadow.querySelector('.gr-ma-row .gr-ma-compact-status').dataset.kind==='off'&&f.owner.shadow.querySelectorAll('.gr-ma-compact-status[data-kind=good]').length===34`);
   await click('.gr-ma-row:first-child .gr-ma-place-name');
   await check('Row chooses stable actual record',`f.owner.shadow.querySelector('.gr-ma-row[data-active=true]').dataset.locationId===f.places[0].uid&&f.owner.shadow.querySelector('.gr-ma-detail').getAttribute('aria-label').includes(f.places[0].name)`);
   await click('.gr-ma-row:first-child .gr-ma-row-menu');
   await check('Only three specified actions, no second map action',`JSON.stringify([...f.owner.shadow.querySelectorAll('.gr-ma-bplus-actions button')].map(b=>b.dataset.action))==='["rename","monitoring","remove"]'`);
   await click('.gr-ma-bplus-actions [data-action=monitoring]');
   await retry(()=>js(`!!f.owner.shadow.querySelector('[data-topic=monitoring]')`));
   await check('Context monitoring opens the actual existing editor',`!!f.owner.shadow.querySelector('[data-topic=monitoring] input[type=checkbox]')&&f.archives.length===0`);
   await click('.gr-ma-topic-overlay .gr-ma-nav-back');await click('.gr-ma-row:first-child .gr-ma-row-menu');await click('.gr-ma-bplus-actions [data-action=rename]');
   await check('Context rename opens validated existing form',`!!f.owner.shadow.querySelector('.gr-ma-rename-panel input[maxlength="120"]')`);
   await click('.gr-ma-rename-panel .gr-ma-nav-back');
   await js(`window.confirm=message=>{f.confirmText=message;return false}`);await click('.gr-ma-row:first-child .gr-ma-row-menu');await click('.gr-ma-bplus-actions [data-action=remove]');
   await check('Cancelled removal writes nothing and explains profile/history protection',`f.archives.length===0&&f.confirmText.includes('Blitzhistorie')&&f.confirmText.includes('Profil')`);
   await js(`window.confirm=()=>true`);await click('.gr-ma-row:first-child .gr-ma-row-menu');await click('.gr-ma-bplus-actions [data-action=remove]');
   await retry(()=>js(`f.archives.length===1&&f.reads===1&&f.owner.shadow.querySelectorAll('.gr-ma-row').length===35`));
   await check('Confirmed removal uses existing archive port once; history and restorable record retained',`f.archives[0]===f.removed[0].uid&&f.places.length===34&&f.removed.length===1`);
   await js(`f.owner.shadow.querySelectorAll('.gr-ma-accordion')[1].open=true`);
   await check('Removed locations remain available in existing archived group',`f.owner.shadow.querySelectorAll('.gr-ma-accordion')[1].textContent.includes(f.removed[0].name)`);
   await click('.gr-ma-row-focus');await check('Crosshair uses existing main-map callback with actual coordinates',`f.focused.length===1&&f.focused[0].latitude===f.places[0].latitude&&!f.owner.shadow.querySelector('#gr-ma-location-manager')`);
   await js(`f.places.push(...f.removed);f.removed=[];f.reads=0;f.open()`);await click('.gr-ma-bplus-home [data-bplus-action=locations]');
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});await click('.gr-ma-row:first-child .gr-ma-row-menu');
   await check('Phone action sheet remains in viewport and touch-sized',`(()=>{const p=f.owner.shadow.querySelector('.gr-ma-bplus-actions'),r=p.getBoundingClientRect();return r.left>=0&&r.right<=390&&r.bottom<=844&&[...p.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)})()`);
   const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'phone-actions.png'),Buffer.from(shot.data,'base64'));
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   await check('Escape closes sheet only and restores menu focus',`!f.owner.shadow.querySelector('.gr-ma-bplus-actions')&&f.owner.shadow.activeElement?.classList.contains('gr-ma-row-menu')&&!!f.owner.shadow.querySelector('#gr-ma-location-manager')`);
   if(['p3','p4','p5'].includes(phase)){
    await click('.gr-ma-row:first-child .gr-ma-place-name');
    await check('Phone Hero and full coordinate text stay within the detail pane',`(()=>{const s=f.owner.shadow,h=s.querySelector('.gr-ma-hero'),c=h.querySelector('.gr-ma-coordinate-copy');return h.getBoundingClientRect().height>=230&&c.getBoundingClientRect().right<=390&&c.scrollWidth<=c.clientWidth+1&&getComputedStyle(h).display!=='none'})()`);
    const heroShot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'phone-hero.png'),Buffer.from(heroShot.data,'base64'));
    await click('.gr-ma-mobile-tabs [role=tab]:first-child');
   }
   await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});
   const listShot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'desktop-list.png'),Buffer.from(listShot.data,'base64'));
  }
  await js(`(()=>{const s=f.owner.shadow,l=s.querySelector('.gr-ma-list'),q=s.querySelector('input[type=search]');q.value='Testort';q.dispatchEvent(new Event('input',{bubbles:true}));l.scrollTop=180;s.querySelector('.gr-ma-row-selection input').click();f.saved={list:l,filter:q,scroll:l.scrollTop,selected:[...s.querySelectorAll('.gr-ma-row-selection input:checked')].length};})()`);
  await click('.gr-ma-bplus-back');await click('.gr-ma-bplus-home [data-bplus-action=locations]');
  await check('Back/reopen retains same DOM, query, selected row and scroll',`(()=>{const s=f.owner.shadow;return s.querySelector('.gr-ma-list')===f.saved.list&&s.querySelector('input[type=search]')===f.saved.filter&&f.saved.filter.value==='Testort'&&f.saved.list.scrollTop===f.saved.scroll&&s.querySelectorAll('.gr-ma-row-selection input:checked').length===f.saved.selected&&f.reads===0;})()`);
  await send('Emulation.setDeviceMetricsOverride',{width:2560,height:1440,deviceScaleFactor:1,mobile:false});await click('.gr-ma-bplus-open');await click('.gr-ma-bplus-pin');await check('Pin docks at wide size and consumes layout width',`(()=>{const s=f.owner.shadow;return s.querySelector('.gr-ma-bplus-shell').dataset.sidebar==='docked'&&s.querySelector('.gr-ma-bplus-content').getBoundingClientRect().left>=s.querySelector('.gr-ma-bplus-drawer').getBoundingClientRect().right-1;})()`);
  await send('Emulation.setDeviceMetricsOverride',{width:768,height:1024,deviceScaleFactor:1,mobile:false});await send('Page.captureScreenshot',{format:'png'});await retry(()=>js(`f.owner.shadow.querySelector('.gr-ma-bplus-shell').dataset.sidebar==='closed'`));await check('Portrait closes infeasible docking, keeps pin preference',`f.owner.shadow.querySelector('.gr-ma-bplus-shell').dataset.sidebar==='closed'&&f.owner.shadow.querySelector('.gr-ma-bplus-pin').getAttribute('aria-pressed')==='true'`);
  await send('Emulation.setDeviceMetricsOverride',{width:2560,height:1440,deviceScaleFactor:1,mobile:false});await wait(120);await check('Rotation restores dock intent',`f.owner.shadow.querySelector('.gr-ma-bplus-shell').dataset.sidebar==='docked'`);
  for(const [w,h] of [[2560,1440],[1440,900],[1180,820],[768,1024],[390,844],[844,390]]){
   await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await wait(120);await click('.gr-ma-bplus-open');
   const side=await js(`f.owner.shadow.querySelector('.gr-ma-bplus-shell').dataset.sidebar`);
   if(side==='closed')await click('.gr-ma-bplus-open');
   if(await js(`f.owner.shadow.querySelector('.gr-ma-bplus-shell').dataset.sidebar==='overlay'`)){
    await check('Overlay makes only background content inert '+w,`f.owner.shadow.querySelector('.gr-ma-bplus-content').inert`);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await check('Escape closes drawer without closing manager '+w,`!!f.owner.shadow.querySelector('#gr-ma-location-manager')&&f.owner.shadow.querySelector('.gr-ma-bplus-shell').dataset.sidebar==='closed'&&!f.owner.shadow.querySelector('.gr-ma-bplus-content').inert`);
   }
   await click('.gr-ma-bplus-open');const action='.gr-ma-bplus-drawer [data-bplus-action=overview]';await click(action);await wait(70);
   const metrics=await js(`(()=>{const s=f.owner.shadow,p=s.querySelector('.gr-ma-panel'),r=p.getBoundingClientRect();return {width:innerWidth,height:innerHeight,left:r.left,right:r.right,top:r.top,bottom:r.bottom,scrollWidth:p.scrollWidth,clientWidth:p.clientWidth,mode:s.querySelector('.gr-ma-bplus-shell').dataset.sidebar};})()`);assert.ok(metrics.left>=-1&&metrics.right<=w+1&&metrics.scrollWidth<=metrics.clientWidth+1,JSON.stringify(metrics));result.viewports.push(metrics);
   const image=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,`${w}x${h}.png`),Buffer.from(image.data,'base64'));
  }
  await click('.gr-ma-bplus-home [data-bplus-action=capture]');await check('Existing real action callback is retained',`f.launches===1`);
  await click('.gr-ma-close');await check('Dispose removes manager, no orphan sidebar',`!f.owner.shadow.querySelector('#gr-ma-location-manager')`);await js(`f.open()`);await check('Reopen has exactly one shell',`f.owner.shadow.querySelectorAll('.gr-ma-bplus-shell').length===1`);
  assert.equal(exceptions.length,0,exceptions.join('\n'));result.exceptions=exceptions;result.status='passed';
 }catch(e){result.status='failed';result.error=String(e.stack);process.exitCode=1;console.error(result.error);}
 finally{socket?.close();edge.kill();server.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({status:result.status,checks:result.checks.length,viewports:result.viewports.length}));}
})();
