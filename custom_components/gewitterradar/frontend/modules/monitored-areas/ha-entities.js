// Admin switch for the optional HA entities of one location, with the recorder hint.
// Read-only apart from that one switch. Server values are rendered as text only.
import {translate,usesGerman} from './i18n.js?v=41465r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41465r1';
import {createLoader} from './loading.js?v=41465r1';

export const RECORDER_YAML=`recorder:
  exclude:
    entity_globs:
      - sensor.gr_*
      - binary_sensor.gr_*
`;

export function openHaEntities(owner,{place,port,anchor,verifyContext=()=>true}={}){
 if(!owner?.shadow||!place?.uid||typeof port?.entitiesGet!=='function')return null;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 owner.shadow.getElementById('gr-ma-entities')?.remove();
 const dialog=premiumDialog(owner,t('HA-Entitäten · ','HA entities · ')+place.name,{anchor,valid:verifyContext});
 dialog.overlay.id='gr-ma-entities';
 const label=el('label'),box=el('input'),status=el('p');box.type='checkbox';box.disabled=true;status.setAttribute('role','status');
 label.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px';
 label.append(box,document.createTextNode(t('HA-Entitäten bereitstellen','Provide HA entities')));
 const about=el('p',t('Aus ist Standard. Eingeschaltet sind Name, Koordinaten und Blitzwerte dieses Standorts für alle Home-Assistant-Benutzer sichtbar. Beim Ausschalten werden die Entitäten deaktiviert, nicht gelöscht.','Off by default. When on, name, coordinates and lightning values of this location are visible to all Home Assistant users. Switching off disables the entities, it does not delete them.'));
 const recorder=el('p',t('Freiwillig: Diese Entitäten nicht aufzeichnen. Den Block in configuration.yaml in eine vorhandene „recorder:“-Konfiguration einfügen, nicht ersetzen. GewitterRadar ändert die Datei nicht. Er trifft auch andere Entitäten, die mit „gr_“ beginnen.','Optional: do not record these entities. Merge this into an existing "recorder:" section of configuration.yaml, do not replace it. GewitterRadar does not change the file. It also matches other entities starting with "gr_".'));
 const code=el('pre',RECORDER_YAML);code.style.cssText='overflow:auto;padding:10px;border:1px solid #997749;border-radius:9px;user-select:all';
 const copy=el('button',t('Block kopieren','Copy block'));copy.type='button';
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(RECORDER_YAML);status.textContent=t('Kopiert.','Copied.');}catch{status.textContent=t('Kopieren nicht möglich. Bitte den Block markieren.','Copy not available. Please select the block.');}};
 const loader=createLoader({en,language});
 dialog.body.append(label,loader.element,status,about,recorder,code,copy);
 let state=null;
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 async function load(message=''){
  box.disabled=true;
  try{const next=await port.entitiesGet(place.uid);if(!alive())return;state=next;box.checked=next.enabled;box.disabled=false;status.textContent=message;}
  catch{if(alive())status.textContent=t('Der Zustand kann nicht geladen werden (Administratorrechte nötig).','The state cannot be loaded (administrator rights required).');}
 }
 box.onchange=async()=>{
  const enabled=box.checked;box.disabled=true;status.textContent='';loader.start(t('Wird gespeichert …','Saving …'));
  try{await port.entitiesSet(place.uid,enabled,state.revision);if(!alive())return;await load(enabled?t('Eingeschaltet. Nach erneutem Einschalten kann Home Assistant bis zu 30 Sekunden brauchen.','Switched on. After re-enabling, Home Assistant may take up to 30 seconds.'):t('Ausgeschaltet.','Switched off.'));}
  catch{if(alive())await load(t('Nicht gespeichert. Es wurde nichts verändert.','Not saved. Nothing was changed.'));}
  finally{loader.stop();}
 };
 void load();
 return dialog;
}
