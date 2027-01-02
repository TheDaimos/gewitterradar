import {translate,localize} from './i18n.js?v=41489r1';
import {MOBILE_WORKSPACE_STYLES,installMobileWorkspace,bindMobileViewport} from './mobile-workspace.js?v=41489r1';
import {MA_PREMIUM_FRAME_STYLES,MA_METAL_CONTROLS_STYLES,mountLocationLayer} from './premium-dialog.js?v=41489r1';
import {installBplusNavigation} from './bplus-navigation.js?v=41489r1';
import {compactMonitoring,locationDisplayName,coordinatePair,BPLUS_LIST_STYLES,BPLUS_HERO_STYLES} from './bplus-location.js?v=41489r1';
import {mountLocationSettings,BPLUS_SETTINGS_STYLES} from './bplus-settings.js?v=41489r1';
import {ownedMaContext} from './bplus-context.js?v=41489r1';
// MA-023: additive profile-aware place manager. No automatic migration or tracker mutation.
const maPremiumClose = () => new URL("../../assets/gewitterradar-close-round-gold-hires.png", import.meta.url).href;
export const planLocations=({enabled=false,mode='legacy',places=[],removed=[]}={})=>{
  const authority=enabled&&mode==='db_active'?'db_active':enabled&&mode==='migration_pending'?'migration_pending':'legacy';
  const seen=new Set(),items=[];
  for(const [records,archived] of [[places,false],[removed,true]]){
    for(const place of records||[]){
      const uid=String(place?.uid||''),latitude=Number(place?.latitude),longitude=Number(place?.longitude);
      if(!uid||seen.has(uid)||!Number.isFinite(latitude)||!Number.isFinite(longitude)||
        Math.abs(latitude)>90||Math.abs(longitude)>180)continue;
      seen.add(uid);items.push({...place,uid,latitude,longitude,archived});
    }
  }
  return {mode:authority,canRename:authority==='db_active',
    active:items.filter(x=>!x.archived),archived:items.filter(x=>x.archived)};
};
export function sortedLocations(records=[],sort='name'){
  const items=[...records], byName=(a,b)=>String(a.name||a.summary||'').localeCompare(String(b.name||b.summary||''),undefined,{sensitivity:'base',numeric:true})||
    String(a.uid||'').localeCompare(String(b.uid||''));
  if(sort==='recent')items.sort((a,b)=>(Number(b.updated_at)||0)-(Number(a.updated_at)||0)||byName(a,b));
  else if(sort==='name_desc')items.sort((a,b)=>-byName(a,b));
  else items.sort(byName);
  return items;
}
export function batchLocationPlan({mode='legacy',active=[],archived=[],selected=[],operation='archive'}={}){
  if(mode!=='db_active'||!['archive','restore'].includes(operation))return [];
  const selectedIds=new Set(selected.filter(id=>typeof id==='string'));
  const source=operation==='archive'?active:archived;
  // No implicit mass action on filtered or hidden rows: selection only.
  return source.filter(item=>selectedIds.has(item.uid)&&typeof item.uid==='string'&&
    Number.isInteger(item.revision)&&item.revision>=1).map(item=>({...item}));
}
// MA-021: pure responsive positioning and read-only location descriptor.
// No persistence: panel position is scoped to the current manager instance.
// MA-021: responsive device profiles are a pure layout decision.
export function detailLayoutProfile({width=360,height=640}={}){
  width=Number.isFinite(width)?Math.max(1,width):360;
  height=Number.isFinite(height)?Math.max(1,height):640;
  if(width<680)return Object.freeze({mode:'mobile',width:Math.max(1,width-20),columns:1});
  if(width<1180)return Object.freeze({mode:'tablet',width:Math.min(810,width-32),columns:2});
  return Object.freeze({mode:'desktop',width:Math.min(920,width-48),columns:2});
}

export const normalizeDetailView=value=>value==='detailed'?'detailed':'clean';
// Web-Mercator preview using the same OSM tiles as the GR primary map.
// Explicit view only, no geolocation, network prefetch, or map mutation.
export function previewTilePlan({lat,lon,width=390,height=165,zoom=10}={}){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)
    throw new TypeError('MA_INVALID_COORDINATES');
  const z=Math.max(0,Math.min(18,Math.trunc(zoom)));
  const w=Math.max(1,Math.min(1100,Math.round(width))),h=Math.max(1,Math.min(420,Math.round(height)));
  const n=2**z, world=n*256;
  const latitude=Math.min(85.05112878,Math.max(-85.05112878,lat))*Math.PI/180;
  const centerX=(lon+180)/360*world;
  const centerY=(1-Math.asinh(Math.tan(latitude))/Math.PI)/2*world;
  const minX=Math.floor((centerX-w/2)/256),maxX=Math.floor((centerX+w/2)/256);
  const minY=Math.max(0,Math.floor((centerY-h/2)/256));
  const maxY=Math.min(n-1,Math.floor((centerY+h/2)/256));
  const tiles=[];
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)
    tiles.push({z,x:((x%n)+n)%n,y,left:Math.round(x*256-centerX+w/2),
      top:Math.round(y*256-centerY+h/2)});
  return tiles;
}

const detailPlacementCache=new WeakMap();
export function clampDetailPosition(position,{width,height,panelWidth,panelHeight,margin=10}={}){
  const finite=(v,fallback)=>Number.isFinite(v)?v:fallback;
  width=Math.max(1,finite(width,360));height=Math.max(1,finite(height,640));
  panelWidth=Math.max(1,finite(panelWidth,Math.min(width,420)));
  panelHeight=Math.max(1,finite(panelHeight,Math.min(height,400)));
  margin=Math.max(0,finite(margin,10));
  const minX=Math.min(margin,Math.max(0,width-panelWidth));
  const minY=Math.min(margin,Math.max(0,height-panelHeight));
  const maxX=Math.max(minX,width-panelWidth-margin);
  const maxY=Math.max(minY,height-panelHeight-margin);
  return {x:Math.min(maxX,Math.max(minX,finite(position?.x,minX))),
          y:Math.min(maxY,Math.max(minY,finite(position?.y,minY)))};
}
export function detailLocation(place){
  const latitude=Number(place?.latitude),longitude=Number(place?.longitude);
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||
     Math.abs(latitude)>90||Math.abs(longitude)>180)throw new TypeError('MA_INVALID_COORDINATES');
  return Object.freeze({name:String(place?.name||place?.summary||''),
    latitude,longitude,archived:place?.archived===true,
    revision:Number.isInteger(place?.revision)?place.revision:null,
    origin:String(place?.location_origin||place?.provider||'unknown')});
}
export const storageModeCaption=(mode)=>mode==='db_active'?'SQLite':'Local To-do';
export const validateLocationRename=(input,current)=>{
  const name=String(input??'').trim();
  return {name,valid:name.length>0&&name.length<=120,unchanged:name===String(current??'')};
};
export const countSelectedLocations=(places,selected)=>places.reduce((count,place)=>count+(selected.has(place.uid)?1:0),0);
const searchKey=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase();
export const locationInitial=place=>{
  const first=searchKey(String(place?.name||place?.summary||'').trim()).slice(0,1).toLocaleUpperCase();
  return /^[A-Z]$/.test(first)?first:'#';
};
export const locationMatches=(place,query='',initial='')=>
  searchKey(place?.name||place?.summary||'').includes(searchKey(query).trim())&&(!initial||locationInitial(place)===initial);
