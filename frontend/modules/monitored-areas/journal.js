// MA lightning journal: collapsible days, sorting, filters, details and exports.
// Read-only. Every server value is rendered as text, never as markup.
import {translate,usesGerman} from './i18n.js?v=41489r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41489r1';
import {createLoader,paint} from './loading.js?v=41489r1';
import {createColumnProfile} from './column-profile.js?v=41489r1';
import {loadPdfFonts} from './pdf-fonts.js?v=41489r1';
import {mapsUrl,momentOf,bearing,delaySeconds,kilometres,dateText,timeText,buildCsv,buildPdf,download,fileName,loadLogo,statusText} from './journal-export.js?v=41489r1';

const PAGE=100,EXPORT_PAGE=500,EXPORT_MAX=20000;
const SVG='http://www.w3.org/2000/svg';
const STYLE=`
.gr-ma-journal.gr-ma039-panel{width:min(880px,100%);height:min(820px,calc(100dvh - 24px))}
.gr-ma-journal .gr-ma-jfilters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px 12px}
.gr-ma-journal .gr-ma-jfilters label{margin:2px 0;font-size:12px}
.gr-ma-journal .gr-ma-jfilters label[hidden]{display:none}
.gr-ma-journal details.gr-ma-jday{margin:10px 0;border:1px solid #997749;border-radius:11px;background:#0d1a26;overflow:hidden}
.gr-ma-journal details.gr-ma-jday>summary{padding:10px 12px;color:#f5dc9c;font-weight:700;background:linear-gradient(#2b3540,#11222f)}
.gr-ma-journal .gr-ma-jscroll{overflow-x:auto}
.gr-ma-journal table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:13px}
.gr-ma-journal th,.gr-ma-journal td{padding:6px 8px;text-align:left;white-space:nowrap;border-top:1px solid #85704d44}
.gr-ma-journal th{color:#abc2d1;font-weight:600}
.gr-ma-journal tbody tr.gr-ma-jrow{cursor:pointer}
.gr-ma-journal thead th:last-child,.gr-ma-journal tr.gr-ma-jrow td:last-child{position:sticky;right:0;background:#0d1a26}
.gr-ma-journal .gr-ma-jtext{position:sticky;left:8px;max-width:min(100%,calc(100vw - 90px))}
.gr-ma-journal tr.gr-ma-jrepeat td{color:#93a6b4}
.gr-ma-journal .gr-ma-jspots{margin:10px 0;border:1px solid #b79a5f;border-radius:11px;background:#0d1a26;overflow:hidden}
.gr-ma-journal .gr-ma-jspots h4{margin:0;padding:10px 12px;color:#f5dc9c;font:700 14px system-ui}
.gr-ma-journal .gr-ma-jspots tbody td:last-child{position:sticky;right:0;background:#0d1a26}
.gr-ma-journal .gr-ma-jspots>small{display:block;padding:6px 12px 10px}
.gr-ma-journal .gr-ma-jspots td small{display:block;white-space:normal;color:#93a6b4}
.gr-ma-journal tr.gr-ma-jdetail td{white-space:normal;color:#cbd9e6}
.gr-ma-journal a.gr-ma-jmap{display:inline-grid;place-items:center;width:36px;height:36px;border:1px solid #b79a5f;border-radius:9px;background:#14303f;color:#f3dfb0}
.gr-ma-journal a.gr-ma-jmap:focus-visible{outline:2px solid #ffe3a0;outline-offset:2px}
.gr-ma-journal .gr-ma-jactions{display:flex;flex-wrap:wrap;gap:8px;padding:8px}
`;
export function navigationLink(entry,label){
 const a=el('a');a.className='gr-ma-jmap';a.href=mapsUrl(entry.strike_lat,entry.strike_lon);a.target='_blank';a.rel='noopener noreferrer';
 a.title=label;a.setAttribute('aria-label',label);
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(SVG,'path');path.setAttribute('d','M12 2 20 21 12 17 4 21Z');path.setAttribute('fill','currentColor');svg.append(path);a.append(svg);
 a.addEventListener('click',event=>event.stopPropagation());return a;
}
const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b;};

