// Real frontend -> domain API -> disk Vault/SQLite -> re-read. HA transport is synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawn}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),output=path.join(root,'.task41443','browser');fs.mkdirSync(output,{recursive:true});
(async()=>{
 let browser,server,seq=0,buffer='',stderr='';const pending=new Map();let readyResolve,readyReject;
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 const backend=spawn(process.env.PYTHON||'python',['-u','tests/fixtures/ma043_backend_bridge.py'],{cwd:root,stdio:['pipe','pipe','pipe']});
 backend.stderr.on('data',data=>{stderr+=data;});backend.on('exit',code=>{if(code)readyReject(Error(stderr||'Backend exited '+code));for(const p of pending.values())p.reject(Error(stderr||'Backend exited'));});
 backend.stdout.on('data',data=>{buffer+=data;let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line.trim())continue;const message=JSON.parse(line);if(message.ready)readyResolve(message);else{const p=pending.get(message.id);pending.delete(message.id);if(message.error)p?.reject(Object.assign(Error(message.error.code),message.error));else p?.resolve(message.result);}}});
 const rpc=message=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});backend.stdin.write(JSON.stringify({...message,id})+'\n');});
 try{
 const fixture=await ready;
 server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://local');
  if(url.pathname==='/rpc'){
   let body='';for await(const chunk of req)body+=chunk;
   try{const result=await rpc(JSON.parse(body));res.setHeader('content-type','application/json');res.end(JSON.stringify({result}));}catch(e){res.setHeader('content-type','application/json');res.end(JSON.stringify({error:{code:e.code||e.message}}));}return;
  }
  if(url.pathname==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><html lang="de"><body style="margin:0;background:#07121c;color:white"><div id="host"></div></body></html>');return;}
  const target=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||fs.statSync(target).isDirectory()){res.writeHead(404);res.end();return;}
  res.setHeader('content-type',target.endsWith('.js')?'text/javascript':target.endsWith('.png')?'image/png':'application/octet-stream');res.end(fs.readFileSync(target));
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);
 await page.evaluate(async fixture=>{
  const vault=await import('/frontend/modules/core/settings-vault.js');const setupModule=await import('/frontend/modules/ui/settings-vault-setup.js');const translations=(await import('/frontend/modules/ui/presentation-locales.js')).PRESENTATION_LOCALES.Deutsch;
  const host=document.getElementById('host');host.shadow=host.attachShadow({mode:'open'});host._languageValue=()=> 'Deutsch';host._t=key=>translations[key]||key;
  window.f={fixture,calls:[],host};
  f.rpc=async msg=>{const response=await fetch('/rpc',{method:'POST',body:JSON.stringify(msg)});const body=await response.json();if(body.error)throw Object.assign(Error(body.error.code),body.error);return body.result;};
  f.hass=host._hass={user:{id:'chris',name:'Chris',is_admin:true},callWS:async message=>{
   f.calls.push(structuredClone(message));if(f.offlineGet&&message.type.endsWith('/get')){f.offlineGet=false;throw Object.assign(Error('disconnected'),{code:'disconnected'});}
   const settings=message.type.startsWith('gewitterradar/settings/'),op=message.type.split('/').at(-1);
   const result=await f.rpc({method:settings?'vault':f.reader?'reader':'ma',op,request:message.request});
   if(op==='profile_copy_preview'){f.lastPreview=structuredClone(result);if(f.clientExpiry)result.expires_in_seconds=f.clientExpiry;}
   if(op==='profile_copy_commit'&&f.loseCommit){f.loseCommit=false;throw Object.assign(Error('disconnected'),{code:'disconnected'});}
   if(op==='profile_access_list'&&f.holdRead){f.holdRead=false;await new Promise(resolve=>f.releaseRead=resolve);}return result;
  }};
  localStorage.clear();sessionStorage.clear();
  f.client=host._settingsVault=new vault.SettingsVaultClient(f.hass,'android-cleared');f.client.paused=true;await f.client.start();
  f.setup=setupModule.mountVaultSetup({_t:host._t,append:n=>document.body.append(n)},f.client,{retry:()=>f.client.start({retry:true}),boot:()=>{f.booted=true;f.setup.remove();},safeError:e=>e.code,fileDownload:()=>{}});f.setup.present();
  Object.defineProperty(crypto,'randomUUID',{configurable:true,value:undefined});
 },fixture);
 await page.locator('[data-action=existing]').click();await page.locator('.gr-vault-setup select').selectOption(fixture.source);
 await page.evaluate(()=>{f.offlineGet=true;});await page.locator('[data-action=use]').click();assert.match(await page.locator('.gr-vault-setup [role=alert]').innerText(),/disconnected/);
 await page.evaluate(()=>{const b=document.querySelector('[data-action=use]');b.click();b.click();});await page.waitForFunction(()=>f.booted);
 assert.equal(await page.evaluate(()=>f.client.profileId),fixture.source);assert.equal(await page.evaluate(()=>f.client.getItem('gewitterradar:tracker-filter:v1')),'["blitzortung","persons"]');
 const reloaded=await rpc({method:'restart_vault'});assert.deepEqual(reloaded.profile.settings['gewitterradar:tracker-filter:v1'],['blitzortung','persons']);
 assert.equal((await rpc({method:'audit'})).vaultFilesUnchanged,true);
 await page.evaluate(async()=>{
  f.port=(await import('/frontend/modules/monitored-areas/location-port.js')).createLocationPort({hass:f.hass,profileId:f.client.profileId});
  const sharing=await import('/frontend/modules/monitored-areas/profile-sharing.js');
  sharing.openProfileSharing(f.host,{mode:'db_active',admin:true,verifyContext:()=>true,places:[],
   listShareTargets:user=>f.rpc({method:'directory',user}),listProfileAccess:(...args)=>f.port.listProfileAccess(...args),copyProfile:(...args)=>f.port.copyProfile(...args),refresh:async()=>{if(f.failRefresh)throw Error('parent_refresh_failed');return {mode:'db_active',places:[],removed:[]};}
  });
 });
 const profiles=page.getByRole('dialog',{name:'Profile & Freigaben',exact:true});await profiles.getByRole('button',{name:'Berechtigungen kopieren',exact:true}).click();
 const ui=profiles.locator('.gr-ma043-copy-workspace'),pickers=ui.getByRole('combobox');await pickers.first().waitFor();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelectorAll('.gr-ma043-controls select option').length>=6);
 const sourceValue=await pickers.first().locator('option').filter({hasText:'Xiaomi17U'}).getAttribute('value'),targetValue=await pickers.last().locator('option').filter({hasText:'iPas'}).getAttribute('value');await pickers.first().selectOption(sourceValue);await pickers.last().selectOption(targetValue);
 const check=ui.getByRole('button',{name:'Auswirkungen prüfen',exact:true}),apply=()=>ui.getByRole('button',{name:/^(Berechtigungen ergänzen|Berechtigungen ersetzen|Übernahme erneut prüfen)$/});
 await check.click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='valid');
 assert.equal(await ui.getByRole('listitem').count(),43);assert.match(await ui.locator('.gr-ma043-counts').innerText(),/Ergänzen \(43\)/);assert.equal(await ui.getByText('afrika',{exact:true}).count(),2);
 const replacement=ui.getByRole('checkbox',{name:'Berechtigungen ersetzen',exact:true});assert.equal(await replacement.isChecked(),false);
 await ui.getByRole('searchbox').fill('afrika');assert.equal(await ui.getByRole('listitem').count(),2);assert.match(await ui.locator('.gr-ma043-list').innerText(),/Standort 1/);assert.match(await ui.locator('.gr-ma043-list').innerText(),/Standort 2/);await ui.getByRole('searchbox').fill('');
 await pickers.first().focus();await page.keyboard.press('Tab');assert.equal(await pickers.last().evaluate(n=>n.getRootNode().activeElement===n),true);
 for(const viewport of [{width:1280,height:800},{width:1024,height:768},{width:390,height:844}]){
  await page.setViewportSize(viewport);await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-copy-43-before.png')});
  const bounds=await apply().boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=viewport.height);
  assert.equal(await ui.locator('.gr-ma043-list').evaluate(n=>n.scrollHeight>n.clientHeight),true);
 }
 await page.setViewportSize({width:1280,height:800});
 await page.evaluate(()=>{f.loseCommit=true;});await apply().click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='unconfirmed');
 assert.equal((await rpc({method:'audit'})).receipts,1);assert.equal((await rpc({method:'audit'})).target.length,43);
 await page.evaluate(()=>{f.holdRead=true;f.failRefresh=true;});await apply().click();await page.waitForFunction(()=>typeof f.releaseRead==='function');assert.equal(await ui.getAttribute('data-phase'),'verifying');
 await page.evaluate(()=>f.releaseRead());await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='success');
 const requests=await page.evaluate(()=>f.calls.filter(c=>c.type.endsWith('/profile_copy_commit')).map(c=>c.request.request_id));assert.equal(requests.length,2);assert.equal(requests[0],requests[1]);assert.match(requests[0],/^[a-f0-9-]{36}$/);assert.equal((await rpc({method:'audit'})).receipts,1);
 assert.match(await ui.getByRole('status').innerText(),/Zielrechte erneut gelesen und bestätigt/);assert.match(await ui.getByRole('status').innerText(),/übergeordnete Ansicht/);
 // Replace protects the last profile link. Share that extra with a third profile before retrying.
 const extra=await rpc({method:'ma',op:'location_create',request:{profile_id:fixture.target,payload:{name:'Nur iPas',lat:1,lon:2},request_id:require('node:crypto').randomUUID()}});
 await replacement.check();await check.click();await page.waitForFunction(()=>f.lastPreview.blocked.length===1);assert.equal(await apply().isDisabled(),true);
 await rpc({method:'ma',op:'links_share',request:{profile_id:fixture.target,payload:{location_id:extra.location.location_id,target_user_id:'chris',target_profile_id:fixture.third},expected_revision:1,request_id:require('node:crypto').randomUUID()}});
 await check.click();await page.waitForFunction(()=>f.lastPreview.blocked.length===0);const confirm=ui.getByRole('checkbox',{name:/Ich bestätige/});assert.equal(await apply().isDisabled(),true);await confirm.check();
 const newer=await rpc({method:'ma',op:'location_create',request:{profile_id:fixture.source,payload:{name:'Konkurrierend',lat:3,lon:4},request_id:require('node:crypto').randomUUID()}});
 await apply().click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='changed');assert.match(await ui.getByRole('status').innerText(),/geändert/);assert.equal((await rpc({method:'audit'})).receipts,1);
 await check.click();await confirm.check();await apply().click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='success');
 const audit=await rpc({method:'audit'});assert.equal(audit.target.length,44);assert.ok(audit.target.includes(newer.location.location_id));assert.ok(!audit.target.includes(extra.location.location_id));assert.ok(audit.third.includes(extra.location.location_id));assert.equal(audit.vaultFilesUnchanged,true);
 await page.evaluate(()=>{f.clientExpiry=.1;});await check.click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='expired');assert.equal(await apply().isDisabled(),true);await page.evaluate(()=>{f.clientExpiry=null;});
 await check.click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='valid');await rpc({method:'expire',nonce:await page.evaluate(()=>f.lastPreview.nonce)});await confirm.check();await apply().click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='changed');
 await page.evaluate(()=>{f.reader=true;});await check.click();await page.waitForFunction(()=>document.getElementById('host').shadowRoot.querySelector('.gr-ma043-copy-workspace').dataset.phase==='failed');assert.match(await ui.getByRole('status').innerText(),/Administratorkonto/);await page.evaluate(()=>{f.reader=false;});
 // Actual layout with a long preview: only the list scrolls in the normal desktop/iPad layouts.
 await replacement.uncheck();await check.click();
 for(const viewport of [{width:1280,height:800},{width:1024,height:768},{width:390,height:844}]){
  await page.setViewportSize(viewport);await page.screenshot({path:path.join(output,viewport.width+'x'+viewport.height+'-copy.png')});
  const bounds=await apply().boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=viewport.height,'primary action stays inside '+JSON.stringify(viewport));
  if(viewport.width>=1024){const layout=await ui.evaluate(n=>{const left=n.querySelector('.gr-ma043-preview').getBoundingClientRect(),right=n.querySelector('.gr-ma043-controls').getBoundingClientRect();return {left:left.x,right:right.x,scroll:n.scrollHeight,client:n.clientHeight};});assert.ok(layout.right>layout.left+200&&layout.scroll<=layout.client+2,JSON.stringify(layout));}
 }
 assert.deepEqual(errors,[]);await profiles.getByRole('button',{name:'Zurück',exact:true}).click();assert.equal(await profiles.count(),0);
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({status:'PASS',source:'real frontend + API domain services + disk Vault and SQLite; synthetic HA transport',cases:['cache-cleared existing profile, array filter, offline retry, duplicate tap','43 locations and duplicate names','append with lost ACK, stable request ID, read-after-write gate','parent refresh failure after confirmed write','replace confirmation, last-link guard, concurrent mutation, stale preview','expiration and server authorization','1280x800, 1024x768, 390x844 layout'],pageErrors:errors},null,2));
 await context.close();console.log('PASS MA-043 full frontend/API/persistent Vault+SQLite/readback; synthetic HA transport');
 }finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}backend.stdin.end();}
})().catch(error=>{console.error(error);process.exitCode=1;});
