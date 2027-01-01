import {translate} from './i18n.js?v=41474r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41474r1';
import {migrationRequestUUID} from './migration-wizard.js?v=41440r1';
export function profileLabels(users,language='Deutsch'){
 const say=(de,en)=>translate(language,de,en);
 const all=users.flatMap(u=>u.profiles.map(p=>({...p,userId:u.id,label:(p.name?.trim()||say('Unbenanntes Profil','Unnamed profile'))+' ('+(u.name?.trim()||'Home Assistant')+')'})));
 const totals=new Map(),counts=new Map();for(const p of all)totals.set(p.label,(totals.get(p.label)||0)+1);
 for(const p of all){const label=p.label;counts.set(label,(counts.get(label)||0)+1);if(totals.get(label)>1)p.label+=' · '+counts.get(label);}
 return all;
}

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sameIds=(a,b)=>{if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;const left=[...a].sort(),right=[...b].sort();return left.every((id,i)=>id===right[i]);};
const failure=code=>Object.assign(new Error(code),{code});
export function copyErrorMessage(error,language='Deutsch'){
 const say=(de,en)=>translate(language,de,en);
 const code=String(error?.code||error?.message||'unknown');
 const messages={copy_preview_stale:say('Die Vorschau ist abgelaufen oder die Standortrechte wurden geändert. Bitte Auswirkungen neu prüfen.','The preview has expired or the location access has changed. Please check the effects again.'),
 forbidden:say('Für diese Übertragung ist ein aktives Home-Assistant-Administratorkonto erforderlich.','This transfer requires an active Home Assistant administrator account.'),
 profile_not_found:say('Ein ausgewähltes Profil ist nicht mehr verfügbar oder gehört nicht zum gewählten Konto.','A selected profile is no longer available or does not belong to the chosen account.'),
 settings_not_found:say('Ein ausgewähltes Profil ist nicht mehr verfügbar.','A selected profile is no longer available.'),
 last_link_confirmation_required:say('Ersetzen ist gesperrt: Ein Standort würde seinen letzten Profilzugriff verlieren.','Replacing is blocked: a location would lose its last profile access.'),
 confirmation_required:say('Das Ersetzen muss für die aktuelle Vorschau ausdrücklich bestätigt werden.','Replacing must be explicitly confirmed for the current preview.'),
 target_is_source:say('Quell- und Zielprofil müssen verschieden sein.','Source and target profile must differ.'),
 migration_pending:say('Die Standortmigration ist noch nicht bestätigt. Bitte zuerst abschließen.','The location migration is not confirmed yet. Please complete it first.'),
 request_conflict:say('Diese Übertragung passt nicht mehr zum vorherigen Vorgang. Bitte eine neue Vorschau erstellen.','This transfer no longer matches the previous operation. Please create a new preview.'),
 copy_verification_failed:say('Die erneut gelesenen Standortrechte stimmen noch nicht mit der Übertragung überein. Bitte den Vorgang erneut prüfen.','The location access read again does not match the transfer yet. Please check the operation again.'),
 copy_invalid_response:say('Der Server hat keine vollständige Berechtigungsvorschau geliefert. Bitte GewitterRadar und die HA-Integration neu laden.','The server did not deliver a complete permission preview. Please reload GewitterRadar and the HA integration.'),
 settings_timeout:say('Home Assistant hat noch nicht bestätigt. Die Übertragung kann bereits erfolgt sein; „Übernahme erneut prüfen“ verwendet denselben Vorgang.','Home Assistant has not confirmed yet. The transfer may already have happened; "Check transfer again" uses the same operation.'),
 disconnected:say('Die Verbindung zu Home Assistant wurde unterbrochen. Bitte wieder verbinden und denselben Vorgang erneut prüfen.','The connection to Home Assistant was lost. Please reconnect and check the same operation again.'),
 cannot_connect:say('Home Assistant ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.','Home Assistant cannot be reached. Please check the connection and try again.')};
 return messages[code]||(/UUID|Vorgangskennung/.test(code)?say('Eine sichere Vorgangskennung konnte nicht erzeugt werden. Bitte eine vertrauenswürdige Home-Assistant-Verbindung verwenden.','A secure operation ID could not be created. Please use a trusted Home Assistant connection.'):say('Vorgang nicht bestätigt (Fehler: ','Operation not confirmed (error: ')+code.replace(/[^\w.-]/g,'').slice(0,60)+say('). Bitte Verbindung und Profilzugriff prüfen.','). Please check the connection and profile access.'));
}
export async function openProfileCopy(owner,{anchor,listShareTargets,copyProfile,listProfileAccess,valid,refresh,mount,timeoutMs=12000,makeRequestId=migrationRequestUUID}={}){
 const language=owner._languageValue?.()||'Deutsch',say=(de,en)=>translate(language,de,en);
 mount?.__disposeCopy?.();let dispose=()=>{};
 const d=mount?{overlay:mount,body:el('div'),footer:el('footer'),close:()=>{dispose();mount.replaceChildren();}}:premiumDialog(owner,'Berechtigungen kopieren',{anchor,valid,onClose:()=>dispose()});
 if(mount){mount.replaceChildren(d.body,d.footer);mount.classList.add('gr-ma039-panel','gr-ma043-copy-host');mount.style.cssText='border:0;box-shadow:none;width:100%;background:transparent';}
 if(!mount)d.panel.classList.add('gr-ma043-copy-dialog');
 d.body.className='gr-ma039-body gr-ma043-copy-workspace';d.footer.hidden=true;
 const style=el('style');style.textContent=`
 .gr-ma043-copy-dialog{width:min(1040px,100%)!important;height:min(740px,calc(100dvh - 24px))}.gr-ma043-copy-host{flex:1;min-height:0;overflow:hidden!important;display:flex;flex-direction:column;max-height:100%!important}.gr-ma043-copy-workspace{display:grid!important;grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr);gap:16px;flex:1;min-height:0;overflow:hidden!important;padding:8px 4px!important;box-sizing:border-box}.gr-ma043-preview,.gr-ma043-controls{min-width:0;min-height:0;background:#0b1c28;border:1px solid #47657788;border-radius:12px;padding:12px;box-sizing:border-box}.gr-ma043-preview{display:flex;flex-direction:column;gap:8px}.gr-ma043-preview h3{margin:0;font:700 15px system-ui;color:#e5edf5}.gr-ma043-preview input{margin:0!important;min-height:38px!important}.gr-ma043-counts{display:flex;gap:8px;flex-wrap:wrap;font-size:11px;color:#b9d1e1}.gr-ma043-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}.gr-ma043-row{display:grid;grid-template-columns:22px minmax(0,1fr);gap:7px;align-items:start;padding:9px 2px;border-bottom:1px solid #3b586655}.gr-ma043-row strong{display:block;font:650 13px system-ui;color:#e3edf6;overflow-wrap:anywhere}.gr-ma043-row small{display:block;font-size:11px;color:#aabfce}.gr-ma043-row[data-kind=add]>span{color:#8cdcb4}.gr-ma043-row[data-kind=remove]>span{color:#f3b5a8}.gr-ma043-row[data-kind=blocked]>span{color:#f0d07a}.gr-ma043-controls{display:flex;flex-direction:column;gap:6px;padding:10px}.gr-ma043-controls label{display:block;margin:0!important;font-size:12px}.gr-ma043-controls label small{display:none!important;font-size:11px;color:#b2c5d3;line-height:1.35;margin:3px 0}.gr-ma043-label-title{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gr-ma043-controls select{width:100%;margin:0!important;min-height:38px!important}.gr-ma043-controls p{margin:0;font-size:11px;line-height:1.4;color:#adc3d2}.gr-ma043-controls .gr-ma043-check{display:flex;gap:8px;align-items:flex-start;line-height:1.4}.gr-ma043-check input{flex:none;width:18px;height:18px;min-height:0!important;margin:0!important}.gr-ma043-state{font-size:12px;line-height:1.4;padding:6px;background:#102e41;border-radius:8px;overflow-wrap:anywhere;white-space:pre-line;max-height:86px;overflow:auto}.gr-ma043-state[data-error=true]{color:#ffbdb2}.gr-ma043-actions{display:grid;gap:7px;margin-top:auto}.gr-ma043-actions button{width:100%;min-height:40px!important;font-size:12px!important}.gr-ma043-controls [hidden]{display:none!important}.gr-ma043-note{font-size:11px;color:#adc3d2;margin:0}
 @media(max-width:700px){.gr-ma043-copy-workspace{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(120px,1fr) auto;gap:8px}.gr-ma043-preview,.gr-ma043-controls{padding:9px}.gr-ma043-controls label small{display:none}.gr-ma043-controls{gap:6px}.gr-ma043-controls .gr-ma043-note{font-size:10px}.gr-ma043-actions{grid-template-columns:1fr 1fr}.gr-ma043-state{padding:5px;font-size:11px}}
 @media(max-height:600px){.gr-ma043-copy-workspace{overflow:auto!important;display:block!important}.gr-ma043-preview{min-height:150px;max-height:210px;margin-bottom:8px}.gr-ma043-controls{overflow:visible}.gr-ma043-actions{grid-template-columns:1fr 1fr}}
 `;
 const previewPane=el('section');previewPane.className='gr-ma043-preview';previewPane.append(el('h3',say('Betroffene Standorte','Affected locations')));
 const search=el('input');search.type='search';search.placeholder='Vorschau filtern';search.setAttribute('aria-label',say('Betroffene Standorte filtern','Filter affected locations'));
 const counts=el('div');counts.className='gr-ma043-counts';const rows=el('div');rows.className='gr-ma043-list';rows.role='list';
 previewPane.append(search,counts,rows);
 const controls=el('section');controls.className='gr-ma043-controls';
 const source=el('select'),target=el('select');
 for(const [title,note,picker] of [[say('Quellprofil – Von welchem Profil kopieren?','Source profile – copy from which profile?'),say('Dessen Standortzugriffe werden übernommen.','Its location access is taken over.'),source],[say('Zielprofil – In welches Profil kopieren?','Target profile – copy into which profile?'),say('Dieses Profil erhält die Standortzugriffe.','This profile receives the location access.'),target]]){
  const label=el('label');const titleText=el('span',title);titleText.className='gr-ma043-label-title';titleText.title=title;label.append(titleText,el('small',note),picker);controls.append(label);
 }
 const replace=el('input');replace.type='checkbox';const replaceLabel=el('label');replaceLabel.className='gr-ma043-check';replaceLabel.append(replace,el('span',say('Berechtigungen ersetzen','Replace permissions')));
 const note=el('p',say('Standard: ergänzen. Beim Ersetzen entfallen zusätzliche Zielrechte. Persönliche Einstellungen und HA-Rechte bleiben unverändert.','Default: add. Replacing removes additional access of the target. Personal settings and HA rights stay unchanged.'));note.className='gr-ma043-note';
 const confirmed=el('input');confirmed.type='checkbox';const confirmLabel=el('label');confirmLabel.className='gr-ma043-check';confirmLabel.append(confirmed,el('span',say('Ich bestätige das Ersetzen der angezeigten Standortberechtigungen.','I confirm replacing the shown location permissions.')));confirmLabel.hidden=true;
 const status=el('div');status.role='status';status.setAttribute('aria-live','polite');status.className='gr-ma043-state';
 const preview=el('button',say('Auswirkungen prüfen','Check effects')),apply=el('button',say('Berechtigungen ergänzen','Add permissions'));preview.type=apply.type='button';const actions=el('div');actions.className='gr-ma043-actions';actions.append(preview,apply);
 controls.append(replaceLabel,note,confirmLabel,status,actions);d.body.append(style,previewPane,controls);
 const identity={user:owner._hass?.user?.id,profile:owner._settingsVault?.profile?.id};
 const current=()=>d.overlay.isConnected&&valid()&&identity.user===owner._hass?.user?.id&&identity.profile===owner._settingsVault?.profile?.id;
 let profiles=[],proof=null,submission=null,phase='unverified',busy=false,generation=0,expiry=null,deadline=0,disposed=false;
 const currentPair=()=>{const a=profiles[Number(source.value)],b=profiles[Number(target.value)];return a&&b&&source.value!==''&&target.value!==''&&!(a.userId===b.userId&&a.id===b.id);};
 const payload=()=>{const a=profiles[Number(source.value)],b=profiles[Number(target.value)];return {source_user_id:a.userId,source_profile_id:a.id,target_user_id:b.userId,target_profile_id:b.id,mode:replace.checked?'replace':'append'};};
 const setPhase=(next,text,error=false)=>{phase=next;d.body.dataset.phase=next;status.textContent=text;status.dataset.error=String(error);};
 function update(){
  const locked=busy||Boolean(submission);source.disabled=target.disabled=replace.disabled=locked;confirmed.disabled=busy;
  preview.disabled=busy||Boolean(submission)||!currentPair();
  apply.textContent=submission?say('Übernahme erneut prüfen','Check transfer again'):replace.checked?say('Berechtigungen ersetzen','Replace permissions'):say('Berechtigungen ergänzen','Add permissions');
  apply.disabled=busy||!currentPair()||(!submission&&(!proof||phase!=='valid'||proof.blocked.length>0||replace.checked&&!confirmed.checked));
 }
 function renderRows(){
  rows.replaceChildren();counts.replaceChildren();if(!proof){rows.append(el('p',say('Auswirkungen prüfen, um die betroffenen Standorte zu sehen.','Check the effects to see the affected locations.')));return;}
  const kinds=[['add','＋',say('Ergänzen','Add')],['remove','−',say('Entfernen','Remove')],['blocked','!',say('Geschützt','Protected')]];
  const names=new Map();for(const [kind] of kinds)for(const r of proof[kind]){if(!names.has(r.name))names.set(r.name,new Set());names.get(r.name).add(r.location_id);}
  const term=search.value.trim().toLocaleLowerCase();let shown=0;
  for(const [kind,icon,label] of kinds){counts.append(el('span',icon+' '+label+' ('+proof[kind].length+')'));
   for(const r of proof[kind]){if(term&&!r.name.toLocaleLowerCase().includes(term))continue;shown++;
    const row=el('div');row.className='gr-ma043-row';row.role='listitem';row.dataset.kind=kind;const symbol=el('span',icon);symbol.setAttribute('aria-label',label);
    const text=el('div');text.append(el('strong',r.name));
    const duplicate=names.get(r.name).size>1,order=[...names.get(r.name)].sort().indexOf(r.location_id)+1;
    text.append(el('small',label+(duplicate?say(' · Standort ',' · location ')+order+' · '+r.latitude.toFixed(4)+', '+r.longitude.toFixed(4):'')));
    row.append(symbol,text);rows.append(row);
   }
  }if(!shown)rows.append(el('p',term?say('Keine passenden Standorte.','No matching locations.'):say('Keine Änderungen erforderlich.','No changes required.')));
 }
 function reset(){if(busy||submission)return;generation++;clearTimeout(expiry);proof=null;confirmed.checked=false;confirmLabel.hidden=true;setPhase('changed',say('Noch nicht geprüft – Auswirkungen der aktuellen Auswahl prüfen.','Not checked yet – check the effects of the current selection.'));renderRows();update();}
 for(const input of [source,target,replace])input.addEventListener('change',reset);confirmed.addEventListener('change',update);search.addEventListener('input',renderRows);
 async function timed(operation){let timer;try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>reject(failure('settings_timeout')),timeoutMs);})]);}finally{clearTimeout(timer);}}
 function checkProof(p,mode){
  if(!p||!UUID.test(p.nonce)||p.mode!==mode||!Array.isArray(p.expected_target_ids)||p.expected_target_ids.some(id=>!UUID.test(id))||new Set(p.expected_target_ids).size!==p.expected_target_ids.length||!Number.isFinite(p.expires_in_seconds)||p.expires_in_seconds<=0||p.expires_in_seconds>120)throw failure('copy_invalid_response');
  for(const key of ['add','remove','blocked'])if(!Array.isArray(p[key])||p[key].some(r=>!UUID.test(r.location_id)||typeof r.name!=='string'||!Number.isFinite(r.latitude)||!Number.isFinite(r.longitude)))throw failure('copy_invalid_response');
 }
 async function verifyAccess(data,expected){
  if(typeof listProfileAccess!=='function')throw failure('copy_invalid_response');
  const actual=[],seen=new Set(),cursors=new Set();let cursor=null;
  do{const result=await timed(()=>listProfileAccess(data.target_user_id,data.target_profile_id,'',cursor));
   if(!current())throw failure('profile_not_found');if(!Array.isArray(result?.places)||result.cutover_verified!==true)throw failure('copy_verification_failed');
   for(const row of result.places)if(row.linked_to_profile){if(!UUID.test(row.uid)||seen.has(row.uid))throw failure('copy_verification_failed');seen.add(row.uid);actual.push(row.uid);}
   const next=result.next_cursor||null;if(next&&cursors.has(next))throw failure('copy_verification_failed');if(next)cursors.add(next);cursor=next;
  }while(cursor);
  if(!sameIds(actual,expected))throw failure('copy_verification_failed');
 }
 preview.onclick=async()=>{
  if(busy||submission||!current()||!currentPair())return;const run=++generation,data=payload();busy=true;proof=null;confirmed.checked=false;confirmLabel.hidden=true;clearTimeout(expiry);setPhase('checking',say('Auswirkungen werden serverseitig geprüft …','The server is checking the effects …'));renderRows();update();
  try{const p=await timed(()=>copyProfile(data,false));if(!current()||run!==generation)return;checkProof(p,data.mode);proof=p;deadline=performance.now()+p.expires_in_seconds*1000;confirmLabel.hidden=!replace.checked||p.blocked.length>0;
   setPhase('valid',p.blocked.length?say('Ersetzen ist gesperrt: Ein Standort würde seinen letzten Profilzugriff verlieren.','Replacing is blocked: a location would lose its last profile access.'):say('Vorschau gültig (max. 2 Minuten). Standortliste prüfen.','Preview valid (max. 2 minutes). Check the location list.'),p.blocked.length>0);
   expiry=setTimeout(()=>{if(!disposed&&current()&&!submission&&phase==='valid'){confirmed.checked=false;confirmLabel.hidden=true;setPhase('expired',say('Vorschau abgelaufen – Auswirkungen bitte erneut prüfen.','Preview expired – please check the effects again.'));update();}},p.expires_in_seconds*1000);
   renderRows();
  }catch(error){if(current())setPhase('failed',copyErrorMessage(error,language),true);}
  finally{busy=false;if(current()){update();(confirmLabel.hidden?preview:confirmed).focus({preventScroll:true});}}
 };
 apply.onclick=async()=>{
  if(busy||apply.disabled||!current())return;
  if(!submission&&performance.now()>=deadline){setPhase('expired',say('Vorschau abgelaufen – Auswirkungen bitte erneut prüfen.','Preview expired – please check the effects again.'));update();return;}
  try{if(!submission)submission={data:{...payload(),nonce:proof.nonce,explicit_final:replace.checked&&confirmed.checked},requestId:makeRequestId(),expected:[...proof.expected_target_ids]};}
  catch(error){setPhase('failed',copyErrorMessage(error,language),true);update();return;}
  busy=true;clearTimeout(expiry);setPhase('committing',say('Übertragung wird von Home Assistant bestätigt …','Home Assistant is confirming the transfer …'));update();
  try{const answer=await timed(()=>copyProfile(submission.data,true,submission.requestId));if(!current())return;
   if(!answer||!Number.isInteger(answer.added)||!Number.isInteger(answer.removed)||answer.mode!==submission.data.mode||!sameIds(answer.target_location_ids,submission.expected))throw failure('copy_verification_failed');
   setPhase('verifying',say('Serverantwort erhalten – gespeicherte Zielrechte werden erneut gelesen …','Server answer received – reading the stored target access again …'));
   await verifyAccess(submission.data,submission.expected);if(!current())return;
   const text=answer.added+say(' Standortzugriffe ergänzt, ',' location accesses added, ')+answer.removed+say(' entfernt. Zielrechte erneut gelesen und bestätigt.',' removed. Target access read again and confirmed.');
   submission=null;proof=null;confirmLabel.hidden=true;confirmed.checked=false;setPhase('success',text);renderRows();
   try{await refresh?.();}catch{if(current())setPhase('success',text+say(' Die übergeordnete Ansicht bitte neu laden.',' Please reload the parent view.'));}
  }catch(error){if(current()){
    const code=String(error?.code||error?.message||'');
    if(['copy_preview_stale','forbidden','profile_not_found','settings_not_found','confirmation_required','last_link_confirmation_required','request_conflict','migration_pending'].includes(code)){submission=null;proof=null;confirmLabel.hidden=true;setPhase(code==='copy_preview_stale'?'changed':'failed',copyErrorMessage(error,language),true);}
    else setPhase('unconfirmed',copyErrorMessage(error,language),true);
   }}finally{busy=false;if(current()){update();(submission?apply:preview).focus({preventScroll:true});}}
 };
 dispose=()=>{disposed=true;generation++;clearTimeout(expiry);};if(mount)mount.__disposeCopy=dispose;
 setPhase('unverified',say('Noch nicht geprüft – Quell- und Zielprofil wählen.','Not checked yet – choose source and target profile.'));renderRows();update();
 try{const users=await timed(()=>listShareTargets(null)),loaded=[];
  for(const user of users){if(!current())return d;loaded.push({...user,profiles:await timed(()=>listShareTargets(user.id))});}
  if(!current())return d;profiles=profileLabels(loaded,language);
  for(const picker of [source,target])for(const [i,p] of profiles.entries()){const option=el('option',p.label);option.value=String(i);picker.append(option);}
  const active=profiles.findIndex(p=>p.id===identity.profile&&p.userId===identity.user);if(active>=0)source.value=String(active);
  target.value=String(profiles.findIndex(p=>!(p.id===profiles[Number(source.value)]?.id&&p.userId===profiles[Number(source.value)]?.userId)));reset();
  if(!currentPair())setPhase('unverified',say('Zum Kopieren werden zwei verschiedene aktive GR-Profile benötigt.','Copying needs two different active GR profiles.'));
 }catch(error){if(current())setPhase('failed',copyErrorMessage(error,language),true);}update();return d;
}
