import {translate} from './i18n.js?v=41469r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41469r1';
export const FILTER_KEY='gewitterradar:tracker-filter:v1';
// [key, German title, German note, English title, English note]
export const FILTER_CATEGORIES=Object.freeze([
 ['blitzortung','Blitzortung','In Blitzortung.org eingerichtete Locations und ihre Standortreferenzen.','Blitzortung','Locations set up in Blitzortung.org and their location references.'],
 ['gewitterradar','GewitterRadar','Weitere von GewitterRadar verwaltete Standortgeräte.','GewitterRadar','Further location devices managed by GewitterRadar.'],
 ['devices','Geräte','Geräte aus der Home-Assistant-Geräteverwaltung.','Devices','Devices from the Home Assistant device registry.'],
 ['persons','Personen','In Home Assistant eingerichtete Personen.','Persons','Persons set up in Home Assistant.'],
 ['places','Orte','In Home Assistant eingerichtete Zonen.','Places','Zones set up in Home Assistant.'],
 ['other','Sonstige','Weitere Standortgeräte ohne Gerätezuordnung.','Other','Further location devices without a device assignment.']]);
export const normalizeFilter=value=>Array.isArray(value)?[...new Set(value.filter(k=>FILTER_CATEGORIES.some(c=>c[0]===k)))]:['blitzortung'];
export function readTrackerFilter(owner){try{return normalizeFilter(JSON.parse(owner._settingsVault?.getItem(FILTER_KEY)||'null'));}catch{return ['blitzortung'];}}
export function visibleTrackers(rows,categories,saved=''){
 const seen=new Set();return rows.filter(row=>{
  if(seen.has(row.entityId)||!categories.includes(row.category)&&row.entityId!==saved)return false;
  seen.add(row.entityId);return true;
 });
}
export function openTrackerFilter(owner,{anchor,onApply,valid=()=>true}={}){
 const language=owner._languageValue?.()||'Deutsch',say=(de,en)=>translate(language,de,en);
 const dialog=premiumDialog(owner,say('Tracker-Filter','Tracker filter'),{anchor,valid});
 const draft=new Set(readTrackerFilter(owner)),inputs=new Map();
 dialog.body.append(el('p',say('Wähle, welche Standortquellen angeboten werden. Gespeicherte Zuordnungen bleiben erhalten. Der Blitzempfang wird nicht verändert.','Choose which location sources are offered. Saved assignments are kept. Lightning reception is not changed.')));
 for(const [key,title,note,titleEn,noteEn] of FILTER_CATEGORIES){const label=el('label'),input=el('input');input.type='checkbox';input.checked=draft.has(key);input.onchange=()=>input.checked?draft.add(key):draft.delete(key);inputs.set(key,input);label.append(input,el('strong',say(title,titleEn)),el('small',say(note,noteEn)));dialog.body.append(label);}
 const set=keys=>{draft.clear();for(const key of keys)draft.add(key);for(const [key,input] of inputs)input.checked=draft.has(key);};
 const action=(title,fn)=>{const b=el('button',title);b.type='button';b.onclick=fn;dialog.footer.append(b);return b;};
 action(say('Alle auswählen','Select all'),()=>set(FILTER_CATEGORIES.map(c=>c[0])));
 action(say('Standard wiederherstellen','Restore default'),()=>set(['blitzortung']));
 const status=el('p');status.role='status';dialog.body.append(status);
 action(say('Filterauswahl übernehmen','Apply filter'),()=>{
  if(!valid()){dialog.close();return;}
  try{if(!owner._settingsVault)throw Error();owner._settingsVault.setItem(FILTER_KEY,JSON.stringify([...draft]));onApply?.([...draft]);dialog.close();}
  catch{status.textContent=say('Filter konnte nicht im Profil gespeichert werden. Bitte Profilverbindung prüfen.','The filter could not be saved in the profile. Please check the profile connection.');}
 });
 return dialog;
}
