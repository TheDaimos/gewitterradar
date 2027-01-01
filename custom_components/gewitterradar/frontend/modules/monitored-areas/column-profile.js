// Chooses and stores the CSV columns per profile and place (MA-041).
// Stored in the profile's own display settings; no reports are touched.
import {translate} from './i18n.js?v=41473r1';
import {element as el} from './premium-dialog.js?v=41473r1';
import {COLUMNS,FULL_COLUMNS,STANDARD_COLUMNS,validColumns} from './journal-export.js?v=41473r1';

const KEY='csv_export';
const parse=value=>{try{const data=typeof value==='string'?JSON.parse(value):value;return data&&typeof data==='object'&&!Array.isArray(data)?data:{};}catch{return {};}};
export const columnsOf=profile=>profile.mode==='standard'?STANDARD_COLUMNS:profile.mode==='custom'&&profile.columns.length?profile.columns:FULL_COLUMNS;
export const profileFrom=settings=>{const stored=parse(settings)[KEY]||{};
 return {mode:['standard','full','custom'].includes(stored.mode)?stored.mode:'full',columns:validColumns(stored.columns)};};

export function createColumnProfile({port,locationId,en=false,language=en?'English':'Deutsch'}){
 const t=(de,english)=>translate(language,de,english),profile={mode:'full',columns:[]};
 const element=el('details'),status=el('p'),list=el('div'),mode=el('select');element.className='gr-ma-jcolumns';status.setAttribute('role','status');
 for(const [value,text] of [['full',t('Vollprofil (alle Spalten)','Full (all columns)')],['standard',t('Standard','Standard')],['custom',t('Benutzerdefiniert','Custom')]]){const option=el('option',text);option.value=value;mode.append(option);}
 const label=el('label',t('Profil','Profile'));label.append(mode);
 const save=el('button',t('Auswahl speichern','Save selection'));save.type='button';
 element.append(el('summary',t('CSV-Spalten','CSV columns')),label,list,save,status);
 const order=()=>[...profile.columns,...FULL_COLUMNS.filter(key=>!profile.columns.includes(key))];
 function render(focus){
  mode.value=profile.mode;list.replaceChildren();list.hidden=profile.mode!=='custom';
  for(const key of order()){
   const row=el('div'),wrap=el('label'),box=el('input'),name=t(...COLUMNS[key]);row.style.cssText='display:flex;align-items:center;gap:6px';
   box.type='checkbox';box.checked=profile.columns.includes(key);wrap.style.cssText='flex:1;display:flex;align-items:center;gap:8px;min-height:44px;margin:0';wrap.append(box,document.createTextNode(name));
   box.onchange=()=>{profile.columns=box.checked?[...profile.columns,key]:profile.columns.filter(k=>k!==key);render(key);};
   const move=(step,text,title)=>{const b=el('button',text);b.type='button';b.title=title;b.setAttribute('aria-label',`${name}: ${title}`);b.style.cssText='min-width:44px;min-height:44px';
    const index=profile.columns.indexOf(key);b.disabled=index<0||index+step<0||index+step>=profile.columns.length;
    b.onclick=()=>{const next=[...profile.columns];[next[index],next[index+step]]=[next[index+step],next[index]];profile.columns=next;render(key);};return b;};
   row.dataset.key=key;row.append(wrap,move(-1,'↑',t('nach oben','move up')),move(1,'↓',t('nach unten','move down')));list.append(row);
  }
  if(focus)list.querySelector(`[data-key="${focus}"] input`)?.focus({preventScroll:true});
 }
 mode.onchange=()=>{profile.mode=mode.value;if(profile.mode==='custom'&&!profile.columns.length)profile.columns=[...STANDARD_COLUMNS];render();};
 const stored=typeof port.getPreferences==='function'&&typeof port.updatePreferences==='function';
 save.hidden=!stored;
 save.onclick=async()=>{
  save.disabled=true;
  try{const current=await port.getPreferences(locationId);
   // Keep every other display setting of this profile.
   const next={...parse(current.display_settings_json),[KEY]:{mode:profile.mode,columns:profile.columns}};
   await port.updatePreferences(current.link_id,{display_settings_json:JSON.stringify(next)},current.revision);status.textContent=t('Gespeichert.','Saved.');}
  catch{status.textContent=t('Nicht gespeichert. Die Auswahl gilt nur für dieses Fenster.','Not saved. The selection applies to this window only.');}
  finally{save.disabled=false;}
 };
 render();
 if(stored)void port.getPreferences(locationId).then(current=>{Object.assign(profile,profileFrom(current.display_settings_json));render();}).catch(()=>{});
 return {element,columns:()=>columnsOf(profile)};
}
