import {localize} from './i18n.js?v=41483r1';
// MA B2: own notification targets and settings per location. Nothing is sent from here.
import {element as el,premiumDialog} from './premium-dialog.js?v=41483r1';
import {migrationRequestUUID as createRequestId} from './migration-wizard.js?v=41483r1';

const words={
 de:{title:'Benachrichtigungen',busy:'Wird geladen …',mode:'Benachrichtigung',log:'Nur protokollieren',storm:'Erste Meldung (empfohlen)',strikes:'Jede Blitzmeldung',both:'Erste Meldung und jede Blitzmeldung',
  devices:'Meine Geräte',none:'Kein passendes Gerät gefunden. Nötig ist die Home-Assistant-App, angemeldet mit diesem Benutzer, mit erlaubten Benachrichtigungen.',gone:'Nicht mehr verfügbares Gerät',
  closure:'Abschlussmeldung senden',quiet:'Abschluss nach Ruhezeit (Minuten)',critical:'Kritische Benachrichtigung',criticalNo:'Keines der gewählten Geräte unterstützt das.',status:'Bei Unterbrechung der Quelle informieren',
  save:'Speichern',saved:'Gespeichert.',failed:'Speichern fehlgeschlagen.',load:'Einstellungen nicht verfügbar.',noSend:'Der Versand ist ausgeschaltet. Einstellungen werden nur gespeichert.',test:'Probealarm senden',testOk:'Probealarm an Home Assistant übergeben. Bitte am Gerät prüfen.',testPart:'Probealarm nur teilweise angenommen.',testFail:'Probealarm nicht gesendet.',testUnknown:'Ungewiss, ob der Probealarm angenommen wurde. Bitte am Gerät prüfen.',testWait:'Probealarm nicht möglich. Kurz warten und erneut versuchen.',pick:'Bitte mindestens ein Gerät wählen.',
  connected:'Quelle: Verbindung besteht.',disturbed:'Quelle: Verbindung gestört.',unknown:'Quelle: Status unbekannt.',proven:'Blitzempfang nachgewiesen.',unproven:'Seit der letzten Unterbrechung kein Blitzempfang nachgewiesen – das ist kein Ausfall.',coverage:'Eine vollständige Datenabdeckung ist nicht nachweisbar.',
  many:n=>`Bei starkem Gewitter entstehen sehr viele Meldungen. Der Überlastschutz begrenzt den Versand auf ${n} Blitzmeldungen je Standort und Minute; die Blitze werden trotzdem protokolliert. Die Companion-App erlaubt 500 Cloud-Pushs je Gerät und UTC-Tag für alle Home-Assistant-Meldungen zusammen.`,
  attempts:n=>` (heute ${n} Versandversuche von GewitterRadar)`,attemptsNote:'Gezählt werden nur Versandversuche von GewitterRadar seit 00:00 UTC. Das ist nicht das verbleibende Tageskontingent des Geräts.',
  held:n=>`Letzte 24 Stunden: ${n} Meldungen durch die Versandbegrenzung nicht gesendet. Die Blitze selbst sind davon nicht betroffen.`,criticalOnce:'Kritisch ist nur die erste Meldung eines Alarms.'},
 en:{title:'Notifications',busy:'Loading …',mode:'Notification',log:'Log only',storm:'First message (recommended)',strikes:'Every strike',both:'First message and every strike',
  devices:'My devices',none:'No suitable device. The Home Assistant app signed in as this user with notifications allowed is required.',gone:'Device no longer available',
  closure:'Send closing message',quiet:'Close after quiet time (minutes)',critical:'Critical notification',criticalNo:'None of the selected devices supports this.',status:'Tell me when the source is interrupted',
  save:'Save',saved:'Saved.',failed:'Saving failed.',load:'Settings not available.',noSend:'Sending is switched off. Settings are only stored.',test:'Send test alarm',testOk:'Test alarm handed to Home Assistant. Please check the device.',testPart:'Test alarm only partly accepted.',testFail:'Test alarm not sent.',testUnknown:'Unclear whether the test alarm was accepted. Please check the device.',testWait:'Test alarm not possible. Wait a moment and try again.',pick:'Choose at least one device.',
  connected:'Source: connected.',disturbed:'Source: connection disturbed.',unknown:'Source: status unknown.',proven:'Strike reception proven.',unproven:'No strike received since the last interruption – that is not an outage.',coverage:'Complete data coverage cannot be proven.',
  many:n=>`A strong storm produces very many messages. Overload protection limits sending to ${n} strike messages per place and minute; strikes are still recorded. The Companion app allows 500 cloud pushes per device and UTC day for all Home Assistant messages together.`,
  attempts:n=>` (${n} send attempts by GewitterRadar today)`,attemptsNote:'Only send attempts by GewitterRadar since 00:00 UTC are counted. This is not the remaining daily quota of the device.',
  held:n=>`Last 24 hours: ${n} messages not sent because of the sending limit. The strikes themselves are not affected.`,criticalOnce:'Only the first message of an alarm is critical.'}
};

