// Actual Chromium UI, synthetic HA/Vault acknowledgements, no production data.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'.task41438','browser');fs.mkdirSync(output,{recursive:true});
const roundClose=async locator=>{
 await locator.evaluate(img=>img.decode());
 assert.equal(await locator.evaluate(img=>img.naturalWidth),1254,'original round hi-res image');
 assert.match(await locator.getAttribute('src'),/gewitterradar-close-round-gold-hires\.png$/);
 const button=locator.locator('..'),page=locator.page();
 const previous=await button.evaluateHandle(b=>b.getRootNode().activeElement);
 const check=async state=>{
  const style=await button.evaluate(b=>{
   const s=getComputedStyle(b);return {border:s.borderTopWidth,outline:s.outlineStyle,
    shadow:s.boxShadow,background:s.backgroundColor,image:s.backgroundImage};
  });
  assert.deepEqual(style,{border:'0px',outline:'none',shadow:'none',background:'rgba(0, 0, 0, 0)',image:'none'},'frameless close: '+state);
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
 browser=await chromium.launch({headless:true});
 const evidence=[];
 for(const viewport of [{width:1440,height:1000},{width:1024,height:768},{width:390,height:844},{width:740,height:360}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'}),page=await context.newPage();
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
    createPlace:async candidate=>{const p={...candidate,uid:'created',revision:1};f.calls.push(['create',candidate]);f.places.push(p);return p;},
    updateMonitoring:async(p,patch,revision)=>{f.calls.push(['monitoring',patch,revision]);p.revision++;f.monitoring=patch;return serverLocation(p);},
    listJournal:async()=>f.delayJournal?new Promise(resolve=>{f.resolveJournal=resolve;}):[],
    focus:()=>f.calls.push(['map']),
    openGeoPoint:async()=>{
     const m=await import('/frontend/modules/monitored-areas/geopoint-window.js');
     const source=document.createElement('div');source.innerHTML='<strong>GeoPoint Inspector</strong><p>52°, 10°</p><p>Temperatur: keine freigegebenen Daten</p>';
     m.openGeoPointWindow(owner,{source,verifyContext:()=>true});
    }});
   document.getElementById('launcher').focus();f.open();
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{f.clipboard=text;}}});
  });
  const manager=page.locator('#gr-ma-location-manager'),panel=manager.locator('.gr-ma-panel');
  await roundClose(panel.locator('.gr-ma-close img'));
  const filter=panel.getByRole('searchbox');
  await filter.fill('erg');assert.equal(await panel.locator('.gr-ma-row').count(),1);
  await filter.fill('');await panel.locator('.gr-ma-alphabet').getByRole('button',{name:'B',exact:true}).click();
  assert.equal(await panel.locator('.gr-ma-row').count(),2);
  await panel.locator('.gr-ma-alphabet').getByRole('button',{name:'A–Z',exact:true}).click();
  const checkbox=panel.locator('.gr-ma-row input').first();await checkbox.focus();await page.keyboard.press('Space');
  assert.equal(await checkbox.isChecked(),true);assert.equal(await checkbox.evaluate(el=>el.getRootNode().activeElement===el),true);
  await panel.getByRole('button',{name:'Auswahl aufheben',exact:true}).click();
  const rows=panel.locator('.gr-ma-row');await rows.filter({hasText:'Berlin'}).getByRole('button',{name:'Details',exact:true}).click();
  const detail=manager.locator('.gr-ma-detail');await detail.waitFor();
  await roundClose(detail.locator('.gr-ma-detail-x img'));
  await detail.getByRole('button',{name:'Koordinaten kopieren',exact:true}).click();
  assert.equal(await page.evaluate(()=>f.clipboard),'52.000000, 10.000000');
  assert.match(await detail.locator('.gr-ma-coordinate-feedback').innerText(),/kopiert/);
  await page.evaluate(()=>{
   f.execCommand=document.execCommand.bind(document);
   navigator.clipboard.writeText=async()=>{throw Error('clipboard denied');};
   document.execCommand=()=>false;
  });
  await detail.getByRole('button',{name:'Koordinaten kopieren',exact:true}).click();
  assert.equal(await detail.locator('.gr-ma-coordinate-feedback').getAttribute('data-error'),'true');
  await page.evaluate(()=>{
   document.execCommand=f.execCommand;
   document.addEventListener('copy',()=>{f.fallbackValue=document.activeElement?.shadowRoot?.activeElement?.value||document.activeElement?.value;},{once:true});
  });
  await detail.getByRole('button',{name:'Koordinaten kopieren',exact:true}).click();
  assert.match(await detail.locator('.gr-ma-coordinate-feedback').innerText(),/kopiert/);
  assert.equal(await page.evaluate(()=>f.fallbackValue),'52.000000, 10.000000');
  // Both modes consume the same location and persist through the provided Vault port.
  await detail.locator('.gr-ma-detail-view-toggle').click();assert.equal(await detail.getAttribute('data-ma-view'),'detailed');
  assert.equal(await page.evaluate(()=>f.view),'detailed');
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-detailed.png')});
  await detail.locator('.gr-ma-detail-view-toggle').click();
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-clean.png')});
  await detail.getByRole('button',{name:'Überwachung · Radien & Aufzeichnung',exact:true}).click();
  const topic=manager.locator('.gr-ma-topic-overlay');await topic.locator('input[type=number]').first().waitFor();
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
  await detail.getByRole('button',{name:'GeoPoint',exact:true}).click();
  const geo=page.locator('#gr-ma-geopoint-window');await geo.waitFor();
  await roundClose(geo.locator('.close-premium img'));
  assert.match(await geo.innerText(),/keine freigegebenen Daten/);
  await page.keyboard.press('Tab');assert.equal(await geo.locator('.close-premium').evaluate(el=>el.getRootNode().activeElement===el),true);
  await page.keyboard.press('Escape');assert.equal(await detail.getByRole('button',{name:'GeoPoint',exact:true}).evaluate(el=>el.getRootNode().activeElement===el),true);
  // Rename failure leaves name and dialog intact, retries only after explicit submit.
  await detail.getByRole('button',{name:'Standort · Koordinaten & Hauptkarte',exact:true}).click();
  await topic.getByRole('button',{name:'Umbenennen',exact:true}).click();
  const rename=manager.locator('.gr-ma-rename-panel');await rename.waitFor();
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
  await detail.getByRole('button',{name:'Zurück',exact:true}).click();
  // Real previous-view return preserves overview query.
  await panel.getByRole('button',{name:'Sichtfenster',exact:true}).click();
  const overview=page.locator('#gr-ma-location-overview');await overview.getByRole('searchbox').fill('Bergen');
  await roundClose(overview.locator('.close-premium img'));
  await overview.getByRole('button',{name:'Details',exact:true}).click();await detail.waitFor();
  assert.equal(await overview.isVisible(),false);
  await detail.getByRole('button',{name:'Standort · Koordinaten & Hauptkarte',exact:true}).click();
  await topic.getByRole('button',{name:'Umbenennen',exact:true}).click();
  await rename.locator('input').fill('Bergen Hafen');await rename.locator('input').press('Enter');await rename.waitFor({state:'detached'});
  await detail.getByRole('button',{name:'Zurück',exact:true}).click();
  assert.equal(await overview.isVisible(),true);assert.equal(await overview.getByRole('searchbox').inputValue(),'Bergen');
  assert.match(await overview.innerText(),/Bergen Hafen/);
  await overview.getByRole('button',{name:'Zurück',exact:true}).click();
  // Archive/restore only after the existing explicit confirmation and HA ACK.
  page.on('dialog',dialog=>dialog.accept());
  await panel.getByRole('button',{name:'Neuer Standort',exact:true}).click();
  const creator=page.locator('#gr-ma-location-create');await creator.waitFor();
  await roundClose(creator.locator('.close-premium img'));
  await creator.getByLabel('Standortname',{exact:true}).fill('Nullinsel');
  await creator.getByLabel('Breitengrad, Längengrad',{exact:true}).fill('0, 0');
  await creator.getByRole('button',{name:'Vorschau prüfen',exact:true}).click();
  await creator.getByRole('button',{name:'Standort speichern',exact:true}).click();await creator.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>f.places.find(p=>p.name==='Nullinsel').latitude),0);
  await rows.filter({hasText:'Bergen'}).getByRole('button',{name:'Archivieren',exact:true}).click();
  await page.waitForFunction(()=>f.removed.length===1);
  await panel.locator('details').last().locator('summary').click();
  await panel.getByRole('button',{name:'Wiederherstellen',exact:true}).click();
  await page.waitForFunction(()=>f.removed.length===0);
  await page.evaluate(()=>{
   f.places=Array.from({length:180},(_,i)=>({uid:'bulk-'+i,name:i===0?'Sehr langer Standortname '.repeat(8):'Standort '+i,latitude:50,longitude:10,revision:1}));
   f.open();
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
  for(const type of ['blitzortung','weatherRouter']){
   await page.evaluate(type=>f.openSource(type),type);
   const source=page.locator('#gr-weather-source-popup');await source.waitFor();
   await roundClose(source.locator('.close img'));
   const title=await source.locator('.head strong').boundingBox(),back=await source.locator('.gr-source-back').boundingBox();
   assert.ok(back.y>=title.y+title.height-1,'Source Back must be below title');
   await page.keyboard.press('Tab');await source.locator('.close').focus();
   await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-'+type+'.png')});
   await page.keyboard.press('Escape');await source.waitFor({state:'detached'});
  }
  await filter.fill('gibt es nicht');assert.equal(await panel.locator('.gr-ma-row').count(),0);
  assert.match(await panel.innerText(),/Keine passenden Standorte/);
  await filter.fill('179');assert.equal(await panel.locator('.gr-ma-row').count(),1);
  await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-manager.png')});
  await panel.locator('.gr-ma-close').click();
  assert.equal(await page.locator('#launcher').evaluate(el=>document.activeElement===el),true);
  assert.deepEqual(errors,[]);
  evidence.push({viewport,status:'PASS',pageErrors:errors});await context.close();
 }
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(evidence,null,2));
 console.log('PASS MA-036/037/038 Chromium: four viewports; frameless initial/focus/hover/pointer-down/pressed close controls; stacked headers, both sources and location workflows; mocked HA/Vault');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
