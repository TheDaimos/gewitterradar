# MA V4.14.30 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
  "  renamePrompt:'Neuen Namen eingeben',archiveConfirm:'Standort archivieren? Er bleibt wiederherstellbar.',\n" +
  "  error:'Aktion nicht abgeschlossen',busy:'Bitte warten …',migration:'SQLite-Übernahme prüfen',\n" +
  "  setupHint:'Aktiviere Monitored Areas unter Einstellungen → Geräte & Dienste → GewitterRadar → Konfigurieren. Deine Local-To-do-Liste bleibt bis zur gesonderten Bestätigung unverändert.',\n" +
  "  legacyHint:'Die alte Local-To-do-Liste bleibt maßgeblich. Eine Migration wird nicht automatisch gestartet.',\n" +
  "  dbHint:'Änderungen werden nur nach Bestätigung durch Home Assistant übernommen.'},\n" +
  " en:{title:'Manage locations',subtitle:'Monitored Areas · V4.14',db:'SQLite management active',\n" +
  "  pending:'Migration pending · Local To-do remains authoritative',\n" +
  "  legacy:'Local To-do · existing place management',off:'Monitored Areas disabled · existing places untouched',\n" +
  "  filter:'Filter locations',sort:'Sort',sortName:'Name A–Z',sortReverse:'Name Z–A',sortRecent:'Recently modified',select:'Select',selected:'selected',selectAll:'Select visible',clearSelection:'Clear selection',archiveSelected:'Archive selected',restoreSelected:'Restore selected',batchConfirm:'selected locations? Only acknowledged changes are saved.',batchDone:'locations updated successfully',batchPartial:'Batch stopped; remaining locations unchanged',refresh:'Refresh',close:'Close',active:'Saved places',\n" +
  '  archived:'... 65529 more characters

    at file:///home/runner/work/gewitterradar/gewitterradar/tests/test_ma026_navigation_geopoint.mjs:14:8 {
  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: '// MA-023: additive profile-aware place manager. No automatic migration or tracker mutation.\n' +
    'const maPremiumClose = () => new URL("../../assets/gewitterradar-about-close-premium.webp", import.meta.url).href;\n' +
    "export const planLocations=({enabled=false,mode='legacy',places=[],removed=[]}={})=>{\n" +
    "  const authority=enabled&&mode==='db_active'?'db_active':enabled&&mode==='migration_pending'?'migration_pending':'legacy';\n" +
    '  const seen=new Set(),items=[];\n' +
    '  for(const [records,archived] of [[places,false],[removed,true]]){\n' +
    '    for(const place of records||[]){\n' +
    "      const uid=String(place?.uid||''),latitude=Number(place?.latitude),longitude=Number(place?.longitude);\n" +
    '      if(!uid||seen.has(uid)||!Number.isFinite(latitude)||!Number.isFinite(longitude)||\n' +
    '        Math.abs(latitude)>90||Math.abs(longitude)>180)continue;\n' +
    '      seen.add(uid);items.push({...place,uid,latitude,longitude,archived});\n' +
    '    }\n' +
    '  }\n' +
    "  return {mode:authority,canRename:authority==='db_active',\n" +
    '    active:items.filter(x=>!x.archived),archived:items.filter(x=>x.archived)};\n' +
    '};\n' +
    "export function sortedLocations(records=[],sort='name'){\n" +
    "  const items=[...records], byName=(a,b)=>String(a.name||a.summary||'').localeCompare(String(b.name||b.summary||''),undefined,{sensitivity:'base',numeric:true})||\n" +
    "    String(a.uid||'').localeCompare(String(b.uid||''));\n" +
    "  if(sort==='recent')items.sort((a,b)=>(Number(b.updated_at)||0)-(Number(a.updated_at)||0)||byName(a,b));\n" +
    "  else if(sort==='name_desc')items.sort((a,b)=>-byName(a,b));\n" +
    '  else items.sort(byName);\n' +
    '  return items;\n' +
    '}\n' +
    "export function batchLocationPlan({mode='legacy',active=[],archived=[],selected=[],operation='archive'}={}){\n" +
    "  if(mode!=='db_active'||!['archive','restore'].includes(operation))return [];\n" +
    "  const selectedIds=new Set(selected.filter(id=>typeof id==='string'));\n" +
    "  const source=operation==='archive'?active:archived;\n" +
    '  // No implicit mass action on filtered or hidden rows: selection only.\n' +
    "  return source.filter(item=>selectedIds.has(item.uid)&&typeof item.uid==='string'&&\n" +
    '    Number.isInteger(item.revision)&&item.revision>=1).map(item=>({...item}));\n' +
    '}\n' +
    '// MA-021: pure responsive positioning and read-only location descriptor.\n' +
    '// No persistence: panel position is scoped to the current manager instance.\n' +
    '// MA-021: responsive device profiles are a pure layout decision.\n' +
    'export function detailLayoutProfile({width=360,height=640}={}){\n' +
    '  width=Number.isFinite(width)?Math.max(1,width):360;\n' +
    '  height=Number.isFinite(height)?Math.max(1,height):640;\n' +
    "  if(width<680)return Object.freeze({mode:'mobile',width:Math.max(1,width-20),columns:1});\n" +
    "  if(width<1180)return Object.freeze({mode:'tablet',width:Math.min(810,width-32),columns:2});\n" +
    "  return Object.freeze({mode:'desktop',width:Math.min(920,width-48),columns:2});\n" +
    '}\n' +
    '\n' +
    "export const normalizeDetailView=value=>value==='detailed'?'detailed':'clean';\n" +
    '// Web-Mercator preview using the same OSM tiles as the GR primary map.\n' +
    '// Explicit view only, no geolocation, network prefetch, or map mutation.\n' +
    'export function previewTilePlan({lat,lon,width=390,height=165,zoom=10}={}){\n' +
    '  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)\n' +
    "    throw new TypeError('MA_INVALID_COORDINATES');\n" +
    '  const z=Math.max(0,Math.min(18,Math.trunc(zoom)));\n' +
    '  const w=Math.max(1,Math.min(1100,Math.round(width))),h=Math.max(1,Math.min(250,Math.round(height)));\n' +
    '  const n=2**z, world=n*256;\n' +
    '  const latitude=Math.min(85.05112878,Math.max(-85.05112878,lat))*Math.PI/180;\n' +
    '  const centerX=(lon+180)/360*world;\n' +
    '  const centerY=(1-Math.asinh(Math.tan(latitude))/Math.PI)/2*world;\n' +
    '  const minX=Math.floor((centerX-w/2)/256),maxX=Math.floor((centerX+w/2)/256);\n' +
    '  const minY=Math.max(0,Math.floor((centerY-h/2)/256));\n' +
    '  const maxY=Math.min(n-1,Math.floor((centerY+h/2)/256));\n' +
    '  const tiles=[];\n' +
    '  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)\n' +
    '    tiles.push({z,x:((x%n)+n)%n,y,left:Math.round(x*256-centerX+w/2),\n' +
    '      top:Math.round(y*256-centerY+h/2)});\n' +
    '  return tiles;\n' +
    '}\n' +
    '\n' +
    'const detailPlacementCache=new WeakMap();\n' +
    'export function clampDetailPosition(position,{width,height,panelWidth,panelHeight,margin=10}={}){\n' +
    '  const finite=(v,fallback)=>Number.isFinite(v)?v:fallback;\n' +
    '  width=Math.max(1,finite(width,360));height=Math.max(1,finite(height,640));\n' +
    '  panelWidth=Math.max(1,finite(panelWidth,Math.min(width,420)));\n' +
    '  panelHeight=Math.max(1,finite(panelHeight,Math.min(height,400)));\n' +
    '  margin=Math.max(0,finite(margin,10));\n' +
    '  const minX=Math.min(margin,Math.max(0,width-panelWidth));\n' +
    '  const minY=Math.min(margin,Math.max(0,height-panelHeight));\n' +
    '  const maxX=Math.max(minX,width-panelWidth-margin);\n' +
    '  const maxY=Math.max(minY,height-panelHeight-margin);\n' +
    '  return {x:Math.min(maxX,Math.max(minX,finite(position?.x,minX))),\n' +
    '          y:Math.min(maxY,Math.max(minY,finite(position?.y,minY)))};\n' +
    '}\n' +
    'export function detailLocation(place){\n' +
    '  const latitude=Number(place?.latitude),longitude=Number(place?.longitude);\n' +
    '  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||\n' +
    "     Math.abs(latitude)>90||Math.abs(longitude)>180)throw new TypeError('MA_INVALID_COORDINATES');\n" +
    "  return Object.freeze({name:String(place?.name||place?.summary||''),\n" +
    '    latitude,longitude,archived:place?.archived===true,\n' +
    '    revision:Number.isInteger(place?.revision)?place.revision:null,\n' +
    "    origin:String(place?.location_origin||place?.provider||'unknown')});\n" +
    '}\n' +
    "export const storageModeCaption=(mode)=>mode==='db_active'?'SQLite':'Local To-do';\n" +
    'export const countSelectedLocations=(places,selected)=>places.reduce((count,place)=>count+(selected.has(place.uid)?1:0),0);\n' +
    'const COPY={\n' +
    " de:{title:'Standortverwaltung',subtitle:'Monitored Areas · V4.14',db:'SQLite-Verwaltung aktiv',\n" +
    "  pending:'Migration ausstehend · Local To-do bleibt maßgeblich',\n" +
    "  legacy:'Local To-do · bisherige Standortverwaltung',off:'Monitored Areas deaktiviert · alte Orte bleiben unverändert',\n" +
    "  filter:'Standorte filtern',sort:'Sortieren',sortName:'Name A–Z',sortReverse:'Name Z–A',sortRecent:'Zuletzt geändert',select:'Auswählen',selected:'ausgewählt',selectAll:'Sichtbare auswählen',clearSelection:'Auswahl aufheben',archiveSelected:'Ausgewählte archivieren',restoreSelected:'Ausgewählte wiederherstellen',batchConfirm:'ausgewählte Standorte bearbeiten? Nur bestätigte Änderungen werden gespeichert.',batchDone:'Standorte erfolgreich bearbeitet',batchPartial:'Sammelaktion gestoppt; übrige Standorte unverändert',refresh:'Aktualisieren',close:'Schließen',active:'Gespeicherte Orte',\n" +
    "  archived:'Archivierte Orte',empty:'Keine passenden Standorte',details:'Details',back:'Zurück',\n" +
    "  focus:'Auf Karte zeigen',rename:'Umbenennen',archive:'Archivieren',restore:'Wiederherstellen',\n" +
    "  profiles:'Profile & Freigaben',overview:'Sichtfenster',createNew:'Neuer Standort',overviewHint:'Standorte geografisch ansehen',\n" +
    "  coordinates:'Koordinaten',revision:'Revision',detailHint:'Überwachungs- und Freigabeoptionen folgen in den nächsten MA-Modulen.',\n" +
    "  detailTitle:'Standortdetails',detailOrigin:'Herkunft',detailState:'Zustand',\n" +
    "  viewClean:'Zur aufgeräumten Ansicht wechseln',viewDetailed:'Zur detaillierten Ansicht wechseln',viewUnsaved:'Ansicht nur für diese Sitzung geändert · Einstellungen nicht gespeichert',\n" +
    "  themeLocation:'Standort',themeLocationNote:'Koordinaten & Hauptkarte',\n" +
    "  themeMonitoring:'Überwachung',themeMonitoringNote:'Radien & Aufzeichnung',\n" +
    "  themeJournal:'Blitzjournal',themeJournalNote:'Ereignisse & Verlauf',\n" +
    "  themeAdvanced:'Weitere Angaben',themeAdvancedNote:'Herkunft & Revision',\n" +
    "  mapUnavailable:'Kartenkacheln nicht verfügbar',journalUnavailable:'Für diesen Standort liegen noch keine freigegebenen Journaldaten vor.',\n" +
    "  journalHint:'Das Journal kann momentan nicht geladen werden. Die Standortdaten bleiben unverändert.',journalLatest:'letzte Blitze',\n" +
    "  modeBoth:'Blitze & Gewitter',modeStrikes:'Blitze',modeStorm:'Gewitter',linkedRadius:'Alarmradius gekoppelt',\n" +
    "  saveSettings:'Einstellungen speichern',invalidRadius:'Ungültiger Radius (0–50 km)',\n" +
    "  savedNotActive:'Von Home Assistant gespeichert. Überwachung und Benachrichtigungen sind noch nicht aktiv.',detailActive:'Aktiv',detailArchived:'Archiviert',detailCollapse:'Details ein-/ausklappen',detailMove:'Fenster verschieben',detailCopy:'Koordinaten kopieren',detailCopied:'Koordinaten kopiert',detailNoCopy:'Kopieren nicht verfügbar',detailGeo:'GeoPoint',detailGeoError:'GeoPoint Inspector nicht verfügbar – Wetterquelle und Karte prüfen.',detailMonitoring:'Überwachung',detailPaused:'Pausiert',detailRecording:'Aufzeichnung',detailRadius:'Aufzeichnungsradius',detailAlarmRadius:'Alarmradius',detailMode:'Erfassungsmodus',detailOn:'Ein',detailOff:'Aus',detailNoData:'Erweiterte Daten nicht verfügbar',\n" +
    "  renamePrompt:'Neuen Namen eingeben',archiveConfirm:'Standort archivieren? Er bleibt wiederherstellbar.',\n" +
    "  error:'Aktion nicht abgeschlossen',busy:'Bitte warten …',migration:'SQLite-Übernahme prüfen',\n" +
    "  setupHint:'Aktiviere Monitored Areas unter Einstellungen → Geräte & Dienste → GewitterRadar → Konfigurieren. Deine Local-To-do-Liste bleibt bis zur gesonderten Bestätigung unverändert.',\n" +
    "  legacyHint:'Die alte Local-To-do-Liste bleibt maßgeblich. Eine Migration wird nicht automatisch gestartet.',\n" +
    "  dbHint:'Änderungen werden nur nach Bestätigung durch Home Assistant übernommen.'},\n" +
    " en:{title:'Manage locations',subtitle:'Monitored Areas · V4.14',db:'SQLite management active',\n" +
    "  pending:'Migration pending · Local To-do remains authoritative',\n" +
    "  legacy:'Local To-do · existing place management',off:'Monitored Areas disabled · existing places untouched',\n" +
    "  filter:'Filter locations',sort:'Sort',sortName:'Name A–Z',sortReverse:'Name Z–A',sortRecent:'Recently modified',select:'Select',selected:'selected',selectAll:'Select visible',clearSelection:'Clear selection',archiveSelected:'Archive selected',restoreSelected:'Restore selected',batchConfirm:'selected locations? Only acknowledged changes are saved.',batchDone:'locations updated successfully',batchPartial:'Batch stopped; remaining locations unchanged',refresh:'Refresh',close:'Close',active:'Saved places',\n" +
    '  archived:'... 65529 more characters,
  expected: /panel\.append\(header,status,tools,list,feedback\)/,
  operator: 'match',
  diff: 'simple'
}

Node.js v22.23.5
~~~
