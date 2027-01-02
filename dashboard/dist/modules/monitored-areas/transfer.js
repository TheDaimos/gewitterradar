// Export of own locations as ZIP, preview of such a file, and import as new locations.
import {translate,usesGerman} from './i18n.js?v=41487r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41487r1';
import {createLoader,paint} from './loading.js?v=41487r1';
import {writeZip,readZip} from './zip.js?v=41487r1';

export const EVENT_COLUMNS=['report_id','source_key','observed_at','received_at','time_quality','strike_lat','strike_lon','location_lat','location_lon','distance_m','record_radius_m','alarm_radius_m','provenance_json'];
export const EXPORT_MAX_EVENTS=100000;
// Numbers stay numbers; text that a spreadsheet would run as a formula gets a quote mark.
export const csvValue=value=>{if(value==null)return '';if(typeof value==='number')return String(value);
 let text=String(value);if(/^[=+\-@\t\r]/.test(text))text="'"+text;return /[",\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;};
const utf8=text=>new TextEncoder().encode(text);

export async function buildPackage({call,ids,withData,progress=()=>{}}){
 const manifest=await call('export_manifest',{location_ids:ids});
 const total=manifest.locations.reduce((n,l)=>n+l.report_count,0);
 if(withData&&total>EXPORT_MAX_EVENTS)throw Object.assign(new Error('MA_EXPORT_TOO_LARGE'),{code:'export_too_large',total});
 const files=[];let loaded=0;
 const locations=manifest.locations.map(({location_id,sessions,gaps,...entry},index)=>({ref:index+1,...entry}));
 for(const [index,place] of manifest.locations.entries()){
  const folder=`locations/${index+1}/`;
  files.push({name:folder+'sessions.json',data:utf8(JSON.stringify(withData?place.sessions:[]))},{name:folder+'gaps.json',data:utf8(JSON.stringify(withData?place.gaps:[]))});
  if(!withData)continue;
  const parts=[utf8(EVENT_COLUMNS.join(',')+'\r\n')];let after=null;
  do{
   const page=await call('export_events',{location_id:place.location_id,until:manifest.until,...(after?{after}:{})});
   parts.push(utf8(page.entries.map(row=>EVENT_COLUMNS.map(name=>csvValue(row[name])).join(',')+'\r\n').join('')));
   loaded+=page.entries.length;progress(loaded,total);after=page.next;
  }while(after);
  const data=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const part of parts){data.set(part,at);at+=part.length;}
  files.push({name:folder+'events.csv',data});
 }
 const head={format:manifest.format,format_version:manifest.format_version,schema_version:manifest.schema_version,created_at:new Date(manifest.created_at/1000).toISOString(),with_data:withData,locations:locations.length,reports:loaded};
 files.unshift({name:'manifest.json',data:utf8(JSON.stringify(head,null,2))},{name:'locations.json',data:utf8(JSON.stringify(locations,null,2))});
 return {files,parts:writeZip(files),reports:loaded};
}

const NUMERIC=new Set(['observed_at','received_at','strike_lat','strike_lon','location_lat','location_lon','distance_m','record_radius_m','alarm_radius_m']);
/** Reads the CSV written above (quoted fields, doubled quotes, formula guard). */
export function parseEvents(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=ch;}
  else if(ch==='"')quoted=true;
  else if(ch===','){row.push(field);field='';}
  else if(ch==='\n'){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}
  else field+=ch;
 }
 const head=rows.shift();
 if(quoted||!head||head.join(',')!==EVENT_COLUMNS.join(',')||rows.some(r=>r.length!==EVENT_COLUMNS.length))throw new Error('MA_ZIP_INVALID');
 return rows.map(r=>Object.fromEntries(EVENT_COLUMNS.map((name,i)=>{
  const value=/^'[=+\-@\t\r]/.test(r[i])?r[i].slice(1):r[i];
  return [name,value===''?null:NUMERIC.has(name)?Number(value):value];
 })));
}

