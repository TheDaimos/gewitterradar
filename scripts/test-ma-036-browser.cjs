// Actual Chromium UI, synthetic HA/Vault acknowledgements, no production data.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'.task41444','browser');fs.mkdirSync(output,{recursive:true});
const roundClose=async locator=>{
 await locator.evaluate(img=>img.decode());
 assert.equal(await locator.evaluate(img=>img.naturalWidth),1254,'original round hi-res image');
 assert.match(await locator.getAttribute('src'),/gewitterradar-close-round-gold-hires\.png$/);
 const button=locator.locator('..'),page=locator.page();
 const previous=await button.evaluateHandle(b=>b.getRootNode().activeElement);
 const check=async state=>{
  const style=await button.evaluate(b=>{
   const s=getComputedStyle(b);return {border:s.borderTopWidth,outline:s.outlineStyle,
    radius:s.borderRadius,shadow:s.boxShadow,background:s.backgroundColor,image:s.backgroundImage};
  });
  assert.equal(style.border,'0px');assert.equal(style.outline,'none');assert.equal(style.shadow,'none');assert.equal(style.background,'rgba(0, 0, 0, 0)');assert.equal(style.image,'none');
 };
 try{
  await check('initial');
  await page.keyboard.press('Tab');await button.focus();
  assert.equal(await button.evaluate(b=>b.matches(':focus-visible')),true);
  await check('keyboard focus');
  assert.match(await button.evaluate(b=>getComputedStyle(b).filter),/brightness\(1\.4\)/);
  await button.hover();await check('hover');
  // Exercise :active without triggering the real close action.
  await button.evaluate(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();},{capture:true,once:true}));
  await page.mouse.down();await check('pointer down');await page.mouse.up();
  await button.evaluate(b=>{b.dataset.maTapped='true';b.dataset.grPressed='true';});
  await check('pressed feedback');
  await button.evaluate(b=>{delete b.dataset.maTapped;delete b.dataset.grPressed;});
 }finally{await previous.evaluate(el=>el?.focus?.({preventScroll:true}));await previous.dispose();}
};
const headerRows=async header=>{
 const title=await header.locator('strong').boundingBox();
 const back=await header.locator('.gr-ma-nav-back').boundingBox();
 const close=await header.locator('.gr-ma-topic-close').boundingBox();
 assert.ok(back.y>=title.y+title.height-1,'Back must be below title');
 assert.ok(close.x>title.x&&Math.abs(close.y-title.y)<20,'Close stays top right');
 await roundClose(header.locator('.gr-ma-topic-close img'));
};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="de"><body style="margin:0;background:#101925"><button id="launcher">Standorte öffnen</button><div id="host"></div></body></html>');return;}
 const abs=path.resolve(root,'.'+pathname);
 if(!abs.startsWith(root+path.sep)||!fs.existsSync(abs)||fs.statSync(abs).isDirectory()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',abs.endsWith('.js')?'text/javascript':abs.endsWith('.webp')?'image/webp':'text/plain');res.end(fs.readFileSync(abs));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
 browser=await chromium.launch({headless:true,executablePath:process.env.MA_BROWSER_PATH||undefined});
 const evidence=[];
 for(const viewport of [{width:1440,height:1000},{width:1280,height:800},{width:1024,height:768},{width:820,height:1180},{width:740,height:360}].filter(v=>!process.env.MA_VIEWPORT||v.width+'x'+v.height===process.env.MA_VIEWPORT)){
  const context=await browser.newContext({viewport,reducedMotion:'reduce',hasTouch:viewport.width<800}),page=await context.newPage();
  page.setDefaultTimeout(12000);
  console.log('Checking viewport',viewport.width,viewport.height);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://tile.openstreetmap.org/**',route=>route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(async()=>{
   const module=await import('/frontend/modules/monitored-areas/location-manager.js');
   const shadow=document.getElementById('host').attachShadow({mode:'open'});
   const owner={shadow,_languageValue:()=>'Deutsch',_settingsVault:{profile:{id:'profile-a'}}};
   const places=['Berlin','Bergen','Älmhult','Zürich'].map((name,i)=>({uid:'place-'+i,name,latitude:52+i,longitude:10+i,revision:1}));
   const f=window.f={owner,places,removed:[],calls:[],view:'clean',renameFails:false,delayJournal:false};
   const serverLocation=p=>({location_id:p.uid,name:p.name,lat:p.latitude,lon:p.longitude,revision:p.revision,
    monitor_enabled:0,paused:0,record_enabled:0,mode:'both',record_radius_m:10000,alarm_radius_m:10000,alarm_radius_linked:1,...f.monitoring});
   f.open=()=>module.openLocationManager(owner,{enabled:true,mode:'db_active',places:f.places,removed:f.removed,
    verifyContext:()=>owner._settingsVault.profile.id==='profile-a',getDetailView:()=>f.view,setDetailView:v=>{f.view=v;},
    refresh:async()=>({mode:'db_active',places:f.places,removed:f.removed}),
    readDetails:async p=>serverLocation(p),
    rename:async(p,name)=>{f.calls.push(['rename',p.uid,name]);if(f.renameFails)throw Error('HA unavailable');const saved=f.places.find(x=>x.uid===p.uid);saved.name=name;saved.revision++;},
    archive:async p=>{f.calls.push(['archive',p.uid]);f.places=f.places.filter(x=>x.uid!==p.uid);f.removed.push({...p,revision:p.revision+1});},
    restore:async p=>{f.calls.push(['restore',p.uid]);f.removed=f.removed.filter(x=>x.uid!==p.uid);f.places.push({...p,archived:false,revision:p.revision+1});},
    openSearch:()=>{f.calls.push(['official-search']);return new Promise(resolve=>{f.returnSearch=resolve;});},
    createPlace:async candidate=>{const p={...candidate,uid:'created',revision:1};f.calls.push(['create',candidate]);f.places.push(p);return p;},
    updateMonitoring:async(p,patch,revision)=>{f.calls.push(['monitoring',patch,revision]);p.revision++;f.monitoring=patch;return serverLocation(p);},
    listJournal:async()=>f.delayJournal?new Promise(resolve=>{f.resolveJournal=resolve;}):[],
    focus:()=>f.calls.push(['map']),
    openGeoPoint:async()=>{
     const m=await import('/frontend/modules/monitored-areas/geopoint-window.js');
     const source=document.createElement('div');source.innerHTML='<strong>GeoPoint Information</strong><p>52°, 10°</p><p>Temperatur: keine freigegebenen Daten</p>';
     m.openGeoPointWindow(owner,{source,verifyContext:()=>true});
    }});
   document.getElementById('launcher').focus();f.open();f.owner.shadow.querySelector('.gr-ma-bplus-home [data-bplus-action=locations]')?.click();
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{f.clipboard=text;}}});
  });
  const manager=page.locator('#gr-ma-location-manager'),panel=manager.locator('.gr-ma-panel');
  await roundClose(panel.locator('.gr-ma-close img'));
  const listMode=async()=>{const tab=manager.getByRole('tab',{name:'Standorte',exact:true});if(await tab.isVisible())await tab.click();};
  const filter=panel.getByRole('searchbox');
  if(viewport.width<=1000&&viewport.height<=500){await panel.locator('.gr-ma-more>summary').click();await panel.getByRole('button',{name:'Alphabetfilter A–Z',exact:true}).click();}
  assert.equal(await panel.evaluate(el=>el.scrollHeight<=el.clientHeight+2),true,'core workspace is a bounded one-pager '+JSON.stringify(await panel.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight,children:[...el.children].map(n=>({name:n.className||n.tagName,height:n.getBoundingClientRect().height,scroll:n.scrollHeight,min:getComputedStyle(n).minHeight}))}))));
  await filter.fill('erg');assert.equal(await panel.locator('.gr-ma-row').count(),1);
  await filter.fill('');await panel.locator('.gr-ma-alphabet').getByRole('button',{name:'B',exact:true}).click();
  assert.equal(await panel.locator('.gr-ma-row').count(),2);
  await panel.locator('.gr-ma-alphabet').getByRole('button',{name:'A–Z',exact:true}).click();
  const checkbox=panel.locator('.gr-ma-row input').first();await checkbox.focus();await page.keyboard.press('Space');
  assert.equal(await checkbox.isChecked(),true);assert.equal(await checkbox.evaluate(el=>el.getRootNode().activeElement===el),true);
  await panel.getByRole('button',{name:'Auswahl aufheben',exact:true}).click();
  const rows=panel.locator('.gr-ma-row');await rows.filter({hasText:'Berlin'}).locator('.gr-ma-place-name').click();
  const rowCopy=manager.locator('.gr-ma-hero .gr-ma-coordinate-copy');
  const detail=manager.locator('.gr-ma-detail');await detail.waitFor();
  assert.equal(await detail.getAttribute('role'),'region');assert.equal(await manager.locator('[role=dialog]').count(),1);
  assert.equal(await detail.locator('.gr-ma-detail-x').isVisible(),false);
  await rowCopy.click();
  assert.equal(await page.evaluate(()=>f.clipboard),'52, 10');
  assert.match(await detail.locator('.gr-ma-coordinate-feedback').innerText(),/kopiert/);
  await page.evaluate(()=>{
   f.execCommand=document.execCommand.bind(document);
   navigator.clipboard.writeText=async()=>{throw Error('clipboard denied');};
   document.execCommand=()=>false;
  });
  await rowCopy.click();
  assert.match(await detail.locator('.gr-ma-coordinate-feedback').innerText(),/Kopieren nicht verfügbar/);
  await page.evaluate(()=>{
   document.execCommand=f.execCommand;
   document.addEventListener('copy',()=>{f.fallbackValue=document.activeElement?.shadowRoot?.activeElement?.value||document.activeElement?.value;},{once:true});
  });
  await rowCopy.click();
  assert.match(await detail.locator('.gr-ma-coordinate-feedback').innerText(),/kopiert/);
  assert.equal(await page.evaluate(()=>f.fallbackValue),'52, 10');
  // Both modes consume the same location and persist through the provided Vault port.
  assert.equal(await detail.locator('.gr-ma-detail-intro').count(),0,'no duplicate coordinates/status boxes');
  assert.match(await detail.locator('.gr-ma-hero .gr-ma-compact-status').innerText(),/Nicht geprüft/,'configuration is not operational proof');
  if(viewport.width>=1024){
   const geometry=await rows.filter({hasText:'Berlin'}).evaluate(row=>{const r=row.getBoundingClientRect(),a=row.querySelector('.gr-ma-actions').getBoundingClientRect();return {row:r.height,delta:Math.abs((a.top+a.bottom)/2-(r.top+r.bottom)/2)};});
   assert.ok(geometry.row<=60&&geometry.delta<3,'compact row, centered action surfaces '+JSON.stringify(geometry));
   assert.ok(await detail.locator('.gr-ma-hero').evaluate(n=>n.getBoundingClientRect().height>=144),'larger existing hero');
  }
  const frame=await panel.evaluate(n=>{const s=getComputedStyle(n,'::before');return {material:s.backgroundImage,padding:s.paddingTop,pointer:s.pointerEvents};});assert.match(frame.material,/#|rgb/);assert.equal(frame.padding,'1.6px');assert.equal(frame.pointer,'none');
  await detail.locator('.gr-ma-detail-view-toggle').click();assert.equal(await detail.getAttribute('data-ma-view'),'detailed');
  assert.equal(await page.evaluate(()=>f.view),'detailed');
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-detailed.png')});
  await detail.locator('.gr-ma-detail-view-toggle').click();
  if(viewport.width>=1024){const box=await detail.locator('.gr-ma-detail-details').evaluate(n=>({height:n.clientHeight,content:n.scrollHeight,items:[...n.children].map(c=>[c.className,c.getBoundingClientRect().height])}));assert.ok(box.height>0,'bounded scroll area remains available for larger B+ Hero: '+JSON.stringify(box));}
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-clean.png')});
  await detail.getByRole('button',{name:'Überwachung · Radien & Aufzeichnung',exact:true}).click();
  const topic=page.locator('.gr-ma-topic-overlay');await topic.locator('input[type=number]').first().waitFor();
  await headerRows(topic.locator('header'));
  const radius=topic.locator('input[type=number]').first(),alarm=topic.locator('input[type=number]').last();
  await radius.fill('');await topic.getByRole('button',{name:'Einstellungen speichern'}).click();
  assert.match(await topic.locator('.gr-ma-topic-message').innerText(),/Ungültiger Radius/);
  assert.equal(await page.evaluate(()=>f.calls.filter(c=>c[0]==='monitoring').length),0);
  await radius.fill('12.5');assert.equal(await alarm.inputValue(),'12.5');
  await topic.getByRole('button',{name:'Einstellungen speichern'}).click();
  await page.waitForFunction(()=>f.calls.some(c=>c[0]==='monitoring'));
  assert.equal(await page.evaluate(()=>f.calls.find(c=>c[0]==='monitoring')[1].record_radius_m),12500);
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-monitoring.png')});
  const dimensions=await topic.locator('.gr-ma-topic-panel').boundingBox();
  assert.ok(dimensions.x>=0&&dimensions.y>=0&&dimensions.x+dimensions.width<=viewport.width+1&&dimensions.y+dimensions.height<=viewport.height+1);
  await page.keyboard.press('Escape');assert.equal(await topic.count(),0);assert.equal(await detail.count(),1);
  // Async double taps, cancellation before response, late response and profile changes.
  await page.evaluate(()=>{f.delayJournal=true;});
  const journal=detail.getByRole('button',{name:'Blitzjournal · Ereignisse & Verlauf',exact:true});
  await journal.evaluate(el=>{el.click();el.click();});
  assert.equal(await topic.count(),1);assert.equal(await topic.locator('[aria-busy=true]').count(),1);
  await page.keyboard.press('Escape');await page.evaluate(()=>f.resolveJournal([]));
  await page.waitForTimeout(50);assert.equal(await topic.count(),0);
  await journal.click();await page.evaluate(()=>{f.owner._settingsVault.profile.id='profile-b';f.resolveJournal([]);});
  await topic.waitFor({state:'detached'});await page.evaluate(()=>{f.owner._settingsVault.profile.id='profile-a';f.delayJournal=false;});
  // GeoPoint stays above details, traps Tab, restores focus and preserves missing values.
  await detail.getByRole('button',{name:'Geo · Information',exact:true}).click();
  const geo=page.locator('#gr-ma-geopoint-window');await geo.waitFor();
  await roundClose(geo.locator('.close-premium img'));
  assert.match(await geo.innerText(),/keine freigegebenen Daten/);
  await page.keyboard.press('Tab');assert.equal(await geo.locator('.close-premium').evaluate(el=>el.getRootNode().activeElement===el),true);
  await page.keyboard.press('Escape');assert.equal(await detail.getByRole('button',{name:'Geo · Information',exact:true}).evaluate(el=>el.getRootNode().activeElement===el),true);
  // Rename failure leaves name and dialog intact, retries only after explicit submit.
  await detail.getByRole('button',{name:'Standort · Koordinaten & Hauptkarte',exact:true}).click();
  await topic.getByRole('button',{name:'Umbenennen',exact:true}).click();
  const rename=manager.locator('.gr-ma-rename-panel');await rename.waitFor();assert.equal(await topic.count(),0,'rename replaces the location function');
  await headerRows(rename.locator('header'));
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-rename.png')});
  const name=rename.locator('input');assert.equal(await name.inputValue(),'Berlin');
  await name.fill('Berlin Zentrum');await page.evaluate(()=>{f.renameFails=true;});await name.press('Enter');
  await page.waitForFunction(()=>f.calls.some(c=>c[0]==='rename'));
  assert.equal(await rename.count(),1);assert.equal(await name.inputValue(),'Berlin Zentrum');
  await page.waitForFunction(()=>!document.getElementById('host').shadowRoot.querySelector('.gr-ma-rename-panel input').disabled);
  assert.match(await rename.innerText(),/Aktion nicht abgeschlossen/);
  await page.evaluate(()=>{f.renameFails=false;});await name.press('Enter');await rename.waitFor({state:'detached'});
  assert.match(await detail.innerText(),/Berlin Zentrum/);
  assert.match(await detail.innerText(),/Berlin Zentrum/);
  // Real previous-view return preserves overview query.
  await panel.getByRole('button',{name:'Sichtfenster',exact:true}).click();
  const overview=page.locator('#gr-ma-location-overview');await overview.getByRole('searchbox').fill('Bergen');
  await roundClose(overview.locator('.close-premium img'));
  assert.ok(await overview.locator('.ma-atlas-land path').count()>=170);
  assert.equal(await overview.locator('.actions').evaluate(n=>n.getBoundingClientRect().bottom<=n.closest('.panel').querySelector('.foot').getBoundingClientRect().top),true,'map actions stay above the footer at every viewport');
  const initialBox=await overview.locator('svg').getAttribute('viewBox');await overview.getByRole('button',{name:'＋',exact:true}).click();assert.notEqual(await overview.locator('svg').getAttribute('viewBox'),initialBox);
  await overview.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await overview.count(),0);assert.match(await detail.innerText(),/Bergen/);
  await detail.getByRole('button',{name:'Standort · Koordinaten & Hauptkarte',exact:true}).click();
  await topic.getByRole('button',{name:'Umbenennen',exact:true}).click();
  await rename.locator('input').fill('Bergen Hafen');await rename.locator('input').press('Enter');await rename.waitFor({state:'detached'});
  assert.match(await detail.innerText(),/Bergen Hafen/);
  // Archive/restore only after the existing explicit confirmation and HA ACK.
  page.on('dialog',dialog=>dialog.accept());
  await panel.getByRole('button',{name:'Standort hinzufügen',exact:true}).click();
  await page.waitForFunction(()=>f.calls.some(c=>c[0]==='official-search'));
  assert.equal(await manager.isVisible(),false);
  await page.evaluate(()=>{f.places.push({uid:'created',name:'Nullinsel',latitude:0,longitude:0,revision:1});f.returnSearch();});
  await manager.waitFor();await listMode();assert.equal(await filter.inputValue(),'Nullinsel');await filter.fill('');
  await rows.filter({hasText:'Bergen'}).locator('.gr-ma-row-menu').click();await page.locator('.gr-ma-bplus-actions [data-action=remove]').click();
  await page.waitForFunction(()=>f.removed.length===1);
  await listMode();await panel.locator('.gr-ma-accordion').last().locator(':scope > summary').click();
  await rows.filter({hasText:'Bergen'}).locator('.gr-ma-place-name').click();
  assert.match(await detail.locator('.gr-ma-hero .gr-ma-compact-status').innerText(),/Entfernt/,'profile removal status comes from the model');
  await listMode();
  await rows.filter({hasText:'Bergen'}).locator('input[type=checkbox]').check();await panel.getByRole('button',{name:'Ausgewählte wiederherstellen',exact:true}).click();
  await page.waitForFunction(()=>f.removed.length===0);
  await page.evaluate(()=>{
   f.places=Array.from({length:180},(_,i)=>({uid:'bulk-'+i,name:i===0?'Sehr langer Standortname '.repeat(8):'Standort '+i,latitude:50,longitude:10,revision:1}));
   f.open();f.owner.shadow.querySelector('.gr-ma-bplus-home [data-bplus-action=locations]')?.click();
  });
  assert.equal(await panel.locator('.gr-ma-row').count(),180);
  // Also exercise the real shared asset context and both source-window headers.
  await page.evaluate(async()=>{
   const base=await import('/frontend/modules/core/base-context.js');
   f.sharedClose=base.createBaseContext(new URL('/frontend/gewitterradar.js',location.href).href).ABOUT_CLOSE_IMAGE;
   const sharedImage=new Image();sharedImage.src=f.sharedClose;await sharedImage.decode();
   f.sharedCloseWidth=sharedImage.naturalWidth;
   const source=await import('/frontend/modules/weather/consumer-client.js');
   class SourceFixture{}source.installWeatherRouter(SourceFixture,{});
   f.openSource=type=>SourceFixture.prototype._weatherEngineOpenSourceDialog.call(f.owner,type);
  });
  assert.equal(await page.evaluate(()=>f.sharedCloseWidth),1254);
  await page.evaluate(()=>{
   const storage=new Map();f.owner._settingsVault.getItem=k=>storage.get(k);f.owner._settingsVault.setItem=(k,v)=>storage.set(k,v);
   f.owner._hass={user:{id:'alice',is_admin:true},connection:{connected:true},states:{
    'device_tracker.home':{state:'home',attributes:{friendly_name:'Zuhause'}},
    'device_tracker.phone':{state:'home',attributes:{friendly_name:'Telefon'}}}};
   f.owner._blitzortungSourceSnapshot=()=>({installed:true,entries:[{entryId:'source-a',loaded:true,locationEntityAvailable:true,name:'Zuhause',configType:'entity',locationEntity:'device_tracker.home',sensors:[]},{entryId:'source-b',name:'Garten',configType:'coordinates',coordinates:{latitude:0,longitude:0},sensors:[]}],trackerCandidates:['device_tracker.home','device_tracker.phone'],selectedSourceEntryId:'source-a',trackerCatalog:{candidates:[
    {entityId:'device_tracker.home',name:'Zuhause',label:'Zuhause · Blitzortung',category:'blitzortung',available:true,selectable:true},
    {entityId:'device_tracker.phone',name:'Telefon',label:'Telefon · Mobilgerät',category:'devices',available:true,selectable:true}
   ]}});
  });
  for(const type of ['blitzortung','weatherRouter']){
   await page.evaluate(type=>f.openSource(type),type);
   const source=page.locator('#gr-weather-source-popup');await source.waitFor();
   await roundClose(source.locator('.close img'));
   if(type==='blitzortung'){
    const picker=source.locator('select').nth(1);
    assert.equal(await picker.locator('option').count(),2);
    const filter=source.getByRole('button',{name:'Tracker-Filter öffnen'});if(viewport.width<800)await filter.tap();else await filter.click();
    const modal=page.getByRole('dialog',{name:'Tracker-Filter',exact:true});await modal.waitFor();
    assert.equal(await modal.getByRole('checkbox').first().isChecked(),true);
    assert.equal(await modal.evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(n.getRootNode().elementFromPoint(r.x+r.width/2,r.y+20));}),true,'filter is hit-testable above parent');
    const titleBox=await modal.locator('header strong').boundingBox(),backBox=await modal.getByRole('button',{name:'Zurück',exact:true}).boundingBox();assert.ok(backBox.y>=titleBox.y+titleBox.height);
    await roundClose(modal.locator('.gr-ma-topic-close img'));
    await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-tracker-filter.png')});
    assert.equal(await modal.getByRole('checkbox').nth(2).isChecked(),false);
    await modal.getByRole('checkbox').nth(2).check();
    await modal.getByRole('button',{name:'Filterauswahl übernehmen'}).click();
    await modal.waitFor({state:'detached'});assert.equal(await filter.evaluate(e=>e.getRootNode().activeElement===e),true);
    assert.equal(await picker.locator('option').count(),3);
    await picker.selectOption('device_tracker.phone');
    await filter.click();assert.equal(await modal.getByRole('checkbox').nth(2).isChecked(),true);await modal.getByRole('button',{name:'Standard wiederherstellen'}).click();
    await modal.getByRole('button',{name:'Filterauswahl übernehmen'}).click();
    assert.equal(await picker.inputValue(),'device_tracker.phone');
    assert.match(await picker.locator('option:checked').innerText(),/ausgewählt \(ausgefiltert\)/);
    await filter.click();await page.keyboard.press('Escape');await modal.waitFor({state:'detached'});
    assert.equal(await source.isVisible(),true);
    await filter.click();await modal.getByRole('button',{name:'Zurück',exact:true}).click();await modal.waitFor({state:'detached'});
    await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-tracker-filter-return.png')});
   }
   const title=await source.locator('.head strong').boundingBox(),back=await source.locator('.gr-source-back').boundingBox();
   assert.ok(back.y>=title.y+title.height-1,'Source Back must be below title');
   await page.keyboard.press('Tab');await source.locator('.close').focus();
   await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-'+type+'.png')});
   await page.keyboard.press('Escape');await source.waitFor({state:'detached'});
  }

  await page.evaluate(async()=>{
   const {openProfileCopy}=await import('/frontend/modules/monitored-areas/profile-copy.js');
   f.copyCalls=[];
   await openProfileCopy(f.owner,{anchor:f.owner.shadow.querySelector('.gr-ma-close'),valid:()=>true,
    listShareTargets:async id=>id?[{id:id==='alice'?'profile-a':'profile-b',name:'Familie'}]:[{id:'alice',name:'Chris'},{id:'bob',name:'Alex'}],
    listProfileAccess:async()=>({places:[{uid:'11111111-1111-4111-8111-111111111111',linked_to_profile:true}],cutover_verified:true}),
    copyProfile:async(data,commit)=>{f.copyCalls.push({data,commit});const id='11111111-1111-4111-8111-111111111111';return commit?{added:1,removed:data.mode==='replace'?1:0,mode:data.mode,target_location_ids:[id]}:{nonce:'33333333-3333-4333-8333-333333333333',add:[{name:'Zuhause',location_id:id,latitude:50,longitude:10}],remove:data.mode==='replace'?[{name:'Garten',location_id:'22222222-2222-4222-8222-222222222222',latitude:51,longitude:11}]:[],blocked:[],mode:data.mode,expires_in_seconds:120,expected_target_ids:[id]};}
   });
  });
  const copy=page.getByRole('dialog',{name:'Berechtigungen kopieren',exact:true});
  assert.equal(await copy.locator('select').count(),2);
  await copy.locator('select').last().selectOption('0');assert.equal(await copy.getByRole('button',{name:'Auswirkungen prüfen'}).isDisabled(),true);
  await copy.locator('select').last().selectOption('1');
  assert.match(await copy.locator('select').first().innerText(),/Familie \(Chris\)/);
  await copy.getByRole('button',{name:'Auswirkungen prüfen'}).click();
  await copy.getByRole('button',{name:'Berechtigungen ergänzen',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace')?.dataset.phase==='success');
  assert.equal(await page.evaluate(()=>f.copyCalls.at(-1).data.mode),'append');
  await copy.getByRole('checkbox').first().check();
  await copy.getByRole('button',{name:'Auswirkungen prüfen'}).click();
  assert.equal(await copy.getByRole('button',{name:'Berechtigungen ersetzen',exact:true}).isDisabled(),true);
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-profile-copy-preview.png')});
  await copy.getByRole('checkbox').last().check();
  await copy.getByRole('button',{name:'Berechtigungen ersetzen',exact:true}).click();
  await page.waitForFunction(()=>f.copyCalls.some(c=>c.commit&&c.data.mode==='replace'&&c.data.explicit_final));
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-profile-copy.png')});
  await page.keyboard.press('Escape');await copy.waitFor({state:'detached'});

  await page.evaluate(async()=>{
   const module=await import('/frontend/modules/monitored-areas/profile-sharing.js');
   f.profileRows=[{uid:'11111111-1111-4111-8111-111111111111',name:'Zuhause',latitude:50,longitude:10,revision:1},{uid:'22222222-2222-4222-8222-222222222222',name:'Garten',latitude:51,longitude:11,revision:1}];
   f.grants=new Map([['profile-a',new Set([f.profileRows[0].uid])],['profile-b',new Set()]]);f.profileCalls=[];
   module.openProfileSharing(f.owner,{mode:'db_active',places:f.profileRows,admin:true,verifyContext:()=>true,makeRequestId:()=>crypto.randomUUID(),
    listShareTargets:async id=>id?[{id:id==='alice'?'profile-a':'profile-b',name:id==='alice'?'Privat':'Familie'}]:[{id:'alice',name:'Chris'},{id:'bob',name:'Alex'}],
    listProfileAccess:async(user,profile)=>({places:f.profileRows.map(p=>({...p,linked_to_profile:f.grants.get(profile).has(p.uid),can_grant:true})),cutover_verified:true,next_cursor:null}),
    listAdminPlaces:async()=>({places:[],cutover_verified:true,next_cursor:null}),
    adminGrant:async(id,user,profile,revision)=>{f.profileCalls.push({id,user,profile,revision});if(f.delayGrant)await new Promise(resolve=>f.resolveGrant=resolve);f.grants.get(profile).add(id);},
    copyProfile:async(data,commit)=>{f.profileCalls.push({copy:data,commit});const id=f.profileRows[0].uid,expected=[...new Set([...f.grants.get(data.target_profile_id),id])];if(commit){f.grants.get(data.target_profile_id).add(id);return {added:1,removed:0,mode:data.mode,target_location_ids:expected};}return {nonce:'33333333-3333-4333-8333-333333333333',add:[{name:'Zuhause',location_id:id,latitude:50,longitude:10}],remove:[],blocked:[],mode:data.mode,expires_in_seconds:120,expected_target_ids:expected};},refresh:async()=>{}
   });
  });
  const profiles=page.getByRole('dialog',{name:'Profile & Freigaben',exact:true});await profiles.waitFor();
  const subject=profiles.getByRole('combobox',{name:'GR-Profil auswählen',exact:true});await subject.selectOption('1');
  await profiles.locator('.gr-ma022-place input').first().check();
  await profiles.getByRole('button',{name:'Standortfreigaben übernehmen',exact:true}).click();
  await page.getByRole('dialog',{name:'Standortfreigaben bestätigen',exact:true}).waitFor();
  await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog',{name:'Standortfreigaben bestätigen',exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>f.profileCalls.length),0,'cancelled confirmation writes nothing');
  await profiles.getByRole('button',{name:'Standortfreigaben übernehmen',exact:true}).click();
  const confirmation=page.getByRole('dialog',{name:'Standortfreigaben bestätigen',exact:true});await confirmation.waitFor();
  await page.evaluate(()=>{f.delayGrant=true;});
  await confirmation.getByRole('button',{name:'Freigaben ergänzen',exact:true}).click();
  await page.waitForFunction(()=>typeof f.resolveGrant==='function');
  assert.equal(await profiles.getByRole('button',{name:'Zurück',exact:true}).isDisabled(),true,'Back respects the existing pending-write lock');
  await page.evaluate(()=>{f.delayGrant=false;f.resolveGrant();});
  await page.waitForFunction(()=>f.profileCalls.some(c=>c.profile==='profile-b'));
  await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma022-place input').disabled);
  await profiles.getByRole('button',{name:'Berechtigungen kopieren',exact:true}).click();
  const inline=profiles.locator('.gr-ma039-body');await inline.getByRole('combobox').first().waitFor();
  assert.equal(await profiles.locator('[role=dialog]').count(),0,'copy stays in the same Level-1 surface');
  await profiles.getByRole('button',{name:'Auswirkungen prüfen',exact:true}).click();
  await profiles.getByRole('button',{name:'Berechtigungen ergänzen',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace')?.dataset.phase==='success').catch(async error=>{console.error(await profiles.locator('.gr-ma043-copy-workspace').innerText(),await page.evaluate(()=>({rows:f.profileRows,grants:[...f.grants].map(([k,v])=>[k,[...v]]),calls:f.profileCalls})));throw error;});
  await profiles.getByRole('button',{name:'Freigaben',exact:true}).click();assert.equal(await subject.inputValue(),'1');
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-profile-workspace.png')});
  const profilePickerShell=subject.locator('..');assert.equal(await profilePickerShell.locator('.release-history-future-chevron').count(),1);
  await profiles.getByRole('button',{name:'Zurück',exact:true}).click();await profiles.waitFor({state:'detached'});
  assert.equal(await manager.isVisible(),true,'profile Chevron returns straight to Level 0');
  await filter.fill('gibt es nicht');assert.equal(await panel.locator('.gr-ma-row').count(),0);
  assert.match(await panel.innerText(),/Keine passenden Standorte/);
  await filter.fill('179');assert.equal(await panel.locator('.gr-ma-row').count(),1);
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-manager.png')});

  await page.evaluate(()=>{f.places=[{uid:'east',name:'Datumsgrenze Ost',latitude:0,longitude:179,revision:1},{uid:'west',name:'Datumsgrenze West',latitude:0,longitude:-179,revision:1}];f.open();f.owner.shadow.querySelector('.gr-ma-bplus-home [data-bplus-action=locations]')?.click();});
  await panel.getByRole('button',{name:'Sichtfenster',exact:true}).click();
  const atlas=page.locator('#gr-ma-location-overview');await atlas.getByRole('searchbox').fill('');await atlas.getByRole('button',{name:'Welt',exact:true}).click();await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-world-base.png')});await atlas.getByRole('button',{name:'Auf Standorte einpassen',exact:true}).click();
  const camera=(await atlas.locator('svg').getAttribute('viewBox')).split(' ').map(Number);assert.ok(camera[2]<200&&camera[0]>850,'dateline fit uses the short arc');
  const westHit=atlas.locator('circle.ma-atlas-hit[data-location-id=west]');
  if(await westHit.count())await westHit.click();else{await atlas.locator('circle[data-group-id]').first().click();await atlas.locator('.ma-atlas-group button[data-location-id=west]').click();}
  assert.match(await atlas.locator('.details').innerText(),/Datumsgrenze West/);
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-world-atlas.png')});
  await atlas.getByRole('button',{name:'Zurück',exact:true}).click();assert.match(await detail.innerText(),/Datumsgrenze West/);
  await panel.getByRole('button',{name:'Sichtfenster',exact:true}).click();
  assert.equal(await atlas.locator('svg').getAttribute('viewBox'),camera.join(' '),'camera survives close/reopen');
  assert.match(await atlas.locator('.details').innerText(),/Datumsgrenze West/);
  await atlas.getByRole('button',{name:'Geo · Information',exact:true}).click();
  assert.equal(await atlas.count(),0,'related function replaces the one Level-1 window');
  await page.locator('#gr-ma-geopoint-window').getByRole('button',{name:'Schließen',exact:true}).click();
  await panel.locator('.gr-ma-close').click();
  assert.equal(await page.locator('#launcher').evaluate(el=>document.activeElement===el),true);

  await page.evaluate(async()=>{
   const m=await import('/frontend/modules/monitored-areas/blitzortung-setup.js');
   f.owner._hass.config={latitude:50,longitude:10};
   f.owner._v407SavedPlaces=[{name:'Garten',latitude:51,longitude:11}];
   f.owner._hass.callWS=async()=>({installed:true});
   f.owner._refreshBlitzortungSources=async()=>{};
   await m.setupTick(f.owner);
  });
  const setup=page.getByRole('dialog',{name:'Blitzortung.org einrichten',exact:true});
  await setup.waitFor();await setup.getByRole('button',{name:'Jetzt einrichten',exact:true}).click();
  assert.equal(await setup.getByLabel('Name',{exact:true}).inputValue(),'GewitterRadar');
  assert.equal(await setup.getByLabel('Lightning Detection Radius (km) – GR-Wunschwert').inputValue(),'1000');
  assert.equal(await setup.getByLabel('Time Window (Minuten)').inputValue(),'120');
  assert.equal(await setup.getByLabel('Maximum Number of Lightnings').inputValue(),'100');
  await setup.locator('select').selectOption('0');assert.equal(await setup.getByLabel('Breitengrad',{exact:true}).inputValue(),'51');
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-blitzortung-setup.png')});
  await setup.getByRole('button',{name:'Schließen',exact:true}).click();
  await page.evaluate(async()=>{f.owner.__boSetupAttempt=0;const m=await import('/frontend/modules/monitored-areas/blitzortung-setup.js');await m.setupTick(f.owner);});
  assert.equal(await setup.count(),0,'setup reminder only once per session');
  assert.deepEqual(errors,[]);
  evidence.push({viewport,status:'PASS',pageErrors:errors});await context.close();
 }
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(evidence,null,2));
 console.log('PASS MA-036..042 Chromium two-level workspace: '+evidence.length+' viewports; circular close initial/focus/hover/pointer-down/pressed; tracker filters, persistence, touch simulation, profile copy preview/confirmation; stacked headers, both sources and location workflows; mocked HA/Vault');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
