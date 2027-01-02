// Admin dialog for backup, check and restore. Server values are rendered as text only.
import {translate,usesGerman} from './i18n.js?v=41489r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41489r1';
import {createLoader} from './loading.js?v=41489r1';

const ROWS={locations:['Standorte','Places'],profile_links:['Zuordnungen','Links'],lightning_reports:['Blitzmeldungen','Lightning reports'],sessions:['Sitzungen','Sessions'],source_gaps:['Datenlücken','Data gaps']};
const ERRORS={backup_not_found:['Sicherung nicht gefunden.','Backup not found.'],backup_checksum_mismatch:['Prüfsumme stimmt nicht. Die Sicherung wurde verändert.','Checksum mismatch. The backup was changed.'],
 backup_unreadable:['Sicherung nicht lesbar.','Backup not readable.'],integrity_check_failed:['Integritätsprüfung fehlgeschlagen.','Integrity check failed.'],foreign_key_check_failed:['Verknüpfungsprüfung fehlgeschlagen.','Reference check failed.'],
 backup_newer_than_database:['Die Sicherung stammt aus einer neueren Version.','The backup comes from a newer version.'],insufficient_space:['Zu wenig freier Speicherplatz.','Not enough free space.'],
 database_in_use:['Die Datenbank wird noch verwendet.','The database is still in use.'],maintenance_busy:['Eine Wartung läuft bereits.','Maintenance is already running.'],restore_failed:['Wiederherstellung fehlgeschlagen. Die Datenbank wurde nicht ersetzt.','Restore failed. The database was not replaced.'],restore_rolled_back:['Die wiederhergestellte Datenbank ließ sich nicht öffnen. Der vorherige Stand ist wieder aktiv.','The restored database could not be opened. The previous state is active again.'],
 last_verified_backup:['Das ist die einzige geprüfte Sicherung. Sie wird nicht gelöscht. Bitte zuerst eine neue Sicherung erstellen.','This is the only verified backup. It is not deleted. Please create a new backup first.'],backup_delete_failed:['Die Sicherung konnte nicht gelöscht werden.','The backup could not be deleted.'],
 backup_failed:['Sicherung fehlgeschlagen.','Backup failed.'],maintenance_unavailable:['Die Wartung ist gerade nicht verfügbar (Integration wird neu gestartet).','Maintenance is not available right now (integration is restarting).'],forbidden:['Administratorrechte erforderlich.','Administrator rights required.']};