// The server accepts 4 MB per import message and 5000 gaps per place.
export const MESSAGE_BYTES=3500000,BATCH_BYTES=1000000,BATCH_ROWS=500,PLACE_GAPS=5000;
/** Size as the server counts it: characters outside ASCII are sent escaped. */
export function wireBytes(value){
 const text=JSON.stringify(value);let size=text.length;
 for(let i=0;i<text.length;i++)if(text.charCodeAt(i)>126)size+=5;
 return size;
}
/** Batches limited by number and by size, so no message is refused for its length. */
export function batches(rows,maxRows=BATCH_ROWS,maxBytes=BATCH_BYTES){
 const made=[];let part=[],size=0;
 for(const row of rows){
  const add=wireBytes(row)+1;
  if(part.length&&(part.length>=maxRows||size+add>maxBytes)){made.push(part);part=[];size=0;}
  part.push(row);size+=add;
 }
 if(part.length)made.push(part);
 return made;
}

/** New locations first (one transaction), then their reports in batches. */
export async function runImport({call,request,files,take,withData,newId,progress=()=>{}}){
 const json=name=>JSON.parse(new TextDecoder().decode(files.get(name)??new TextEncoder().encode('[]')));
 const reports=withData?take.map(index=>{const data=files.get(`locations/${index+1}/events.csv`);return [index,data?parseEvents(new TextDecoder().decode(data)):[]];}):[];
 const incoming=rows=>{let first=Infinity,last=0;for(const row of rows){first=Math.min(first,row.received_at);last=Math.max(last,row.received_at);}return [rows.length,rows.length?first:0,last];};
 const rowsOf=new Map(reports);
 const locations=request.locations.map((entry,index)=>{const {incoming:_ignored,...own}=entry;
  return withData&&take.includes(index)?{...own,gaps:json(`locations/${index+1}/gaps.json`),incoming:incoming(rowsOf.get(index))}:own;});
 const total=reports.reduce((n,[,rows])=>n+rows.length,0);
 const importId=newId();
 const commit={package:{...request,locations},take};
 if(locations.some(entry=>(entry.gaps?.length??0)>PLACE_GAPS)||wireBytes(commit)>MESSAGE_BYTES)
  throw Object.assign(new Error('MA_IMPORT_TOO_LARGE'),{code:'import_too_large'});
 const made=await call('import_commit',commit,importId);
 let added=0,sent=0;
 try{
  for(const [index,rows] of reports){
   const location_id=made.created.find(c=>c.index===index).location_id;
   for(const part of batches(rows)){
    added+=(await call('import_events',{import_request_id:importId,location_id,reports:part},newId())).added;
    sent+=part.length;progress(sent,total);
   }
  }
 }catch(error){throw Object.assign(new Error('MA_IMPORT_PARTIAL'),{code:'import_partial',created:made.created.length,added,total,cause:error});}
 return {created:made.created.length,added,total};
}

/** Reports of the file that belong to an interrupted import, or null if the file does not match it. */
export function resumeRows(files,index,resume){
 const data=files.get(`locations/${index+1}/events.csv`);if(!data||!resume)return null;
 const rows=parseEvents(new TextDecoder().decode(data));
 let first=Infinity,last=0;for(const row of rows){first=Math.min(first,row.received_at);last=Math.max(last,row.received_at);}
 return rows.length===resume.expected&&first===resume.first&&last===resume.last?rows:null;
}

/** Sends all reports again; those already stored are recognised and not added twice. */
export async function resumeImport({call,resume,rows,newId,progress=()=>{}}){
 let added=0;
 let sent=0;
 for(const part of batches(rows)){
  added+=(await call('import_events',{import_request_id:resume.import_request_id,location_id:resume.location_id,reports:part},newId())).added;
  sent+=part.length;progress(sent,rows.length);
 }
 return {added,total:rows.length};
}

