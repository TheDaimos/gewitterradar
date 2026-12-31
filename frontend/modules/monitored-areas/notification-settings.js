// MA B2: own notification targets and settings per location. Nothing is sent from here.
import {element as el,premiumDialog} from './premium-dialog.js?v=41458r1';
import {migrationRequestUUID as createRequestId} from './migration-wizard.js?v=41458r1';

const words={
 de:{title:'Benachrichtigungen',busy:'Wird geladen …',mode:'Benachrichtigung',log:'Nur protokollieren',storm:'Erste Meldung',strikes:'Jede Blitzmeldung',both:'Erste Meldung und jede Blitzmeldung',
  devices:'Meine Geräte',none:'Kein passendes Gerät gefunden. Nötig ist die Home-Assistant-App, angemeldet mit diesem Benutzer, mit erlaubten Benachrichtigungen.',gone:'Nicht mehr verfügbares Gerät',
  closure:'Abschlussmeldung senden',quiet:'Abschluss nach Ruhezeit (Minuten)',critical:'Kritische Benachrichtigung',criticalNo:'Keines der gewählten Geräte unterstützt das.',status:'Bei Unterbrechung der Quelle informieren',
  save:'Speichern',saved:'Gespeichert.',failed:'Speichern fehlgeschlagen.',load:'Einstellungen nicht verfügbar.',noSend:'Diese Version speichert nur. Es wird noch nichts versendet.',pick:'Bitte mindestens ein Gerät wählen.',
  connected:'Quelle: Verbindung besteht.',disturbed:'Quelle: Verbindung gestört.',unknown:'Quelle: Status unbekannt.',proven:'Blitzempfang nachgewiesen.',unproven:'Seit der letzten Unterbrechung kein Blitzempfang nachgewiesen – das ist kein Ausfall.',coverage:'Eine vollständige Datenabdeckung ist nicht nachweisbar.'},
 en:{title:'Notifications',busy:'Loading …',mode:'Notification',log:'Log only',storm:'First message',strikes:'Every strike',both:'First message and every strike',
  devices:'My devices',none:'No suitable device. The Home Assistant app signed in as this user with notifications allowed is required.',gone:'Device no longer available',
  closure:'Send closing message',quiet:'Close after quiet time (minutes)',critical:'Critical notification',criticalNo:'None of the selected devices supports this.',status:'Tell me when the source is interrupted',
  save:'Save',saved:'Saved.',failed:'Saving failed.',load:'Settings not available.',noSend:'This version only stores the settings. Nothing is sent yet.',pick:'Choose at least one device.',
  connected:'Source: connected.',disturbed:'Source: connection disturbed.',unknown:'Source: status unknown.',proven:'Strike reception proven.',unproven:'No strike received since the last interruption – that is not an outage.',coverage:'Complete data coverage cannot be proven.'}
};

export function openNotificationSettings(owner,{placeName='',load,save:persist,verifyContext}={}){
 if(!owner?.shadow||![load,persist,verifyContext].every(f=>typeof f==='function'))return null;
 owner.shadow.getElementById('gr-ma-notifications')?.remove();
 const t=/Deutsch|Boarisch|Platt|Sächs|Schwäb/i.test(owner._languageValue?.()||'Deutsch')?words.de:words.en;
 const dialog=premiumDialog(owner,t.title+(placeName?' · '+placeName:''),{valid:verifyContext});
 if(!dialog)return null;
 dialog.overlay.id='gr-ma-notifications';
 const {body,footer}=dialog;
 const feedback=el('p');feedback.setAttribute('role','status');
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 const option=(value,label)=>{const o=el('option',label);o.value=String(value);return o;};
 const toggle=(text,checked)=>{const label=el('label'),box=el('input');box.type='checkbox';box.checked=!!checked;label.append(box,el('span',' '+text));return {label,box};};
 async function render(message=''){
  body.replaceChildren(el('p',t.busy));footer.replaceChildren();
  let state;
  try{state=await load();}catch{if(alive())body.replaceChildren(el('p',t.load));return;}
  if(!alive())return;
  const pref=state.preferences,source=state.source;
  const mode=el('select');mode.append(option('off',t.log),option('storm',t.storm),option('strikes',t.strikes),option('both',t.both));
  mode.value=pref.push_enabled?pref.notification_mode:'off';
  const modeLabel=el('label',t.mode);modeLabel.append(mode);
  const chosen=new Set(state.targets.selected.map(x=>x.key));
  const all=[...state.targets.available,...state.targets.selected.filter(x=>!x.available)];
  const devices=el('fieldset');devices.append(el('legend',t.devices));
  const boxes=all.map(target=>{
   const gone=!state.targets.available.some(x=>x.key===target.key);
   const item=toggle(gone?t.gone:target.name,chosen.has(target.key));devices.append(item.label);
   return {...target,box:item.box};
  });
  if(!all.length)devices.append(el('p',t.none));
  const closure=toggle(t.closure,pref.closure_enabled),status=toggle(t.status,pref.status_push),critical=toggle(t.critical,pref.critical_enabled);
  const quiet=el('select');for(let m=15;m<=60;m+=5)quiet.append(option(m,m));quiet.value=String(pref.quiet_minutes);
  const quietLabel=el('label',t.quiet);quietLabel.append(quiet);
  const criticalHint=el('p',t.criticalNo);
  const reflect=()=>{
   const supported=boxes.some(b=>b.box.checked&&b.critical_supported);
   critical.box.disabled=!supported&&!critical.box.checked;criticalHint.hidden=supported;
  };
  for(const item of boxes)item.box.addEventListener('change',reflect);
  critical.box.addEventListener('change',reflect);reflect();
  body.replaceChildren(el('p',t.noSend),modeLabel,devices,closure.label,quietLabel,critical.label,criticalHint,status.label);
  if(source)body.append(el('p',[t[source.connection]||t.unknown,source.reception_proven?t.proven:t.unproven,t.coverage].join(' ')));
  body.append(feedback);feedback.textContent=message;
  const save=el('button',t.save);save.type='button';footer.append(save);
  save.onclick=async()=>{
   if(!alive()||save.disabled)return;
   const targets=boxes.filter(b=>b.box.checked).map(b=>b.key),push=mode.value!=='off';
   if(push&&!boxes.some(b=>b.box.checked&&state.targets.available.some(x=>x.key===b.key))){feedback.textContent=t.pick;return;}
   save.disabled=true;
   try{
    // One request for devices and settings. While push is off the chosen mode is kept.
    await persist(state.link_id,targets,{push_enabled:push?1:0,notification_mode:push?mode.value:pref.notification_mode,
     closure_enabled:closure.box.checked?1:0,quiet_minutes:Number(quiet.value),
     critical_enabled:critical.box.checked?1:0,status_push:status.box.checked?1:0},pref.revision,createRequestId());
    if(alive())await render(t.saved);
   }catch{if(alive())await render(t.failed);}
  };
 }
 void render();
 return dialog.overlay;
}