export const locationLetters=(places,query='')=>[...new Set(places.filter(p=>locationMatches(p,query)).map(locationInitial))].sort();
export const radiusMeters=value=>{
  if(String(value??'').trim()==='')return NaN;
  const km=Number(value);
  return Number.isFinite(km)&&km>=0&&km<=100?Math.round(km*1000):NaN;
};
const COPY={
 de:{title:'Standortverwaltung',subtitle:'Monitored Areas · V4.14',db:'SQLite-Verwaltung aktiv',
  pending:'Migration ausstehend · Local To-do bleibt maßgeblich',
  legacy:'Local To-do · bisherige Standortverwaltung',off:'Monitored Areas deaktiviert · alte Orte bleiben unverändert',
  filter:'Standorte filtern',sort:'Sortieren',sortName:'Name A–Z',sortReverse:'Name Z–A',sortRecent:'Zuletzt geändert',select:'Auswählen',selected:'ausgewählt',selectAll:'Sichtbare auswählen',clearSelection:'Auswahl aufheben',archiveSelected:'Aus Profil entfernen',restoreSelected:'Ausgewählte wiederherstellen',batchConfirm:'ausgewählte Standorte bearbeiten? Nur bestätigte Änderungen werden gespeichert.',batchDone:'Standorte erfolgreich bearbeitet',batchPartial:'Sammelaktion gestoppt; übrige Standorte unverändert',refresh:'Aktualisieren',close:'Schließen',active:'Gespeicherte Orte',
  archived:'Aus diesem Profil entfernt',empty:'Keine passenden Standorte',details:'Details',back:'Zurück',
  focus:'Auf Karte zeigen',rename:'Umbenennen',archive:'Archivieren',restore:'Wiederherstellen',
  profiles:'Profile & Freigaben',overview:'Sichtfenster',createNew:'Standort hinzufügen',overviewHint:'Standorte geografisch ansehen',
  coordinates:'Koordinaten',revision:'Revision',detailHint:'Einstellungen werden von Home Assistant bestätigt. Automatische Überwachung und Benachrichtigungen sind noch nicht aktiv.',
  detailTitle:'Standortdetails',detailOrigin:'Herkunft',detailState:'Zustand',
  viewClean:'Zur aufgeräumten Ansicht wechseln',viewDetailed:'Zur detaillierten Ansicht wechseln',viewUnsaved:'Ansicht nur für diese Sitzung geändert · Einstellungen nicht gespeichert',
  themeLocation:'Standort',themeLocationNote:'Koordinaten & Hauptkarte',
  themeMonitoring:'Überwachung',themeMonitoringNote:'Radien & Aufzeichnung',
  themeJournal:'Blitzjournal',themeJournalNote:'Ereignisse & Verlauf',
  themeAdvanced:'Weitere Angaben',themeAdvancedNote:'Herkunft & Revision',
  mapUnavailable:'Kartenkacheln nicht verfügbar',journalUnavailable:'Für diesen Standort liegen noch keine freigegebenen Journaldaten vor.',
  journalOpenError:'Das Blitzjournal konnte nicht geöffnet werden. Bitte die Seite neu laden (Strg+F5 bzw. App neu starten).',
  journalHint:'Das Journal kann momentan nicht geladen werden. Die Standortdaten bleiben unverändert.',journalLatest:'letzte Blitze',
  modeBoth:'Blitze & Gewitter',modeStrikes:'Blitze',modeStorm:'Gewitter',linkedRadius:'Alarmradius gekoppelt',
  saveSettings:'Einstellungen speichern',invalidRadius:'Ungültiger Radius (0–100 km)',
  savedNotActive:'Von Home Assistant gespeichert. Überwachung und Benachrichtigungen sind noch nicht aktiv.',detailActive:'Aktiv',detailArchived:'Archiviert',detailCollapse:'Details ein-/ausklappen',detailMove:'Fenster verschieben',detailCopy:'Koordinaten kopieren',detailCopied:'Koordinaten kopiert',detailNoCopy:'Kopieren nicht verfügbar',detailGeo:'Geo · Information',detailGeoError:'Geo · Information nicht verfügbar – Wetterquelle und Karte prüfen.',detailMonitoring:'Überwachung',detailPaused:'Pausiert',detailRecording:'Aufzeichnung',detailRadius:'Aufzeichnungsradius',detailAlarmRadius:'Alarmradius',detailMode:'Erfassungsmodus',detailOn:'Ein',detailOff:'Aus',detailNoData:'Erweiterte Daten nicht verfügbar',
  renamePrompt:'Neuen Namen eingeben',renameTitle:'Standort umbenennen',renameSave:'Speichern',renameCancel:'Abbrechen',renameHint:'Neuer Standortname (max. 120 Zeichen)',archiveConfirm:'Standort aus meinem Profil entfernen? Nur die Zuordnung in diesem Profil wird ausgeblendet und kann wiederhergestellt werden. Andere Profile und die Blitzhistorie bleiben erhalten.',
  error:'Aktion nicht abgeschlossen',busy:'Bitte warten …',migration:'SQLite-Übernahme prüfen',
  setupHint:'Aktiviere Monitored Areas unter Einstellungen → Geräte & Dienste → GewitterRadar → Konfigurieren. Deine Local-To-do-Liste bleibt bis zur gesonderten Bestätigung unverändert.',
  legacyHint:'Die alte Local-To-do-Liste bleibt maßgeblich. Eine Migration wird nicht automatisch gestartet.',
  dbHint:'Änderungen werden nur nach Bestätigung durch Home Assistant übernommen.'},
 en:{title:'Manage locations',subtitle:'Monitored Areas · V4.14',db:'SQLite management active',
  pending:'Migration pending · Local To-do remains authoritative',
  legacy:'Local To-do · existing place management',off:'Monitored Areas disabled · existing places untouched',
  filter:'Filter locations',sort:'Sort',sortName:'Name A–Z',sortReverse:'Name Z–A',sortRecent:'Recently modified',select:'Select',selected:'selected',selectAll:'Select visible',clearSelection:'Clear selection',archiveSelected:'Remove from profile',restoreSelected:'Restore selected',batchConfirm:'selected locations? Only acknowledged changes are saved.',batchDone:'locations updated successfully',batchPartial:'Batch stopped; remaining locations unchanged',refresh:'Refresh',close:'Close',active:'Saved places',
  archived:'Removed from this profile',empty:'No matching locations',details:'Details',back:'Back',
  focus:'Show on map',rename:'Rename',archive:'Archive',restore:'Restore',
  profiles:'Profiles & sharing',overview:'Overview',createNew:'New location',overviewHint:'View locations geographically',
  coordinates:'Coordinates',revision:'Revision',detailHint:'Settings are acknowledged by Home Assistant. Automatic monitoring and notifications are not yet active.',
  detailTitle:'Location details',detailOrigin:'Origin',detailState:'Status',
  viewClean:'Switch to clean view',viewDetailed:'Switch to detailed view',viewUnsaved:'View changed for this session only · preference not saved',
  themeLocation:'Location',themeLocationNote:'Coordinates & main map',
  themeMonitoring:'Monitoring',themeMonitoringNote:'Radii & recording',
  themeJournal:'Lightning journal',themeJournalNote:'Events & history',
  themeAdvanced:'Further details',themeAdvancedNote:'Origin & revision',
  mapUnavailable:'Map tiles unavailable',journalUnavailable:'No authorized journal data available for this location yet.',
  journalOpenError:'The lightning journal could not be opened. Please reload the page or restart the app.',
  journalHint:'The journal is temporarily unavailable. Location data remains unchanged.',journalLatest:'latest strikes',
  modeBoth:'Lightning & storms',modeStrikes:'Lightning',modeStorm:'Storms',linkedRadius:'Alert radius linked',
  saveSettings:'Save settings',invalidRadius:'Invalid radius (0–100 km)',
  savedNotActive:'Saved by Home Assistant. Monitoring and notifications are not yet active.',detailActive:'Active',detailArchived:'Archived',detailCollapse:'Expand/collapse details',detailMove:'Move window',detailCopy:'Copy coordinates',detailCopied:'Coordinates copied',detailNoCopy:'Copy unavailable',detailGeo:'Geo · Information',detailGeoError:'Geo · Information unavailable – check the weather source and map.',detailMonitoring:'Monitoring',detailPaused:'Paused',detailRecording:'Recording',detailRadius:'Recording radius',detailAlarmRadius:'Alert radius',detailMode:'Capture mode',detailOn:'On',detailOff:'Off',detailNoData:'Extended data unavailable',
  renamePrompt:'Enter new name',renameTitle:'Rename location',renameSave:'Save',renameCancel:'Cancel',renameHint:'New location name (up to 120 characters)',archiveConfirm:'Remove this location from my profile? Only this profile link is hidden and can be restored. Other profiles and lightning history remain unchanged.',
  error:'Action not completed',busy:'Please wait …',migration:'Review SQLite migration',
  setupHint:'Enable Monitored Areas in Settings → Devices & services → GewitterRadar → Configure. Local To-do remains unchanged until separately confirmed.',
  legacyHint:'Local To-do remains authoritative. No migration starts automatically.',
  dbHint:'Changes are only applied following Home Assistant confirmation.'}
};
const STYLES='.gr-ma-manager{position:fixed;inset:0;display:grid;place-items:center;z-index:2147483598;background:#02070bdc;padding:12px;box-sizing:border-box;backdrop-filter:blur(7px)}'+
'.gr-ma-panel{box-sizing:border-box;width:min(760px,100%);height:min(740px,80dvh);max-height:calc(100dvh - 24px);overflow:hidden;display:flex;flex-direction:column;padding:17px;border-radius:22px;border:1px solid rgba(201,160,80,.34);color:#e7eef6;background:radial-gradient(circle at 15% 0%,rgba(230,184,85,.09),transparent 34%),linear-gradient(180deg,rgba(20,28,38,.99),rgba(7,12,18,.995));box-shadow:0 30px 90px rgba(0,0,0,.72),inset 0 0 0 1px rgba(255,235,184,.055),inset 0 1px rgba(255,244,213,.08),0 0 30px rgba(207,159,60,.065);font:14px/1.5 system-ui,sans-serif}'+
'.gr-ma-panel header,.gr-ma-tools,.gr-ma-row,.gr-ma-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.gr-ma-panel header,.gr-ma-row{justify-content:space-between}.gr-ma-panel h2{color:#f4dfb6;font:25px Georgia,serif;margin:0}.gr-ma-panel small{color:#b4cadb}'+
'.gr-ma-panel>header,.gr-ma-panel>.gr-ma-tools,.gr-ma-panel>.gr-ma-status,.gr-ma-panel>.gr-ma-feedback{flex:0 0 auto}.gr-ma-panel>header{position:relative;z-index:2;padding-bottom:10px;border-bottom:1px solid #947748}.gr-ma-panel>.gr-ma-tools{margin:8px 0}.gr-ma-panel>.gr-ma-status{max-height:4.5em;overflow:auto}.gr-ma-panel>.gr-ma-list{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;contain:paint;scrollbar-gutter:stable;padding-right:3px}.gr-ma-panel>.gr-ma-feedback{max-height:4em;overflow:auto;border-top:1px solid #947748;padding-top:8px}.gr-ma-panel .gr-ma-close{width:44px;height:44px;min-width:44px;min-height:44px;flex-shrink:0;display:grid;place-items:center;border:0!important;border-radius:8px!important;background:transparent!important;box-shadow:none!important;padding:0!important;touch-action:manipulation}.gr-ma-panel .gr-ma-close img{display:block;width:34px;height:34px;object-fit:contain;pointer-events:none;transition:transform .16s ease,filter .16s ease}@media(hover:hover) and (pointer:fine){.gr-ma-panel .gr-ma-close:hover img{filter:brightness(1.12) drop-shadow(0 0 2px #dba34c70)}}.gr-ma-panel .gr-ma-close:active img{transform:scale(.97);filter:brightness(.92)}'+
'.gr-ma-panel button,.gr-ma-panel input{font:inherit;border:1px solid #91a8ba;border-radius:9px;background:#11283a;color:#eff4fa;padding:8px 11px;min-height:44px;box-sizing:border-box}.gr-ma-panel button{cursor:pointer}.gr-ma-panel button:disabled{opacity:.55}.gr-ma-panel button:focus-visible,.gr-ma-panel input:focus-visible{outline:2px solid #ffe6af;outline-offset:2px}'+
'.gr-ma-accordion{margin:10px 0;border:1px solid rgba(201,160,80,.26);border-radius:11px;overflow:hidden;background:#0d1a26}.gr-ma-accordion>summary{cursor:pointer;list-style:none;padding:11px 12px;color:#edcf98;font-weight:700;display:flex;align-items:center;justify-content:space-between}.gr-ma-accordion>summary::-webkit-details-marker{display:none}.gr-ma-accordion>summary::after{content:"";width:9px;height:9px;border-right:2px solid #d6b66e;border-bottom:2px solid #d6b66e;transform:rotate(45deg);transition:transform .16s}.gr-ma-accordion[open]>summary::after{transform:rotate(225deg)}.gr-ma-accordion .gr-ma-group-content{padding:0 7px 7px}.gr-ma-accordion>summary:focus-visible{outline:2px solid #ffe6af;outline-offset:-2px}'+
'.gr-ma-tools{margin:12px 0}.gr-ma-tools input{flex:1;min-width:120px}.gr-ma-row{padding:10px;border:1px solid #647c936a;border-radius:12px;background:#101d2ad9;margin:6px 0}.gr-ma-row strong{display:block;overflow-wrap:anywhere}.gr-ma-row small{display:block}.gr-ma-group{margin:14px 0 6px;color:#edcf98}.gr-ma-status{margin:10px 0;padding:10px;border:1px solid #7895a260;border-radius:11px;background:#0b1c2b9c}.gr-ma-feedback{color:#cbd9e6;font-size:12px}.gr-ma-error{color:#ffb5a8}.gr-ma-panel p{overflow-wrap:anywhere}'+
'@media(max-width:540px){.gr-ma-panel{padding:12px;height:min(740px,90dvh)}.gr-ma-row{align-items:stretch;flex-direction:column}.gr-ma-actions{justify-content:start}}'+
"\n/* MA V4.14.16: embossed GR metal frame, settings-grade chevrons, symmetric content. */\n.gr-ma-panel{border:2px solid transparent;\n background:radial-gradient(circle at 15% 0%,rgba(230,184,85,.09),transparent 34%) padding-box,\n linear-gradient(180deg,rgba(20,28,38,.99),rgba(7,12,18,.995)) padding-box,\n linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c) border-box;\n box-shadow:0 30px 90px rgba(0,0,0,.72),inset 0 0 0 1px rgba(255,236,181,.08),inset 0 1px rgba(255,244,213,.10),0 0 12px rgba(215,164,67,.12)}\n.gr-ma-panel>.gr-ma-list{scrollbar-gutter:auto;padding-inline:0;scrollbar-width:thin;scrollbar-color:#826b46 transparent}\n.gr-ma-panel>.gr-ma-list::-webkit-scrollbar{width:6px}\n.gr-ma-panel>.gr-ma-list::-webkit-scrollbar-thumb{background:#826b46;border-radius:20px}\n.gr-ma-panel .gr-ma-accordion{border:1px solid #997749;border-radius:11px;\n background:linear-gradient(180deg,#152838,#0b1722);\n box-shadow:inset 0 1px #ffdf9924,0 3px 8px #0005}\n.gr-ma-panel .gr-ma-accordion>summary{color:#f5dc9c;\n background:linear-gradient(180deg,#2b3540 0%,#152634 15%,#0d1d2b 82%,#4a3c2a 100%);\n border-bottom:1px solid transparent;text-shadow:0 1px 2px #000a}\n.gr-ma-panel .gr-ma-accordion[open]>summary{border-bottom-color:#b08a4d66}\n.gr-ma-panel .gr-ma-accordion>summary::after{width:13px;height:13px;margin:-6px 10px 0 0;\n border-right:2px solid #d6b66e;border-bottom:2px solid #d6b66e;\n filter:drop-shadow(0 1px .5px #4c301c) drop-shadow(0 0 3px #d8a74a66);\n transition:transform .42s cubic-bezier(.22,1,.36,1),filter .28s ease}\n.gr-ma-panel .gr-ma-accordion[open]>summary::after{margin-top:7px;\n filter:brightness(1.14) drop-shadow(0 1px .5px #4c301c) drop-shadow(0 0 4px #d8a74a88)}\n.gr-ma-panel .gr-ma-row{border:1px solid #86724f99;background:linear-gradient(130deg,#142837,#091923);\n box-shadow:inset 0 1px #e6ca8b21,0 2px 6px #0004}\n.gr-ma-panel .gr-ma-actions button,.gr-ma-panel .gr-ma-tools button{\n border:1px solid #aa854d;background:linear-gradient(180deg,#d2b078 0%,#5a472d 7%,#213441 18%,#132431 80%,#574326 94%,#d1a96a 100%);\n color:#f7e6bf;box-shadow:inset 0 1px #fbe4b17a,0 2px 7px #0007;text-shadow:0 1px 1px #000}\n.gr-ma-panel button:hover:not(:disabled){filter:brightness(1.10)}\n.gr-ma-panel .gr-ma-status{border-color:#9c7d4d80;background:linear-gradient(180deg,#122633,#0a1a25)}\n";
const DETAIL_STYLES="\n/* MA-021 Havanna detail: separate draggable, viewport-clamped read-only window. */\n.gr-ma-detail{position:fixed;z-index:2147483605;width:min(430px,calc(100vw - 20px));\n max-height:calc(100dvh - 20px);overflow:hidden;display:flex;flex-direction:column;\n box-sizing:border-box;border:2px solid transparent;border-radius:20px;\n background:linear-gradient(180deg,#111e2b,#07121b) padding-box,\n linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c) border-box;\n box-shadow:0 28px 75px #000d,inset 0 1px #fff3,0 0 16px #b0843f33;\n color:#f2e8d2;font:14px/1.5 system-ui,sans-serif}\n.gr-ma-detail-head{display:flex;align-items:center;justify-content:space-between;gap:8px;\n padding:13px 13px 10px 15px;cursor:grab;touch-action:none;user-select:none;\n background:linear-gradient(180deg,#222c37,#111c29);border-bottom:1px solid #b18b5488}\n.gr-ma-detail-head:active{cursor:grabbing}\n.gr-ma-detail-head strong{font:21px Georgia,serif;color:#f5dcad;overflow-wrap:anywhere}\n.gr-ma-detail-head .gr-ma-detail-x{width:44px;height:44px;min-width:44px;min-height:44px;\n padding:0!important;display:grid;place-items:center;cursor:pointer;background:transparent!important;\n border:0!important;box-shadow:none!important}\n.gr-ma-detail-x img{width:34px;height:34px;object-fit:contain;pointer-events:none}\n.gr-ma-detail-details{overflow-y:auto;min-height:0;overscroll-behavior:contain;\n padding:12px 15px 16px;scrollbar-width:thin;scrollbar-color:#826b46 transparent}\n.gr-ma-detail-details summary{cursor:pointer;list-style:none;padding:10px 5px;\n display:flex;align-items:center;justify-content:space-between;color:#efcf90;font-weight:700}\n.gr-ma-detail-details summary::-webkit-details-marker{display:none}\n.gr-ma-detail-details summary::after{content:\"\";width:13px;height:13px;flex-shrink:0;\n margin:-6px 9px 0 0;border-right:2px solid #d6b66e;border-bottom:2px solid #d6b66e;\n transform:rotate(45deg);filter:drop-shadow(0 1px .5px #4c301c) drop-shadow(0 0 3px #d8a74a66);\n transition:transform .35s ease}\n.gr-ma-detail-details details[open]>summary::after{transform:rotate(225deg);margin-top:7px}\n.gr-ma-detail-grid{display:grid;grid-template-columns:110px minmax(0,1fr);gap:10px;\n padding:8px 2px;border-top:1px solid #b18b5444;overflow-wrap:anywhere}\n.gr-ma-detail-grid small{color:#abc2d1}.gr-ma-detail-grid span{font-variant-numeric:tabular-nums}\n.gr-ma-detail-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}\n.gr-ma-detail-actions button{min-height:42px;border:1px solid #b38b51;border-radius:10px;\n background:linear-gradient(180deg,#6e532f,#162e3e 22%,#0f2330 83%,#83663b);\n box-shadow:inset 0 1px #ffe2a34d,0 2px 6px #0008;color:#f7e6bf;padding:8px 12px}\n.gr-ma-detail-message{color:#e8c788;min-height:1em;font-size:12px}\n@media(max-width:540px){.gr-ma-detail{width:calc(100vw - 20px)}\n .gr-ma-detail-grid{grid-template-columns:95px minmax(0,1fr)}}\n";
const GEOPOINT_BUTTON_STYLES=".gr-ma-batch-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #94774855}.gr-ma-batch-toolbar[hidden]{display:none!important}.gr-ma-batch-toolbar button{min-height:38px;border:1px solid #947748;border-radius:8px;background:#1a303d;color:#f5dcad;padding:7px}.gr-ma-batch-toolbar button:disabled{opacity:.45}.gr-ma-tools select{min-height:44px;background:#122938;color:#f5dcad;border:1px solid #947748;border-radius:9px;padding:8px}.gr-ma-row>input[type=checkbox]{width:20px;height:20px;accent-color:#c3a15e;flex:0 0 20px}.gr-ma-detail-shortcuts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}\n.gr-ma-detail-shortcuts button{min-height:44px;border:1px solid #e3b765;border-radius:11px;\n background:linear-gradient(180deg,#f6dfa4 0%,#a17a3e 6%,#283e4a 19%,#122938 77%,#815d30 95%,#f0c983 100%);\n color:#f6dfa7;font-weight:720;text-shadow:0 1px 2px #000;box-shadow:inset 0 1px #fff5,0 4px 11px #0008;\n cursor:pointer;padding:9px 16px}\n.gr-ma-detail-shortcuts button:disabled{opacity:.55;cursor:progress}\n.gr-ma-detail-shortcuts button:focus-visible{outline:2px solid #ffe4a0;outline-offset:3px}\n";

const MA_DETAIL_PRESENTATION_STYLES=/* CSS: viewport-safe panel + topic dialogs */ `
.gr-ma-detail{max-height:min(760px,88dvh)}
.gr-ma-detail-head-actions{display:flex;align-items:center;gap:4px;flex-shrink:0}
.gr-ma-detail-view-toggle{width:44px;height:44px;min-width:44px;min-height:44px;border:0!important;
 background:transparent!important;box-shadow:none!important;border-radius:10px!important;
 display:grid;place-items:center;cursor:pointer;color:#f0cb82!important;padding:0!important}
.gr-ma-detail-view-toggle span{display:grid;place-items:center;width:30px;height:30px;font-size:20px;
 border:1px solid #b78d4f7e;border-radius:9px;background:linear-gradient(180deg,#29404d,#142330);
 box-shadow:inset 0 1px #ffefbe55,0 1px 5px #0007}
.gr-ma-detail-view-toggle[aria-pressed=true] span{border-color:#f0c773;box-shadow:0 0 7px #c79e4b66}
.gr-ma-detail-view-toggle:focus-visible{outline:2px solid #f6d79e;outline-offset:1px}
.gr-ma-hero{position:relative;overflow:hidden;height:clamp(145px,22vh,205px);min-height:145px;
 margin-bottom:13px;border:1px solid #a48a56;border-radius:15px;
 background:radial-gradient(ellipse at 50% 40%,#234555,#0b202e 68%,#07141e);
 box-shadow:inset 0 1px #ffe2a34d,0 5px 16px #0008;isolation:isolate}
.gr-ma-hero-tiles{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.gr-ma-hero-tiles img{position:absolute;width:256px;height:256px;max-width:none;object-fit:cover;
 filter:brightness(.7) saturate(.72) contrast(1.09);user-select:none;pointer-events:none}
.gr-ma-hero-shade{position:absolute;inset:0;pointer-events:none;
 background:linear-gradient(180deg,#06111c66 0%,transparent 23%,#06121c66 55%,#05111ff2 100%)}
.gr-ma-hero-pin{position:absolute;left:50%;top:42%;width:13px;height:13px;
 border:2px solid #ffe4a0;border-radius:50%;transform:translate(-50%,-50%);
 background:#efb748;box-shadow:0 0 0 5px #dca54933,0 0 14px #f4c368bb;pointer-events:none}
.gr-ma-hero-copy{position:absolute;bottom:15px;left:14px;right:14px;text-align:center;pointer-events:none}
.gr-ma-hero-copy strong{display:block;color:#f2d18a;font:clamp(24px,3vw,34px)/1.2 Georgia,serif;
 text-shadow:0 2px 3px #000,0 0 14px #b58b3e;font-weight:650;overflow-wrap:anywhere}
.gr-ma-hero-copy small{color:#d5dfe6;font-size:12px}
.gr-ma-hero-attrib{position:absolute;right:6px;top:5px;font:10px system-ui;color:#e4ebf3;
 text-shadow:0 1px 3px #000;background:#00172499;padding:2px 4px;border-radius:3px}
.gr-ma-hero-unavailable{position:absolute;top:25%;left:10%;right:10%;text-align:center;
 color:#adc3cf;font-size:12px}
.gr-ma-detail[data-ma-view=clean] .gr-ma-detail-tech{display:none}
.gr-ma-detail[data-ma-view=detailed] .gr-ma-detail-themes{margin-top:9px}
.gr-ma-detail-themes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:9px 0 14px}
.gr-ma-detail-theme{min-width:0;min-height:55px!important;text-align:left!important;padding:9px 12px!important;
 border:1px solid #b18b548c!important;border-radius:11px!important;
 background:linear-gradient(150deg,#28404d,#122532 80%,#3b3426)!important;
 color:#f0d7a4!important;box-shadow:inset 0 1px #fff3,0 3px 8px #0007!important;
 white-space:normal;overflow-wrap:anywhere}
.gr-ma-detail-theme small{display:block;color:#adbfcb;font:11px/1.3 system-ui;margin-top:3px}
.gr-ma-topic-overlay{position:absolute;inset:0;z-index:10;min-height:0;display:flex;flex-direction:column;
 border-radius:17px;background:linear-gradient(180deg,#162838,#07131e);
 box-shadow:0 0 0 2px #b9935b,0 0 35px #000c;overflow:hidden}
.gr-ma-topic-head{display:flex;align-items:center;gap:9px;padding:12px 14px;flex:0 0 auto;
 border-bottom:1px solid #ac8b52;background:linear-gradient(180deg,#263744,#0d1d2b)}
.gr-ma-topic-head strong{font:23px Georgia,serif;color:#f3d9a1;min-width:0;flex:1}
.gr-ma-topic-close{border:0!important;background:transparent!important;box-shadow:none!important;
 min-width:44px;height:44px;padding:0!important;display:grid;place-items:center}
.gr-ma-topic-close img{width:34px;height:34px;object-fit:contain;pointer-events:none}
.gr-ma-topic-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;
 padding:15px;display:grid;align-content:start;gap:12px}
.gr-ma-topic-body .gr-ma-detail-grid{background:#102637b8;border:1px solid #856e4b7a;
 padding:10px;border-radius:9px}
.gr-ma-topic-body p{margin:0;color:#b9c9d4}
.gr-ma-topic-field{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;
 gap:8px;padding:9px 0;border-bottom:1px solid #886d4677;color:#e9dfca}
.gr-ma-topic-field input,.gr-ma-topic-field select{min-width:75px;max-width:175px;min-height:42px;
 padding:7px;background:#10293a;color:#f1ddba;border:1px solid #a98d5a;border-radius:8px}
.gr-ma-topic-field input[type=checkbox]{width:21px;height:21px;min-width:21px;accent-color:#d4a65c}
.gr-ma-topic-save{min-height:44px!important;border:1px solid #d6aa64!important;border-radius:10px!important;
 background:linear-gradient(180deg,#d9bc79,#263947 22%,#142633 78%,#ae854a)!important;
 color:#fae3b8!important;font-weight:650}
.gr-ma-topic-save:disabled{opacity:.55}
.gr-ma-topic-message{min-height:1em;font-size:12px;color:#edcc97!important;overflow-wrap:anywhere}
@media(min-width:680px) and (max-width:1179px){.gr-ma-detail{max-height:min(720px,78dvh)}}
@media(min-width:1180px){.gr-ma-detail{max-height:min(760px,74dvh)}}
@media(max-width:679px){.gr-ma-detail{max-height:min(660px,90dvh)}
 .gr-ma-hero{height:150px;min-height:150px}
 .gr-ma-hero-copy strong{font-size:27px}
 .gr-ma-detail-themes{gap:7px}
 .gr-ma-detail-theme{font-size:13px;padding:8px 9px!important}
 .gr-ma-topic-head strong{font-size:20px}
}
@media(max-height:500px){.gr-ma-hero{height:115px;min-height:115px}}

.gr-ma-functions{border:1px solid #896d4388;border-radius:12px;padding:0 12px;margin:10px 0}.gr-ma-functions summary{padding:11px 0;cursor:pointer;color:#e9cf9b;min-height:24px}.gr-ma-functions .gr-ma-detail-themes{grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px}.gr-ma-detail .gr-ma-functions .gr-ma-detail-theme{min-height:44px!important;padding:8px 10px!important;background:linear-gradient(#253c49,#102330)!important;box-shadow:inset 0 1px #fff2!important;border:1px solid #947b4e!important}.gr-ma-functions .gr-ma-detail-theme small{display:none}.gr-ma-functions .gr-ma-detail-theme strong{font-size:13px}.gr-ma-monitoring-compact{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}.gr-ma-monitoring-compact .gr-ma-topic-field{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0;padding:8px 0;min-height:38px;border-bottom:1px solid #89744955}.gr-ma-monitoring-compact input:not([type=checkbox]),.gr-ma-monitoring-compact select{min-height:40px!important;max-width:150px}.gr-ma-monitoring-compact>button,.gr-ma-monitoring-compact>p{grid-column:1/-1}.gr-ma-panel>header>div{padding-inline-start:8px}@media(max-width:600px){.gr-ma-monitoring-compact{grid-template-columns:1fr}}
`;

