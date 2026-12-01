import {element as el,premiumDialog} from './premium-dialog.js?v=41444r1';
export const FILTER_KEY='gewitterradar:tracker-filter:v1';
export const FILTER_CATEGORIES=Object.freeze([
 ['blitzortung','Blitzortung','In Blitzortung.org eingerichtete Locations und ihre Standortreferenzen.'],
 ['gewitterradar','GewitterRadar','Weitere von GewitterRadar verwaltete Standortgeräte.'],
 ['devices','Geräte','Geräte aus der Home-Assistant-Geräteverwaltung.'],
 ['persons','Personen','In Home Assistant eingerichtete Personen.'],
 ['places','Orte','In Home Assistant eingerichtete Zonen.'],
 ['other','Sonstige','Weitere Standortgeräte ohne Gerätezuordnung.']]);
export const normalizeFilter=value=>Array.isArray(value)?[...new Set(value.filter(k=>FILTER_CATEGORIES.some(c=>c[0]===k)))]:['blitzortung'];
export function readTrackerFilter(owner){try{return normalizeFilter(JSON.parse(owner._settingsVault?.getItem(FILTER_KEY)||'null'));}catch{return ['blitzortung'];}}
export function visibleTrackers(rows,categories,saved=''){
 const seen=new Set();return rows.filter(row=>{
  if(seen.has(row.entityId)||!categories.includes(row.category)&&row.entityId!==saved)return false;
  seen.add(row.entityId);return true;
 });
}
export function openTrackerFilter(owner,{anchor,onApply,valid=()=>true}={}){
 const dialog=premiumDialog(owner,'Tracker-Filter',{anchor,valid});
 const draft=new Set(readTrackerFilter(owner)),inputs=new Map();
 dialog.body.append(el('p','Wähle, welche Standortquellen angeboten werden. Gespeicherte Zuordnungen bleiben erhalten. Der Blitzempfang wird nicht verändert.'));
 for(const [key,title,note] of FILTER_CATEGORIES){const label=el('label'),input=el('input');input.type='checkbox';input.checked=draft.has(key);input.onchange=()=>input.checked?draft.add(key):draft.delete(key);inputs.set(key,input);label.append(input,el('strong',title),el('small',note));dialog.body.append(label);}
 const set=keys=>{draft.clear();for(const key of keys)draft.add(key);for(const [key,input] of inputs)input.checked=draft.has(key);};
 const action=(title,fn)=>{const b=el('button',title);b.type='button';b.onclick=fn;dialog.footer.append(b);return b;};
 action('Alle auswählen',()=>set(FILTER_CATEGORIES.map(c=>c[0])));
 action('Standard wiederherstellen',()=>set(['blitzortung']));
 const status=el('p');status.role='status';dialog.body.append(status);
 action('Filterauswahl übernehmen',()=>{
  if(!valid()){dialog.close();return;}
  try{if(!owner._settingsVault)throw Error();owner._settingsVault.setItem(FILTER_KEY,JSON.stringify([...draft]));onApply?.([...draft]);dialog.close();}
  catch{status.textContent='Filter konnte nicht im Profil gespeichert werden. Bitte Profilverbindung prüfen.';}
 });
 return dialog;
}