export function openNotificationSettings(owner,{placeName='',load,save:persist,test,verifyContext}={}){
 if(!owner?.shadow||![load,persist,verifyContext].every(f=>typeof f==='function'))return null;
 owner.shadow.getElementById('gr-ma-notifications')?.remove();
 const t=localize(owner._languageValue?.()||'Deutsch',words.de,words.en);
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
  const manyHint=el('p',t.many(state.push_limit||30));manyHint.dataset.hint='limit';
  const reflectMode=()=>{manyHint.hidden=mode.value!=='strikes'&&mode.value!=='both';};
  mode.addEventListener('change',reflectMode);reflectMode();
  // Never set up yet: propose first message plus closing summary; nothing is sent until saved.
  const fresh=!pref.push_enabled&&!state.targets.selected.length;
  const chosen=new Set(state.targets.selected.map(x=>x.key));
  const all=[...state.targets.available,...state.targets.selected.filter(x=>!x.available)];
  const devices=el('fieldset');devices.append(el('legend',t.devices));
  const boxes=all.map(target=>{
   const gone=!state.targets.available.some(x=>x.key===target.key);
   const count=state.usage?.attempts_today?.[target.key];
   const item=toggle((gone?t.gone:target.name)+(count===undefined?'':t.attempts(count)),chosen.has(target.key));devices.append(item.label);
   return {...target,box:item.box};
  });
  if(!all.length)devices.append(el('p',t.none));
  if(state.usage&&all.length)devices.append(el('p',t.attemptsNote));
  const closure=toggle(t.closure,fresh||pref.closure_enabled),status=toggle(t.status,pref.status_push),critical=toggle(t.critical,pref.critical_enabled);
  const quiet=el('select');for(let m=15;m<=60;m+=5)quiet.append(option(m,m));quiet.value=String(pref.quiet_minutes);
  const quietLabel=el('label',t.quiet);quietLabel.append(quiet);
  const criticalHint=el('p',t.criticalNo);
  const reflect=()=>{
   const supported=boxes.some(b=>b.box.checked&&b.critical_supported);
   critical.box.disabled=!supported&&!critical.box.checked;criticalHint.hidden=supported;
  };
  for(const item of boxes)item.box.addEventListener('change',reflect);
  critical.box.addEventListener('change',reflect);reflect();
  body.replaceChildren(...(state.sending_enabled?[]:[el('p',t.noSend)]),modeLabel,manyHint,devices,closure.label,quietLabel,critical.label,el('p',t.criticalOnce),criticalHint,status.label);
  if(state.usage?.held_back_24h)body.append(el('p',t.held(state.usage.held_back_24h)));
  if(source)body.append(el('p',[t[source.connection]||t.unknown,source.reception_proven?t.proven:t.unproven,t.coverage].join(' ')));
  body.append(feedback);feedback.textContent=message;
  const save=el('button',t.save);save.type='button';footer.append(save);
  if(state.sending_enabled&&typeof test==='function'&&state.targets.selected.some(x=>x.available)){
   const probe=el('button',t.test);probe.type='button';footer.append(probe);
   probe.onclick=async()=>{
    if(!alive()||probe.disabled)return;
    probe.disabled=true;
    try{
     const sent=await test(state.link_id,createRequestId());
     if(alive())feedback.textContent=sent.status==='accepted'?t.testOk:sent.status==='partial'?t.testPart:sent.status==='unknown'?t.testUnknown:t.testFail;
    }catch{if(alive())feedback.textContent=t.testWait;}
    if(probe.isConnected)probe.disabled=false;
   };
  }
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
