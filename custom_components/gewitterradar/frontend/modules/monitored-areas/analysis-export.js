// CSV and PDF of the MA evaluations. Same writer and cell protection as the journal.
import {translate,pdfLanguage} from './i18n.js?v=41489r1';
import {assemblePdf,literal,cell,kilometres,dateText,timeText,gapText} from './journal-export.js?v=41489r1';

const say=(en,language)=>(de,english)=>language?translate(language,de,english):en?english:de;
export const durationText=micros=>{const minutes=Math.round(micros/6e7),hours=Math.floor(minutes/60);return hours?`${hours} h ${minutes%60} min`:`${minutes} min`;};
export const coverageText=(coverage,en=false,language='')=>{const t=say(en,language);return({gap:t('Datenlücke','data gap'),partial:t('teilweise erfasst','partly recorded'),no_gap_recorded:t('keine Lücke vermerkt','no gap recorded')})[coverage]??coverage;};
export const distanceLabel=(row,index,rows,en=false,language='')=>row.up_to_m==null?say(en,language)('über ','over ')+rows[index-1].up_to_m/1000+' km':`${index?rows[index-1].up_to_m/1000:0}–${row.up_to_m/1000} km`;
export const periodLabel=(key,en=false,language='')=>/^\d{4}-\d\d-\d\d$/.test(key)?key.split('-').reverse().join(en?'/':'.'):/-W/.test(key)?key.replace(/(\d+)-W(\d+)/,(_,year,week)=>say(en,language)('KW ','week ')+week+'/'+year):/^\d{4}-\d\d$/.test(key)?key.slice(5)+'/'+key.slice(0,4):key;

// One description of all tables, used by both formats.
export function sections(location,zone,en=false,language=''){
 const t=say(en,language),km=v=>v==null?'–':kilometres(v,en)+' km',when=v=>`${dateText(v,zone,en)} ${timeText(v,zone,en)}`;
 const s=location.sessions,g=location.gaps,n=location.totals;
 return [
  {title:t('Überblick','Overview'),head:[t('Kennzahl','Figure'),t('Wert','Value')],rows:[
   [t('Blitze gezählt','Strikes counted'),n.counted],[t('davon doppelte Einschläge','of these double strikes'),n.double],[t('davon mehrfache Einschläge','of these multiple strikes'),n.multiple],[t('Mögliche Wiederholungen','Possible repeats'),n.repeats],
   [t('Nächster Einschlag','Nearest strike'),km(n.min_distance_m)],[t('Gewittersitzungen','Storm sessions'),s.total],[t('Gesamtdauer','Total duration'),durationText(s.duration_us)],[t('Längste Sitzung','Longest session'),durationText(s.longest_us)],
   [t('Vermerkte Datenlücken','Recorded data gaps'),g.count],[t('Dauer der Lücken','Time in gaps'),durationText(g.total_us)],[t('Aufzeichnung seit','Recorded since'),location.recorded_since==null?'–':when(location.recorded_since)]]},
  {title:t('Zeiträume','Periods'),head:[t('Zeitraum','Period'),t('Gezählt','Counted'),t('Wiederh.','Repeats'),t('Doppelt','Double'),t('Mehrfach','Multiple'),t('Sitzungen','Sessions'),t('Nächster','Nearest'),t('Erfassung','Coverage')],
   rows:location.periods.map(p=>[periodLabel(p.key,en,language),p.counted,p.repeats,p.double,p.multiple,p.sessions,km(p.min_distance_m),coverageText(p.coverage,en,language)])},
  {title:t('Entfernung','Distance'),head:[t('Bereich','Range'),t('Blitze','Strikes')],rows:location.distances.map((d,i,all)=>[distanceLabel(d,i,all,en,language),d.count])},
  {title:t('Tageszeit','Time of day'),head:[t('Stunde','Hour'),t('Blitze','Strikes')],rows:location.hours.map((count,hour)=>[String(hour).padStart(2,'0')+':00',count]).filter(row=>row[1])},
  {title:t('Letzte Sitzungen','Latest sessions'),head:[t('Beginn','Start'),t('Dauer','Duration'),t('Meldungen','Reports'),t('Nächster','Nearest'),t('Hinweis','Note')],
   rows:s.recent.map(r=>[when(r.started_at),durationText(r.last_event_at-r.started_at),r.event_count,km(r.min_distance_m),r.gap_seen?t('mit Datenlücke','with data gap'):r.status==='open'?t('läuft','running'):''])},
  {title:t('Häufige Einschlagorte','Frequent strike places'),head:[t('Ort','Place'),t('Treffer','Hits'),t('Tage','Days')],rows:location.hotspots.map(h=>[h.lat.toFixed(4)+', '+h.lon.toFixed(4),h.hits,h.days])},
  {title:t('Ursachen der Datenlücken','Causes of data gaps'),head:[t('Ursache','Cause'),t('Anzahl','Count')],rows:Object.entries(g.by_cause).map(([cause,count])=>[gapText(cause,en,language),count])},
 ].filter(section=>section.rows.length);
}
export const caveat=(en,language='')=>say(en,language)('Bekannt sind nur vermerkte Lücken. Ältere Versionen haben Pausen und Abschaltungen nicht vermerkt; Vollständigkeit ist nicht nachweisbar.','Only recorded gaps are known. Earlier versions did not record pauses or switch-offs, so completeness cannot be proven.');

