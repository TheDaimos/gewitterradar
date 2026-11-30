import {element as el,premiumDialog} from './premium-dialog.js?v=41442r1';
export function profileLabels(users){
 const all=users.flatMap(u=>u.profiles.map(p=>({...p,userId:u.id,label:(p.name?.trim()||'Unbenanntes Profil')+' ('+(u.name?.trim()||'Home Assistant')+')'})));
 const totals=new Map(),counts=new Map();for(const p of all)totals.set(p.label,(totals.get(p.label)||0)+1);
 for(const p of all){const label=p.label;counts.set(label,(counts.get(label)||0)+1);if(totals.get(label)>1)p.label+=' · '+counts.get(label);}
 return all;
}
export async function openProfileCopy(owner,{anchor,listShareTargets,copyProfile,valid,refresh,mount}={}){
 const d=mount?{overlay:mount,body:el('div'),footer:el('footer'),close:()=>mount.replaceChildren()}:premiumDialog(owner,'Berechtigungen kopieren',{anchor,valid});
 if(mount){d.body.className='gr-ma039-body';mount.replaceChildren(d.body,d.footer);mount.classList.add('gr-ma039-panel');mount.style.cssText='border:0;box-shadow:none;width:100%;max-height:none;background:transparent';}
 const identity={user:owner._hass?.user?.id,profile:owner._settingsVault?.profile?.id};
 const current=()=>d.overlay.isConnected&&valid()&&identity.user===owner._hass?.user?.id&&identity.profile===owner._settingsVault?.profile?.id;
 const source=el('select'),target=el('select');
 for(const [title,note,picker] of [
  ['Quellprofil – Von welchem Profil kopieren?','Wähle das Profil, dessen Standortberechtigungen übernommen werden sollen.',source],
  ['Zielprofil – In welches Profil kopieren?','Wähle das Profil, das diese Standortberechtigungen erhalten soll.',target]]){
  if(picker===target){const arrow=el('p','↓');arrow.setAttribute('aria-hidden','true');arrow.style.cssText='text-align:center;color:#d4b66f;font-size:24px';d.body.append(arrow);}
  const label=el('label',title);label.append(el('small',note),picker);d.body.append(label);
 }
 const advanced=el('details');advanced.append(el('summary','Erweiterte Optionen'));
 const replace=el('input');replace.type='checkbox';const replaceLabel=el('label');replaceLabel.append(replace,el('span','Berechtigungen ersetzen'));
 advanced.append(replaceLabel,el('small','Standard: Berechtigungen ergänzen. Bestehende Standortzugriffe des Zielprofils bleiben erhalten. Beim Ersetzen entfallen zusätzliche Zugriffe des Zielprofils.'));
 d.body.append(advanced,el('p','Übertragen werden ausschließlich Zugriffe auf GR-Standorte. Benachrichtigungen, persönliche Einstellungen und Home-Assistant-Rechte werden nicht kopiert.'));
 const result=el('div'),status=el('p');status.role='status';d.body.append(result,status);
 const confirmed=el('input');confirmed.type='checkbox';const confirmLabel=el('label');confirmLabel.append(confirmed,el('span','Ich bestätige das Ersetzen der angezeigten Standortberechtigungen.'));confirmLabel.hidden=true;d.body.append(confirmLabel);
 const preview=el('button','Auswirkungen anzeigen'),apply=el('button','Berechtigungen ergänzen');preview.type=apply.type='button';apply.disabled=preview.disabled=true;d.footer.append(preview,apply);
 let profiles=[],proof=null,busy=false,generation=0;
 const payload=()=>{const a=profiles[Number(source.value)],b=profiles[Number(target.value)];return {source_user_id:a.userId,source_profile_id:a.id,target_user_id:b.userId,target_profile_id:b.id,mode:replace.checked?'replace':'append'};};
 const validPair=()=>source.value!==''&&target.value!==''&&!!profiles[Number(source.value)]&&!!profiles[Number(target.value)]&&source.value!==target.value;
 const reset=()=>{generation++;proof=null;result.replaceChildren();confirmed.checked=false;confirmLabel.hidden=true;apply.disabled=true;preview.disabled=busy||!validPair();apply.textContent=replace.checked?'Berechtigungen ersetzen':'Berechtigungen ergänzen';};
 for(const n of [source,target,replace])n.onchange=reset;
 confirmed.onchange=()=>apply.disabled=busy||!proof||proof.blocked.length>0||replace.checked&&!confirmed.checked;
 preview.onclick=async()=>{
  if(busy||!current()||!validPair())return;
  proof=null;confirmed.checked=false;confirmLabel.hidden=true;
  const run=++generation;busy=true;preview.disabled=true;apply.disabled=true;status.textContent='Vorschau wird geprüft …';
  try{
   const p=await copyProfile(payload());if(!current()||run!==generation)return;proof=p;result.replaceChildren();
   for(const [key,label] of [['add','Zugriff ergänzen'],['remove','Zugriff entfernen'],['blocked','Geschützt: letzter Profilzugriff']]){
    const section=el('section');section.append(el('strong',label+' ('+p[key].length+')'));const list=el('ul');for(const row of p[key])list.append(el('li',row.name));section.append(list);result.append(section);
   }
   confirmLabel.hidden=!replace.checked;apply.disabled=p.blocked.length>0||replace.checked;
   status.textContent=p.blocked.length?'Ersetzen ist gesperrt, weil ein Standort sonst seinen letzten Profilzugriff verlieren würde. Weise ihn zunächst einem weiteren Profil zu.':'Vorschau gilt zwei Minuten. Prüfe die angezeigten Standorte vor der Übernahme.';
  }catch{if(current())status.textContent='Vorschau nicht verfügbar. Profilzugriff und abgeschlossene Standortmigration prüfen.';}
  finally{busy=false;if(current()){preview.disabled=!validPair();(apply.disabled?preview:apply).focus({preventScroll:true});}}
 };
 apply.onclick=async()=>{
  if(busy||apply.disabled||!proof||!current())return;
  busy=true;apply.disabled=preview.disabled=true;source.disabled=target.disabled=replace.disabled=true;
  try{const answer=await copyProfile({...payload(),nonce:proof.nonce,explicit_final:replace.checked&&confirmed.checked},true);if(!current())return;proof=null;result.replaceChildren();status.textContent=answer.added+' Standortzugriffe ergänzt, '+answer.removed+' entfernt.';await refresh?.();}
  catch{if(current())status.textContent='Keine Übernahme bestätigt. Bitte eine neue Vorschau erstellen; der Stand kann sich geändert haben.';proof=null;}
  finally{busy=false;if(current()){source.disabled=target.disabled=replace.disabled=false;preview.disabled=!validPair();apply.disabled=true;preview.focus({preventScroll:true});}}
 };
 try{
  const users=await listShareTargets(null),loaded=[];
  // Bounded sequential requests avoid overwhelming the HA connection.
  for(const user of users){if(!current())return d;loaded.push({...user,profiles:await listShareTargets(user.id)});}
  if(!current())return d;profiles=profileLabels(loaded);
  for(const picker of [source,target])for(const [i,p] of profiles.entries()){const option=el('option',p.label);option.value=String(i);picker.append(option);}
  const active=profiles.findIndex(p=>p.id===identity.profile&&p.userId===identity.user);if(active>=0)source.value=String(active);
  target.value=String(profiles.findIndex((p,i)=>i!==Number(source.value)));reset();status.textContent=profiles.length>1?'':'Zum Kopieren werden zwei aktive GR-Profile benötigt.';
 }catch{if(current())status.textContent='Profilverzeichnis konnte nicht geladen werden. Bitte Verbindung und Administratorberechtigung prüfen.';}
 return d;
}
