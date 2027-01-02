// MA evaluations over periods, with comparison of the profile's own places.
// Read-only. Every server value is rendered as text, never as markup.
import {loadPdfFonts} from './pdf-fonts.js?v=41489r1';
import {translate,usesGerman} from './i18n.js?v=41489r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41489r1';
import {createLoader,paint} from './loading.js?v=41489r1';
import {navigationLink} from './journal.js?v=41489r1';
import {kilometres,download,fileName} from './journal-export.js?v=41489r1';
import {sections,caveat,durationText,periodLabel,buildAnalysisCsv,buildAnalysisPdf} from './analysis-export.js?v=41489r1';
import {renderTimeline} from './bplus-timeline.js?v=41489r1';

const ROWS=50,MAX_PLACES=10,PLACE_PAGES=4;
const STYLE=`
.gr-ma-analysis.gr-ma039-panel{width:min(880px,100%);height:min(820px,calc(100dvh - 24px))}
.gr-ma-analysis .gr-ma-afilters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px 12px}
.gr-ma-analysis .gr-ma-afilters label{margin:2px 0;font-size:12px}
.gr-ma-analysis .gr-ma-afilters label[hidden]{display:none}
.gr-ma-analysis fieldset{margin:8px 0;border:1px solid #85704d88;border-radius:9px}
.gr-ma-analysis fieldset label{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 14px 0 0}
.gr-ma-analysis details{margin:10px 0;border:1px solid #997749;border-radius:11px;background:#0d1a26;overflow:hidden}
.gr-ma-analysis summary{padding:10px 12px;color:#f5dc9c;font-weight:700;background:linear-gradient(#2b3540,#11222f)}
.gr-ma-analysis h4{margin:12px 12px 4px;color:#f5dc9c;font:700 13px system-ui}
.gr-ma-analysis .gr-ma-ascroll{overflow-x:auto}
.gr-ma-analysis table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:13px}
.gr-ma-analysis th,.gr-ma-analysis td{padding:6px 8px;text-align:left;white-space:nowrap;border-top:1px solid #85704d44}
.gr-ma-analysis th{color:#abc2d1;font-weight:600}
.gr-ma-analysis tr>:first-child{position:sticky;left:0;background:#0d1a26}
.gr-ma-analysis a.gr-ma-jmap{display:inline-grid;place-items:center;width:36px;height:36px;border:1px solid #b79a5f;border-radius:9px;background:#14303f;color:#f3dfb0}
.gr-ma-analysis .gr-ma-anote{color:#93a6b4;font-size:12px}
.gr-ma-analysis details>button{margin:8px 12px}
`;
const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b;};