const MA_BACK_NAV_STYLES=`
/* Chevron Back: same gold-angled visual as the Settings navigation, no button chrome. */
.gr-ma-nav-back{appearance:none;display:inline-flex!important;align-items:center;gap:14px;align-self:flex-start;border:0!important;box-shadow:none!important;background:transparent!important;color:#eed08a!important;font:700 14px/1.3 system-ui!important;min-height:44px!important;padding:5px 13px!important;cursor:pointer;text-shadow:none!important}
.gr-ma-nav-back:focus-visible{outline:2px solid #ffe4a0;outline-offset:2px;border-radius:6px}
.gr-ma-nav-back-chevron{display:inline-block;width:11px;height:11px;flex-shrink:0;border-left:3px solid #e6b961;border-bottom:3px solid #e6b961;transform:rotate(45deg);filter:drop-shadow(0 0 3px #d8a74a44)}
 .gr-ma-detail-nav{display:flex;align-items:center;gap:8px;flex-shrink:0;padding:4px 12px 4px 12px;background:transparent}\n.gr-ma-detail-nav .gr-ma-detail-back{margin:0;flex:0 0 auto;min-width:0;width:auto!important;max-width:max-content;border-radius:0!important;outline-offset:2px}\n.gr-ma-detail-nav .gr-ma-detail-state{margin:0;align-self:center}\n.gr-ma-detail-nav .gr-ma-nav-back{border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;min-height:44px!important;padding:5px 13px!important;color:#eed08a!important;opacity:1!important}\n.gr-ma-panel>.gr-ma-nav-back{flex:0 0 auto;width:max-content!important;max-width:100%;border-radius:0!important;background:transparent!important;background-image:none!important}\n
`;