export function openJournal(owner,{place,port,anchor,verifyContext=()=>true,zone}={}){
 if(!owner?.shadow||!place?.uid||typeof port?.journalDays!=='function'||typeof port?.journalPage!=='function')return null;
 const timeZone=zone||owner._hass?.config?.time_zone||Intl.DateTimeFormat().resolvedOptions().timeZone;
 const language=owner._languageValue?.()||'Deutsch',en=!usesGerman(language),t=(de,english)=>translate(language,de,english);
 const loader=createLoader({en,language});
 const km=v=>kilometres(v,en),day_=v=>dateText(v,timeZone,en),time_=v=>timeText(v,timeZone,en);
 owner.shadow.getElementById('gr-ma-journal')?.__dispose?.();
 const dialog=premiumDialog(owner,t('Blitzjournal · ','Lightning journal · ')+place.name,{anchor,valid:verifyContext,onClose:()=>loader.stop()});
 dialog.overlay.id='gr-ma-journal';dialog.panel.classList.add('gr-ma-journal');
 const style=el('style');style.textContent=STYLE;dialog.overlay.prepend(style);
 const filters=el('div');filters.className='gr-ma-jfilters';const status=el('p');status.setAttribute('role','status');const list=el('div');
 const columnProfile=createColumnProfile({port,locationId:place.uid,en,language});
 dialog.body.append(filters,columnProfile.element,status,loader.element,list);
 const choose=(label,options,selected)=>{const wrap=el('label',label),select=el('select');for(const [value,text] of options){const o=el('option',text);o.value=value;select.append(o);}select.value=selected;wrap.append(select);filters.append(wrap);return select;};
 const range=choose(t('Zeitraum','Period'),[['all',t('Alle Tage','All days')],['1',t('Neuester Tag','Latest day')],['7',t('7 neueste Tage','Latest 7 days')],['30',t('30 neueste Tage','Latest 30 days')]],'all');
 const sort=choose(t('Sortierung','Sort by'),[['time_desc',t('Neueste zuerst','Newest first')],['time_asc',t('Älteste zuerst','Oldest first')],['distance_asc',t('Nächste zuerst','Nearest first')],['distance_desc',t('Weiteste zuerst','Farthest first')]],'time_desc');
 const upTo=n=>[String(n*1000),t('bis ','up to ')+n+' km'];
 const distance=choose(t('Entfernung','Distance'),[['',t('Alle','All')],upTo(5),upTo(10),upTo(20),upTo(50)],'');
 const repeats=choose(t('Wiederholungen','Repeats'),[['show',t('anzeigen','show')],['hide',t('ausblenden','hide')]],'show');
 const places=choose(t('Häufige Einschlagorte','Frequent strike places'),[['',t('Aus','Off')],...[2,3,5,10].map(n=>[String(n),t(`ab ${n} Treffern`,`${n} hits or more`)])],'');
 const radius=choose(t('Umkreis je Ort','Radius per place'),[['500','500 m'],['1000','1 km'],['2000','2 km']],'1000');
 const showRadius=()=>{radius.closest('label').hidden=!places.value;};showRadius();
 let view=null,generation=0;
 const alive=mine=>mine===generation&&dialog.overlay.isConnected&&verifyContext();
 const query=()=>({hide_repeats:repeats.value==='hide',...(distance.value?{max_distance_m:Number(distance.value)}:{}),...(places.value?{hotspot_min:Number(places.value),hotspot_radius_m:Number(radius.value)}:{})});
 const dayQuery=extra=>({...query(),time_zone:timeZone,limit:range.value==='all'?30:Number(range.value),...extra});
 const shownDays=()=>range.value==='all'?view.days:view.days.slice(0,Number(range.value));
 const fetchPage=(day,extra)=>port.journalPage(place.uid,{...query(),start:day.start,end:day.end,until:view.until,sort:sort.value,...extra});
 const dayLabel=day=>en?day.day.split('-').reverse().join('/'):day.day.split('-').reverse().join('.');

 // "All days" also covers the older days that are not on screen yet.
 async function allDays(){
  const days=[...view.days];let next=view.next??null;
  while(next!=null&&days.reduce((n,d)=>n+d.count,0)<=EXPORT_MAX){
   const more=await port.journalDays(place.uid,dayQuery({limit:90,until:view.until,before:next}));days.push(...more.days);next=more.next??null;}
  return days;
 }

 async function exportDays(selection,kind,trigger){
  const mine=generation;trigger.disabled=true;
  let days=selection;
  loader.start(t('Export wird vorbereitet …','Preparing export …'));dialog.body.scrollTop=0;
  if(days===null){try{days=await allDays();}catch{days=[];status.textContent=t('Export fehlgeschlagen. Es wurde nichts verändert.','Export failed. Nothing was changed.');}}
  if(!days.length||!alive(mine)){loader.stop();loader.stop();trigger.disabled=false;return;}
  const total=days.reduce((n,d)=>n+d.count,0);
  if(total>EXPORT_MAX){status.textContent=t(`Export auf ${EXPORT_MAX} Meldungen begrenzt. Bitte Zeitraum oder Entfernung eingrenzen (${total} gewählt).`,`Export is limited to ${EXPORT_MAX} reports. Please narrow period or distance (${total} selected).`);loader.stop();trigger.disabled=false;return;}
  try{
   const entries=[];
   for(const day of days)for(let offset=0;;){
    const page=await fetchPage(day,{offset,limit:EXPORT_PAGE});if(!alive(mine))return;
    entries.push(...page.entries);offset+=page.entries.length;loader.progress(entries.length,total,t('Meldungen werden geladen …','Loading reports …'));status.textContent=t(`Export: ${entries.length} von ${total} geladen …`,`Export: ${entries.length} of ${total} loaded …`);
    if(!page.entries.length||offset>=page.total)break;}
   const start=Math.min(...days.map(d=>d.start)),end=Math.max(...days.map(d=>d.end));
   const gaps=view.gaps.filter(g=>g.started_at<end&&(g.ended_at??Number.MAX_SAFE_INTEGER)>=start);
   const period=days.length===1?dayLabel(days[0]):dayLabel(days.at(-1))+t(' bis ',' to ')+dayLabel(days[0]);
   loader.start(t('Datei wird erstellt …','Creating file …'));await paint();if(!alive(mine))return;
   const notes=[distance.value?t('nur bis ','only up to ')+km(Number(distance.value))+' km':'',repeats.value==='hide'?t('Wiederholungen ausgeblendet','repeats hidden'):'',places.value?t(`nur häufige Einschlagorte (ab ${places.value} Treffern, Umkreis ${radius.value} m)`,`frequent places only (${places.value} hits or more, radius ${radius.value} m)`):''].filter(Boolean).join(', ');
   const data={location:view.location,entries,gaps,zone:timeZone,en};
   if(kind==='csv')download(fileName(view.location.name,period,'csv'),[buildCsv({...data,language,columns:columnProfile.columns()})],'text/csv;charset=utf-8');
   else download(fileName(view.location.name,period,'pdf'),[buildPdf({...data,language,logo:await loadLogo(),fonts:await loadPdfFonts(),period,filterNote:notes?'Filter: '+notes:''})],'application/pdf');
   status.textContent=t(`${kind.toUpperCase()} mit ${entries.length} Meldungen erstellt.`,`${kind.toUpperCase()} with ${entries.length} reports created.`);
  }catch{if(alive(mine))status.textContent=t('Export fehlgeschlagen. Es wurde nichts verändert.','Export failed. Nothing was changed.');}
  finally{loader.stop();trigger.disabled=false;}
 }

 function row(entry,body){
  const tr=el('tr');tr.className='gr-ma-jrow'+(entry.repeat?' gr-ma-jrepeat':'');tr.tabIndex=0;tr.setAttribute('aria-expanded','false');
  const moment=momentOf(entry)*1000;
  for(const value of [time_(moment),km(entry.distance_m)+' km',bearing(entry,en),entry.strike_lat.toFixed(4)+', '+entry.strike_lon.toFixed(4),statusText(entry,en,language)])tr.append(el('td',value));
  const map=el('td');map.append(navigationLink(entry,t('In Google Maps öffnen','Open in Google Maps')));tr.append(map);
  let detail=null;
  const toggle=()=>{if(detail){detail.remove();detail=null;}else{detail=el('tr');detail.className='gr-ma-jdetail';const cell=el('td');cell.colSpan=6;
     const delay=delaySeconds(entry);
     const words=el('div');words.className='gr-ma-jtext';cell.append(words);
     words.textContent=`${day_(moment)} ${time_(moment)} · ${t('Blitz','Strike')} ${entry.strike_lat.toFixed(5)}, ${entry.strike_lon.toFixed(5)} · ${t('Verzögerung bis Empfang','Delay until reception')}: ${delay==null?t('unbekannt','unknown'):(en?delay.toFixed(1):delay.toFixed(1).replace('.',','))+' s'} · ${t('Quelle','Source')}: ${entry.source_key} · ${t('Radius damals','Radius then')}: ${km(entry.record_radius_m)} km`;
     detail.append(cell);tr.after(detail);}
    tr.setAttribute('aria-expanded',String(Boolean(detail)));};
  tr.addEventListener('click',toggle);
  tr.addEventListener('keydown',event=>{if(event.target===tr&&(event.key==='Enter'||event.key===' ')){event.preventDefault();toggle();}});
  body.append(tr);
 }

 function dayBlock(day,open){
  const block=el('details');block.className='gr-ma-jday';
  block.append(el('summary',`${dayLabel(day)} · ${day.count} ${t('Meldungen','reports')}${day.repeats?` (${day.repeats} ${day.repeats===1?t('Wiederholung','repeat'):t('Wiederholungen','repeats')})`:''} · ${t('nächster','nearest')} ${km(day.min_distance_m)} km`));
  const scroll=el('div');scroll.className='gr-ma-jscroll';const table=el('table'),head=el('thead'),titles=el('tr'),body=el('tbody');
  for(const title of [t('Uhrzeit','Time'),t('Entfernung','Distance'),t('Richtung','Direction'),t('Koordinaten','Coordinates'),'Status',t('Karte','Map')])titles.append(el('th',title));head.append(titles);table.append(head,body);scroll.append(table);
  const actions=el('div');actions.className='gr-ma-jactions';
  const mine=generation;let offset=0,busy=false,started=false;
  const more=button(t('Mehr laden','Load more'),()=>void load());more.hidden=true;
  const csv=button(t('Tag als CSV','Day as CSV'),()=>void exportDays([day],'csv',csv)),pdf=button(t('Tag als PDF','Day as PDF'),()=>void exportDays([day],'pdf',pdf));
  actions.append(more,csv,pdf);block.append(scroll,actions);
  async function load(){
   if(busy)return;busy=true;started=true;more.disabled=true;
   try{const page=await fetchPage(day,{offset,limit:PAGE});if(!alive(mine))return;
    for(const entry of page.entries)row(entry,body);offset+=page.entries.length;
    more.hidden=!page.entries.length||offset>=page.total;more.textContent=t(`Mehr laden (${offset} von ${page.total})`,`Load more (${offset} of ${page.total})`);
   }catch{if(alive(mine)){status.textContent=t('Meldungen konnten nicht geladen werden.','Reports could not be loaded.');more.hidden=false;more.textContent=t('Erneut versuchen','Try again');}}
   finally{busy=false;more.disabled=false;}
  }
  block.addEventListener('toggle',()=>{if(block.open&&!started)void load();});
  if(open){block.open=true;void load();}
  list.append(block);
 }

 // Where lightning struck on several separate occasions, across all days.
 function hotspotBlock(){
  const block=el('section');block.className='gr-ma-jspots';
  const found=view.hotspots||[],total=view.hotspot_total??found.length;
  block.append(el('h4',`${total} ${total===1?t('häufiger Einschlagort','frequent strike place'):t('häufige Einschlagorte','frequent strike places')}`));
  if(found.length){const scroll=el('div');scroll.className='gr-ma-jscroll';const table=el('table'),head=el('thead'),titles=el('tr'),body=el('tbody');
   for(const title of [t('Ort','Place'),t('Treffer','Hits'),t('Karte','Map')])titles.append(el('th',title));head.append(titles);table.append(head,body);
   for(const spot of found){const tr=el('tr'),place=el('td',spot.lat.toFixed(4)+', '+spot.lon.toFixed(4));
    place.append(el('small',`${spot.days} ${spot.days===1?t('Tag','day'):t('Tage','days')} · ${t('zuletzt','last')} ${day_(spot.last_at)} ${time_(spot.last_at)}`));tr.append(place,el('td',String(spot.hits)));
    const map=el('td');map.append(navigationLink({strike_lat:spot.lat,strike_lon:spot.lon},t('In Google Maps öffnen','Open in Google Maps')));tr.append(map);body.append(tr);}
   scroll.append(table);block.append(scroll);}
  block.append(el('small',t('Über alle Tage berechnet. Einschläge innerhalb 1 Sekunde zählen als ein Treffer. Positionen sind Näherungen.','Calculated across all days. Strikes within 1 second count as one hit. Positions are approximate.')+(total>found.length?t(` Angezeigt: die ${found.length} häufigsten.`,` Showing the ${found.length} most frequent.`):'')));
  list.append(block);
 }

 const selection=()=>range.value==='all'?null:shownDays();
 function olderButton(){
  const older=button(t('Ältere Tage laden','Load older days'),async()=>{
   const mine=generation;older.disabled=true;loader.start(t('Ältere Tage werden geladen …','Loading older days …'));older.before(loader.element);
   try{const more=await port.journalDays(place.uid,dayQuery({until:view.until,before:view.next}));if(!alive(mine))return;
    older.remove();view.days.push(...more.days);view.next=more.next??null;for(const day of more.days)dayBlock(day,false);if(view.next!=null)olderButton();
   }catch{if(alive(mine)){status.textContent=t('Meldungen konnten nicht geladen werden.','Reports could not be loaded.');older.disabled=false;}}
   finally{loader.stop();}
  });
  older.className='gr-ma-jolder';list.append(older);
 }

 function render(){
  list.replaceChildren();dialog.footer.replaceChildren();
  const days=shownDays();
  status.textContent=days.length?t('Zeile antippen für Details. Zeiten in ','Tap a row for details. Times in ')+timeZone+'.':t('Keine Meldungen für diese Auswahl.','No reports for this selection.');
  if(places.value)hotspotBlock();
  days.forEach((day,i)=>dayBlock(day,i===0));
  if(view.hotspot_capped&&places.value)status.textContent+=' '+t('Häufige Einschlagorte: nur die neuesten 200.000 Meldungen ausgewertet.','Frequent places: only the newest 200,000 reports evaluated.');
  if(range.value==='all'&&view.next!=null)olderButton();
  const csv=button(t('Auswahl als CSV','Selection as CSV'),()=>void exportDays(selection(),'csv',csv)),pdf=button(t('Auswahl als PDF','Selection as PDF'),()=>void exportDays(selection(),'pdf',pdf));
  csv.disabled=pdf.disabled=!days.length;
  const evaluate=button(t('Auswertungen','Analysis'),async()=>{
   try{const {openAnalysis}=await import('./analysis.js?v=41489r1');if(dialog.overlay.isConnected&&verifyContext())openAnalysis(owner,{place,port,anchor,verifyContext,zone:timeZone});}
   catch{status.textContent=t('Die Auswertungen konnten nicht geöffnet werden.','The analysis could not be opened.');}});
  evaluate.hidden=typeof port.analysis!=='function';
  dialog.footer.append(evaluate,csv,pdf,button(t('Aktualisieren','Refresh'),()=>void reload()));
 }

 async function reload(){
  const mine=++generation;status.textContent='';list.before(loader.element);loader.start(places.value?t('Häufige Einschlagorte werden gesucht …','Finding frequent strike places …'):t('Journal wird geladen …','Loading journal …'));list.replaceChildren();dialog.footer.replaceChildren();
  try{const next=await port.journalDays(place.uid,dayQuery());if(!alive(mine))return;loader.stop();view=next;render();}
  catch(error){if(alive(mine)){loader.stop();status.textContent=error?.code==='maintenance_running'?t('Gerade läuft eine Wartung. Bitte gleich erneut versuchen.','Maintenance is running. Please try again shortly.'):t('Das Journal kann momentan nicht geladen werden. Die Daten bleiben unverändert.','The journal cannot be loaded at the moment. The data stays unchanged.');dialog.footer.append(button(t('Erneut versuchen','Try again'),()=>void reload()));}}
 }
 distance.onchange=repeats.onchange=radius.onchange=()=>void reload();
 places.onchange=()=>{showRadius();void reload();};
 sort.onchange=()=>{if(view){generation++;render();}};
 range.onchange=()=>void reload();
 void reload();
 return dialog;
}
