import {localize} from './i18n.js?v=41483r1';
// MA B3: the two administrator switches for server-side capture and push.
import {element as el,premiumDialog} from './premium-dialog.js?v=41483r1';

const words={
 de:{title:'Erfassung und Versand',maintenance:'Sicherung & Wiederherstellung',busy:'Wird geladen …',load:'Status nicht verfügbar.',capture:'Erfassung',push:'Push-Versand',
  captureHint:'Speichert Blitzmeldungen für überwachte Orte auf dem Server, auch ohne offenes Dashboard.',
  pushHint:'Erlaubt Benachrichtigungen. Jedes Profil muss seine eigenen zusätzlich selbst einschalten.',
  on:'Aktiv',off:'Aus',broken:'Eingeschaltet, läuft aber nicht',enable:'einschalten',disable:'ausschalten',failed:'Änderung fehlgeschlagen.',
  backup:'Beim ersten Einschalten wird die Datenbank gesichert und erweitert. Ältere GewitterRadar-Versionen können sie danach nicht mehr öffnen.',
  storage:'Speicherfehler: Ereignisse werden derzeit nicht zuverlässig gespeichert.',
  coverage:(a,b)=>`Quelle deckt ${a} von ${b} überwachten Orten ab. Eine vollständige Datenabdeckung ist nicht nachweisbar.`,
  counts:d=>`Blitzmeldungen der letzten 24 Stunden (je Gerät): ${d.strikes.qualified} qualifiziert, ${d.strikes.accepted} von Home Assistant angenommen, ${d.strikes.held_back} durch Versandbegrenzung zurückgehalten, ${d.strikes.failed} fehlgeschlagen, ${d.strikes.unknown} unklar, ${d.strikes.not_sent_other} aus anderen Gründen nicht gesendet, ${d.strikes.pending} wartend. Zurückgehalten heißt nicht verloren: Die Blitze bleiben protokolliert. Ob eine Meldung am Gerät erschien, ist nicht bekannt.`,
  limit:'Versandbegrenzung (Blitzmeldungen je Profil, Standort und Minute)',limitHit:'Die Versandbegrenzung hat in den letzten 24 Stunden gegriffen.',
  reasons:{module_unavailable:'Monitored Areas ist nicht bereit.',migration_required:'Zuerst die Umstellung auf die SQLite-Datenbank abschließen.',source_missing:'Keine geladene Blitzortung-Quelle gefunden.',capture_off:'Zuerst die Erfassung einschalten.',insufficient_space:'Zu wenig Speicherplatz für die Sicherung.',unexpected_schema:'Unerwarteter Datenbankaufbau. Nichts wurde geändert.',migration_failed:'Die Datenbank konnte nicht erweitert werden. Nichts wurde geändert.',vault_unavailable:'Der Einstellungs-Tresor ist nicht verfügbar.',start_failed:'Konnte nicht gestartet werden. Details stehen im Home-Assistant-Protokoll.'}},
 en:{title:'Capture and sending',maintenance:'Backup & restore',busy:'Loading …',load:'Status not available.',capture:'Capture',push:'Push sending',
  captureHint:'Stores lightning reports for monitored places on the server, without an open dashboard.',
  pushHint:'Allows notifications. Each profile still has to switch on its own.',
  on:'Active',off:'Off',broken:'Switched on but not running',enable:'switch on',disable:'switch off',failed:'Change failed.',
  backup:'The first activation backs up and extends the database. Older GewitterRadar versions cannot open it afterwards.',
  storage:'Storage failure: events are not reliably stored at the moment.',
  coverage:(a,b)=>`The source covers ${a} of ${b} monitored places. Complete data coverage cannot be proven.`,
  counts:d=>`Strike messages of the last 24 hours (per device): ${d.strikes.qualified} qualified, ${d.strikes.accepted} accepted by Home Assistant, ${d.strikes.held_back} held back by the sending limit, ${d.strikes.failed} failed, ${d.strikes.unknown} unclear, ${d.strikes.not_sent_other} not sent for other reasons, ${d.strikes.pending} waiting. Held back is not lost: strikes stay recorded. Whether a message appeared on a device is not known.`,
  limit:'Sending limit (strike messages per profile, place and minute)',limitHit:'The sending limit applied within the last 24 hours.',
  reasons:{module_unavailable:'Monitored Areas is not ready.',migration_required:'Finish the change to the SQLite database first.',source_missing:'No loaded Blitzortung source found.',capture_off:'Switch capture on first.',insufficient_space:'Not enough space for the backup.',unexpected_schema:'Unexpected database layout. Nothing was changed.',migration_failed:'The database could not be extended. Nothing was changed.',vault_unavailable:'The settings vault is not available.',start_failed:'Could not be started. See the Home Assistant log.'}}
};