export function buildAnalysisCsv({locations,zone,filterNote='',en=false,language=''}){
 const t=say(en,language),separator=en?',':';',line=row=>row.map(value=>cell(value,separator)).join(separator);
 const rows=[line([t('Standort','Place'),t('Tabelle','Table')]),line(['',caveat(en,language)]),line(['',[filterNote,t('Zeiten in ','Times in ')+zone].filter(Boolean).join(' · ')])];
 for(const location of locations)for(const section of sections(location,zone,en,language)){
  rows.push(line([location.name,section.title,...section.head]));
  for(const row of section.rows)rows.push(line([location.name,section.title,...row]));}
 return '\ufeff'+rows.join('\r\n')+'\r\n';
}

export function buildAnalysisPdf({locations,zone,filterNote='',en=false,language='',created=Date.now(),fonts=null}){
 language=language&&pdfLanguage(language,!!fonts);const t=say(en,language);
 const W=595,H=842,M=36,pages=[];let y;
 const text=(x,at,value,{size=8.5,bold=false,color='0.09 0.13 0.18'}={})=>{pages.at(-1).o+=`BT ${color} rg /${bold?'F2':'F1'} ${size} Tf ${x} ${at} Td ${literal(value)} Tj ET\n`;};
 const newPage=()=>{pages.push({o:'',links:[]});y=H-46;};
 const room=needed=>{if(y<needed)newPage();};
 const columns=count=>count<=2?[0,250]:count===3?[0,250,330]:count===5?[0,150,240,310,390]:[0,90,140,190,240,295,350,420];
 const fit=(value,width)=>{const s=String(value),max=Math.max(4,Math.floor(width/4.4));return s.length>max?s.slice(0,max-1)+'…':s;};
 newPage();
 text(M,y,t('Blitz-Auswertung','Lightning analysis'),{size:18,bold:true});y-=16;
 text(M,y,[filterNote,t('Zeiten in ','Times in ')+zone].filter(Boolean).join(' · '),{color:'0.40 0.46 0.53'});y-=24;
 for(const location of locations){
  room(120);text(M,y,location.name,{size:13,bold:true});y-=18;
  for(const section of sections(location,zone,en,language)){
   const at=columns(section.head.length),width=i=>(at[i+1]??W-2*M)-at[i];
   const head=()=>{section.head.forEach((value,i)=>text(M+at[i],y,fit(value,width(i)),{bold:true,color:'0.40 0.46 0.53'}));y-=13;};
   room(80);text(M,y,section.title,{size:10,bold:true});y-=14;head();
   for(const row of section.rows){if(y<60){newPage();head();}row.forEach((value,i)=>text(M+at[i],y,fit(value,width(i))));y-=12;}
   y-=10;}
 }
 const stamp=`${t('Erstellt','Created')} ${dateText(created*1000,zone,en)} ${timeText(created*1000,zone,en)}`;
 pages.forEach((page,i)=>{const at=(x,line,value)=>{page.o+=`BT 0.40 0.46 0.53 rg /F1 6.8 Tf ${x} ${line} Td ${literal(value)} Tj ET\n`;};
  at(M,28,caveat(en,language));at(M,17,stamp);at(W-M-50,17,`${t('Seite','Page')} ${i+1} ${t('von','of')} ${pages.length}`);});
 return assemblePdf(pages,null,'',fonts);
}
