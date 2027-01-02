import {translate} from './i18n.js?v=41489r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41489r1';
import {ownedMaContext} from './bplus-context.js?v=41489r1';
import {openHaEntities} from './ha-entities.js?v=41489r1';
import {FILTER_CATEGORIES,FILTER_KEY,readTrackerFilter,visibleTrackers} from './tracker-filter.js?v=41489r1';

export const sourceSelection=entry=>({tracker:entry?.locationEntity||entry?.managedTrackerEntityId||'',counter:entry?.counter||''});
export const sourceDirty=(saved,draft)=>saved.tracker!==draft.tracker||saved.counter!==draft.counter;
export function sourceFailure(error,say){
 const reasons={stale_binding:['Die Quelle wurde zwischenzeitlich geändert. Erneut prüfen.','The source changed in the meantime. Check it again.'],invalid_tracker:['Der gewählte Tracker liefert keine verfügbaren Koordinaten.','The selected tracker has no available coordinates.'],invalid_counter:['Der Zähler ist kein verfügbarer Blitzzähler dieser Quelle.','The counter is not an available lightning counter of this source.'],reload_failed:['Home Assistant konnte die Quelle nicht neu laden. Integration prüfen.','Home Assistant could not reload the source. Check the integration.'],unauthorized:['Administratorrechte fehlen.','Administrator rights are missing.']};
 return say(...(reasons[error?.code||error?.message]||['Serverbestätigung fehlt. Verbindung prüfen und Quelle erneut laden.','Server confirmation missing. Check the connection and reload the source.']));
}
const button=(text,action)=>{const b=el('button',text);b.type='button';b.onclick=action;return b;};
export const BPLUS_SETTINGS_STYLES=`
#gr-ma-location-manager .gr-ma-bplus-settings{margin-block:10px;border:1px solid #7d765b88!important;border-radius:11px;background:linear-gradient(145deg,#203541,#0c202c)!important;overflow:hidden}
#gr-ma-location-manager .gr-ma-bplus-settings>summary{font:650 13px/1.5 system-ui;color:#e3cda4;min-height:44px!important;padding:11px 12px!important}
#gr-ma-location-manager .gr-ma-bplus-settings>div{padding:10px 12px}
#gr-ma-location-manager .gr-ma-bplus-settings label{display:block;color:#e3dfd1;font:600 13px/1.5 system-ui;margin:9px 0 4px;min-height:40px}
#gr-ma-location-manager .gr-ma-bplus-settings label:has(input[type=checkbox]){display:flex;align-items:center;gap:7px}
#gr-ma-location-manager .gr-ma-bplus-settings input[type=checkbox]{width:19px;height:19px;min-height:19px!important;accent-color:#d6b66e;flex:none}
#gr-ma-location-manager .gr-ma-bplus-settings select{display:block;box-sizing:border-box;width:100%;margin-top:5px;min-height:44px!important;font:13px system-ui!important}
#gr-ma-location-manager .gr-ma-bplus-settings :is(p,small){font:12px/1.55 system-ui;overflow-wrap:anywhere;color:#b9cbd5}
#gr-ma-location-manager .gr-ma-bplus-settings [role=status]{color:#e1c590;white-space:pre-line}
#gr-ma-location-manager .gr-ma-bplus-settings fieldset{margin:8px 0;padding:5px 10px;border:1px solid #82765788;border-radius:9px}
#gr-ma-location-manager .gr-ma-bplus-settings legend{font:600 12px system-ui;color:#d0c8b7}
#gr-ma-location-manager .gr-ma-bplus-settings .gr-ma-bplus-dirty{display:flex;flex-wrap:wrap;gap:8px;margin:9px 0}
#gr-ma-location-manager .gr-ma-bplus-settings .gr-ma-bplus-dirty[hidden]{display:none!important}
#gr-ma-location-manager .gr-ma-bplus-settings button[data-action=apply-source]{background:linear-gradient(160deg,#b99a5c,#584221)!important;border-color:#d1b476!important;color:#fff4d4!important}
#gr-ma-location-manager .gr-ma-bplus-settings button{min-height:44px!important;margin-block:3px;white-space:normal!important}
#gr-ma-location-manager .gr-ma-bplus-settings details{border:0;border-top:1px solid #687c8655;border-radius:0;background:transparent}
#gr-ma-location-manager .gr-ma-bplus-settings details>summary{font-size:12px;min-height:44px;padding:10px 0;background:transparent;color:#cfc5ac}
#gr-ma-location-manager .gr-ma-bplus-settings pre{font:11px/1.4 ui-monospace,monospace}
#gr-ma-location-manager .gr-ma-tools-action-row>.gr-ma-activation-action,#gr-ma-location-manager .gr-ma-tools-action-row>.gr-ma-transfer-action{display:none!important}
#gr-ma-location-manager select{appearance:none!important;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 9'%3E%3Cpath d='m2 2 5 5 5-5' fill='none' stroke='%23dbbd7b' stroke-width='1.8'/%3E%3C/svg%3E"),linear-gradient(150deg,#2b3d47,#102430 80%)!important;background-size:12px 9px,100% 100%!important;background-position:right 10px center,center!important;background-repeat:no-repeat!important;padding-right:30px!important;border:1px solid #817459!important;box-shadow:inset 0 1px #e6e9d51a}
#gr-ma-location-manager select option{background:#102430;color:#e7e1d3}
#gr-ma-location-manager :is(select,input):focus-visible{outline:2px solid #badcf2;outline-offset:2px}
#gr-ma-location-manager .gr-ma-tools{padding-top:7px!important;padding-bottom:7px!important}
@media(max-width:600px),(max-width:1000px) and (max-height:500px){
 #gr-ma-location-manager .gr-ma-panel[data-mobile-pane=details]{height:100%!important;align-self:stretch;max-height:100%!important}
 #gr-ma-location-manager .gr-ma-panel[data-mobile-pane=details] .gr-ma-workspace{flex:1 1 0%!important;overflow:hidden!important}
 #gr-ma-location-manager .gr-ma-panel .gr-ma-context-panel{height:100%!important;max-height:100%!important;overflow:hidden!important}
 #gr-ma-location-manager .gr-ma-panel .gr-ma-context-panel>.gr-ma-detail{height:100%!important;max-height:100%!important;min-height:0!important}
 #gr-ma-location-manager .gr-ma-panel .gr-ma-detail-details{flex:1;min-height:0;overflow:auto!important}
 #gr-ma-location-manager .gr-ma-bplus-settings :is(select,button){min-height:44px!important}
}
@media(max-width:1000px) and (max-height:500px){
 #gr-ma-location-manager .gr-ma-bplus-content{position:relative}
 #gr-ma-location-manager .gr-ma-bplus-content:has(.gr-ma-bplus-locations:not([hidden])) .gr-ma-bplus-bar h3{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
 #gr-ma-location-manager .gr-ma-bplus-locations .gr-ma-mobile-tabs{position:absolute;top:0;left:105px;right:8px;z-index:1;padding:2px 0}
 #gr-ma-location-manager .gr-ma-bplus-locations .gr-ma-mobile-tabs button{min-height:44px!important}
 #gr-ma-location-manager .gr-ma-tools{padding-top:2px!important;padding-bottom:2px!important}
 #gr-ma-location-manager .gr-ma-bplus-bar{min-height:44px;padding-block:2px}
}
@media(min-width:601px) and (max-width:1000px) and (max-height:500px){
 #gr-ma-location-manager .gr-ma-tools-filter-row{flex:1 1 390px!important;min-width:0}
 #gr-ma-location-manager .gr-ma-tools-filter-row input{min-width:100px!important}
 #gr-ma-location-manager .gr-ma-tools-action-row{flex:0 1 auto!important}
}
`;
function confirmSource(owner,entry,say,valid){return new Promise(resolve=>{
 let confirmed=false;
 const d=premiumDialog(owner,say('Gemeinsame Quelle ändern','Change shared source'),{valid,onClose:()=>resolve(confirmed)});
 d.body.append(el('p',say('Die Blitzortung-Location „','Blitzortung location “')+(entry.name||'Blitzortung')+say('“ wird in Home Assistant geändert. Dies betrifft alle Profile und Orte, die diese Quelle verwenden. Die gewählten SQLite-Standortkoordinaten bleiben unverändert.','” will be changed in Home Assistant. This affects all profiles and locations using this source. Selected SQLite location coordinates stay unchanged.')));
 if(entry.configType==='coordinates')d.body.append(el('p',say('Dabei wird die bisherige feste Koordinaten-Referenz der Blitzortung-Location auf den gewählten Tracker umgestellt.','This also changes the fixed coordinate reference of the Blitzortung location to the selected tracker.')));
 d.footer.append(button(say('Abbrechen','Cancel'),d.close),button(say('Änderung übernehmen','Apply change'),()=>{if(!valid())return;confirmed=true;d.close();}));
});}
/** Inline UI for existing APIs. No additional backend or implicit binding of MA places. */
export function mountLocationSettings(owner,{host,place,valid=()=>true}){
 const language=owner._languageValue?.()||'Deutsch',say=(de,en)=>translate(language,de,en),context=ownedMaContext(owner,()=>host.isConnected&&valid());
 let dead=false,ha=null;
 const alive=()=>!dead&&context.alive();
 const section=(title,kind)=>{const card=el('details');card.className='gr-ma-bplus-settings';card.dataset.settings=kind;card.append(el('summary',title));host.append(card);return card;};
 const sources=section(say('Tracker & Quelle','Tracker & source'),'sources'),sourceBody=el('div');sources.append(sourceBody);
 const haCard=section('Home Assistant','ha'),haBody=el('div');haCard.append(haBody);
 const admin=owner._hass?.user?.is_admin===true;
 if(!admin){const note=say('Nur Administratoren können die gemeinsame Quelle oder öffentlich sichtbare HA-Entitäten ändern.','Only administrators can change the shared source or publicly visible HA entities.');sourceBody.append(el('p',note));haBody.append(el('p',note));return {dispose(){dead=true;}};}
 let haStarted=false;
 haCard.addEventListener('toggle',async()=>{
  if(!haCard.open||haStarted)return;haStarted=true;haBody.append(el('p',say('Serverstand wird geprüft …','Checking server state …')));
  try{const port=await context.ready();if(!alive())return;haBody.replaceChildren();ha=openHaEntities(owner,{place,port,mount:haBody,verifyContext:alive});}
  catch{if(alive()){haStarted=false;haBody.replaceChildren(el('p',say('Nicht verfügbar. Administratorrechte und Profilverbindung prüfen.','Unavailable. Check administrator rights and profile connection.')));}}
 });
 let sourceStarted=false;
 sources.addEventListener('toggle',async()=>{if(!sources.open||sourceStarted)return;sourceStarted=true;await loadSources();});
 async function loadSources(){
  if(!alive())return;
  sourceBody.replaceChildren(el('p',say('Quellen werden geprüft …','Checking sources …')));
  try{
   if(typeof owner._refreshBlitzortungSources!=='function'||typeof owner._blitzortungSourceSnapshot!=='function')throw Error('MA_SOURCE_UNAVAILABLE');
   await owner._refreshBlitzortungSources();if(!alive())return;
   let snapshot=owner._blitzortungSourceSnapshot();
   if(owner.__blitzortungSourceError)throw Error('MA_SOURCE_UNAVAILABLE');
   const entries=(snapshot.entries||[]).filter(e=>typeof e.entryId==='string');sourceBody.replaceChildren();
   sourceBody.append(el('p',say('Gemeinsame Blitzortung-Quelle. Änderungen gelten für alle verwendenden Profile, nicht als eigene Quellenbindung dieses SQLite-Standorts.','Shared Blitzortung source. Changes apply to all profiles using it, not as a separate source binding for this SQLite location.')));
   if(!entries.length){sourceBody.append(el('p',say('Keine bestätigte Blitzortung-Location gefunden. Einrichtung in Home Assistant prüfen.','No confirmed Blitzortung location found. Check setup in Home Assistant.')));const link=el('a',say('Blitzortung in Home Assistant einrichten','Set up Blitzortung in Home Assistant'));link.href='/config/integrations';link.target='_blank';link.rel='noopener';sourceBody.append(link);return;}
   const entryLabel=el('label',say('Blitzortung-Location','Blitzortung location')),entryPicker=el('select');entryPicker.setAttribute('aria-label',entryLabel.textContent);
   entries.forEach((entry,index)=>{const option=el('option',(entry.name||'Blitzortung-Location')+(entries.filter(e=>e.name===entry.name).length>1?' · '+(index+1):''));option.value=entry.entryId;entryPicker.append(option);});entryLabel.append(entryPicker);sourceBody.append(entryLabel);
   entryPicker.value=entries.some(e=>e.entryId===snapshot.selectedSourceEntryId)?snapshot.selectedSourceEntryId:entries[0].entryId;
   const trackerLabel=el('label',say('Quell-Tracker','Source tracker')),tracker=el('select');tracker.setAttribute('aria-label',trackerLabel.textContent);trackerLabel.append(tracker);
   const advanced=el('details'),advancedTitle=el('summary',say('Filter und Blitzzähler','Filters and lightning counter'));advanced.append(advancedTitle);
   const counterLabel=el('label',say('Blitzzähler','Lightning counter')),counter=el('select');counter.setAttribute('aria-label',counterLabel.textContent);counterLabel.append(counter);advanced.append(counterLabel);
   let categories=readTrackerFilter(owner),entry=null,saved=null,draft=null,busy=false;
   const filterNote=el('p');filterNote.role='status';const filters=el('fieldset');filters.append(el('legend',say('Angebotene Standortquellen','Offered location sources')));
   for(const [key,de,note,en,noteEn] of FILTER_CATEGORIES){const label=el('label'),input=el('input');input.type='checkbox';input.checked=categories.includes(key);input.onchange=()=>{categories=[...filters.querySelectorAll('input:checked')].map(n=>n.value);fillTrackers();};input.value=key;label.append(input,document.createTextNode(say(de,en)));label.title=say(note,noteEn);filters.append(label);}
   advanced.append(filters,button(say('Filter im Profil speichern','Save filter in profile'),async()=>{if(!alive())return;try{const vault=owner._settingsVault;vault.setItem(FILTER_KEY,JSON.stringify(categories));if(typeof vault.flush!=='function'||await vault.flush()!==true||vault.dirty)throw Error('not_confirmed');if(alive())filterNote.textContent=say('Filter von Home Assistant bestätigt.','Filter confirmed by Home Assistant.');}catch{if(alive())filterNote.textContent=say('Filter noch nicht bestätigt. Profilverbindung prüfen.','Filter not confirmed yet. Check profile connection.');}}),filterNote);
   const feedback=el('p');feedback.role='status';const actions=el('div');actions.className='gr-ma-bplus-dirty';
   const discard=button(say('Verwerfen','Discard'),()=>{draft={...saved};tracker.value=draft.tracker;counter.value=draft.counter;feedback.textContent='';sync();});
   const apply=button(say('Auswahl übernehmen','Apply selection'),async()=>{
    if(busy||!alive()||!sourceDirty(saved,draft))return;
    busy=true;sync();
    const confirmed=await confirmSource(owner,entry,say,alive);
    if(!confirmed){busy=false;if(alive())sync();return;}
    feedback.textContent=say('Warte auf Bestätigung …','Awaiting confirmation …');
    try{
     await context.assignSource(entry,draft);if(!alive())return;
     await owner._blitzortungEnsureBinding?.({force:true});if(!alive())return;await owner._refreshBlitzortungSources();if(!alive())return;
     const verified=owner._blitzortungSourceSnapshot(),confirmedEntry=verified.entries?.find(e=>e.entryId===entry.entryId);
     const confirmedCounter=verified.counterBindings?.[entry.entryId]?.counterEntityId||'';
     if(owner.__blitzortungSourceError||!confirmedEntry||confirmedEntry.locationEntity!==draft.tracker||draft.counter&&confirmedCounter!==draft.counter)throw Error('not_confirmed');
     entries[entries.findIndex(e=>e.entryId===entry.entryId)]=confirmedEntry;snapshot=verified;entry=confirmedEntry;saved={tracker:draft.tracker,counter:confirmedCounter};draft={...saved};counter.value=saved.counter;
     feedback.textContent=say('Auswahl von Home Assistant bestätigt.','Selection confirmed by Home Assistant.');
    }catch(error){if(alive()){draft={...saved};fillTrackers();counter.value=draft.counter;feedback.textContent=say('Änderung nicht bestätigt. Zuletzt bestätigte Auswahl bleibt angezeigt. ','Change not confirmed. Showing last confirmed selection. ')+sourceFailure(error,say);}}
    finally{busy=false;if(alive())sync();}
   });apply.dataset.action='apply-source';discard.dataset.action='discard-source';actions.append(apply,discard);
   function fillTrackers(){
    if(!entry)return;const chosen=draft?.tracker||saved?.tracker||'',catalog=snapshot.trackerCatalog?.candidates||[],rows=catalog.some(r=>r.entityId===chosen)||!chosen?catalog:[...catalog,{entityId:chosen,label:say('Bisherige Standortreferenz','Previous location reference'),category:'other',available:!!owner._hass.states?.[chosen]}];
    tracker.replaceChildren();const blank=el('option',say('Tracker auswählen','Choose tracker'));blank.value='';tracker.append(blank);
    for(const row of visibleTrackers(rows,categories,chosen)){const option=el('option',(row.label||row.name||say('Standortreferenz','Location reference'))+(!categories.includes(row.category)?say(' · ausgefiltert',' · filtered out'):'')+(row.available===false?say(' · nicht verfügbar',' · unavailable'):''));option.value=row.entityId;option.disabled=row.selectable===false;tracker.append(option);}tracker.value=chosen;sync();
   }
   function sync(){const dirty=!!saved&&sourceDirty(saved,draft);actions.hidden=!dirty;tracker.disabled=busy;counter.disabled=busy;entryPicker.disabled=busy;discard.disabled=busy;const state=owner._hass?.states?.[draft?.tracker];apply.disabled=busy||!dirty||!state||['unknown','unavailable'].includes(state.state);}
   function renderEntry(){entry=entries.find(e=>e.entryId===entryPicker.value);const sensors=(entry.sensors||[]).filter(s=>s.isLightningCounter&&!s.disabled);counter.replaceChildren();const auto=el('option',say('Automatisch','Automatic'));auto.value='';counter.append(auto);for(const sensor of sensors){const option=el('option',sensor.name||say('Blitzzähler','Lightning counter'));option.value=sensor.entityId;option.disabled=sensor.available===false;counter.append(option);}const bound=snapshot.counterBindings?.[entry.entryId]?.counterEntityId||'';saved={tracker:sourceSelection(entry).tracker,counter:bound};draft={...saved};if(bound&&!sensors.some(s=>s.entityId===bound)){const option=el('option',say('Gespeicherter Zähler · nicht verfügbar','Saved counter · unavailable'));option.value=bound;counter.append(option);}counter.value=bound;fillTrackers();feedback.textContent='';}
   entryPicker.onchange=()=>{if(saved&&sourceDirty(saved,draft)&&!window.confirm(say('Nicht übernommene Quellenauswahl verwerfen?','Discard unapplied source selection?'))){entryPicker.value=entry.entryId;return;}renderEntry();};tracker.onchange=()=>{draft.tracker=tracker.value;feedback.textContent='';sync();};counter.onchange=()=>{draft.counter=counter.value;feedback.textContent='';sync();};
   sourceBody.append(trackerLabel,actions,feedback,advanced,button(say('Quellen erneut prüfen','Check sources again'),()=>{if(!busy)void loadSources();}));renderEntry();
  }catch{if(alive()){sourceStarted=false;sourceBody.replaceChildren(el('p',say('Quellenstatus nicht verfügbar. Verbindung und Administratorrechte prüfen.','Source status unavailable. Check connection and administrator rights.')));}}
 }
 return {dispose(){dead=true;ha?.dispose();}};
}