export function openAnalysis(owner,{place,port,anchor,verifyContext=()=>true,zone}={}){
 if(!owner?.shadow||!place?.uid||typeof port?.analysis!=='function')return null;
 const timeZone=zone||owner._hass?.config?.time_zone||Intl.DateTimeFormat().resolvedOptions().timeZone;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 const loader=createLoader({en,language});
 owner.shadow.getElementById('gr-ma-analysis')?.__dispose?.();
 const dialog=premiumDialog(owner,t('Auswertungen · ','Analysis · ')+place.name,{anchor,valid:verifyContext,onClose:()=>loader.stop()});
 dialog.overlay.id='gr-ma-analysis';dialog.panel.classList.add('gr-ma-analysis');
 const style=el('style');style.textContent=STYLE;dialog.overlay.prepend(style);
 const filters=el('div');filters.className='gr-ma-afilters';const compare=el('fieldset');compare.append(el('legend',t('Vergleich mit weiteren Standorten','Compare with other places')));compare.hidden=true;
 const status=el('p');status.setAttribute('role','status');const note=el('p',caveat(en,language));note.className='gr-ma-anote';const out=el('div');
 dialog.body.append(filters,compare,status,loader.element,note,out);
 const field=(label,control)=>{const wrap=el('label',label);wrap.append(control);filters.append(wrap);return wrap;};
 const choose=(label,options,selected)=>{const select=el('select');for(const [value,text] of options){const o=el('option',text);o.value=value;select.append(o);}select.value=selected;field(label,select);return select;};
 const period=choose(t('Zeitraum','Period'),[['7',t('Letzte 7 Tage','Last 7 days')],['30',t('Letzte 30 Tage','Last 30 days')],['365',t('Letzte 365 Tage','Last 365 days')],['year',t('Dieses Jahr','This year')],['all',t('Alles','Everything')],['custom',t('Eigener Zeitraum','Custom period')]],'30');
 const date=()=>{const input=el('input');input.type='date';return input;};
 const from=date(),to=date(),fromWrap=field(t('Von','From'),from),toWrap=field(t('Bis','To'),to);
 const granularity=choose(t('Einteilung','Group by'),[['day',t('Tage','Days')],['week',t('Wochen','Weeks')],['month',t('Monate','Months')],['year',t('Jahre','Years')]],'day');
 const distance=choose(t('Entfernung','Distance'),[['',t('Alle','All')],...[5,10,20,50,100].map(n=>[String(n*1000),t('bis ','up to ')+n+' km'])],'');
 const showCustom=()=>{fromWrap.hidden=toWrap.hidden=period.value!=='custom';};showCustom();
 const selected=new Set([place.uid]);
 let view=null,generation=0;
 const alive=mine=>mine===generation&&dialog.overlay.isConnected&&verifyContext();
 const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
 const daysBack=n=>{const day=new Date(today()+'T00:00:00Z');day.setUTCDate(day.getUTCDate()-n+1);return day.toISOString().slice(0,10);};
 function query(){
  const result={time_zone:timeZone,granularity:granularity.value};
  if(distance.value)result.max_distance_m=Number(distance.value);
  if(period.value==='custom'){if(from.value)result.from_day=from.value;if(to.value)result.to_day=to.value;}
  else if(period.value==='year')result.from_day=today().slice(0,4)+'-01-01';
  else if(period.value!=='all')result.from_day=daysBack(Number(period.value));
  return result;
 }
 const filterNote=()=>{const q=view.query;return [q.from_day||q.to_day?`${q.from_day?periodLabel(q.from_day,en,language):'…'} – ${q.to_day?periodLabel(q.to_day,en,language):t('heute','today')}`:t('alle Daten','all data'),q.max_distance_m?t('nur bis ','only up to ')+kilometres(q.max_distance_m,en)+' km':''].filter(Boolean).join(', ');};

 function table(head,rows,extra){
  const scroll=el('div');scroll.className='gr-ma-ascroll';const result=el('table'),top=el('thead'),titles=el('tr'),body=el('tbody');
  for(const title of head)titles.append(el('th',title));top.append(titles);result.append(top,body);scroll.append(result);
  let shown=0;const more=button('',()=>add());
  function add(){for(const row of rows.slice(shown,shown+ROWS)){const tr=el('tr');for(const value of row)tr.append(el('td',String(value)));extra?.(tr,shown);body.append(tr);shown++;}
   more.hidden=shown>=rows.length;more.textContent=t(`Mehr anzeigen (${shown} von ${rows.length})`,`Show more (${shown} of ${rows.length})`);}
  add();return [scroll,more];
 }
 function render(){
  out.replaceChildren();
  const locations=view.locations;
  if(locations.length>1){const box=el('details');box.open=true;box.append(el('summary',t('Vergleich','Comparison')));
   box.append(...table([t('Standort','Place'),t('Gezählt','Counted'),t('Wiederh.','Repeats'),t('Doppelt','Double'),t('Mehrfach','Multiple'),t('Nächster','Nearest'),t('Sitzungen','Sessions'),t('Dauer','Duration'),t('Lückenzeit','Gap time'),t('Aufzeichnung','Recording')],
    locations.map(l=>[l.name,l.totals.counted,l.totals.repeats,l.totals.double,l.totals.multiple,l.totals.min_distance_m==null?'–':kilometres(l.totals.min_distance_m,en)+' km',l.sessions.total,durationText(l.sessions.duration_us),durationText(l.gaps.total_us),kilometres(l.record_radius_m,en)+' km'])));
   const hint=el('p',t('Standorte haben eigene Radien und Aufzeichnungszeiten; Summen sind nur bedingt vergleichbar.','Places have their own radii and recording times; totals are only partly comparable.'));hint.className='gr-ma-anote';box.append(hint);out.append(box);}
  locations.forEach((location,index)=>{const box=el('details');box.append(el('summary',`${location.name} · ${location.totals.counted} ${t('Blitze','strikes')}`));
   const names=t('Häufige Einschlagorte','Frequent strike places');
   let filled=false;const fill=()=>{if(filled)return;filled=true;
    if(location.periods_truncated)box.append(el('h4',t('Nur die neuesten Zeiträume werden angezeigt.','Only the latest periods are shown.')));
    box.append(renderTimeline(location,{timeZone,en,say:t,granularity:view.granularity||view.query.granularity}));
    for(const section of sections(location,timeZone,en,language)){const spots=section.title===names;
     if(spots&&location.hotspot_capped)box.append(el('p',t('Häufige Einschlagorte: nur die neuesten 200.000 Blitze ausgewertet.','Frequent places: only the newest 200,000 strikes evaluated.')));
     box.append(el('h4',section.title),...table(spots?[...section.head,t('Karte','Map')]:section.head,section.rows,spots?(tr,i)=>{const cell=el('td'),spot=location.hotspots[i];cell.append(navigationLink({strike_lat:spot.lat,strike_lon:spot.lon},t('In Google Maps öffnen','Open in Google Maps')));tr.append(cell);}:undefined));}};
   box.addEventListener('toggle',()=>{if(box.open)fill();});
   if(!index){box.open=true;fill();}out.append(box);});
 }
 function actions(){
  dialog.footer.replaceChildren();
  const save=(kind,type,build)=>button(t('Auswertung als ','Analysis as ')+kind.toUpperCase(),async()=>{
   loader.start(t('Datei wird erstellt …','Creating file …'));await paint();if(!view||!dialog.overlay.isConnected||!verifyContext()){loader.stop();return;}
   try{const data={locations:view.locations,zone:timeZone,en,language,filterNote:filterNote()};if(kind==='pdf')data.fonts=await loadPdfFonts();download(fileName(t('Auswertung','Analysis')+'_'+place.name,today(),kind),[build(data)],type);status.textContent=t(`${kind.toUpperCase()} erstellt.`,`${kind.toUpperCase()} created.`);}
   catch{status.textContent=t('Export fehlgeschlagen. Es wurde nichts verändert.','Export failed. Nothing was changed.');}
   finally{loader.stop();}});
  if(view)dialog.footer.append(save('csv','text/csv;charset=utf-8',buildAnalysisCsv),save('pdf','application/pdf',buildAnalysisPdf));
  dialog.footer.append(button(t('Aktualisieren','Refresh'),()=>void reload()));
 }
 async function reload(){
  const mine=++generation;loader.stop();view=null;out.replaceChildren();dialog.footer.replaceChildren();
  if(period.value==='custom'&&from.value&&to.value&&from.value>to.value){status.textContent=t('„Von“ liegt nach „Bis“.','"From" is after "To".');return;}
  status.textContent='';loader.start(t('Auswertung wird berechnet …','Calculating analysis …'));
  const used=query();
  try{const result=await port.analysis([...selected],used);if(!alive(mine))return;loader.stop();view={...result,query:used};status.textContent=t('Zeiten in ','Times in ')+timeZone+'.';render();actions();}
  catch(error){if(!alive(mine))return;loader.stop();status.textContent=error?.code==='maintenance_running'?t('Gerade läuft eine Wartung. Bitte gleich erneut versuchen.','Maintenance is running. Please try again shortly.'):error?.code==='range_too_large'?t('Zu viele Meldungen. Bitte den Zeitraum verkürzen.','Too many reports. Please choose a shorter period.'):t('Die Auswertung kann momentan nicht berechnet werden. Die Daten bleiben unverändert.','The analysis cannot be calculated at the moment. The data stays unchanged.');actions();}
 }
 async function places(){
  const found=[];
  try{for(let cursor=null,page=0;page<PLACE_PAGES;page++){const result=await port.listPlaces('',cursor);if(!dialog.overlay.isConnected)return;found.push(...result.places);cursor=result.next_cursor;if(!cursor)break;}}
  catch{return;}
  for(const other of found){const id=other.location_id??other.uid;if(id===place.uid||typeof other.name!=='string'||!id)continue;
   const label=el('label'),box=el('input');box.type='checkbox';
   box.onchange=()=>{if(box.checked&&selected.size>=MAX_PLACES){box.checked=false;status.textContent=t(`Höchstens ${MAX_PLACES} Standorte.`,`At most ${MAX_PLACES} places.`);return;}box.checked?selected.add(id):selected.delete(id);void reload();};
   label.append(box,document.createTextNode(other.name));compare.append(label);compare.hidden=false;}
 }
 period.onchange=()=>{showCustom();void reload();};
 from.onchange=to.onchange=granularity.onchange=distance.onchange=()=>void reload();
 void reload();void places();
 return dialog;
}