// Codes with which the server refuses an import before anything was written.
const REFUSED=new Set(['invalid_request','backup_failed','forbidden','migration_pending','unavailable','maintenance_running','request_conflict','not_found']);

export async function readPackage(bytes){
 const files=await readZip(bytes),json=name=>JSON.parse(new TextDecoder().decode(files.get(name)??(()=>{throw new Error('MA_ZIP_INVALID');})()));
 const head=json('manifest.json'),locations=json('locations.json');
 if(!Array.isArray(locations))throw new Error('MA_ZIP_INVALID');
 return {head,files,request:{format:head.format,format_version:head.format_version,locations}};
}

const STATES={new:['neu','new'],same_place:['vorhanden (gleiche Stelle)','exists (same place)'],nearby:['in der Nähe eines vorhandenen','close to an existing one'],invalid:['ungültig','invalid']};

export function openTransfer(owner,{port,call,isAdmin=false,newId=()=>crypto.randomUUID(),verifyContext=()=>true}={}){
 if(!owner?.shadow||typeof call!=='function'||typeof port?.listPlaces!=='function')return null;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 owner.shadow.getElementById('gr-ma-transfer')?.remove();
 const dialog=premiumDialog(owner,t('Export & Import','Export & import'),{valid:verifyContext});
 if(!dialog)return null;
 dialog.overlay.id='gr-ma-transfer';
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 const status=el('p');status.setAttribute('role','status');const loader=createLoader({en,language});
 const places=el('fieldset'),result=el('div');places.append(el('legend',t('Standorte','Places')));
 const checkbox=(label,checked)=>{const wrap=el('label'),box=el('input');box.type='checkbox';box.checked=checked;wrap.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px;overflow-wrap:anywhere';wrap.append(box,document.createTextNode(label));return {wrap,box};};
 const data=checkbox(t('Mit Blitzdaten, Sitzungen und Datenlücken','Include reports, sessions and data gaps'),true);
 const go=el('button',t('ZIP herunterladen','Download ZIP'));go.type='button';go.disabled=true;
 const pick=el('input');pick.type='file';pick.accept='.zip,application/zip';
 const pickLabel=el('label',t('Datei prüfen (beim Öffnen wird nichts verändert)','Check a file (opening it changes nothing)'));pickLabel.append(pick);
 dialog.body.append(places,data.wrap,el('p',t('Die Datei enthält Standortkoordinaten. Bitte nicht öffentlich teilen.','The file contains location coordinates. Do not share it publicly.')),go,loader.element,status,pickLabel,result);
 const boxes=[];
 const chosen=()=>boxes.filter(b=>b.box.checked).map(b=>b.uid);
 void (async()=>{
  try{
   let cursor=null,guard=0;
   do{const page=await port.listPlaces('',cursor,false);if(!alive())return;
    for(const place of page.places){const row=checkbox(place.name||place.summary||'?',false);places.append(row.wrap);boxes.push({uid:place.uid||place.location_id,box:row.box});
     row.box.onchange=()=>{go.disabled=!chosen().length;};}
    cursor=page.next_cursor??null;}while(cursor&&++guard<20);
  }catch{if(alive())status.textContent=t('Standorte konnten nicht geladen werden.','Places could not be loaded.');}
 })();
 go.onclick=async()=>{
  const ids=chosen();if(!ids.length)return;
  if(ids.length>100){status.textContent=t('Höchstens 100 Standorte je Datei.','At most 100 places per file.');return;}
  go.disabled=true;status.textContent='';loader.start(t('Export wird vorbereitet …','Preparing export …'));
  try{
   const made=await buildPackage({call,ids,withData:data.box.checked,progress:(n,total)=>{if(alive())loader.progress(n,total,t(`${n} von ${total} Meldungen geladen …`,`${n} of ${total} reports loaded …`));}});
   if(!alive())return;
   const url=URL.createObjectURL(new Blob(made.parts,{type:'application/zip'})),link=el('a');link.href=url;link.download=`gewitterradar-export-${new Date().toISOString().slice(0,10)}.zip`;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent=t(`Datei mit ${ids.length} Standorten und ${made.reports} Meldungen erstellt.`,`File with ${ids.length} places and ${made.reports} reports created.`);
  }catch(error){if(alive())status.textContent=error?.code==='export_too_large'?t(`Zu viele Meldungen für eine Datei (${error.total}). Bitte weniger Standorte wählen oder ohne Blitzdaten exportieren.`,`Too many reports for one file (${error.total}). Choose fewer places or export without data.`):t('Export fehlgeschlagen. Es wurde nichts verändert.','Export failed. Nothing was changed.');}
  finally{loader.stop();go.disabled=!chosen().length;}
 };
 pick.onchange=async()=>{
  const file=pick.files?.[0];if(!file)return;result.replaceChildren();
  loader.start(t('Datei wird geprüft …','Checking file …'));await paint();
  try{
   if(file.size>200*1048576)throw new Error('MA_ZIP_INVALID');
   const {head,request,files}=await readPackage(new Uint8Array(await file.arrayBuffer()));
   const found=await call('import_preview',request);if(!alive())return;
   result.append(el('p',t(`Vorschau: Stand ${String(head.created_at).slice(0,10)}, ${found.locations.length} Standorte, ${head.with_data?head.reports+' Meldungen':'ohne Blitzdaten'}. Es wurde nichts übernommen.`,`Preview: state ${String(head.created_at).slice(0,10)}, ${found.locations.length} places, ${head.with_data?head.reports+' '+t('Meldungen','reports'):t('ohne Blitzdaten','without data')}. Nothing was imported.`)));
   const list=el('ul');
   for(const entry of found.locations)list.append(el('li',`${entry.name||'?'}: ${STATES[entry.state]?t(...STATES[entry.state]):entry.state}${entry.match_name?` – ${entry.match_name} (${entry.distance_m} m)`:''}`));
   result.append(list);status.textContent='';
   offerResume({files,found:found.locations});
   offerImport({head,request,files,found:found.locations});
  }catch{if(alive())status.textContent=t('Die Datei ist kein lesbarer GewitterRadar-Export.','The file is not a readable GewitterRadar export.');}
  finally{loader.stop();pick.value='';}
 };
 // An earlier import that stopped half way can be completed with the same file.
 function offerResume({files,found}){
  found.forEach((entry,index)=>{
   let rows=null;try{rows=resumeRows(files,index,entry.resume);}catch{}
   if(!rows||!isAdmin)return;
   const again=el('button',t('Unterbrochenen Import fortsetzen','Continue the interrupted import')+': '+entry.name);again.type='button';
   again.onclick=async()=>{
    again.disabled=true;pick.disabled=true;status.textContent='';loader.start(t('Sicherung und Import laufen …','Backup and import running …'));
    try{
     const done=await resumeImport({call,resume:entry.resume,rows,newId,progress:(n,total)=>{if(alive())loader.progress(n,total,t(`${n} von ${total} Meldungen übernommen …`,`${n} of ${total} reports imported …`));}});
     if(alive()){again.remove();status.textContent=t(`Import vervollständigt: ${done.added} fehlende Meldungen übernommen.`,`Import completed: ${done.added} missing reports imported.`);}
    }catch{if(alive()){again.disabled=false;status.textContent=t('Noch unvollständig. Bitte erneut versuchen.','Still incomplete. Please try again.');}}
    finally{loader.stop();pick.disabled=false;}
   };
   result.append(again);
  });
 }
 // Only new places can be created; existing ones are used as they are.
 function offerImport({head,request,files,found}){
  const open=found.map((entry,index)=>({entry,index})).filter(x=>x.entry.state==='new'||x.entry.state==='nearby');
  if(!open.length){result.append(el('p',t('Nichts anzulegen: Die Standorte sind bereits vorhanden oder ungültig.','Nothing to create: the places already exist or are invalid.')));return;}
  if(!isAdmin){result.append(el('p',t('Anlegen kann nur ein Administrator.','Only an administrator can create them.')));return;}
  const set=el('fieldset');set.append(el('legend',t('Als neue Standorte anlegen','Create as new places')));
  const picks=open.map(({entry,index})=>{const row=checkbox(entry.name+(entry.state==='nearby'?' – '+t('in der Nähe eines vorhandenen','close to an existing one'):'')+(entry.elsewhere?' – '+t('schon bei einem anderen Profil; Freigabe statt Kopie erwägen','already in another profile; consider sharing instead of copying'):''),entry.state==='new'&&!entry.elsewhere);set.append(row.wrap);return {index,box:row.box};});
  const history=checkbox(t('Blitzdaten und Datenlücken mit übernehmen (als importiert markiert)','Take over reports and data gaps (marked as imported)'),head.with_data===true);
  history.box.disabled=head.with_data!==true;
  const start=el('button',t('Import prüfen und starten','Check and start import'));start.type='button';
  const note=el('p',t('Neue Standorte starten ohne Überwachung, Push, HA-Events und Entitäten. Vorhandene Standorte bleiben unverändert. Vorher wird eine Sicherung angelegt.','New places start without monitoring, push, HA events and entities. Existing places stay unchanged. A backup is made first.'));
  set.append(history.wrap,note,start);result.append(set);
  let armed=false;
  const take=()=>picks.filter(p=>p.box.checked).map(p=>p.index);
  set.addEventListener('change',()=>{armed=false;start.textContent=t('Import prüfen und starten','Check and start import');});
  start.onclick=async()=>{
   const chosenIndexes=take();if(!chosenIndexes.length){status.textContent=t('Bitte mindestens einen Standort wählen.','Please choose at least one place.');return;}
   // Two deliberate taps: the first states what will happen.
   if(!armed){armed=true;start.textContent=t(`Jetzt ${chosenIndexes.length} Standorte anlegen`,`Create ${chosenIndexes.length} places now`);return;}
   start.disabled=true;pick.disabled=true;status.textContent='';loader.start(t('Sicherung und Import laufen …','Backup and import running …'));
   try{
    const done=await runImport({call,request,files,take:chosenIndexes,withData:history.box.checked,newId,progress:(n,total)=>{if(alive())loader.progress(n,total,t(`${n} von ${total} Meldungen übernommen …`,`${n} of ${total} reports imported …`));}});
    if(alive()){result.replaceChildren();status.textContent=t(`Import abgeschlossen: ${done.created} Standorte angelegt, ${done.added} Meldungen übernommen.`,`Import finished: ${done.created} places created, ${done.added} reports imported.`);}
   }catch(error){if(alive())status.textContent=error?.code==='import_too_large'?t('Die Auswahl ist zu groß für einen Import. Bitte weniger Standorte wählen. Es wurde nichts verändert.','The selection is too large for one import. Choose fewer places. Nothing was changed.'):error?.code==='import_partial'?t(`Unvollständig: ${error.created} Standorte angelegt, ${error.added} von ${error.total} Meldungen übernommen. Vorhandene Daten sind unverändert; vor dem Import liegt eine Sicherung.`,`Incomplete: ${error.created} places created, ${error.added} of ${error.total} reports imported. Existing data is unchanged; a backup from before the import exists.`):REFUSED.has(error?.code)?t('Import nicht ausgeführt. Es wurde nichts verändert.','Import not performed. Nothing was changed.'):t('Ergebnis unbekannt (Verbindung unterbrochen?). Bitte die Datei erneut prüfen: Angelegte Standorte werden dort angezeigt.','Result unknown (connection lost?). Please check the file again: created places are shown there.');}
   finally{loader.stop();pick.disabled=false;start.disabled=false;}
  };
 }
 return dialog;
}