export function openActivationSettings(owner,{load,set,setLimit,openMaintenance,verifyContext}={}){
 if(!owner?.shadow||![load,set,verifyContext].every(f=>typeof f==='function'))return null;
 owner.shadow.getElementById('gr-ma-activation')?.remove();
 const t=localize(owner._languageValue?.()||'Deutsch',words.de,words.en);
 const dialog=premiumDialog(owner,t.title,{valid:verifyContext});
 if(!dialog)return null;
 dialog.overlay.id='gr-ma-activation';
 const {body}=dialog;
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 const reason=code=>t.reasons[code]||t.failed;
 async function render(state,message=''){
  if(!state){
   body.replaceChildren(el('p',t.busy));
   try{state=await load();}catch{if(alive())body.replaceChildren(el('p',t.load));return;}
  }
  if(!alive())return;
  body.replaceChildren();
  for(const name of ['capture','push']){
   const requested=state[name+'_requested'],running=state[name+'_running'],blockers=state[name+'_blockers']||[];
   const section=el('fieldset');section.dataset.function=name;
   section.append(el('legend',t[name]),el('p',t[name+'Hint']));
   const line=el('p',running?t.on:requested?t.broken:t.off);line.dataset.state=running?'on':requested?'broken':'off';
   const toggle=el('button',t[name]+' '+(requested?t.disable:t.enable));toggle.type='button';
   toggle.disabled=!requested&&blockers.length>0;
   section.append(line,toggle);
   if(!running){
    const why=state[name+'_error']||(!requested&&blockers[0]);
    if(why)section.append(el('p',reason(why)));
   }
   if(name==='push'&&typeof setLimit==='function'){
    const limit=el('select');limit.dataset.setting='limit';
    for(const n of [...new Set([5,10,20,30,45,60,state.push_limit||30])].sort((x,y)=>x-y)){const o=el('option',String(n));o.value=String(n);limit.append(o);}
    limit.value=String(state.push_limit||30);
    const label=el('label',t.limit);label.append(limit);section.append(label);
    limit.onchange=async()=>{
     if(!alive())return;
     limit.disabled=true;
     try{const answer=await setLimit(Number(limit.value));if(alive())await render(answer.state,answer.error?reason(answer.error):'');}
     catch{if(alive())await render(null,t.failed);}
    };
   }
   if(name==='push'&&!requested&&!(state.schema_version>=11))section.append(el('p',t.backup));
   toggle.onclick=async()=>{
    if(!alive()||toggle.disabled)return;
    for(const b of body.querySelectorAll('button'))b.disabled=true;
    try{
     const answer=await set(name,!requested);
     if(alive())await render(answer.state,answer.error?reason(answer.error):'');
    }catch{if(alive())await render(null,t.failed);}
   };
   body.append(section);
  }
  if(state.storage_failing)body.append(el('p',t.storage));
  if(state.locations_monitored)body.append(el('p',t.coverage(state.locations_covered,state.locations_monitored)));
  if(state.deliveries?.strikes)body.append(el('p',t.counts(state.deliveries)));
  if(state.deliveries?.last_limit_at)body.append(el('p',t.limitHit));
  if(typeof openMaintenance==='function'&&state.capture_running){
   const maintain=el('button',t.maintenance);maintain.type='button';maintain.onclick=()=>{void openMaintenance();};body.append(maintain);}
  const feedback=el('p',message);feedback.setAttribute('role','status');body.append(feedback);
 }
 void render();
 return dialog.overlay;
}
