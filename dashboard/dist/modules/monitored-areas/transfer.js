// Export of own locations as ZIP and a preview of such a file. Nothing is imported.
import {translate,usesGerman} from './i18n.js?v=41464r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41464r1';
import {createLoader,paint} from './loading.js?v=41464r1';
import {writeZip,readZip} from './zip.js?v=41464r1';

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

export async function readPackage(bytes){
 const files=await readZip(bytes),json=name=>JSON.parse(new TextDecoder().decode(files.get(name)??(()=>{throw new Error('MA_ZIP_INVALID');})()));
 const head=json('manifest.json'),locations=json('locations.json');
 if(!Array.isArray(locations))throw new Error('MA_ZIP_INVALID');
 return {head,request:{format:head.format,format_version:head.format_version,locations}};
}

const STATES={new:['neu','new'],same_place:['vorhanden (gleiche Stelle)','exists (same place)'],nearby:['in der Nähe eines vorhandenen','close to an existing one'],invalid:['ungültig','invalid']};

export function openTransfer(owner,{port,call,verifyContext=()=>true}={}){
 if(!owner?.shadow||typeof call!=='function'||typeof port?.listPlaces!=='function')return null;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 owner.shadow.getElementById('gr-ma-transfer')?.remove();
 const dialog=premiumDialog(owner,t('Export & Import-Vorschau','Export & import preview'),{valid:verifyContext});
 if(!dialog)return null;
 dialog.overlay.id='gr-ma-transfer';
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 const status=el('p');status.setAttribute('role','status');const loader=createLoader({en,language});
 const places=el('fieldset'),result=el('div');places.append(el('legend',t('Standorte','Places')));
 const checkbox=(label,checked)=>{const wrap=el('label'),box=el('input');box.type='checkbox';box.checked=checked;wrap.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px;overflow-wrap:anywhere';wrap.append(box,document.createTextNode(label));return {wrap,box};};
 const data=checkbox(t('Mit Blitzdaten, Sitzungen und Datenlücken','Include reports, sessions and data gaps'),true);
 const go=el('button',t('ZIP herunterladen','Download ZIP'));go.type='button';go.disabled=true;
 const pick=el('input');pick.type='file';pick.accept='.zip,application/zip';
 const pickLabel=el('label',t('Datei prüfen (es wird nichts übernommen)','Check a file (nothing is imported)'));pickLabel.append(pick);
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
   const {head,request}=await readPackage(new Uint8Array(await file.arrayBuffer()));
   const found=await call('import_preview',request);if(!alive())return;
   result.append(el('p',t(`Vorschau: Stand ${String(head.created_at).slice(0,10)}, ${found.locations.length} Standorte, ${head.with_data?head.reports+' Meldungen':'ohne Blitzdaten'}. Es wurde nichts übernommen.`,`Preview: state ${String(head.created_at).slice(0,10)}, ${found.locations.length} places, ${head.with_data?head.reports+' '+t('Meldungen','reports'):t('ohne Blitzdaten','without data')}. Nothing was imported.`)));
   const list=el('ul');
   for(const entry of found.locations)list.append(el('li',`${entry.name||'?'}: ${STATES[entry.state]?t(...STATES[entry.state]):entry.state}${entry.match_name?` – ${entry.match_name} (${entry.distance_m} m)`:''}`));
   result.append(list);status.textContent='';
  }catch{if(alive())status.textContent=t('Die Datei ist kein lesbarer GewitterRadar-Export.','The file is not a readable GewitterRadar export.');}
  finally{loader.stop();pick.value='';}
 };
 return dialog;
}
