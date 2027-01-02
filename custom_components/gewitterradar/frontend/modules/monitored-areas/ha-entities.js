// Admin switch for the optional HA entities of one location, with the recorder hint.
// Read-only apart from that one switch. Server values are rendered as text only.
import {translate,usesGerman} from './i18n.js?v=41489r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41489r1';
import {createLoader} from './loading.js?v=41489r1';

export const RECORDER_YAML=`recorder:
  exclude:
    entity_globs:
      - sensor.gr_*
      - binary_sensor.gr_*
`;

export function openHaEntities(owner,{place,port,anchor,mount,verifyContext=()=>true}={}){
 if(!owner?.shadow||!place?.uid||typeof port?.entitiesGet!=='function')return null;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 if(!mount)owner.shadow.getElementById('gr-ma-entities')?.__dispose?.();
 const loader=createLoader({en,language});
 const dialog=mount?{overlay:mount,body:mount,close:()=>loader.stop()}:premiumDialog(owner,t('HA-Entitäten · ','HA entities · ')+place.name,{anchor,valid:verifyContext,onClose:()=>loader.stop()});
 if(!mount)dialog.overlay.id='gr-ma-entities';
 const label=el('label'),box=el('input'),status=el('p');box.type='checkbox';box.disabled=true;status.setAttribute('role','status');
 label.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px';
 label.append(box,document.createTextNode(t('Standort-Entitäten bereitstellen','Provide location entities')));
 const about=el('p',t('Aus ist Standard. Eingeschaltet sind Name, Koordinaten und Blitzwerte dieses Standorts für alle Home-Assistant-Benutzer sichtbar. Beim Ausschalten werden die Entitäten deaktiviert, nicht gelöscht.','Off by default. When on, name, coordinates and lightning values of this location are visible to all Home Assistant users. Switching off disables the entities, it does not delete them.'));
 const recorder=el('p',t('Freiwillig: Diese Entitäten nicht aufzeichnen. Den Block in configuration.yaml in eine vorhandene „recorder:“-Konfiguration einfügen, nicht ersetzen. GewitterRadar ändert die Datei nicht. Er trifft auch andere Entitäten, die mit „gr_“ beginnen.','Optional: do not record these entities. Merge this into an existing "recorder:" section of configuration.yaml, do not replace it. GewitterRadar does not change the file. It also matches other entities starting with "gr_".'));
 const code=el('pre',RECORDER_YAML);code.style.cssText='overflow:auto;padding:10px;border:1px solid #997749;border-radius:9px;user-select:all';
 const copy=el('button',t('Block kopieren','Copy block'));copy.type='button';
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(RECORDER_YAML);status.textContent=t('Kopiert.','Copied.');}catch{status.textContent=t('Kopieren nicht möglich. Bitte den Block markieren.','Copy not available. Please select the block.');}};
 // Event bus: its own opt-in, stored per location, off by default.
 const eventLabel=el('label'),eventBox=el('input'),eventStatus=el('p');eventBox.type='checkbox';eventBox.disabled=true;eventStatus.setAttribute('role','status');
 eventLabel.style.cssText=label.style.cssText;
 eventLabel.append(eventBox,document.createTextNode(t('HA-Events senden','Send HA events')));
 const eventAbout=el('p',t('Aus ist Standard. Eingeschaltet meldet der Standort Blitze, Gewitterbeginn und -ende sowie Störungen auf dem Home-Assistant-Event-Bus. Name und Entfernung sind für alle Automationen sichtbar, Blitzkoordinaten werden nicht gesendet.','Off by default. When on, this location reports strikes, storm start and end and disruptions on the Home Assistant event bus. Name and distance are visible to every automation, strike coordinates are not sent.'));
 const events=typeof port.eventsGet==='function'?[eventLabel,eventStatus,eventAbout]:[];
 const recorderDetails=el('details'),recorderSummary=el('summary',t('Recorder · Optionale Aufzeichnung','Recorder · Optional recording'));recorderDetails.append(recorderSummary,recorder,code,copy);
 dialog.body.append(label,loader.element,status,about,...events,recorderDetails);
 let state=null,eventState=null,writing=false,entitiesValid=false,eventsValid=false;
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 const sync=()=>{const ready=entitiesValid&&(!events.length||eventsValid);box.disabled=writing||!ready;eventBox.disabled=writing||!ready;};
 async function load(message=''){
  entitiesValid=false;sync();
  try{const next=await port.entitiesGet(place.uid);if(!alive())return;state=next;box.checked=next.enabled;entitiesValid=true;sync();status.textContent=message;}
  catch{if(alive()){box.checked=state?.enabled??false;status.textContent=t('Der Zustand kann nicht geladen werden (Administratorrechte nötig).','The state cannot be loaded (administrator rights required).');}}
 }
 box.onchange=async()=>{
  if(!alive()||!state)return;
  if(box.checked&&!window.confirm(t('Standort-Entitäten einschalten? Name, Koordinaten und Blitzwerte sind dann für alle Home-Assistant-Benutzer sichtbar.','Enable location entities? Name, coordinates and lightning values will be visible to all Home Assistant users.'))){box.checked=state.enabled;return;}
  const enabled=box.checked;box.disabled=true;status.textContent='';loader.start(t('Wird gespeichert …','Saving …'));
  try{await port.entitiesSet(place.uid,enabled,state.revision);if(!alive())return;await load(enabled?t('Eingeschaltet. Nach erneutem Einschalten kann Home Assistant bis zu 30 Sekunden brauchen.','Switched on. After re-enabling, Home Assistant may take up to 30 seconds.'):t('Ausgeschaltet.','Switched off.'));}
  catch{if(alive())await load(t('Änderung nicht bestätigt. Angezeigt wird der erneut geladene Serverstand.','Change not confirmed. Showing the reloaded server state.'));}
  finally{loader.stop();}
 };
 async function loadEvents(message=''){
  eventsValid=false;sync();
  try{const next=await port.eventsGet(place.uid);if(!alive())return;eventState=next;eventBox.checked=next.enabled;eventsValid=true;sync();eventStatus.textContent=message;}
  catch{if(alive()){eventBox.checked=eventState?.enabled??false;eventStatus.textContent=t('Der Zustand kann nicht geladen werden (Administratorrechte nötig).','The state cannot be loaded (administrator rights required).');}}
 }
 eventBox.onchange=async()=>{
  if(!alive()||!eventState)return;
  if(eventBox.checked&&!window.confirm(t('HA-Events einschalten? Standortname und Entfernung sind dann für alle Automationen sichtbar.','Enable HA events? Location name and distance will be visible to all automations.'))){eventBox.checked=eventState.enabled;return;}
  const enabled=eventBox.checked;eventBox.disabled=true;eventStatus.textContent='';
  try{await port.eventsSet(place.uid,enabled,eventState.revision);if(!alive())return;await loadEvents(enabled?t('Eingeschaltet.','Switched on.'):t('Ausgeschaltet.','Switched off.'));}
  catch{if(alive())await loadEvents(t('Änderung nicht bestätigt. Serverstand erneut laden.','Change not confirmed. Reload server state.'));}
  // The shared revision moved: the entity switch has to read it again.
  if(alive())await load(status.textContent);
 };
 const entitiesChanged=box.onchange;
 const eventsChanged=eventBox.onchange;
 async function change(run,after){
  if(writing||!alive()){box.checked=state?.enabled??false;eventBox.checked=eventState?.enabled??false;return;}
  writing=true;sync();dialog.body.setAttribute('aria-busy','true');
  try{await run();if(alive())await after?.();}
  finally{writing=false;if(alive()){sync();dialog.body.removeAttribute('aria-busy');}}
 }
 box.onchange=()=>change(entitiesChanged,()=>events.length?loadEvents(eventStatus.textContent):undefined);
 eventBox.onchange=()=>change(eventsChanged);
 void load();if(events.length)void loadEvents();
 return {...dialog,dispose:()=>loader.stop()};
}