export function openMaintenance(owner,{call,verifyContext=()=>true,zone}={}){
 if(!owner?.shadow||typeof call!=='function')return null;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 const loader=createLoader({en,language});
 const timeZone=zone||owner._hass?.config?.time_zone||Intl.DateTimeFormat().resolvedOptions().timeZone;
 const when=iso=>new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone,dateStyle:'medium',timeStyle:'short'}).format(new Date(iso));
 owner.shadow.getElementById('gr-ma-maintenance')?.__dispose?.();
 const dialog=premiumDialog(owner,t('Sicherung & Wiederherstellung','Backup & restore'),{valid:verifyContext,onClose:()=>loader.stop()});
 if(!dialog)return null;
 dialog.overlay.id='gr-ma-maintenance';
 const status=el('p'),health=el('div'),list=el('div'),space=el('p'),capture=el('div');status.setAttribute('role','status');
 const auto=el('input');auto.type='checkbox';const autoLabel=el('label');autoLabel.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px';
 autoLabel.append(auto,document.createTextNode(t('Täglich automatisch sichern','Back up automatically every day')));
 const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b;};
 dialog.body.append(loader.element,health,status,autoLabel,space,capture,button(t('Jetzt sichern','Back up now'),()=>run(async()=>{await call('backup_create');await load(t('Sicherung erstellt.','Backup created.'));},t('Sicherung wird erstellt …','Creating backup …'))),
  button(t('Diagnosebericht herunterladen','Download diagnostics report'),()=>run(async()=>{
   const report=await call('diagnostics_report');
   try{report.diagnosis=await call('diagnostics_bundle',{profile:'full'});}catch(error){report.diagnosis={available:false,error:String(error?.code||'unavailable')};}
   const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),link=el('a');
   link.href=url;link.download=`gewitterradar-diagnose-${new Date().toISOString().slice(0,10)}.json`;dialog.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent=t('Bericht erstellt. Er enthält keine Namen, Koordinaten oder Kennungen.','Report created. It contains no names, coordinates or identifiers.');},t('Datei wird erstellt …','Creating file …'))),list);
 const alive=()=>dialog.overlay.isConnected&&verifyContext();
 const fail=error=>{if(alive())status.textContent=(ERRORS[error?.code]||ERRORS[error?.message]?t(...(ERRORS[error?.code]||ERRORS[error?.message])):t('Fehlgeschlagen. Die Datenbank wurde nicht ersetzt.','Failed. The database was not replaced.'));};
 let busy=false;
 async function run(action,label=t('Bitte warten …','Please wait …')){
  if(busy)return;busy=true;loader.start(label);dialog.body.scrollTop=0;for(const b of dialog.body.querySelectorAll('button,input'))b.disabled=true;
  try{await action();}catch(error){fail(error);}
  finally{loader.stop();busy=false;for(const b of dialog.body.querySelectorAll('button,input'))b.disabled=false;}
 }
 const rowsText=rows=>Object.entries(ROWS).map(([key,words])=>`${t(...words)}: ${rows[key]??0}`).join(' · ');
 async function confirmRestore(item,box){
  const checked=await call('backup_check',{name:item.name});if(!alive())return;
  box.replaceChildren(el('p',t('Geprüft. In der Sicherung: ','Checked. In the backup: ')+rowsText(checked.backup_rows)),el('p',t('Jetzt: ','Now: ')+rowsText(checked.current_rows)),
   el('p',t('Wiederherstellen ersetzt die gesamte Datenbank für alle Benutzer. Es wird nichts zusammengeführt; alles seit der Sicherung fehlt danach, auch entzogene Freigaben kommen zurück. Vorher wird der jetzige Stand gesichert.','Restoring replaces the whole database for all users. Nothing is merged; everything since the backup is missing afterwards and removed shares come back. The present state is saved first.')));
  const agree=el('input');agree.type='checkbox';const agreeLabel=el('label');agreeLabel.append(agree,document.createTextNode(' '+t('Ich habe das verstanden.','I understand this.')));
  const go=button(t('Jetzt wiederherstellen','Restore now'),()=>{if(!agree.checked){status.textContent=t('Bitte zuerst bestätigen.','Please confirm first.');return;}
   void run(async()=>{status.textContent=t('Wird wiederhergestellt …','Restoring …');const done=await call('backup_restore',{name:item.name,confirm:item.name});await load(done?.capture_resumed===false?t('Wiederhergestellt, aber die Erfassung startete nicht. Bitte die Integration neu laden.','Restored, but capture did not start. Please reload the integration.'):t('Wiederhergestellt. Der vorherige Stand wurde aufbewahrt.','Restored. The previous state was kept.'));},t('Wird wiederhergestellt. Bitte nicht unterbrechen …','Restoring. Please do not interrupt …'));});
  box.append(agreeLabel,go,button(t('Abbrechen','Cancel'),()=>box.replaceChildren()));
 }
 function confirmDelete(item,box){
  const agree=el('input');agree.type='checkbox';const agreeLabel=el('label');agreeLabel.append(agree,document.createTextNode(' '+t('Ich habe das verstanden.','I understand this.')));
  const go=button(t('Endgültig löschen','Delete permanently'),()=>{if(!agree.checked){status.textContent=t('Bitte zuerst bestätigen.','Please confirm first.');return;}
   void run(async()=>{await call('backup_delete',{name:item.name,confirm:item.name});await load(t('Sicherung gelöscht.','Backup deleted.'));});});
  box.replaceChildren(el('p',t('Diese Sicherung wird endgültig gelöscht: ','This backup is deleted permanently: ')+when(item.created_at)+' · '+rowsText(item.rows)),agreeLabel,go,button(t('Abbrechen','Cancel'),()=>box.replaceChildren()));
 }
 const originText=item=>item.origin==='pre_migration'?t('vor Datenbankumstellung','before database upgrade')
  :item.origin==='pre_restore'?t('vor Wiederherstellung gesichert','saved before a restore'):item.automatic?t('automatisch','automatic'):t('manuell','manual');
 function confirmReplaced(item,box){
  const agree=el('input');agree.type='checkbox';const agreeLabel=el('label');agreeLabel.append(agree,document.createTextNode(' '+t('Ich habe das verstanden.','I understand this.')));
  const go=button(t('Endgültig löschen','Delete permanently'),()=>{if(!agree.checked){status.textContent=t('Bitte zuerst bestätigen.','Please confirm first.');return;}
   void run(async()=>{await call('replaced_delete',{name:item.name,confirm:item.name});await load(t('Stand gelöscht.','State deleted.'));});});
  box.replaceChildren(el('p',t('Dieser Stand wird endgültig gelöscht: ','This state is deleted permanently: ')+when(item.created_at)),agreeLabel,go,button(t('Abbrechen','Cancel'),()=>box.replaceChildren()));
 }
 async function load(message=''){
  const [state,found]=[await call('maintenance_status'),await call('backup_list')];if(!alive())return;
  status.textContent=message;auto.checked=state.auto_backup;
  const mb=bytes=>`${(bytes/1048576).toFixed(1)} MB`,free=state.space;
  space.textContent=free?t(`Datenbank ${mb(free.database_bytes)} · Sicherungen ${mb(free.backup_bytes)} · ersetzte Stände ${mb(free.replaced_bytes)} · frei ${mb(free.free_bytes)}`,`Database ${mb(free.database_bytes)} · backups ${mb(free.backup_bytes)} · replaced states ${mb(free.replaced_bytes)} · free ${mb(free.free_bytes)}`)+(free.free_bytes<free.backup_needs_bytes?' · '+t('Für eine weitere Sicherung ist zu wenig Platz.','Not enough space for another backup.'):'')+(state.auto_error?' · '+t('Letzte automatische Sicherung fehlgeschlagen.','The last automatic backup failed.'):''):'';
  health.replaceChildren(el('p',state.integrity==='ok'?t('Datenbankprüfung: in Ordnung.','Database check: ok.'):t('Datenbankprüfung fehlgeschlagen. Nichts wird automatisch zurückgesetzt. Bitte eine geprüfte Sicherung wiederherstellen.','Database check failed. Nothing is reset automatically. Please restore a checked backup.')),el('p',rowsText(state.rows)));
  const live=state.capture,yes=value=>value?t('ja','yes'):t('nein','no');
  capture.replaceChildren(...(live?[el('p',t('Erfassung läuft: ','Capture running: ')+yes(live.running)+(live.running?' · '+t('Empfang angemeldet: ','Listening: ')+yes(live.listening)+' · '+t('Speicherfehler: ','Storage failure: ')+yes(live.storage_failing):'')),
   ...(live.running?[el('p',t('Letzte Meldung: ','Last report: ')+(live.last_reception_at?when(new Date(live.last_reception_at/1000).toISOString()):t('seit dem Start keine','none since start'))+' · '+t('gespeichert: ','stored: ')+(live.counters?.stored??0)+' · '+t('verworfen: ','discarded: ')+((live.counters?.invalid??0)+(live.counters?.lost_overflow??0)+(live.counters?.rejected??0)))]:[]),
   ...(live.capture_error?[el('p',t('Fehler der Erfassung: ','Capture error: ')+live.capture_error)]:[]),...(live.push_error?[el('p',t('Fehler beim Versand: ','Push error: ')+live.push_error)]:[])]:[]));
  list.replaceChildren(el('p',t(`Automatische Sicherungen: die letzten ${state.auto_keep} bleiben erhalten. Eigene Sicherungen werden nie automatisch gelöscht.`,`Automatic backups: the last ${state.auto_keep} are kept. Manual backups are never removed automatically.`)));
  for(const item of found.backups){
   const section=el('fieldset'),box=el('div');
   section.append(el('legend',when(item.created_at)+' · '+originText(item)),el('p',rowsText(item.rows)+` · ${(item.size/1048576).toFixed(1)} MB`),
    button(t('Prüfen und wiederherstellen …','Check and restore …'),()=>void run(()=>confirmRestore(item,box),t('Sicherung wird geprüft …','Checking backup …'))),
    button(t('Löschen …','Delete …'),()=>confirmDelete(item,box)),box);
   list.append(section);
  }
  if(found.replaced?.length)list.append(el('p',t('Ersetzte Datenbankstände','Replaced database states')),el('p',t('Bei einer Wiederherstellung beiseitegelegt. Löschen nur, wenn eine geprüfte Sicherung vorhanden ist.','Set aside by a restore. Can only be deleted while a verified backup exists.')));
  for(const item of found.replaced||[]){
   const section=el('fieldset'),box=el('div');
   section.append(el('legend',when(item.created_at)),el('p',`${(item.size/1048576).toFixed(1)} MB`),button(t('Löschen …','Delete …'),()=>confirmReplaced(item,box)),box);
   list.append(section);
  }
  if(!found.backups.length)list.append(el('p',t('Noch keine Sicherung vorhanden.','No backup yet.')));
 }
 auto.onchange=()=>{const enabled=auto.checked;void run(async()=>{await call('backup_auto_set',{enabled});await load(t('Gespeichert.','Saved.'));});};
 void run(()=>load(),t('Datenbank wird geprüft …','Checking database …'));
 return dialog;
}