const MA_PREMIUM_LOCATION_STYLES="\n/* MA-034 premium controls: additive within location manager, not global HA UI */\n.gr-ma-manager button,.gr-ma-detail button{touch-action:manipulation;transition:filter .15s ease,transform .15s ease,box-shadow .15s ease,background-color .15s ease}\n.gr-ma-manager button:active:not(:disabled),.gr-ma-detail button:active:not(:disabled),\n.gr-ma-manager button[data-ma-tapped=true]:not(:disabled),.gr-ma-detail button[data-ma-tapped=true]:not(:disabled){\n transform:translateY(2px) scale(.988);filter:brightness(.80) saturate(.88);\n box-shadow:inset 0 3px 11px #000b,inset 0 1px 5px #ffe2aa35,0 1px 2px #000a!important\n}\n.gr-ma-manager button:focus-visible,.gr-ma-detail button:focus-visible{outline:2px solid #ffe4a0;outline-offset:3px}\n.gr-ma-manager button:disabled,.gr-ma-detail button:disabled{opacity:.55;cursor:not-allowed}\n.gr-ma-detail-themes{gap:11px}\n.gr-ma-detail .gr-ma-detail-theme{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 22px;grid-template-rows:auto auto;\n align-items:center;gap:3px 10px;min-height:76px!important;padding:12px 14px!important;\n border:1px solid #d5ac62!important;border-radius:12px!important;\n background:linear-gradient(180deg,#f8dea0 0%,#98713a 2%,#283e4b 11%,#152a38 78%,#79582d 97%,#ecb962 100%)!important;\n box-shadow:inset 0 1px #ffefbf7a,inset 1px 0 #f8c56d2e,0 6px 13px #0009,0 0 13px #b58b3b22!important;\n color:#f8dfaf!important;cursor:pointer!important}\n.gr-ma-detail .gr-ma-detail-theme strong{grid-column:1;grid-row:1;font-size:14px;letter-spacing:.025em}\n.gr-ma-detail .gr-ma-detail-theme small{grid-column:1;grid-row:2;font-size:11px;color:#bfcdd5}\n.gr-ma-detail .gr-ma-detail-theme-arrow{grid-column:2;grid-row:1/span 2;display:block;width:11px;height:11px;\n border-top:2px solid #edc87e;border-right:2px solid #edc87e;transform:rotate(45deg);justify-self:center;\n filter:drop-shadow(0 1px 3px #dca85577);transition:transform .16s ease}\n@media(hover:hover){.gr-ma-detail .gr-ma-detail-theme:hover{filter:brightness(1.13);border-color:#ffda8a!important;box-shadow:inset 0 1px #fff3,0 8px 18px #0009,0 0 16px #cf9e4c4a!important}\n.gr-ma-detail .gr-ma-detail-theme:hover .gr-ma-detail-theme-arrow{transform:translateX(3px) rotate(45deg)}}\n.gr-ma-detail .gr-ma-detail-theme:active .gr-ma-detail-theme-arrow{transform:translateX(1px) rotate(45deg)}\n.gr-ma-detail .gr-ma-detail-plate{border-color:#886e4c99;box-shadow:inset 0 1px #fff2,0 2px 6px #0005}\n.gr-ma-coordinate-line{display:flex;align-items:center;gap:8px;min-width:0}\n.gr-ma-coordinate-line>strong{flex:1;min-width:0;line-height:1.55}\n.gr-ma-detail .gr-ma-coordinate-copy{width:45px;height:45px;min-width:45px;padding:4px!important;display:grid;place-items:center;\n background:linear-gradient(150deg,#334451,#0c1926 85%)!important;border:1px solid #b68b49!important;border-radius:9px!important;\n box-shadow:inset 0 1px #fff3,0 3px 7px #0008!important;cursor:pointer}\n.gr-ma-coordinate-copy img{width:30px;height:30px;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 3px #0008)}\n.gr-ma-coordinate-feedback{font:11px/1.35 system-ui;color:#b4e5bf;min-height:1em;margin-top:3px}\n.gr-ma-coordinate-feedback[data-error=true]{color:#ffb99b}\n.gr-ma-topic-overlay{position:fixed!important;inset:0!important;z-index:2147483620!important;display:flex;align-items:center;justify-content:center;\n padding:12px!important;box-sizing:border-box;min-height:0;overflow:auto!important;border-radius:0!important;\n background:#02070bba!important;backdrop-filter:blur(5px);box-shadow:none!important}\n.gr-ma-topic-panel{width:min(590px,calc(100vw - 28px));max-height:calc(100dvh - 28px);display:flex;flex-direction:column;\n overflow:hidden;border:2px solid transparent;border-radius:18px;box-sizing:border-box;min-height:0;\n background:linear-gradient(175deg,#1d3040,#0a1722 78%) padding-box,\n linear-gradient(140deg,#ffe4a3,#765225 16%,#e0b66a 32%,#6a491e 48%,#ffd991 74%,#80602b 93%,#eed19a) border-box;\n box-shadow:inset 0 1px #ffe5af44,0 24px 70px #000e,0 0 14px #c3913a33}\n.gr-ma-topic-head{flex:0 0 auto;min-height:60px;padding:7px 12px;gap:8px;cursor:default}\n.gr-ma-topic-head strong{font-size:clamp(20px,2.4vw,25px)}\n.gr-ma-topic-head .gr-ma-nav-back{margin:0!important;padding:5px 7px!important;white-space:nowrap;gap:9px!important}\n.gr-ma-topic-head .gr-ma-nav-back-chevron{margin-left:3px}\n.gr-ma-topic-body{flex:0 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;\n padding:14px 16px 18px;scrollbar-width:thin;scrollbar-color:#ad8a4c transparent;overscroll-behavior:contain}\n.gr-ma-topic-body .gr-ma-detail-grid{grid-template-columns:105px minmax(0,1fr);gap:10px;padding:10px 12px}\n.gr-ma-topic-body .gr-ma-topic-save{width:100%;margin:0;cursor:pointer}\n.gr-ma-topic-body .gr-ma-topic-message{padding:3px 1px}\n.gr-ma-rename-overlay{position:fixed;inset:0;z-index:2147483625;display:grid;place-items:center;overflow:auto;\n padding:14px;background:#02070bc9;backdrop-filter:blur(6px)}\n.gr-ma-rename-panel{width:min(440px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;\n box-sizing:border-box;padding:0 0 15px;border:2px solid transparent;border-radius:18px;\n background:linear-gradient(155deg,#1d3241,#0a1622 80%) padding-box,\n linear-gradient(135deg,#ffe7ad,#88602c 18%,#edbb6b 32%,#735026 54%,#ffdc96 75%,#9a743c 100%) border-box;\n box-shadow:0 26px 70px #000e,inset 0 1px #fff3}\n.gr-ma-rename-head{display:flex;align-items:center;gap:10px;padding:12px 17px;border-bottom:1px solid #a68a5785}\n.gr-ma-rename-head strong{font:23px Georgia,serif;color:#ffdfa3;flex:1;min-width:0}\n.gr-ma-rename-body{display:grid;gap:11px;padding:16px 18px 4px;color:#e8dfcb}\n.gr-ma-rename-body label{display:grid;gap:7px;font-size:12px;color:#b7cbd4}\n.gr-ma-rename-body input{font:15px system-ui;min-width:0;width:100%;box-sizing:border-box;min-height:46px;\n padding:10px 12px;color:#ffe8b7;background:#10293b;border:1px solid #b28b4d;border-radius:9px}\n.gr-ma-rename-body input:focus-visible{outline:2px solid #f1c778;outline-offset:2px}\n.gr-ma-rename-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:5px}\n.gr-ma-rename-actions button{min-height:44px;border:1px solid #c5a15c;border-radius:9px;\n color:#f6dfa9;background:linear-gradient(180deg,#d4ad6d 0%,#30404c 14%,#142735 84%,#b58b48 100%)}\n.gr-ma-rename-actions button[type=submit]{font-weight:750;color:#ffe6a3;border-color:#e4b85e}\n.gr-ma-rename-feedback{min-height:1em;font-size:12px;color:#ffbb9d}\n.gr-ma-topic-overlay .gr-ma-nav-back,.gr-ma-rename-overlay .gr-ma-nav-back{border:0!important;\n box-shadow:none!important;background:transparent!important;background-image:none!important;min-height:44px!important;\n color:#edce8c!important;font:700 13px system-ui!important;display:flex!important;align-items:center!important}\n@media(max-width:550px){.gr-ma-topic-panel{width:100%;max-height:calc(100dvh - 20px)}\n .gr-ma-topic-head strong{font-size:19px}\n .gr-ma-topic-head .gr-ma-nav-back{gap:6px!important}\n .gr-ma-topic-body{padding:10px}\n .gr-ma-topic-body .gr-ma-detail-grid{grid-template-columns:90px minmax(0,1fr)}\n .gr-ma-detail .gr-ma-detail-theme{min-height:70px!important;padding:10px 9px!important}}\n@media(prefers-reduced-motion:reduce){.gr-ma-manager button,.gr-ma-detail button,\n .gr-ma-detail-theme-arrow{transition:none!important}}\n";
const MANAGER_LAYOUT_STYLES="\n/* MA V4.14.31: compact manager controls and truthful, quiet source indication. */\n.gr-ma-panel>.gr-ma-tools{display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:7px;margin:10px 0 6px}\n.gr-ma-tools-filter-row{display:flex;align-items:center;gap:8px;min-width:0}\n.gr-ma-tools-filter-row>input{flex:1 1 0;min-width:0}\n.gr-ma-tools-filter-row>select{flex:0 1 175px;min-width:105px}\n.gr-ma-tools-action-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;min-width:0}\n.gr-ma-panel .gr-ma-tools-action-row>button{min-width:0;min-height:44px;padding:7px 5px;font-size:12px;white-space:nowrap}\n.gr-ma-tools-action-row>.gr-ma-migration-action{grid-column:1/-1;justify-self:start}\n.gr-ma-panel .gr-ma-batch-toolbar{display:grid;grid-template-columns:1.02fr .98fr 1.16fr 1.4fr;gap:6px;padding:6px 0 8px;min-width:0}\n.gr-ma-panel .gr-ma-batch-toolbar>button{min-width:0;min-height:42px;padding:6px 4px;font-size:12px;white-space:nowrap}\n.gr-ma-panel .gr-ma-accordion>summary{gap:9px}\n.gr-ma-group-label{flex:1;min-width:0}\n.gr-ma-group-selected{color:#b6c8d4;font-size:12px;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums}\n.gr-ma-panel>.gr-ma-footer{flex:0 0 auto;min-width:0;display:flex;align-items:center;gap:12px;border-top:1px solid #947748;padding-top:8px}\n.gr-ma-panel .gr-ma-footer .gr-ma-feedback{flex:1 1 auto;min-width:0;margin:0;max-height:4em;overflow:auto;border:0;padding:0}\n.gr-ma-panel .gr-ma-storage-mode{display:block;flex:0 0 auto;border:0;background:none;color:#a8b7c0;font:11px/1.5 system-ui,sans-serif;letter-spacing:.015em;text-align:right;white-space:nowrap}\n@media(max-width:740px){.gr-ma-tools-action-row{grid-template-columns:repeat(2,minmax(0,1fr))}.gr-ma-panel .gr-ma-batch-toolbar{grid-template-columns:repeat(2,minmax(0,1fr))}.gr-ma-panel .gr-ma-batch-toolbar>button{white-space:normal}}\n@media(max-width:420px){.gr-ma-tools-filter-row{flex-wrap:wrap}.gr-ma-tools-filter-row>input{flex-basis:100%}.gr-ma-tools-filter-row>select{flex:1 1 100%}.gr-ma-panel .gr-ma-storage-mode{font-size:10px}}\n";
const MOBILE_USABILITY_STYLES="\n/* MA 4.14.25: mobile location controls, locally scoped. */\n.gr-ma-panel .gr-ma-row > input[type=\"checkbox\"]{appearance:auto!important;display:block!important;position:static!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;max-width:18px!important;max-height:18px!important;flex:0 0 18px!important;padding:0!important;margin:3px 0 0!important;transform:none!important;align-self:flex-start;border-radius:4px;box-shadow:none!important;accent-color:#c3a15e}\n@media(max-width:540px){\n.gr-ma-panel .gr-ma-row.gr-ma-row-selectable{display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:8px 9px}\n.gr-ma-panel .gr-ma-row.gr-ma-row-selectable > div:first-of-type{grid-column:2;min-width:0}\n.gr-ma-panel .gr-ma-row .gr-ma-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;width:100%}\n.gr-ma-panel .gr-ma-row.gr-ma-row-selectable > .gr-ma-actions{grid-column:1 / -1}\n.gr-ma-panel .gr-ma-row .gr-ma-actions button{width:100%;min-width:0;min-height:44px;padding:7px 6px;font-size:13px;line-height:1.25;white-space:normal;overflow-wrap:normal}\n.gr-ma-panel .gr-ma-batch-toolbar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}\n.gr-ma-panel .gr-ma-batch-toolbar > span{grid-column:1 / -1}\n.gr-ma-panel .gr-ma-batch-toolbar > button{width:100%;min-width:0;min-height:44px;padding:7px 5px;font-size:12px;line-height:1.3;white-space:normal}\n.gr-ma-panel .gr-ma-tools{gap:7px}\n.gr-ma-panel .gr-ma-tools button{min-height:44px;padding:7px 9px;font-size:13px}\n.gr-ma-detail-grid.gr-ma-detail-grid-long{grid-template-columns:minmax(0,1fr);gap:3px}\n.gr-ma-detail-grid.gr-ma-detail-grid-long small{white-space:normal;overflow-wrap:normal}\n}\n";
const RESPONSIVE_DETAIL_STYLES="\n/* MA-021 responsive Havanna extension: broad desktop and iPad landscape layouts. */\n.gr-ma-detail{width:min(920px,calc(100vw - 48px));min-width:0}\n.gr-ma-detail-head{padding:16px 16px 13px 22px;gap:14px}\n.gr-ma-detail-head strong{font-size:clamp(21px,2.4vw,27px);line-height:1.15}\n.gr-ma-detail-head-copy{min-width:0;display:flex;flex-direction:column;gap:4px}\n.gr-ma-detail-head-copy small{color:#d6b57d;font-size:12px;letter-spacing:.035em}\n.gr-ma-detail-state{align-self:flex-start;border:1px solid #a68a5780;border-radius:20px;padding:3px 10px;\n background:linear-gradient(180deg,#394a52,#14232c);color:#e9cf9b;font-size:12px;font-weight:650}\n.gr-ma-detail-details{padding:14px 22px 18px}\n.gr-ma-detail-intro{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;\n margin-bottom:12px}\n.gr-ma-detail-plate{border:1px solid #9777498c;border-radius:13px;\n background:linear-gradient(160deg,#2c3f4b,#122330 72%,#14232d);\n box-shadow:inset 0 1px #fff3,0 6px 12px #0005;padding:12px 14px;min-width:0}\n.gr-ma-detail-plate small{display:block;color:#abc2d1;letter-spacing:.035em;font-size:11px}\n.gr-ma-detail-plate strong{display:block;color:#f5dcad;margin-top:3px;\n font-size:clamp(14px,1.7vw,18px);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}\n.gr-ma-detail-details details{border:1px solid #896d4388;border-radius:12px;\n background:linear-gradient(180deg,#122533,#091924);overflow:hidden}\n.gr-ma-detail-details summary{padding:12px 16px;min-height:44px;box-sizing:border-box;\n background:linear-gradient(180deg,#293641,#12212d);border-bottom:1px solid transparent}\n.gr-ma-detail-details details[open]>summary{border-bottom-color:#96774a77}\n.gr-ma-detail-grid-wrap{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px;padding:8px 14px}\n.gr-ma-detail-grid{grid-template-columns:110px minmax(0,1fr);align-content:start}\n.gr-ma-detail-actions{padding:4px 14px 14px;margin-top:4px}\n.gr-ma-detail-message{margin:0;padding:0 14px 12px}\n.gr-ma-detail-hint{margin:0;padding:0 14px 14px;color:#b8c8d2;font-size:12px}\n.gr-ma-detail-head:focus-visible,.gr-ma-detail-details summary:focus-visible{outline:2px solid #f5ce83;outline-offset:-3px}\n@media(min-width:680px) and (max-width:1179px){\n .gr-ma-detail{width:min(810px,calc(100vw - 32px))}\n .gr-ma-detail-head{padding-inline:19px}\n .gr-ma-detail-details{padding-inline:18px}\n .gr-ma-detail-grid-wrap{gap:0 10px}\n}\n@media(max-width:679px){\n .gr-ma-detail{width:calc(100vw - 20px)}\n .gr-ma-detail-head{padding:10px 10px 10px 14px}\n .gr-ma-detail-head strong{font-size:21px}\n .gr-ma-detail-details{padding:10px 12px 13px}\n .gr-ma-detail-intro{grid-template-columns:minmax(0,1fr);gap:8px}\n .gr-ma-detail-plate{padding:9px 11px}\n .gr-ma-detail-grid-wrap{grid-template-columns:minmax(0,1fr);padding:4px 10px}\n .gr-ma-detail-grid{grid-template-columns:95px minmax(0,1fr)}\n .gr-ma-detail-actions{padding-inline:10px}\n}\n@media(max-height:500px){\n .gr-ma-detail-head{padding-block:7px}\n .gr-ma-detail-details{padding-block:7px}\n .gr-ma-detail-intro{gap:6px;margin-bottom:6px}\n .gr-ma-detail-plate{padding-block:7px}\n}\n";
const node=(tag,value,cls)=>{const x=document.createElement(tag);x.textContent=String(value??'');if(cls)x.className=cls;return x;};
const MA_HEADER_STYLES="\n/* MA-037: title first, Back on its own row; keep both rows outside scrolling content. */\n.gr-ma-topic-head,.gr-ma-rename-head{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:3px 10px;padding:10px 15px}\n.gr-ma-topic-head>strong,.gr-ma-rename-head>strong{grid-column:1;grid-row:1;overflow-wrap:anywhere}\n.gr-ma-topic-head>.gr-ma-topic-close,.gr-ma-rename-head>.gr-ma-topic-close{grid-column:2;grid-row:1;align-self:start}\n.gr-ma-topic-head>.gr-ma-nav-back,.gr-ma-rename-head>.gr-ma-nav-back{grid-column:1/-1;grid-row:2;justify-self:start;margin:0!important;padding:4px 5px!important}\n.gr-ma-rename-panel{overflow:hidden;display:flex;flex-direction:column}\n.gr-ma-rename-head{flex:none}\n.gr-ma-rename-body{min-height:0;overflow-y:auto;overscroll-behavior:contain}\n";
const MA_FILTER_STYLES='\n.gr-ma-alphabet{display:flex;gap:5px;flex-wrap:nowrap;overflow-x:auto;width:100%;padding-block:3px;scrollbar-width:thin}.gr-ma-alphabet button{flex-shrink:0}\n.gr-ma-panel .gr-ma-alphabet button{min-width:36px;min-height:44px;padding:5px 9px;border-color:#8c744e;background:linear-gradient(#263640,#10212c);color:#e6d3ad}\n.gr-ma-panel .gr-ma-alphabet button[aria-pressed=true]{border-color:#f0d497;background:linear-gradient(#655438,#342c22);color:#fff1cc;box-shadow:inset 0 1px #ffeac04d}\n.gr-ma-panel select{font:inherit;min-height:44px;box-sizing:border-box;border:1px solid #8c744e;border-radius:9px;padding:8px 11px;background:#132734;color:#f4dfb6;color-scheme:dark}.gr-ma-panel select:focus-visible{outline:2px solid #ffe6af;outline-offset:2px}.gr-ma-alphabet[hidden]{display:none}\n@media(max-height:540px){.gr-ma-panel{height:calc(100dvh - 24px);display:block;overflow-y:auto}.gr-ma-panel>header{position:sticky;top:0;z-index:4;background:#141e29}.gr-ma-panel>.gr-ma-list{overflow:visible;contain:none}}\n';
const button=(text,handler)=>{const x=node('button',text);x.type='button';x.addEventListener('click',handler);return x;};
const backNavigation=(caption,handler)=>{
  const control=button('',handler);control.className='gr-ma-nav-back';
  control.setAttribute('aria-label',caption);
  const chevron=node('span','', 'gr-ma-nav-back-chevron');chevron.setAttribute('aria-hidden','true');
  control.append(chevron,node('span',caption));
  return control;
};
const bindPremiumModalKeys=(container,close)=>{
  container.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();event.stopPropagation();close();return;
    }
    if(event.key!=='Tab')return;
    const available=[...container.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],summary,[tabindex="0"]')]
      .filter(el=>el.getClientRects().length>0);
    if(!available.length){event.preventDefault();return;}
    const first=available[0],last=available.at(-1);
    const active=container.getRootNode()?.activeElement||container.ownerDocument.activeElement;
    if(event.shiftKey&&(active===first||!container.contains(active))){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&(active===last||!container.contains(active))){event.preventDefault();first.focus();}
  });
};
/** Monitoring facts come from the server; nothing is kept as a second list. */
export const MONITOR_FILTERS=Object.freeze([
  ['all','Alle Standorte','All locations',()=>true],
  ['monitored','Überwacht','Monitored',s=>s?.monitoring==='on'],
  ['not_monitored','Nicht überwacht','Not monitored',s=>!s||s.monitoring==='off'],
  ['paused','Pausiert','Paused',s=>s?.monitoring==='paused'],
  ['not_covered','Nicht abgedeckt','Not covered',s=>s?.coverage==='not_covered'],
  ['source_error','Quellenfehler','Source error',s=>s?.source_state==='disrupted'],
  ['unknown','Status unbekannt','Status unknown',s=>s?.monitoring==='on'&&(s.coverage==='unknown'||s.source_state==='unknown')],
  ['session','Gewitter aktiv','Storm active',s=>s?.storm_session_active===true],
]);
export const matchesMonitorFilter=(status,key)=>(MONITOR_FILTERS.find(f=>f[0]===key)||MONITOR_FILTERS[0])[3](status);
/** Chips for one location: [kind, German, English]. Switched on alone is never "fine". */
export function monitoringChips(status){
  if(!status)return[];
  const chips=[status.monitoring==='on'?['on','Überwacht','Monitored']:status.monitoring==='paused'?['paused','Pausiert','Paused']:['off','Nicht überwacht','Not monitored']];
  if(status.monitoring==='on'){
    chips.push(status.coverage==='covered'?['good','Abgedeckt','Covered']:status.coverage==='not_covered'?['warn','Nicht abgedeckt','Not covered']:['unknown','Abdeckung unbekannt','Coverage unknown']);
    chips.push(status.source_state==='available'?['good','Quelle verfügbar','Source available']:status.source_state==='disrupted'?['bad','Quellenfehler','Source error']:['unknown','Quelle unbekannt','Source unknown']);
  }
  if(status.storm_session_active)chips.push(['storm','Gewitter aktiv','Storm active']);
  return chips;
}
/** One colour for the map: the worst of the facts. */
export function monitoringMarker(status){
  const kinds=monitoringChips(status).map(c=>c[0]);
  for(const [kind,colour] of [['bad','#ef6a5b'],['warn','#f2a23c'],['unknown','#c7b3ee'],['paused','#8fb8d6'],['good','#5fd38a']])
    if(kinds.includes(kind))return colour;
  return '#a7acb4';
}
const MONITOR_STYLES=`.gr-ma-panel .gr-ma-row>.gr-ma-row-status{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px;min-width:0}
.gr-ma-row-status span{font:650 11px/1.5 system-ui;border:1px solid #75899a;border-radius:7px;padding:0 6px;color:#d4e1ea;background:#0b1a25}
.gr-ma-row-status span[data-kind=good]{border-color:#4f9d6c;color:#bde5cb}.gr-ma-row-status span[data-kind=warn]{border-color:#c98a36;color:#ffd9a0}
.gr-ma-row-status span[data-kind=bad]{border-color:#c45b50;color:#ffc2bb}.gr-ma-row-status span[data-kind=unknown]{border-color:#8f7fb8;color:#ddd0fa;border-style:dashed}
.gr-ma-row-status span[data-kind=paused]{border-color:#5f8fb3;color:#c3dff2}.gr-ma-row-status span[data-kind=storm]{border-color:#c9b14a;color:#ffef9c}
.gr-ma-monitor-filter{min-height:40px;max-width:100%}`;
export function openLocationManager(owner,{enabled=false,mode='legacy',places=[],removed=[],refresh,readDetails,openGeoPoint,openProfiles,openNotifications,openActivation,openEntities,readStatus,openTransfer,createPlace,openSearch,verifyContext,rename,archive,restore,focus,migrate,getDetailView,setDetailView,updateMonitoring,listJournal,openJournal,isAdmin=false}={}){
  if(!owner?.shadow||typeof refresh!=='function')return null;
  const previous=owner.shadow.getElementById('gr-ma-location-manager');
  if(previous){previous.__dispose?.();previous.remove();}
  const language=owner._languageValue?.()||'Deutsch',say=(de,en)=>translate(language,de,en),t=localize(language,COPY.de,COPY.en);
  const root=document.createElement('div');root.id='gr-ma-location-manager';root.className='gr-ma-manager';
  const style=document.createElement('style');style.textContent=STYLES+MANAGER_LAYOUT_STYLES+MOBILE_USABILITY_STYLES+MA_BACK_NAV_STYLES+MA_PREMIUM_LOCATION_STYLES+MA_FILTER_STYLES+MA_HEADER_STYLES+"\n/* GR-038 CLOSE START */\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close),:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):is(:hover,:active,:focus,:focus-visible,:disabled,[data-ma-tapped],[data-gr-pressed]){border:0!important;outline:0!important;outline-offset:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;appearance:none!important;-webkit-appearance:none!important;-webkit-tap-highlight-color:transparent!important}\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close)>:is(img,span,svg){border:0!important;outline:0!important;box-shadow:none!important}\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):focus-visible{filter:brightness(1.4) saturate(.8)!important}\n:is(button.settings-close-premium,button.gr-premium-action[data-premium-action=\"close\"],button.gr-ma-topic-close,button.close-premium):hover{filter:brightness(1.15)}\n/* GR-038 CLOSE END */\n";
  style.textContent+=`
 .gr-ma-panel{display:flex!important;flex-direction:column!important;width:min(1120px,calc(100vw - 32px))!important;height:min(790px,calc(100dvh - 32px))!important;max-height:calc(100dvh - 32px)!important;background:linear-gradient(155deg,#0f2330,#07121c 75%)!important;color:#dce7ef;font:13px/1.45 system-ui!important}
 .gr-ma-panel>header{padding:16px 18px!important;border-bottom:1px solid #9a7a3e66}.gr-ma-panel h2{font:750 20px system-ui!important;color:#eef5fa!important}.gr-ma-panel>header small{color:#a8bfce}.gr-ma-panel .gr-ma-tools{padding:12px 16px!important;gap:8px!important}.gr-ma-panel :where(button:not(.gr-ma-close):not(.gr-ma-status-eye):not(.gr-ma-row-copy)){background:#102736!important;border:1px solid #46667b!important;box-shadow:none!important;color:#dbeaf5!important;min-height:38px!important;padding:7px 11px!important;font:13px system-ui!important;border-radius:9px!important}.gr-ma-panel button:hover:not(:disabled){filter:brightness(1.15)}.gr-ma-panel button[aria-pressed=true]{background:#153b58!important;border-color:#36acfa!important}.gr-ma-panel input,.gr-ma-panel select{background:#071722!important;border-color:#335267!important;min-height:40px!important;color:#e3eff7}
 .gr-ma-panel .gr-ma-alphabet{gap:4px!important;max-height:43px}.gr-ma-panel .gr-ma-alphabet button{min-width:30px!important;padding:5px!important}.gr-ma-panel .gr-ma-list{padding:0 16px!important;flex:1;min-height:0;overflow:auto}.gr-ma-panel .gr-ma-group-content{overflow:visible!important;max-height:none!important}.gr-ma-panel .gr-ma-accordion{border:1px solid #3b566466!important;background:transparent!important;border-radius:12px!important}.gr-ma-panel .gr-ma-accordion>summary{background:#122834!important;color:#cfdfeb;padding:10px!important}.gr-ma-panel .gr-ma-row{display:grid!important;grid-template-columns:24px minmax(0,1fr) 84px!important;align-items:center!important;min-height:64px!important;background:#0b1c27!important;border:0!important;border-bottom:1px solid #314c5b88!important;border-radius:0!important;padding:8px 10px!important;gap:12px!important}.gr-ma-panel .gr-ma-row:hover{background:#102b3b!important}.gr-ma-panel .gr-ma-place-name{border:0!important;background:transparent!important;text-align:left;font-weight:700!important;padding:2px 0!important;min-height:28px!important}.gr-ma-panel .gr-ma-row>input[type=checkbox]{width:20px!important;min-width:20px!important;max-width:20px!important;height:24px!important;min-height:24px!important;margin:0!important}.gr-ma-row-coordinates{display:flex;gap:10px;align-items:center;color:#9eb6c6}.gr-ma-row-copy{display:grid;place-items:center;border:0!important;background:transparent!important;width:32px;height:32px;padding:3px!important;cursor:pointer}.gr-ma-row-copy img{width:24px;height:24px}.gr-ma-status-eye{position:relative;display:grid;place-items:center;background:transparent!important;border:0!important;box-shadow:none!important;width:44px;height:44px;padding:3px!important;cursor:pointer}.gr-ma-status-eye img{width:38px;height:38px;object-fit:contain}.gr-ma-eye-strike{position:absolute;width:43px;height:5px;border-radius:3px;background:linear-gradient(#f2aeb4,#720913 35%,#280309 65%,#d77982);transform:rotate(-43deg);box-shadow:0 1px 2px #000d}.gr-ma-context{position:relative;border:0!important;overflow:visible!important}.gr-ma-context>summary{display:grid;place-items:center;font-size:24px;min-width:36px;min-height:40px;cursor:pointer;list-style:none;color:#c8dce9}.gr-ma-context>summary::-webkit-details-marker{display:none}.gr-ma-context>div{position:absolute;right:0;top:100%;z-index:5;min-width:180px;padding:7px;background:#112836;border:1px solid #537487;border-radius:10px;box-shadow:0 10px 25px #000b}.gr-ma-context>div button{width:100%;text-align:left}.gr-ma-panel .gr-ma-actions{display:flex!important;flex-wrap:nowrap!important;gap:4px!important}.gr-ma-panel .gr-ma-footer{padding:10px 16px!important;background:#081722!important;border-top:1px solid #355061;font-size:11px}.gr-ma-panel .gr-ma-batch-toolbar{padding:6px 16px!important;background:#102b3b}.gr-ma-panel .gr-ma-batch-toolbar[hidden]{display:none!important}
 @media(max-width:600px){.gr-ma-panel{width:calc(100vw - 12px)!important;height:calc(100dvh - 12px)!important;max-height:calc(100dvh - 12px)!important}.gr-ma-panel .gr-ma-tools{padding:8px!important}.gr-ma-panel .gr-ma-row{grid-template-columns:22px minmax(0,1fr) auto!important}.gr-ma-panel .gr-ma-actions{grid-column:auto!important}.gr-ma-panel .gr-ma-place-name{overflow-wrap:anywhere!important}.gr-ma-panel .gr-ma-list{padding:0 8px!important}}
 `;
  style.textContent+=`
 .gr-ma-manager[hidden]{display:none!important}.gr-ma-workspace{display:grid;flex:1 1 0%!important;overflow:hidden;grid-template-columns:minmax(270px,.95fr) minmax(340px,1.05fr);gap:14px;flex:1;min-height:0;padding:0 16px 12px}.gr-ma-workspace .gr-ma-list{padding:0!important;min-height:0}.gr-ma-context-panel{min-height:0;overflow:hidden;border:1px solid #3d596866;border-radius:14px;background:#0a1a26}.gr-ma-context-panel>.gr-ma-detail{position:relative!important;inset:auto!important;transform:none!important;width:100%!important;max-width:100%!important;height:100%!important;max-height:100%!important;min-width:0!important;box-shadow:none!important;border:0!important;border-radius:0!important;display:flex!important;flex-direction:column!important}.gr-ma-context-panel .gr-ma-detail-head{display:none!important;padding:10px 14px!important;min-height:44px!important;cursor:default!important}.gr-ma-context-panel .gr-ma-detail-head strong{font-size:18px!important}.gr-ma-context-panel .gr-ma-detail-x,.gr-ma-context-panel .gr-ma-detail-back{display:none!important}.gr-ma-context-panel .gr-ma-detail-nav{display:none!important;padding:4px 14px!important;min-height:28px!important}.gr-ma-context-panel .gr-ma-detail-details{padding:10px 14px!important;min-height:0;overflow:auto}.gr-ma-context-panel .gr-ma-hero{height:72px!important;min-height:72px!important;margin-bottom:8px}.gr-ma-context-panel .gr-ma-hero-copy strong{font-size:24px!important}.gr-ma-context-panel .gr-ma-detail-intro{gap:8px;margin-bottom:8px}.gr-ma-context-panel .gr-ma-detail-plate{position:relative;padding:6px 9px 12px!important}.gr-ma-context-panel .gr-ma-coordinate-feedback{position:absolute;bottom:2px;left:9px;font:10px system-ui;margin:0;min-height:0}.gr-ma-context-panel .gr-ma-context-monitor{margin:6px 0;font:12px/1.35 system-ui;color:#bfd0dc}.gr-ma-context-panel .gr-ma-hero-unavailable{inset:4px auto auto 7px;font:10px system-ui;place-items:start}.gr-ma-context-panel .gr-ma-detail-plate strong{font-size:14px!important}.gr-ma-context-panel .gr-ma-detail-shortcuts{margin:5px 0!important}.gr-ma-context-panel .gr-ma-detail-tech{display:none}.gr-ma-context-panel .gr-ma-detail[data-ma-view=detailed] .gr-ma-detail-tech{display:block}.gr-ma-context-panel .gr-ma-detail[data-ma-view=detailed] .gr-ma-context-monitor{display:none}.gr-ma-panel .gr-ma-row[data-active=true]{background:#10334b!important;box-shadow:inset 3px 0 #3eacf1!important}.gr-ma-context-panel .gr-ma-detail-theme{min-width:0!important}.gr-ma-context-panel .gr-ma-functions{margin:4px 0!important}.gr-ma-context-panel .gr-ma-functions summary{display:flex;align-items:center;justify-content:space-between;box-sizing:border-box;padding:0!important;min-height:36px!important}.gr-ma-context-panel .gr-ma-detail-themes{margin:6px 0 9px;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px}.gr-ma-context-panel .gr-ma-detail-message:empty{display:none}.gr-ma-context-panel .gr-ma-functions .gr-ma-detail-theme{min-height:44px!important;padding:8px!important;gap:3px 5px;grid-template-columns:minmax(0,1fr) 12px}.gr-ma-context-panel .gr-ma-detail-theme strong{overflow-wrap:anywhere}.gr-ma-context-panel .gr-ma-detail-theme strong{font-size:12px!important}.gr-ma-context-panel .gr-ma-functions .gr-ma-detail-view-toggle{min-height:30px!important;padding:3px 7px!important;min-width:32px!important}.gr-ma-panel .gr-ma-tools-action-row{display:flex!important;flex-wrap:wrap;gap:6px!important}.gr-ma-panel .gr-ma-tools-action-row button{flex:1 1 auto}.gr-ma-context-panel .gr-ma-detail-plate small{font-size:11px}
 @media(max-width:700px){.gr-ma-context-panel .gr-ma-detail-themes{margin:6px 0 9px;grid-template-columns:repeat(2,minmax(0,1fr))!important}.gr-ma-workspace{grid-template-columns:1fr;grid-template-rows:minmax(120px,.8fr) minmax(270px,1.2fr);padding:0 8px 8px;gap:8px}.gr-ma-context-panel .gr-ma-hero{display:none}.gr-ma-context-panel .gr-ma-detail-head{display:flex!important;min-height:28px!important;padding:5px 10px!important}.gr-ma-context-panel .gr-ma-detail-details{padding:7px 10px!important}.gr-ma-context-panel .gr-ma-detail-nav{display:none}}
 `;
  style.textContent+=`@media(max-height:500px){.gr-ma-panel{padding:7px!important}.gr-ma-panel>header{padding:7px 10px!important}.gr-ma-panel>header small{display:none}.gr-ma-panel .gr-ma-tools{padding:5px 8px!important;gap:4px!important}.gr-ma-panel .gr-ma-tools-action-row{flex-wrap:nowrap;overflow:auto}.gr-ma-panel .gr-ma-tools-action-row button{flex:0 0 auto;white-space:nowrap}.gr-ma-panel .gr-ma-alphabet{max-height:36px}.gr-ma-panel .gr-ma-alphabet button{min-height:32px!important}.gr-ma-panel .gr-ma-footer{padding:4px 10px!important}.gr-ma-workspace{min-height:0;grid-template-rows:minmax(0,1fr)}}`;
  style.textContent+=MA_PREMIUM_FRAME_STYLES+`
.gr-ma-context-panel .gr-ma-hero{height:clamp(144px,19dvh,180px)!important;min-height:144px!important}.gr-ma-hero-status{position:absolute;left:9px;bottom:9px;padding:3px 7px;border-radius:7px;background:#071723df;font:650 11px system-ui;color:#bde5cb;text-shadow:0 1px 2px #000}.gr-ma-hero-status[data-archived=true]{color:#e2bdc0}.gr-ma-detail-head .gr-ma-head-status{color:#bde5cb}.gr-ma-detail-head .gr-ma-head-status[data-archived=true]{color:#e2bdc0}.gr-ma-context-panel .gr-ma-hero-copy{bottom:35px}.gr-ma-context-panel .gr-ma-functions summary{min-height:44px!important}.gr-ma-context-panel .gr-ma-functions .gr-ma-detail-view-toggle{width:40px!important;min-height:40px!important;padding:3px!important;display:grid;place-items:center}.gr-ma-detail-view-toggle img{display:block;width:29px;height:29px;object-fit:contain;pointer-events:none}.gr-ma-context-panel .gr-ma-detail-theme{grid-template-rows:minmax(0,1fr)!important;align-items:center!important}.gr-ma-context-panel .gr-ma-detail-theme strong{grid-row:1!important;align-self:center;line-height:1.25}.gr-ma-context-panel .gr-ma-detail-theme-arrow{grid-row:1!important}.gr-ma-context-panel .gr-ma-detail-theme strong,.gr-ma-letter{color:#e7edf5;background:linear-gradient(180deg,#fff 0%,#dce7ef 24%,#a7b7c8 45%,#fff 53%,#bcc9d5 76%,#f7fbff);background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none!important;filter:drop-shadow(0 1px .5px #000b)}
.gr-ma-panel .gr-ma-alphabet button{border-color:#738897!important;background:linear-gradient(155deg,#354c5c,#10212e 44%,#1b303f)!important;box-shadow:inset 0 1px #eef8ff33,0 2px 4px #0005!important;min-width:34px!important;min-height:40px!important}.gr-ma-panel .gr-ma-alphabet button[aria-pressed=true]{border-color:#71c9ff!important;background:linear-gradient(#1e526f,#123249)!important;box-shadow:inset 0 1px #c5edff66,0 0 0 1px #3ba5e122!important}.gr-ma-letter{font:750 15px Georgia,serif;letter-spacing:.03em}.gr-ma-panel .gr-ma-alphabet button:hover:not(:disabled){filter:brightness(1.2)}.gr-ma-panel .gr-ma-alphabet button:focus-visible{outline:2px solid #e1f2ff;outline-offset:2px}.gr-ma-panel .gr-ma-alphabet button:disabled{opacity:.45}
.gr-ma-workspace .gr-ma-list{container-type:inline-size}.gr-ma-panel .gr-ma-row{box-sizing:border-box!important;grid-template-rows:auto auto;gap:4px 8px!important;padding:5px 8px!important}.gr-ma-panel .gr-ma-row>.gr-ma-row-main{display:contents}.gr-ma-panel .gr-ma-row .gr-ma-place-name{grid-column:2;grid-row:1}.gr-ma-panel .gr-ma-row .gr-ma-row-coordinates{grid-column:2/-1;grid-row:2;min-width:0}.gr-ma-panel .gr-ma-row>.gr-ma-actions{grid-column:3!important;grid-row:1}.gr-ma-panel .gr-ma-row>input{grid-column:1;grid-row:1/3}
@container(min-width:380px){.gr-ma-panel .gr-ma-row{grid-template-rows:minmax(0,1fr)!important;box-sizing:border-box!important;grid-template-columns:22px minmax(0,1fr) 76px!important;gap:8px!important;padding:5px 8px!important;min-height:56px!important}.gr-ma-panel .gr-ma-row>.gr-ma-row-main{display:flex;grid-column:2;grid-row:1}.gr-ma-panel .gr-ma-row>.gr-ma-actions{grid-column:3!important;grid-row:1}.gr-ma-panel .gr-ma-row>input{grid-column:1;grid-row:1}.gr-ma-row-main{display:flex;align-items:center;gap:8px;min-width:0}.gr-ma-panel .gr-ma-place-name{flex:1;min-width:55px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:40px!important}.gr-ma-row-coordinates{flex:none;gap:3px;white-space:nowrap}.gr-ma-row-coordinates:before{content:'·';margin-right:2px;color:#8cabbf}.gr-ma-row-coordinates small{font-size:11.5px}.gr-ma-panel .gr-ma-row-copy{width:28px;height:36px;padding:2px!important}.gr-ma-row-copy img{width:22px;height:22px}.gr-ma-panel .gr-ma-actions{gap:0!important}.gr-ma-context>summary{min-width:32px}.gr-ma-status-eye{width:40px;height:42px}.gr-ma-status-eye img{width:35px;height:35px}}
@media(forced-colors:active){.gr-ma-context-panel .gr-ma-detail-theme strong,.gr-ma-letter{background:none;-webkit-text-fill-color:ButtonText;color:ButtonText}}
`;
  const panel=document.createElement('section');panel.className='gr-ma-panel gr-ma-premium-frame';
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',t.title);
  let detailWindow=null,disposeDetail=()=>{},cancelRename=null,cancelContext=null,activeLocation=null,mobileWorkspace=null,navigation=null,closed=false;
  const tapTimers=new Set();style.textContent+=MOBILE_WORKSPACE_STYLES+MA_METAL_CONTROLS_STYLES;style.textContent+=MONITOR_STYLES+BPLUS_LIST_STYLES+BPLUS_SETTINGS_STYLES;
  const workspace=node('div','', 'gr-ma-workspace'),context=node('div','', 'gr-ma-context-panel');context.setAttribute('aria-label',say('Ausgewählter Standort','Selected location'));
  const returnFocus=owner.shadow.activeElement||document.activeElement;
  const close=()=>{
    if(closed)return;closed=true;cancelContext?.();navigation?.dispose();releaseLayer?.();mobileWorkspace?.dispose();for(const timer of tapTimers)clearTimeout(timer);tapTimers.clear();
    owner.shadow.getElementById('gr-ma-geopoint-window')?.__dispose?.();
    owner.shadow.getElementById('gr-ma-location-overview')?.__dispose?.();
    owner.shadow.getElementById('gr-ma022-overlay')?.__dispose?.();
    owner.shadow.getElementById('gr-ma-location-create')?.remove();
    cancelRename?.();disposeDetail();detailWindow?.remove();detailWindow=null;root.remove();
    if(returnFocus?.isConnected)returnFocus.focus?.({preventScroll:true});
  };
  root.__dispose=close;
  // A short tactile tail also makes fast touch taps visible after :active ends.
  root.addEventListener('click',event=>{
    const pressed=event.target?.closest?.('button');
    if(!pressed||pressed.disabled)return;
    pressed.dataset.maTapped='true';
    const timer=setTimeout(()=>{tapTimers.delete(timer);if(pressed.isConnected)delete pressed.dataset.maTapped;},170);tapTimers.add(timer);
  },true);
  const header=document.createElement('header'),heading=document.createElement('div');
  heading.append(node('h2',t.title),node('small',t.subtitle));
  const x=button('',close);x.className='gr-ma-close';x.setAttribute('aria-label',t.close);const xImg=document.createElement('img');xImg.src=maPremiumClose();xImg.alt='';xImg.draggable=false;x.append(xImg);header.append(heading,x);
  const status=node('small','', 'gr-ma-storage-mode'),tools=node('div','', 'gr-ma-tools');
  const filterRow=node('div','', 'gr-ma-tools-filter-row');
  const actionRow=node('div','', 'gr-ma-tools-action-row');
  tools.append(filterRow,actionRow);
  const filter=document.createElement('input');filter.type='search';filter.placeholder=t.filter;filter.setAttribute('aria-label',t.filter);
  const reloadButton=button(t.refresh,()=>{void reload();});
  const sorter=document.createElement('select');sorter.setAttribute('aria-label',t.sort);sorter.style.cssText='width:100px!important;flex:0 0 100px!important';
  for(const [key,label] of [['name',t.sortName],['name_desc',t.sortReverse],['recent',t.sortRecent]]){
    const option=node('option',label);option.value=key;sorter.append(option);
  }
  filterRow.append(filter,sorter);actionRow.append(reloadButton);
  // location id -> server status of this profile's own locations; null until read.
  let statuses=null;
  const monitorFilter=document.createElement('select');monitorFilter.className='gr-ma-monitor-filter';monitorFilter.style.cssText='width:146px!important;flex:0 0 146px!important;padding-left:8px!important;padding-right:22px!important;text-overflow:ellipsis;font-size:12px';
  monitorFilter.setAttribute('aria-label',say('Überwachung filtern','Filter by monitoring'));monitorFilter.hidden=true;
  for(const [key,de,en] of MONITOR_FILTERS){const option=node('option',say(de,en));option.value=key;monitorFilter.append(option);}
  filterRow.append(monitorFilter);
  const monitorMatches=place=>monitorFilter.value==='all'||!statuses||matchesMonitorFilter(statuses.get(place.uid),monitorFilter.value);
  const readMonitoring=async()=>{
    if(typeof readStatus!=='function')return;
    try{statuses=new Map((await readStatus()).map(s=>[s.location_id,s]));}
    catch{statuses=null;}
    if(!root.isConnected)return;
    monitorFilter.hidden=!statuses;
    if(statuses){
      for(const option of monitorFilter.options){
        const [key,de,en]=MONITOR_FILTERS.find(f=>f[0]===option.value);
        option.textContent=say(de,en)+(key==='all'?'':' ('+[...statuses.values()].filter(s=>matchesMonitorFilter(s,key)).length+')');
      }
    }else monitorFilter.value='all';
    render();
    detailWindow?.__refreshStatus?.();
  };
  const alphabet=node('nav','', 'gr-ma-alphabet');
  alphabet.setAttribute('aria-label',t.filter+' · A–Z');tools.append(alphabet);
  let initial='';
  const overviewButton=button(t.overview,()=>void openOverview());
  overviewButton.title=t.overviewHint;
  const createButton=button(t.createNew,()=>void openCreator());
  actionRow.append(overviewButton,createButton);
  if(enabled&&mode==='db_active'&&isAdmin&&typeof openActivation==='function'){
    const activationButton=button(say('Erfassung und Versand','Capture and sending'),async()=>{
      try{await openActivation();}catch{notice(t.error,true);}
    });
    activationButton.className='gr-ma-activation-action';
    actionRow.append(activationButton);
  }
  if(mode==='db_active'&&typeof openTransfer==='function'){
    const transferAction=button(translate(owner._languageValue?.()||'Deutsch','Export & Import','Export & import'),async()=>{
      try{await openTransfer();}catch{notice(t.error,true);}
    });transferAction.className='gr-ma-transfer-action';actionRow.append(transferAction);
  }
  const profileButton=button(t.profiles,async()=>{
    if(state.busy||!state.enabled||(state.mode!=='db_active'&&!isAdmin)||typeof openProfiles!=='function')return;
    profileButton.disabled=true;
    try{
      const current=planLocations(state);
      await openProfiles({places:[...current.active,...current.archived],mode:current.mode,
        refreshManager:reload});
    }catch{notice(t.error,true);}
    finally{if(root.isConnected)profileButton.disabled=false;}
  });
  profileButton.className='gr-ma-profile-action';
  profileButton.disabled=(mode!=='db_active'&&!isAdmin)||typeof openProfiles!=='function';
  actionRow.append(profileButton);
  const migrationButton=button(t.migration,async()=>{
    if(state.busy||!state.enabled||state.mode!=='migration_pending'||typeof migrate!=='function')return;
    state.busy=true;migrationButton.disabled=true;
    try {
      await migrate();
      if(root.isConnected)close(); // migration wizard owns its own explicit approvals
    } catch {notice(t.error,true);state.busy=false;migrationButton.disabled=false;}
  });
  migrationButton.hidden=true;migrationButton.className='gr-ma-migration-action';
  const list=document.createElement('div');list.className='gr-ma-list';list.setAttribute('role','region');list.setAttribute('aria-label',t.active);list.tabIndex=0;
  const feedback=node('p','', 'gr-ma-feedback');
  feedback.setAttribute('role','status');
  const footer=node('footer','', 'gr-ma-footer');footer.append(feedback,status);
  workspace.append(list,context);panel.append(header,tools,workspace,footer);root.append(style,panel);
  const releaseLayer=mountLocationLayer(owner,root,{anchor:returnFocus});
  root.addEventListener('click',e=>{if(e.target===root)close();});
  bindPremiumModalKeys(root,close);
  const state={enabled,mode:planLocations({enabled,mode}).mode,places,removed,busy:false};
  const selected=new Set();
  const selectionToolbar=node('div','', 'gr-ma-batch-toolbar');
  const selectVisibleButton=button(t.selectAll,()=>{for(const place of visibleRows())selected.add(place.uid);render();});
  const clearSelectionButton=button(t.clearSelection,()=>{selected.clear();render();});
  const archiveSelectedButton=button(t.archiveSelected,()=>void batch('archive'));
  const restoreSelectedButton=button(t.restoreSelected,()=>void batch('restore'));
  actionRow.append(selectVisibleButton);selectionToolbar.append(clearSelectionButton,archiveSelectedButton,restoreSelectedButton);
  panel.insertBefore(selectionToolbar,workspace);
  const visibleRows=()=>{
    const p=planLocations(state),q=filter.value;
    return [...(expanded.active?p.active:[]),...(expanded.archived?p.archived:[])].filter(item=>
      locationMatches(item,q,initial)&&monitorMatches(item));
  };
  const expanded={active:true,archived:false};
  const notice=(message,error=false)=>{feedback.textContent=message;feedback.classList.toggle('gr-ma-error',error);};
  const render=()=>{
    if(!root.isConnected)return;
    cancelContext?.();
    const scrollBefore=list.scrollTop;
    const plan=planLocations(state),term=filter.value;
    const allRecords=[...plan.active,...plan.archived];
    const letters=locationLetters([...plan.active,...plan.archived],term);
    if(initial&&!letters.includes(initial))initial='';
    const alphabetFocus=alphabet.contains(owner.shadow.activeElement||document.activeElement)
      ?(owner.shadow.activeElement||document.activeElement)?.dataset?.initial:null;
    alphabet.replaceChildren();
    for(const letter of ['',...letters]){
      const b=button('',()=>{initial=letter;render();alphabet.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});});b.append(node('span',letter||'A–Z','gr-ma-letter'));b.setAttribute('aria-label',letter||'A–Z');
      b.dataset.initial=letter;b.setAttribute('aria-pressed',String(initial===letter));
      b.disabled=state.busy;alphabet.append(b);
    }
    alphabet.hidden=letters.length<2&&!initial;
    if(alphabetFocus!==null)[...alphabet.children].find(b=>b.dataset.initial===alphabetFocus)?.focus({preventScroll:true});
    const focused=owner.shadow.activeElement||document.activeElement;
    const focusedUid=list.contains(focused)?focused?.closest?.('[data-location-id]')?.dataset.locationId:null;
    const availableIds=new Set([...plan.active,...plan.archived].map(p=>p.uid));
    for(const id of selected)if(!availableIds.has(id))selected.delete(id);
    const selectionActive=plan.mode==='db_active';
    selectionToolbar.hidden=!selectionActive||!selected.size;mobileWorkspace?.update(selected.size);
    selectVisibleButton.disabled=state.busy||!visibleRows().length;
    clearSelectionButton.disabled=state.busy||!selected.size;
    archiveSelectedButton.disabled=state.busy||!batchLocationPlan({...plan,selected:[...selected],operation:'archive'}).length||typeof archive!=='function';
    restoreSelectedButton.disabled=state.busy||!batchLocationPlan({...plan,selected:[...selected],operation:'restore'}).length||typeof restore!=='function';
    status.textContent=storageModeCaption(plan.mode);
    status.title=plan.mode==='db_active'?t.db:plan.mode==='migration_pending'?t.pending:
      state.enabled?t.legacy:t.off;
    status.setAttribute('aria-label',status.title);
    migrationButton.hidden=!(plan.mode==='migration_pending'&&typeof migrate==='function');
    profileButton.disabled=state.busy||!state.enabled||(plan.mode!=='db_active'&&!isAdmin)||typeof openProfiles!=='function';
    overviewButton.disabled=state.busy||![...plan.active,...plan.archived].length;
    createButton.disabled=state.busy||plan.mode!=='db_active'||typeof openSearch!=='function';
    profileButton.title=profileButton.disabled?t.pending||t.legacyHint:t.profiles;
    if(!migrationButton.hidden&&!migrationButton.parentNode)actionRow.append(migrationButton);
    list.replaceChildren();
    const addGroup=(title,records)=>{
      const filtered=sortedLocations(records.filter(p=>locationMatches(p,term,initial)&&monitorMatches(p)),sorter.value);
      const key=records===plan.active?'active':'archived';
      const section=document.createElement('details');section.className='gr-ma-accordion';section.open=expanded[key];
      section.addEventListener('toggle',()=>{if(section.isConnected){expanded[key]=section.open;selectVisibleButton.disabled=state.busy||!visibleRows().length;}});
      const summary=node('summary');
      const groupLabel=node('span',title+' · '+filtered.length,'gr-ma-group-label');
      summary.append(groupLabel);
      if(selectionActive){
        const groupSelected=countSelectedLocations(filtered,selected);
        summary.append(node('span',groupSelected+' '+t.selected,'gr-ma-group-selected'));
      }
      section.append(summary);
      const content=node('div','', 'gr-ma-group-content');
      if(!filtered.length)content.append(node('p',t.empty));
      for(const place of filtered){
        const row=node('div','', 'gr-ma-row'),copy=document.createElement('div');copy.className='gr-ma-row-main';
        row.dataset.locationId=place.uid;row.dataset.active=String(activeLocation===place.uid);
        if(selectionActive){
          row.classList.add('gr-ma-row-selectable');
          const check=document.createElement('input');check.type='checkbox';check.checked=selected.has(place.uid);
          check.setAttribute('aria-label',t.select+': '+String(place.name||place.summary||''));
          check.disabled=state.busy;
          check.addEventListener('change',()=>{if(check.checked)selected.add(place.uid);else selected.delete(place.uid);render();});
          const selection=node('label','', 'gr-ma-row-selection');selection.append(check);row.append(selection);
        }
        const displayName=locationDisplayName(place,allRecords);
        const nameButton=button(displayName,()=>showDetails(place));nameButton.title=displayName;nameButton.setAttribute('aria-label',displayName);nameButton.className='gr-ma-place-name';copy.append(nameButton);
        const summary=compactMonitoring(statuses?.get(place.uid),place);
        const shortStatus=node('span',say(summary.de,summary.en),'gr-ma-compact-status');shortStatus.dataset.kind=summary.kind;
        shortStatus.title=monitoringChips(statuses?.get(place.uid)).map(([,de,en])=>say(de,en)).join(' · ')||shortStatus.textContent;copy.append(shortStatus);
        const actions=node('div','', 'gr-ma-actions');
        const target=button('',()=>{if(state.busy||typeof focus!=='function')return;focus({latitude:place.latitude,longitude:place.longitude});close();});target.className='gr-ma-row-focus';target.title=t.focus;target.setAttribute('aria-label',t.focus+': '+displayName);target.disabled=state.busy||typeof focus!=='function';
        const targetImage=document.createElement('img');targetImage.src=new URL('../../assets/ma-map-target-original.webp',import.meta.url).href;targetImage.alt='';targetImage.draggable=false;target.append(targetImage);
        const menu=button('',()=>openRowActions(place,menu,displayName));menu.className='gr-ma-row-menu';menu.append(node('span','⋯'));menu.setAttribute('aria-label',say('Aktionen für ','Actions for ')+displayName);menu.setAttribute('aria-haspopup','dialog');menu.disabled=state.busy;
        actions.append(target,menu);
        row.addEventListener('click',event=>{if(!event.target.closest('button,input,label,summary,details'))showDetails(place);});
        row.append(copy,actions);
        content.append(row);
      }
      section.append(content);list.append(section);
    };
    addGroup(t.active,plan.active);addGroup(t.archived,plan.archived);
    if(focusedUid)[...list.querySelectorAll('[data-location-id]')].find(row=>row.dataset.locationId===focusedUid)?.querySelector('input')?.focus({preventScroll:true});
    if(!list.children.length)list.append(node('p',t.empty));
    list.scrollTop=scrollBefore;
    if(!feedback.textContent)notice(!state.enabled?t.setupHint:plan.canRename?t.dbHint:t.legacyHint);
    navigation?.refresh();
  };
  const openRowActions=(place,trigger,displayName)=>{
    cancelContext?.();
    if(state.busy||!root.isConnected)return;
    const overlay=node('div','', 'gr-ma-bplus-actions-overlay'),sheet=node('section','', 'gr-ma-bplus-actions');
    sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-label',say('Standortaktionen','Location actions')+': '+displayName);
    sheet.tabIndex=-1;
    sheet.append(node('strong',displayName));overlay.append(sheet);
    const lifetime=new AbortController();let release=()=>{},done=false;
    const finish=()=>{if(done)return;done=true;lifetime.abort();release();overlay.remove();trigger.setAttribute('aria-expanded','false');cancelContext=null;if(trigger.isConnected)trigger.focus({preventScroll:true});};
    cancelContext=finish;trigger.setAttribute('aria-expanded','true');
    const add=(id,label,enabled,run)=>{const b=button(label,()=>{finish();if(root.isConnected&&!state.busy)run();});b.dataset.action=id;b.disabled=!enabled;sheet.append(b);};
    add('rename',t.rename,state.mode==='db_active'&&!place.archived&&typeof rename==='function',()=>void mutate('rename',place));
    add('monitoring',say('Überwachung','Monitoring'),state.mode==='db_active'&&!place.archived,()=>showDetails(place,undefined,'monitoring'));
    add('remove',say('Aus meinem Profil entfernen','Remove from my profile'),state.mode==='db_active'&&!place.archived&&typeof archive==='function',()=>void mutate('archive',place));
    overlay.addEventListener('click',event=>{if(event.target===overlay)finish();},{signal:lifetime.signal});
    bindPremiumModalKeys(overlay,finish);
    const position=()=>{const r=trigger.getBoundingClientRect();sheet.style.left=Math.max(10,Math.min(innerWidth-sheet.offsetWidth-10,r.right-sheet.offsetWidth))+'px';sheet.style.top=Math.max(10,Math.min(innerHeight-sheet.offsetHeight-10,r.bottom+5))+'px';};
    release=mountLocationLayer(owner,overlay,{anchor:trigger});position();
    globalThis.addEventListener('resize',position,{signal:lifetime.signal});globalThis.visualViewport?.addEventListener('resize',position,{signal:lifetime.signal});
    (sheet.querySelector('button:not(:disabled)')||sheet).focus({preventScroll:true});
  };
  const openOverview=async()=>{
    if(state.busy||!root.isConnected||typeof verifyContext!=='function'||!verifyContext())return;
    const profileAtOpen=String(owner._settingsVault?.profile?.id||'legacy');
    const before=planLocations(state);
    const module=await import('./location-overview.js?v=41489r1');
    if(!root.isConnected||state.busy||!verifyContext()||String(owner._settingsVault?.profile?.id||'legacy')!==profileAtOpen)return;
    module.openLocationOverview(owner,{
      bindKeys:bindPremiumModalKeys,
      getPlaces:()=>{const current=planLocations(state);return [...current.active,...current.archived];},
      places:[...before.active,...before.archived],initialLocationId:activeLocation,
      monitoring:statuses?{
        option:say('Überwacht','Monitored'),
        monitored:place=>!place.archived&&statuses.get(place.uid)?.monitoring!=null&&statuses.get(place.uid).monitoring!=='off',
        marker:place=>place.archived?'#a7acb4':monitoringMarker(statuses.get(place.uid)),
        text:place=>place.archived?'':monitoringChips(statuses.get(place.uid)).map(([,de,en])=>say(de,en)).join(' · '),
      }:undefined,
      verifyContext:()=>root.isConnected&&verifyContext()&&String(owner._settingsVault?.profile?.id||'legacy')===profileAtOpen,
      onSelection:place=>{if(activeLocation!==place.uid)showDetails(place);},
      onDetails:place=>{owner.shadow.getElementById('gr-ma-location-overview')?.remove();showDetails(place);},
      onMap:place=>{
        if(typeof focus==='function'){focus({latitude:place.latitude,longitude:place.longitude});close();}
      },
      onGeoPoint:typeof openGeoPoint==='function'?async place=>{
        await openGeoPoint({latitude:place.latitude,longitude:place.longitude});
      }:undefined
    });
  };
  const openCreator=async()=>{
    if(state.busy||state.mode!=='db_active'||typeof openSearch!=='function'||!root.isConnected||typeof verifyContext!=='function'||!verifyContext())return;
    const profileAtOpen=String(owner._settingsVault?.profile?.id||'legacy');
    const before=new Set(planLocations(state).active.map(p=>p.uid));
    root.hidden=true;
    try{await openSearch();if(!root.isConnected||!verifyContext())return;await reload();const added=planLocations(state).active.find(p=>!before.has(p.uid));if(added){filter.value=added.name||added.summary||'';initial='';render();}}
    catch{if(root.isConnected)notice(t.error,true);}
    finally{if(root.isConnected){root.hidden=false;createButton.focus({preventScroll:true});}}
  };
  const showDetails=(place,onBack,initialTopic)=>{
    if(detailWindow){disposeDetail();detailWindow.remove();detailWindow=null;}
    activeLocation=place.uid;for(const row of list.querySelectorAll('[data-location-id]'))row.dataset.active=String(row.dataset.locationId===activeLocation);
    const data=detailLocation(place),initialStatus=compactMonitoring(statuses?.get(place.uid),place);const heroStatusText=say(initialStatus.de,initialStatus.en);
    const widget=document.createElement('section');widget.className='gr-ma-detail';
    widget.__onBack=onBack;
    const detailTrigger=owner.shadow.activeElement||document.activeElement;
    const closeDetails=()=>{disposeDetail();widget.remove();detailWindow=null;mobileWorkspace?.show('list');onBack?.();
      if(detailTrigger?.isConnected)detailTrigger.focus?.({preventScroll:true});};
    widget.dataset.maContext='true';widget.setAttribute('role','region');
    widget.setAttribute('aria-label',t.detailTitle+': '+data.name);
    widget.tabIndex=-1;
    const stylesheet=document.createElement('style');stylesheet.textContent=DETAIL_STYLES+RESPONSIVE_DETAIL_STYLES+GEOPOINT_BUTTON_STYLES+MOBILE_USABILITY_STYLES+MA_BACK_NAV_STYLES+MA_DETAIL_PRESENTATION_STYLES+MA_PREMIUM_LOCATION_STYLES+MA_HEADER_STYLES+"\n/* GR-038 CLOSE START */\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close),:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):is(:hover,:active,:focus,:focus-visible,:disabled,[data-ma-tapped],[data-gr-pressed]){border:0!important;outline:0!important;outline-offset:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;appearance:none!important;-webkit-appearance:none!important;-webkit-tap-highlight-color:transparent!important}\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close)>:is(img,span,svg){border:0!important;outline:0!important;box-shadow:none!important}\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):focus-visible{filter:brightness(1.4) saturate(.8)!important}\n:is(button.settings-close-premium,button.gr-premium-action[data-premium-action=\"close\"],button.gr-ma-topic-close,button.close-premium):hover{filter:brightness(1.15)}\n/* GR-038 CLOSE END */\n";
    stylesheet.textContent+=BPLUS_HERO_STYLES;
    const heading=document.createElement('div');heading.className='gr-ma-detail-head';
    heading.setAttribute('aria-label',t.detailMove);
    const headCopy=node('div','', 'gr-ma-detail-head-copy');
    const caption=node('strong',data.name);
    const headStatus=node('small','● '+heroStatusText,'gr-ma-head-status');headStatus.dataset.archived=String(data.archived);headCopy.append(caption,headStatus);
    let detailView=normalizeDetailView(typeof getDetailView==='function'?getDetailView():'clean');
    const viewSwitch=button('',()=>{
      const next=detailView==='clean'?'detailed':'clean';
      try{
        if(typeof setDetailView==='function')setDetailView(next);
        applyDetailView(next);
      }catch{
        // View switching must work even when SettingsVault is temporarily offline.
        applyDetailView(next);message.textContent=t.viewUnsaved||say('Ansicht nur für diese Sitzung geändert','View changed for this session only');
      }
    });
    viewSwitch.className='gr-ma-detail-view-toggle';
    const viewIcon=document.createElement('img');viewIcon.src=new URL('../../assets/gr-eye-open-master-1254.png',import.meta.url).href;viewIcon.alt='';viewIcon.draggable=false;viewSwitch.append(viewIcon);
    viewSwitch.setAttribute('type','button');
    const headActions=node('div','', 'gr-ma-detail-head-actions');
    const stateBadge=node('span',data.archived?t.detailArchived:t.detailActive,'gr-ma-detail-state');
    const exit=button('',closeDetails);
    exit.className='gr-ma-detail-x';exit.setAttribute('aria-label',t.close);
    const icon=document.createElement('img');
    icon.src=maPremiumClose();
    icon.alt='';icon.draggable=false;exit.append(icon);
    headActions.append(viewSwitch,exit);heading.append(headCopy,headActions);
    heading.tabIndex=0;heading.setAttribute('role','toolbar');
    const detailBack=backNavigation(t.back,()=>{closeDetails();});
    detailBack.classList.add('gr-ma-detail-back');
    const navigation=node('div','', 'gr-ma-detail-nav');navigation.append(detailBack,stateBadge);
    const content=document.createElement('div');content.className='gr-ma-detail-details';
    const hero=node('div','', 'gr-ma-hero');
    hero.setAttribute('role','group');
    hero.setAttribute('aria-label',(data.name||t.detailTitle)+' · '+heroStatusText+' · '+t.coordinates);
    const heroTiles=node('div','', 'gr-ma-hero-tiles'),heroShade=node('div','', 'gr-ma-hero-shade');
    const heroPin=node('span','', 'gr-ma-hero-pin'),heroCopy=node('div','', 'gr-ma-hero-identity');
    const heroName=node('strong',data.name||t.detailTitle);heroName.title=heroName.textContent;heroCopy.append(heroName);
    const heroAttribution=node('a','© OpenStreetMap contributors','gr-ma-hero-attrib');
    heroAttribution.href='https://www.openstreetmap.org/copyright';
    heroAttribution.target='_blank';heroAttribution.rel='noopener noreferrer';
    heroAttribution.setAttribute('aria-label','OpenStreetMap copyright and contributors');
    const heroUnavailable=node('small',t.mapUnavailable||say('Kartenvorschau nicht verfügbar','Map preview not available'),'gr-ma-hero-unavailable');
    heroUnavailable.hidden=true;
    const heroStatus=node('span',heroStatusText,'gr-ma-compact-status');heroStatus.dataset.kind=initialStatus.kind;
    const heroMeta=node('div','', 'gr-ma-hero-meta');heroMeta.append(heroStatus);heroCopy.append(heroMeta);
    hero.append(heroTiles,heroShade,heroPin,heroCopy,heroAttribution,heroUnavailable);
    widget.__refreshStatus=()=>{const summary=compactMonitoring(statuses?.get(place.uid),place);heroStatus.textContent=say(summary.de,summary.en);heroStatus.dataset.kind=summary.kind;heroStatus.title=monitoringChips(statuses?.get(place.uid)).map(([,de,en])=>say(de,en)).join(' · ')||heroStatus.textContent;};
    let latestLocation=null;
    const copyNotice=node('span','', 'gr-ma-coordinate-feedback');copyNotice.setAttribute('role','status');
    copyNotice.setAttribute('aria-live','polite');
    let copyNoticeTimer=null;
    const copyCoordinates=async(returnTarget=copyIcon)=>{
      if(copyCoordinates.pending)return;
      copyCoordinates.pending=true;
      returnTarget?.setAttribute('aria-busy','true');
      try{
        const coordinates=coordinatePair(data);
        let copied=false;
        if(globalThis.navigator?.clipboard?.writeText){
          try{await globalThis.navigator.clipboard.writeText(coordinates);copied=true;}
          catch{/* Local HA over http:// may not expose the secure Clipboard API. */}
        }
        if(!copied){
          const temporary=document.createElement('textarea');temporary.value=coordinates;
          temporary.setAttribute('readonly','');temporary.setAttribute('aria-hidden','true');
          temporary.style.cssText='position:fixed;left:-9999px;top:0;opacity:0;';
          (returnTarget?.closest('.gr-ma-topic-overlay')||root).append(temporary);
          try{
            temporary.focus();temporary.select();
            temporary.setSelectionRange?.(0,coordinates.length);
            copied=document.execCommand?.('copy')===true;
          }finally{temporary.remove();returnTarget?.focus?.({preventScroll:true});}
        }
        if(!copied)throw Error('clipboard_unavailable');
        if(widget.isConnected){copyNotice.textContent=t.detailCopied;copyNotice.dataset.error='false';}
      }catch{if(widget.isConnected){copyNotice.textContent=t.detailNoCopy;copyNotice.dataset.error='true';}}
      finally{
        copyCoordinates.pending=false;
        returnTarget?.removeAttribute('aria-busy');
        if(copyNoticeTimer)clearTimeout(copyNoticeTimer);
        if(widget.isConnected)copyNoticeTimer=setTimeout(()=>{if(copyNotice.isConnected)copyNotice.textContent='';},2800);
      }
    };
    const copyIcon=button(coordinatePair(data),()=>void copyCoordinates());
    copyIcon.className='gr-ma-coordinate-copy';copyIcon.dataset.maCopy='coordinates';
    copyIcon.setAttribute('aria-label',t.detailCopy+': '+coordinatePair(data));copyIcon.title=t.detailCopy;
    heroMeta.append(copyIcon);heroCopy.append(copyNotice);
    const monitorSummary=node('p','','gr-ma-context-monitor');
    content.append(hero);
    const shortcuts=node('div','', 'gr-ma-detail-shortcuts');
    if(typeof openGeoPoint==='function'){
      const geoButton=button(t.detailGeo,async()=>{
        if(geoButton.getAttribute('aria-busy')==='true')return;
        geoButton.setAttribute('aria-busy','true');
        try{
          await openGeoPoint({latitude:data.latitude,longitude:data.longitude});
          // Keep this detail behind the visible GeoPoint result so Back
          // returns here, not to an unrelated map or tracker.
        }catch{message.textContent=t.detailGeoError;}
        finally{if(geoButton.isConnected)geoButton.setAttribute('aria-busy','false');}
      });
      geoButton.dataset.maGeopoint='true';
      shortcuts.append(geoButton);
    }
    if(state.enabled&&state.mode==='db_active'&&typeof openProfiles==='function'){
      const profileAction=button(t.profiles,async()=>{
        if(profileAction.disabled)return;
        profileAction.disabled=true;
        try{
          await openProfiles({places:[place],mode:state.mode,
            refreshManager:reload,initialLocationIds:[place.uid]});
        }catch{message.textContent=t.error;}
        finally{if(profileAction.isConnected)profileAction.disabled=false;}
      });
      shortcuts.append(profileAction);
    }
    if(state.enabled&&state.mode==='db_active'&&typeof openNotifications==='function'){
      const notifyAction=button(t===COPY.de?'Benachrichtigungen':'Notifications',async()=>{
        if(notifyAction.disabled)return;
        notifyAction.disabled=true;
        try{await openNotifications(place);}
        catch{message.textContent=t.error;}
        finally{if(notifyAction.isConnected)notifyAction.disabled=false;}
      });
      shortcuts.append(notifyAction);
    }
    content.append(shortcuts);
    const themes=node('div','', 'gr-ma-detail-themes');
    const addTheme=(label,note,kind)=>{
      const action=button('',()=>void openTheme(kind,action));
      action.className='gr-ma-detail-theme';action.setAttribute('aria-haspopup','dialog');
      action.setAttribute('aria-label',label+' · '+note);
      const arrow=node('span','', 'gr-ma-detail-theme-arrow');arrow.setAttribute('aria-hidden','true');
      action.append(node('strong',label),node('small',note),arrow);
      themes.append(action);
    };
    addTheme(t.themeLocation||say('Standort','Location'),t.themeLocationNote||say('Koordinaten & Hauptkarte','Coordinates & main map'),'location');
    addTheme(t.themeJournal||'Blitzjournal',t.themeJournalNote||'Ereignisse & Verlauf','journal');
    addTheme(t.themeMonitoring||say('Überwachung','Monitoring'),t.themeMonitoringNote||'Radien & Aufzeichnung','monitoring');
    const inlineAvailable=isAdmin&&state.mode==='db_active'&&typeof owner._hass?.callWS==='function';
    if(!inlineAvailable&&typeof openEntities==='function')addTheme('Home Assistant',t.themeEntitiesNote||say('Entitäten & Recorder','Entities & recorder'),'entities');

    const functions=document.createElement('details');functions.open=true;functions.className='gr-ma-functions';const functionSummary=node('summary','Funktionen');viewSwitch.addEventListener('click',event=>event.stopPropagation());functionSummary.append(viewSwitch);functions.append(functionSummary,themes);content.append(functions);
    const settingsHost=node('div','', 'gr-ma-bplus-settings-host');content.append(settingsHost);
    const inlineSettings=inlineAvailable?mountLocationSettings(owner,{host:settingsHost,place,valid:()=>widget.isConnected&&detailWindow===widget&&typeof verifyContext==='function'&&verifyContext()}):null;
    const accordion=document.createElement('details'); // intentionally closed initially
    accordion.className='gr-ma-detail-tech';
    const summary=node('summary',t.detailTitle);summary.setAttribute('aria-label',t.detailCollapse);
    accordion.append(summary,monitorSummary);
    const gridWrap=node('div','', 'gr-ma-detail-grid-wrap');
    accordion.append(gridWrap);
    const detailFields=new Map();
    const add=(label,value)=>{
      if(detailFields.has(label)){detailFields.get(label).textContent=String(value);return;}
      const line=node('div','', 'gr-ma-detail-grid');
      if(label===t.detailRadius)line.classList.add('gr-ma-detail-grid-long');
      const fieldValue=node('span',value);detailFields.set(label,fieldValue);
      line.append(node('small',label),fieldValue);gridWrap.append(line);
    };
    const reflectMonitoring=server=>{
      monitorSummary.textContent=(server.monitor_enabled?say('Überwachung ein','Monitoring on'):say('Überwachung aus','Monitoring off'))+' · '+(server.paused?say('pausiert','paused'):say('nicht pausiert','not paused'))+' · '+(server.record_enabled?say('Aufzeichnung ein','Recording on'):say('Aufzeichnung aus','Recording off'))+(Number.isFinite(server.record_radius_m)?' · '+(server.record_radius_m/1000)+' km':'');
      const bool=v=>v===true||v===1?t.detailOn:t.detailOff;

      add(t.detailMonitoring,bool(server.monitor_enabled));add(t.detailPaused,bool(server.paused));
      add(t.detailRecording,bool(server.record_enabled));
      if(typeof server.mode==='string')add(t.detailMode,server.mode);
      if(Number.isFinite(server.record_radius_m))add(t.detailRadius,(server.record_radius_m/1000).toFixed(1)+' km');
      if(Number.isFinite(server.alarm_radius_m))add(t.detailAlarmRadius,(server.alarm_radius_m/1000).toFixed(1)+' km');
    };

    add(t.detailState,data.archived?t.detailArchived:t.detailActive);


    if(typeof readDetails==='function'&&state.mode==='db_active'&&typeof place.uid==='string'){
      const profileAtRead=String(owner._settingsVault?.profile?.id||'legacy');
      Promise.resolve().then(()=>readDetails(place)).then(server=>{
        if(!widget.isConnected||detailWindow!==widget||
           String(owner._settingsVault?.profile?.id||'legacy')!==profileAtRead)return;
        if(!server||server.location_id!==place.uid||
           server.name!==data.name||server.lat!==data.latitude||server.lon!==data.longitude)return;
        if(latestLocation&&server.revision<latestLocation.revision)return;
        latestLocation=server;reflectMonitoring(server);
      }).catch(()=>{if(widget.isConnected&&detailWindow===widget)message.textContent=t.detailNoData;});
    }
    const actions=node('div','', 'gr-ma-detail-actions');
    if(typeof focus==='function')actions.append(button(t.focus,()=>{
      focus({latitude:data.latitude,longitude:data.longitude});
    }));
    accordion.append(actions,node('p',t.detailHint,'gr-ma-detail-hint'));
    const message=node('p','', 'gr-ma-detail-message');

    function applyDetailView(next){
      detailView=normalizeDetailView(next);
      widget.dataset.maView=detailView;
      const isDetailed=detailView==='detailed';
      viewSwitch.setAttribute('aria-pressed',String(isDetailed));
      viewSwitch.setAttribute('aria-label',isDetailed?
        (t.viewClean||say('Aufgeräumte Ansicht','Clean view')):(t.viewDetailed||say('Detaillierte Ansicht','Detailed view')));
      viewSwitch.title=viewSwitch.getAttribute('aria-label');
      if(isDetailed)accordion.open = true;
      else accordion.open = false;
    }
    let topicWindow=null;
    const topicTitles={
      location:t.themeLocation||say('Standort','Location'),monitoring:t.themeMonitoring||say('Überwachung','Monitoring'),
      entities:'Home Assistant',journal:t.themeJournal||'Blitzjournal',advanced:t.themeAdvanced||'Weitere Angaben'
    };
    async function openTheme(kind,trigger){
      if(topicWindow||!Object.hasOwn(topicTitles,kind)||!widget.isConnected)return;
      const topic=node('div','', 'gr-ma-topic-overlay');
      const topicPanel=node('section','', 'gr-ma-topic-panel gr-ma-premium-frame');
      topicPanel.setAttribute('role','dialog');topicPanel.setAttribute('aria-modal','true');
      topicPanel.setAttribute('aria-label',topicTitles[kind]);
      topicPanel.tabIndex=-1;
      let releaseTopic=()=>{};const topicLifetime=new AbortController();const closeTopic=()=>{topicLifetime.abort();releaseTopic();topic.remove();topicWindow=null;trigger?.focus?.({preventScroll:true});};topic.__dispose=closeTopic;topicPanel.dataset.topic=kind;
      bindPremiumModalKeys(topic,closeTopic);
      topic.addEventListener('click',event=>{if(event.target===topic)closeTopic();});
      const head=node('header','', 'gr-ma-topic-head');
      const back=backNavigation(t.back,closeTopic);
      const close=button('',closeTopic);close.className='gr-ma-topic-close';
      close.setAttribute('aria-label',t.close);
      const closeImg=document.createElement('img');closeImg.src=icon.src;closeImg.alt='';closeImg.draggable=false;
      close.append(closeImg);head.append(back,node('strong',topicTitles[kind]),close);
      const body=node('div','', 'gr-ma-topic-body');
      topicPanel.append(head,body);topic.append(topicPanel);
      releaseTopic=mountLocationLayer(owner,topic,{anchor:trigger});bindMobileViewport(topic,{signal:topicLifetime.signal});topicWindow=topic;back.focus({preventScroll:true});
      body.setAttribute('aria-busy','true');body.append(node('p',t.busy));
      const profileAtRequest=String(owner._settingsVault?.profile?.id||'legacy');
      if(kind==='monitoring'&&!latestLocation&&typeof readDetails==='function'&&state.mode==='db_active'){
        try{
          const received=await readDetails(place);
          if(received?.location_id===place.uid&&received.name===data.name&&
             received.lat===data.latitude&&received.lon===data.longitude)
            latestLocation=received;
        }catch{/* retained read-only fallback */}
      }
      if(kind==='entities'&&typeof openEntities==='function'){closeTopic();notice('');Promise.resolve().then(()=>openEntities(place)).catch(()=>notice(t.journalOpenError,true));return;}
      if(kind==='journal'&&state.mode==='db_active'&&typeof openJournal==='function'){closeTopic();notice('');Promise.resolve().then(()=>openJournal(place)).catch(()=>notice(t.journalOpenError,true));return;}
      let journalRows=null;
      if(kind==='journal'&&state.mode==='db_active'&&typeof listJournal==='function'){
        try{journalRows=await listJournal(place);}catch{journalRows=null;}
      }
      if(!widget.isConnected||detailWindow!==widget||topicWindow!==topic||!topic.isConnected||
         String(owner._settingsVault?.profile?.id||'legacy')!==profileAtRequest){
        if(topic.isConnected)closeTopic();return;
      }
      body.replaceChildren();body.setAttribute('aria-busy','false');
      const line=(label,value)=>{
        const row=node('div','', 'gr-ma-detail-grid');
        row.append(node('small',label),node('span',String(value??'–')));
        body.append(row);
      };
      const action=(label,fn)=>{
        const b=button(label,fn);b.className='gr-ma-topic-save';body.append(b);return b;
      };
      if(kind==='location'){
        const coordinateRow=node('div','', 'gr-ma-coordinate-line');const coordinateCopy=copyIcon.cloneNode(true);const topicNotice=node('span','', 'gr-ma-coordinate-feedback');topicNotice.setAttribute('role','status');coordinateCopy.addEventListener('click',async()=>{await copyCoordinates(coordinateCopy);topicNotice.textContent=copyNotice.textContent;});coordinateRow.append(coordinateCopy);body.append(coordinateRow,topicNotice);
        line(t.detailState,data.archived?t.detailArchived:t.detailActive);
        if(typeof focus==='function')
          action(t.focus,()=>{focus({latitude:data.latitude,longitude:data.longitude});closeTopic();});
        if(state.mode==='db_active'&&!data.archived&&typeof rename==='function')
          action(t.rename,()=>{closeTopic();void mutate('rename',place);});
      }else if(kind==='journal'){
        if(Array.isArray(journalRows)&&journalRows.length){
          body.append(node('p',journalRows.length+' '+(t.journalLatest||say('letzte Blitze','latest strikes'))));
          for(const row of journalRows){
            const epoch=(row.observed_at??row.received_at)/1000;
            const when=Number.isFinite(epoch)?new Date(epoch).toLocaleString():t.detailNoData;
            line(when+' · '+row.source_key,(row.distance_m/1000).toFixed(1)+' km');
          }
        }else{
          body.append(node('p',t.journalUnavailable));
          if(!Array.isArray(journalRows))body.append(node('p',t.journalHint));
        }
      }else if(kind==='monitoring'){
        body.classList.add('gr-ma-monitoring-compact');
        const source=latestLocation;
        let monitoringRevision=source?.revision;
        if(!source){
          body.append(node('p',t.detailNoData)); 
        }else{
          const controls={};
          const field=(label,control)=>{
            const row=node('label','', 'gr-ma-topic-field');
            row.append(node('span',label),control);body.append(row);
            return control;
          };
          const flag=(key,label)=>{
            const input=document.createElement('input');input.type='checkbox';
            input.checked=source[key]===true||source[key]===1;controls[key]=input;
            field(label,input);return input;
          };
          flag('monitor_enabled',t.detailMonitoring);
          flag('paused',t.detailPaused);
          flag('record_enabled',t.detailRecording);
          const mode=document.createElement('select');
          for(const [key,label] of [['both',t.modeBoth||say('Blitze & Gewitter','Strikes and storms')],
            ['strikes',t.modeStrikes||'Blitze'],['storm',t.modeStorm||'Gewitter']]){
            const opt=node('option',label);opt.value=key;mode.append(opt);
          }
          mode.value=source.mode||'both';field(t.detailMode,mode);
          const radius=document.createElement('input');radius.type='number';radius.inputMode='decimal';
          radius.min='0';radius.max='100';radius.step='0.5';radius.value=String((source.record_radius_m||0)/1000);
          field(t.detailRadius+' (km)',radius);
          const linked=flag('alarm_radius_linked',t.linkedRadius||'Alarmradius gekoppelt');
          const alarm=document.createElement('input');alarm.type='number';alarm.inputMode='decimal';
          alarm.min='0';alarm.max='100';alarm.step='0.5';alarm.value=String((source.alarm_radius_m||0)/1000);
          alarm.disabled=linked.checked;linked.addEventListener('change',()=>{
            alarm.disabled=linked.checked;if(linked.checked)alarm.value=radius.value;
          });
          field(t.detailAlarmRadius+' (km)',alarm);
          const feedback=node('p','', 'gr-ma-topic-message');
          const save=action(t.saveSettings||'Einstellungen speichern',async()=>{
            if(save.disabled||!widget.isConnected||detailWindow!==widget)return;
            if(typeof updateMonitoring!=='function'||state.mode!=='db_active'||data.archived)return;
            const km=input=>radiusMeters(input.value);
            const recordMeters=km(radius);
            const alarmMeters=linked.checked?recordMeters:km(alarm);
            if(!Number.isInteger(recordMeters)||!Number.isInteger(alarmMeters)){
              feedback.textContent=t.invalidRadius||say('Ungültiger Radius (0–100 km)','Invalid radius (0–100 km)');return;
            }
            const patch={
              monitor_enabled:+controls.monitor_enabled.checked,
              paused:+controls.paused.checked,
              record_enabled:+controls.record_enabled.checked,
              mode:mode.value,record_radius_m:recordMeters,
              alarm_radius_linked:+linked.checked,alarm_radius_m:alarmMeters
            };
            save.disabled=true;feedback.textContent=t.busy;
            try{
              const response=await updateMonitoring(place,patch,monitoringRevision);
              if(!widget.isConnected||detailWindow!==widget||!topic.isConnected||
                 String(owner._settingsVault?.profile?.id||'legacy')!==profileAtRequest)return;
              latestLocation=response;monitoringRevision=response.revision;place.revision=response.revision;reflectMonitoring(response);void readMonitoring();
              feedback.textContent=t.savedNotActive||
                say('Einstellungen von Home Assistant bestätigt. Überwachung und Benachrichtigungen sind noch nicht aktiv.','Settings confirmed by Home Assistant. Monitoring and notifications are not yet active.');
            }catch{if(topic.isConnected)feedback.textContent=t.error;}
            finally{if(save.isConnected)save.disabled=false;}
          });
          radius.addEventListener('input',()=>{if(linked.checked)alarm.value=radius.value;});
          save.disabled=typeof updateMonitoring!=='function'||state.mode!=='db_active'||data.archived;
          if(save.disabled)feedback.textContent=t.detailNoData;
          body.append(feedback);
        }
      }
    }
    applyDetailView(detailView);
    content.append(accordion,message);widget.append(stylesheet,heading,navigation,content);
    context.replaceChildren(widget);detailWindow=widget;
    let lastMapSize='';
    const renderMapPreview=()=>{
      if(!widget.isConnected||!hero.getClientRects().length)return;
      const width=Math.round(heroTiles.clientWidth||widget.clientWidth||360);
      const height=Math.round(heroTiles.clientHeight||150);
      const dimensions=width+':'+height;
      if(dimensions===lastMapSize)return;
      lastMapSize=dimensions;heroTiles.replaceChildren();
      heroUnavailable.hidden=true;
      const plan=previewTilePlan({lat:data.latitude,lon:data.longitude,
        width,height,zoom:width>=680?9:10});
      let loaded=0,failed=0;
      for(const tile of plan){
        const img=document.createElement('img');img.alt='';img.draggable=false;
        img.loading='lazy';img.decoding='async';img.referrerPolicy='strict-origin-when-cross-origin';
        img.width=256;img.height=256;
        img.style.left=tile.left+'px';img.style.top=tile.top+'px';
        img.addEventListener('load',()=>{if(!widget.isConnected||dimensions!==lastMapSize)return;loaded++;heroUnavailable.hidden=true;},{once:true});
        img.addEventListener('error',()=>{
          if(!widget.isConnected||dimensions!==lastMapSize)return;
          failed++;img.remove();
          if(failed===plan.length&&loaded===0)heroUnavailable.hidden=false;
        },{once:true});
        img.src='https://tile.openstreetmap.org/'+tile.z+'/'+tile.x+'/'+tile.y+'.png';
        heroTiles.append(img);
      }
    };
    renderMapPreview();
    const tileResizeObserver=typeof globalThis.ResizeObserver==='function'
      ?new globalThis.ResizeObserver(renderMapPreview):null;
    tileResizeObserver?.observe(heroTiles);
    const onPresentationChanged=event=>{
      if(widget.isConnected&&detailWindow===widget)applyDetailView(event?.detail?.value);
    };
    owner.shadow.addEventListener('gr-ma-detail-view-change',onPresentationChanged);
    const profileId=String(owner._settingsVault?.profile?.id||'legacy');
    const placeId=String(place.uid||data.name);
    const positionKey=profileId+'|'+placeId;
    let positions=detailPlacementCache.get(owner);
    if(!positions){positions=new Map();detailPlacementCache.set(owner,positions);}
    const viewportWidth=globalThis.visualViewport?.width||globalThis.innerWidth||360;
    const viewportHeight=globalThis.visualViewport?.height||globalThis.innerHeight||640;
    const layout=detailLayoutProfile({width:viewportWidth,height:viewportHeight});
    let pos=positions.get(positionKey)||{
      x:Math.round((viewportWidth-layout.width)/2),
      y:Math.max(10,Math.round((viewportHeight-Math.min(500,viewportHeight-20))/2))};
    const placeWindow=()=>{if(widget.dataset.maContext==='true')return;
      const viewport={width:globalThis.visualViewport?.width||globalThis.innerWidth||360,
                      height:globalThis.visualViewport?.height||globalThis.innerHeight||640,
                      panelWidth:widget.offsetWidth||layout.width,
                      panelHeight:widget.offsetHeight||400};
      pos=clampDetailPosition(pos,viewport);
      widget.style.left=pos.x+'px';widget.style.top=pos.y+'px';
      positions.set(positionKey,{...pos});
    };
    placeWindow();
    accordion.addEventListener('toggle',placeWindow); // expansion must remain on-screen
    let drag=null;
    heading.addEventListener('pointerdown',event=>{
      if(widget.dataset.maContext==='true'||event.target.closest('button')||event.button!==0)return;
      drag={x:event.clientX,y:event.clientY,origin:pos};
      heading.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    heading.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
      const offsets={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]};
      const [dx,dy]=offsets[event.key];pos={x:pos.x+dx,y:pos.y+dy};placeWindow();
      event.preventDefault();event.stopPropagation();
    });
    heading.addEventListener('pointermove',event=>{
      if(!drag)return;
      pos={x:drag.origin.x+event.clientX-drag.x,y:drag.origin.y+event.clientY-drag.y};
      placeWindow();
    });
    for(const ev of ['pointerup','pointercancel'])heading.addEventListener(ev,()=>{drag=null;});
    const onResize=()=>{if(widget.isConnected){placeWindow();renderMapPreview();}else disposeDetail();};
    globalThis.addEventListener?.('resize',onResize);
    globalThis.visualViewport?.addEventListener?.('resize',onResize);
    disposeDetail=()=>{
      inlineSettings?.dispose();
      topicWindow?.__dispose?.();topicWindow?.remove();topicWindow=null;
      if(copyNoticeTimer)clearTimeout(copyNoticeTimer);
      tileResizeObserver?.disconnect();
      owner.shadow.removeEventListener('gr-ma-detail-view-change',onPresentationChanged);
      globalThis.removeEventListener?.('resize',onResize);
      globalThis.visualViewport?.removeEventListener?.('resize',onResize);
    };
    if(mobileWorkspace?.compact)mobileWorkspace.show('details');
    widget.addEventListener('keydown',event=>{if(event.key==='Escape'&&widget.dataset.maContext!=='true'){
      event.preventDefault();event.stopPropagation();
      if(topicWindow)topicWindow.querySelector('.gr-ma-nav-back')?.click();
      else{closeDetails();}
    }});
    if(initialTopic)void openTheme(initialTopic);

  };
  const consume=next=>{if(!root.isConnected)return;
    cancelRename?.();
    // Never leave stale details visible after a profile/mode/list reload.
    if(detailWindow){disposeDetail();detailWindow.remove();detailWindow=null;}
    state.places=next.places;state.removed=next.removed;
    state.mode=planLocations({enabled:state.enabled,mode:next.mode}).mode;selected.clear();notice('');const scroll=list.scrollTop;render();list.scrollTop=scroll;const current=planLocations(state);const active=[...current.active,...current.archived].find(p=>p.uid===activeLocation);if(active&&(!mobileWorkspace?.compact||mobileWorkspace?.pane==='details'))showDetails(active);else context.replaceChildren(node('p',say('Standort auswählen','Select a location')));};
  const premiumRename=place=>new Promise(resolve=>{
    if(!root.isConnected){resolve(null);return;}
    if(cancelRename){resolve(null);return;}
    const renameTrigger=owner.shadow.activeElement||document.activeElement;
    const current=String(place.name||place.summary||'');
    const profileAtOpen=String(owner._settingsVault?.profile?.id||'legacy');
    const overlay=node('div','', 'gr-ma-rename-overlay');
    const form=document.createElement('form');form.className='gr-ma-rename-panel gr-ma-premium-frame';
    form.setAttribute('role','dialog');form.setAttribute('aria-modal','true');
    form.setAttribute('aria-label',t.renameTitle||t.rename);
    const head=node('header','', 'gr-ma-rename-head');
    let closed=false;
    const finish=value=>{
      if(closed)return;closed=true;overlay.remove();cancelRename=null;
      if(renameTrigger?.isConnected)renameTrigger.focus?.({preventScroll:true});
      else detailWindow?.focus?.({preventScroll:true});resolve(value);
    };
    cancelRename=()=>finish(null);
    const back=backNavigation(t.back,()=>{if(!state.busy)finish(null);});
    const title=node('strong',t.renameTitle||t.rename);
    const exit=button('',()=>{if(!state.busy)finish(null);});exit.className='gr-ma-topic-close';
    exit.setAttribute('aria-label',t.close);
    const exitIcon=document.createElement('img');exitIcon.src=maPremiumClose();
    exitIcon.alt='';exitIcon.draggable=false;exit.append(exitIcon);
    head.append(back,title,exit);
    const body=node('div','', 'gr-ma-rename-body');
    const label=node('label',t.renameHint||t.renamePrompt);
    const input=document.createElement('input');input.type='text';input.name='name';
    input.autocomplete='off';input.maxLength=120;input.required=true;
    input.value=current;label.append(input);
    input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');message.textContent='';});
    const message=node('p','', 'gr-ma-rename-feedback');message.setAttribute('role','alert');
    const actions=node('div','', 'gr-ma-rename-actions');
    const cancel=button(t.renameCancel||'Abbrechen',()=>{if(!state.busy)finish(null);});
    const submit=node('button',t.renameSave||'Speichern');submit.type='submit';
    actions.append(cancel,submit);
    body.append(label,message,actions);form.append(head,body);overlay.append(form);
    overlay.addEventListener('click',event=>{if(event.target===overlay&&!state.busy)finish(null);});
    bindPremiumModalKeys(overlay,()=>{if(!state.busy)finish(null);});
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(state.busy)return;
      if(!root.isConnected||String(owner._settingsVault?.profile?.id||'legacy')!==profileAtOpen){
        finish(null);return;
      }
      const check=validateLocationRename(input.value,current);
      if(!check.valid){message.textContent=t.renameHint;input.setAttribute('aria-invalid','true');input.focus();return;}
      if(check.unchanged){finish(null);return;}
      state.busy=true;filter.disabled=true;reloadButton.disabled=true;
      for(const control of [submit,cancel,exit,back,input])control.disabled=true;
      form.setAttribute('aria-busy','true');message.textContent=t.busy;render();
      try{
        await rename(place,check.name);
        const next=await refresh();
        if(!overlay.isConnected||String(owner._settingsVault?.profile?.id||'legacy')!==profileAtOpen)return;
        finish(check.name);consume(next);
      }catch{
        if(overlay.isConnected){message.textContent=t.error;input.focus({preventScroll:true});}
      }finally{
        state.busy=false;filter.disabled=false;reloadButton.disabled=false;
        for(const control of [submit,cancel,exit,back,input])control.disabled=false;
        form.setAttribute('aria-busy','false');render();
        if(overlay.isConnected)input.focus({preventScroll:true});
      }
    });
    root.append(overlay);input.focus({preventScroll:true});input.select();
  });
  const mutate=async(kind,place)=>{
    if(state.busy)return;
    if(kind==='rename'&&state.mode!=='db_active')return;
    if(kind==='rename'){
      await premiumRename(place);return;
    }else if(kind==='archive'&&!window.confirm(t.archiveConfirm))return;
    state.busy=true;filter.disabled=true;reloadButton.disabled=true;notice(t.busy);render();
    try{
      if(kind==='archive')await archive(place);
      else await restore(place);
      consume(await refresh());
    }catch(error){notice(t.error,true);}
    finally{state.busy=false;filter.disabled=false;reloadButton.disabled=false;render();}
  };
  const batch=async operation=>{
    if(state.busy||state.mode!=='db_active')return;
    const plan=planLocations(state);
    const candidates=batchLocationPlan({...plan,selected:[...selected],operation});
    if(!candidates.length)return;
    if(!window.confirm(candidates.length+' '+t.batchConfirm))return;
    state.busy=true;filter.disabled=true;sorter.disabled=true;reloadButton.disabled=true;
    notice(t.busy);render();
    let done=0,stopped=false;
    try{
      // Stop after the first failed HA acknowledgement; never assume success.
      for(const location of candidates){
        if(!root.isConnected){stopped=true;break;}
        try{
          if(operation==='archive')await archive(location);
          else await restore(location);
          done++;
        }catch{stopped=true;break;}
      }
      const next=await refresh();
      consume(next);
      notice(stopped? t.batchPartial+': '+done+'/'+candidates.length:
        done+' '+t.batchDone,stopped);
    }catch{notice(t.batchPartial+': '+done+'/'+candidates.length,true);}
    finally{state.busy=false;filter.disabled=false;sorter.disabled=false;reloadButton.disabled=false;render();}
  };
  const reload=async()=>{
    if(state.busy)return;
    state.busy=true;reloadButton.disabled=true;notice(t.busy);
    try{consume(await refresh());void readMonitoring();}
    catch(error){notice(t.error,true);}
    finally{state.busy=false;reloadButton.disabled=false;render();}
  };
  mobileWorkspace=installMobileWorkspace({root,panel,header,tools,filterRow,actionRow,alphabet,reloadButton,profileButton,selectVisibleButton,selectionToolbar,list,context,language,onDetails:()=>{if(!detailWindow){const plan=planLocations(state),place=[...plan.active,...plan.archived].find(p=>p.uid===activeLocation);if(place)showDetails(place);else context.replaceChildren(node('p',t.empty));}}});
  const activePlace=()=>{const p=planLocations(state);return [...p.active,...p.archived].find(place=>place.uid===activeLocation);};
  navigation=installBplusNavigation({root,panel,header,locations:[tools,selectionToolbar,workspace],say,
    activeElement:()=>owner.shadow.activeElement||document.activeElement,
    actions:[
      {id:'create',group:say('Standorte','Locations'),label:t.createNew,note:say('Vorhandene Ortssuche und Koordinatenübernahme','Existing place search and coordinates'),run:()=>createButton.click(),disabled:()=>createButton.disabled},
      {id:'map',group:say('Standorte','Locations'),label:t.overview,run:()=>overviewButton.click(),disabled:()=>overviewButton.disabled},
      {id:'capture',group:say('Erfassung und Quellen','Capture and sources'),label:say('Erfassung und Versand','Capture and sending'),note:say('Serverfreigaben, Statistik und Sicherung','Server activation, statistics and backup'),run:()=>openActivation(),hidden:()=>!isAdmin||typeof openActivation!=='function',disabled:()=>state.busy||state.mode!=='db_active'},
      {id:'notifications',group:say('Benachrichtigungen','Notifications'),label:say('Benachrichtigungen für den ausgewählten Standort','Notifications for selected location'),run:()=>openNotifications(activePlace()),hidden:()=>typeof openNotifications!=='function',disabled:()=>state.busy||!activePlace()},
      {id:'journal',group:say('Verlauf und Analysen','History and analysis'),label:say('Blitzjournal und Auswertungen','Lightning journal and analysis'),run:()=>openJournal(activePlace()),hidden:()=>typeof openJournal!=='function',disabled:()=>state.busy||!activePlace()},
      {id:'profiles',group:say('Verwaltung','Management'),label:t.profiles,run:()=>profileButton.click(),disabled:()=>profileButton.disabled},
      {id:'transfer',group:say('Verwaltung','Management'),label:say('Export & Import','Export & import'),run:()=>openTransfer(),hidden:()=>typeof openTransfer!=='function',disabled:()=>state.busy||state.mode!=='db_active'},
      {id:'backup',group:say('Sicherung','Backup'),label:say('Sicherung & Wiederherstellung','Backup & restore'),note:say('Vorhandene Sicherungen prüfen und verwalten','Check and manage existing backups'),hidden:()=>!isAdmin||typeof owner._hass?.callWS!=='function',disabled:()=>state.busy||state.mode!=='db_active',run:async()=>{
        const valid=()=>root.isConnected&&isAdmin&&typeof verifyContext==='function'&&verifyContext();
        const context=ownedMaContext(owner,valid);await context.ready();
        if(!context.alive())return;const {openMaintenance}=await import('./maintenance.js?v=41489r1');if(context.alive())openMaintenance(owner,{call:context.call,verifyContext:context.alive});
      }},
      {id:'migration',group:say('Verwaltung','Management'),label:t.migration,run:()=>migrationButton.click(),hidden:()=>migrationButton.hidden,disabled:()=>migrationButton.disabled}
    ]});
  filter.addEventListener('input',render);sorter.addEventListener('change',render);monitorFilter.addEventListener('change',render);render();void readMonitoring();
  const first=planLocations(state).active[0]||planLocations(state).archived[0];if(first){activeLocation=first.uid;if(!mobileWorkspace.compact)showDetails(first);}
  navigation.refresh();navigation.focus();return root;
}
