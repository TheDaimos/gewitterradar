import {translate,pdfLanguage} from './i18n.js?v=41469r1';
// MA lightning journal exports: CSV and a self-contained PDF with map links.
export const mapsUrl=(lat,lon)=>'https://www.google.com/maps/search/?api=1&query='+Number(lat).toFixed(5)+','+Number(lon).toFixed(5);
export const momentOf=entry=>(entry.observed_at??entry.received_at)/1000;
const pick=(en,language)=>(de,english)=>language?translate(language,de,english):en?english:de;
export function bearing(entry,en=false){
 const rad=Math.PI/180,a=entry.location_lat*rad,b=entry.strike_lat*rad,d=(entry.strike_lon-entry.location_lon)*rad;
 const deg=(Math.atan2(Math.sin(d)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d))/rad+360)%360;
 return (en?['N','NE','E','SE','S','SW','W','NW']:['N','NO','O','SO','S','SW','W','NW'])[Math.round(deg/45)%8];
}
export const delaySeconds=entry=>entry.observed_at==null?null:(entry.received_at-entry.observed_at)/1e6;
const decimal=(value,digits,en=false)=>{const text=Number(value).toFixed(digits);return en?text:text.replace('.',',');};
export const kilometres=(metres,en=false)=>decimal(metres/1000,1,en);
const stamp=(micros,zone,en,options)=>new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone:zone,...options}).format(micros/1000);
export const dateText=(micros,zone,en=false)=>stamp(micros,zone,en,{day:'2-digit',month:'2-digit',year:'numeric'});
export const timeText=(micros,zone,en=false)=>stamp(micros,zone,en,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const moment=entry=>entry.observed_at??entry.received_at;
const STATUS={counted:['gezählt','counted'],repeat:['Wiederholung','repeat'],double:['Doppelter Einschlag','double strike'],multiple:['Mehrfacher Einschlag','multiple strike']};
export const statusText=(entry,en=false,language='')=>pick(en,language)(...(STATUS[entry.status]||STATUS[entry.repeat?'repeat':'counted']))
 +(entry.origin==='imported'?' · '+pick(en,language)('importiert','imported'):'');
const GAPS={restart:['Neustart','restart'],unclean_stop:['unerwarteter Stopp','unclean stop'],source_unavailable:['Quelle nicht verfügbar','source unavailable'],source_lost:['Quelle verloren','source lost'],
 source_disconnected:['Quelle getrennt','source disconnected'],source_missing:['Quelle fehlt','source missing'],not_covered:['Standort nicht abgedeckt','place not covered'],storage_failing:['Speicherfehler','storage failure'],storage_unavailable:['Speicher nicht verfügbar','storage unavailable'],
 paused:['Manuell pausiert','paused manually'],disabled:['Überwachung ausgeschaltet','monitoring switched off'],coverage_lost:['Abdeckung verloren','coverage lost'],coverage_unknown:['Abdeckung unbekannt','coverage unknown'],import_incomplete:['Import unvollständig','import incomplete'],
 no_source:['Keine Quelle eingerichtet','no source set up'],no_event_entities:['Quelle liefert keine Ereignisse','source provides no events'],status_unknown:['Status unbekannt','status unknown'],observation_unverified:['Beobachtung nicht bestätigt','observation not confirmed']};
export const gapText=(cause,en=false,language='')=>GAPS[cause]?pick(en,language)(...GAPS[cause]):String(cause??'');

// Spreadsheet programs run cells that start like a formula; names are user text.
export const cell=(value,separator)=>{let text=String(value??'');if(/^[=+\-@\t\r]/.test(text)&&!/^-?\d+(,\d+)?$/.test(text))text="'"+text;return text.includes(separator)||/["\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;};

// Column profiles (MA-041). Keys are stable; the order chosen by the user is kept.
export const COLUMNS={type:['Art','Type'],date:['Datum','Date'],time:['Uhrzeit','Time'],zone:['Zeitzone','Time zone'],place:['Standort','Place'],
 place_lat:['Standort Breite','Place latitude'],place_lon:['Standort Länge','Place longitude'],radius:['Radius km','Radius km'],strike_lat:['Blitz Breite','Strike latitude'],strike_lon:['Blitz Länge','Strike longitude'],
 distance:['Entfernung km','Distance km'],direction:['Richtung','Direction'],delay:['Verzögerung s','Delay s'],status:['Status','Status'],source:['Quelle','Source'],maps:['Google Maps','Google Maps'],end_date:['Ende Datum','End date'],end_time:['Ende Uhrzeit','End time']};
export const FULL_COLUMNS=Object.keys(COLUMNS);
export const STANDARD_COLUMNS=['type','date','time','distance','direction','status','strike_lat','strike_lon','maps','end_date','end_time'];
export const validColumns=list=>Array.isArray(list)?[...new Set(list.filter(key=>Object.hasOwn(COLUMNS,key)))]:[];

export function buildCsv({location,entries,gaps=[],zone,en=false,language='',columns=FULL_COLUMNS}){
 const t=pick(en,language),day=v=>dateText(v,zone,en),time=v=>timeText(v,zone,en),num=(v,d)=>decimal(v,d,en),km=v=>kilometres(v,en);
 const chosen=validColumns(columns).length?validColumns(columns):FULL_COLUMNS;
 const rows=[chosen.map(key=>t(...COLUMNS[key]))],add=record=>rows.push(chosen.map(key=>record[key]??''));
 for(const e of entries){const delay=delaySeconds(e);
  add({type:t('Blitz','Strike'),date:day(moment(e)),time:time(moment(e)),zone,place:location.name,place_lat:num(e.location_lat,5),place_lon:num(e.location_lon,5),radius:km(e.record_radius_m),strike_lat:num(e.strike_lat,5),strike_lon:num(e.strike_lon,5),
   distance:km(e.distance_m),direction:bearing(e,en),delay:delay==null?'':num(delay,1),status:statusText(e,en,language),source:e.source_key,maps:mapsUrl(e.strike_lat,e.strike_lon)});}
 for(const g of gaps)add({type:t('Datenlücke','Data gap'),date:day(g.started_at),time:time(g.started_at),zone,place:location.name,status:gapText(g.cause,en,language),end_date:g.ended_at==null?t('offen','open'):day(g.ended_at),end_time:g.ended_at==null?'':time(g.ended_at)});
 return '\ufeff'+rows.map(r=>r.map(value=>cell(value,en?',':';')).join(en?',':';')).join('\r\n')+'\r\n';
}

// Minimal PDF writer: Helvetica (WinAnsi), A4, vector icon, URI link annotations.
const winAnsi=text=>Array.from(String(text),ch=>{const code=ch.codePointAt(0);
 if(ch==='–'||ch==='—')return '\x96';if(ch==='„')return '\x84';if(ch==='“')return '\x93';if(ch==='’')return '\x92';if(ch==='€')return '\x80';
 return code>=32&&code<256?ch:'?';}).join('');
export const literal=text=>'('+winAnsi(text).replace(/[\\()]/g,'\\$&')+')';
const W=595,H=842,M=36;
// Navigation arrow, the same shape as the dialog button.
const icon=(x,y)=>`q 0.07 0.36 0.62 rg ${x+5} ${y+11} m ${x+10} ${y} l ${x+5} ${y+3} l ${x} ${y} l h f Q\n`;

// Shared object assembly; page.o holds the drawing operators, page.links the URI annotations.
export function assemblePdf(pages,logo=null,linkLabel=''){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>'];
 const kids=[];let image='';
 if(logo){objects.push(`<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.bytes.length} >>\nstream\n${Array.from(logo.bytes,byte=>String.fromCharCode(byte)).join('')}\nendstream`);image=` /XObject << /Logo ${objects.length} 0 R >>`;}
 for(const page of pages){
  const annots=page.links.map(l=>{objects.push(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.join(' ')}] /Border [0 0 0] /Contents ${literal(linkLabel)} /A << /S /URI /URI (${l.url}) >> >>`);return objects.length+' 0 R';});
  objects.push(`<< /Length ${page.o.length} >>\nstream\n${page.o}endstream`);const content=objects.length;
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>${image} >> /Contents ${content} 0 R /Annots [${annots.join(' ')}] >>`);kids.push(objects.length+' 0 R');}
 objects[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
 let out='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';const offsets=[];
 objects.forEach((body,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${body}\nendobj\n`;});
 const xref=out.length;
 out+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
 return Uint8Array.from(out,ch=>ch.charCodeAt(0)&255);
}

export function buildPdf({location,entries,gaps=[],zone,period,filterNote='',created=Date.now(),en=false,language='',logo=null}){
 language=language&&pdfLanguage(language);
 const t=pick(en,language),day=v=>dateText(v,zone,en),time=v=>timeText(v,zone,en),num=v=>decimal(v,5,en),km=v=>kilometres(v,en);
 const NAVY='0.043 0.102 0.157',GOLD='0.89 0.76 0.47',INK='0.09 0.13 0.18',MUTED='0.40 0.46 0.53',PALE='0.945 0.957 0.969',LINE='0.84 0.87 0.90',WHITE='1 1 1';
 const pages=[];let ops,links,y;
 const text=(x,at,value,{size=9.5,bold=false,color=INK,serif=false}={})=>{ops+=`BT ${color} rg /${serif?'F3':bold?'F2':'F1'} ${size} Tf ${x} ${at} Td ${literal(value)} Tj ET\n`;};
 const box=(x,at,width,height,color)=>{ops+=`${color} rg ${x} ${at} ${width} ${height} re f\n`;};
 const short=(value,max)=>{const s=String(value);return s.length>max?s.slice(0,max-1)+'…':s;};
 const flush=()=>{pages.at(-1).o=ops;};
 // One line "Blitzjournal · name": long names get smaller type, then are cut (Times widths estimated).
 const title=(at,size,room)=>{const lead=t('Blitzjournal','Lightning journal')+' · ',ems=value=>Array.from(value,c=>/[A-ZÄÖÜMW@mw]/.test(c)?0.75:0.48).reduce((a,b)=>a+b,0);
  let name=String(location.name);const fitted=Math.max(size*0.6,Math.min(size,room/ems(lead+name)));
  while(name.length>1&&ems(lead+name+'…')*fitted>room&&ems(lead+name)*fitted>room)name=name.slice(0,-1);
  if(name!==String(location.name))name+='…';
  ops+=`BT ${WHITE} rg /F3 ${Math.round(fitted*10)/10} Tf ${M} ${at} Td ${literal(lead)} Tj ${GOLD} rg ${literal(name)} Tj ET\n`;};
 const newPage=()=>{ops='';links=[];pages.push({o:'',links});};
 const followPage=()=>{flush();newPage();box(0,H-42,W,42,NAVY);title(H-27,13,W-2*M);y=H-68;};
 const columns=[[M+10,t('Uhrzeit','Time')],[M+90,t('Entfernung','Distance')],[M+172,t('Richtung','Direction')],[M+244,t('Koordinaten','Coordinates')],[M+400,'Status'],[M+486,t('Karte','Map')]];
 const head=()=>{box(M,y-6,W-2*M,20,NAVY);for(const [x,label] of columns)text(x,y,label,{size:8.5,bold:true,color:WHITE});y-=22;};

 // Slim title band with a gold rule; the logo brings its own background in the same blue.
 newPage();box(0,H-78,W,78,NAVY);box(0,H-79.5,W,1.5,GOLD);
 title(H-46,22,logo?345:W-2*M);
 if(logo){const height=56,width=Math.round(height*logo.width/logo.height*100)/100;ops+=`q ${width} 0 0 ${height} ${W-M-width+6} ${H-67} cm /Logo Do Q\n`;}
 y=H-112;
 text(M,y,period,{size:15,serif:true});
 text(M,y-15,[filterNote,`${t('Zeiten in','Times in')} ${zone}`].filter(Boolean).join('  ·  '),{size:8,color:MUTED});
 y-=34;

 const counted=entries.filter(e=>!e.repeat),near=entries.length?Math.min(...entries.map(e=>e.distance_m)):null;
 const figures=[[String(counted.length),t('Blitze gezählt','Strikes counted')],[near==null?'–':km(near)+' km',t('Nächster Einschlag','Nearest strike')],[String(entries.length-counted.length),t('Wiederholungen','Repeats')],[String(gaps.length),t('Datenlücken','Data gaps')]];
 const rule=(x1,y1,x2,y2)=>{ops+=`0.6 w ${LINE} RG ${x1} ${y1} m ${x2} ${y2} l S\n`;};
 const step=(W-2*M)/4;rule(M,y,W-M,y);rule(M,y-46,W-M,y-46);
 figures.forEach(([value,label],i)=>{const x=M+i*step;if(i)rule(x,y-8,x,y-38);text(x+(i?14:0),y-24,value,{size:19,serif:true});text(x+(i?14:0),y-37,label,{size:7.5,color:MUTED});});
 y-=62;
 const sources=[...new Set(entries.map(e=>String(e.source_key)))].join(', ')||'–';
 text(M,y,[`${t('Standort','Place')} ${num(location.lat)} / ${num(location.lon)}`,`${t('Aufzeichnung','Recording')} ${km(location.record_radius_m)} km`,`${t('Alarm','Alarm')} ${km(location.alarm_radius_m)} km`,`${t('Quelle','Source')} ${short(sources,28)}`].join('   ·   '),{size:8,color:MUTED});
 y-=30;

 const perDay=new Map();for(const e of entries)perDay.set(day(moment(e)),(perDay.get(day(moment(e)))||0)+1);
 let current=null,row=0;
 const dayRow=(label,more)=>{text(M,y,label+(more?t('  (Fortsetzung)','  (continued)'):''),{size:11,bold:true});text(M+150,y,`${perDay.get(label)} ${t('Meldungen','reports')}`,{size:8.5,color:MUTED});y-=20;head();row=0;};
 for(const e of entries){
  const label=day(moment(e));
  if(label!==current){if(y<130)followPage();else if(current!==null)y-=10;current=label;dayRow(label,false);}
  else if(y<66){followPage();dayRow(label,true);}
  if(row++%2)box(M,y-6,W-2*M,19,PALE);
  const color=e.repeat?MUTED:INK;
  [time(moment(e)),km(e.distance_m)+' km',bearing(e,en),`${num(e.strike_lat)} / ${num(e.strike_lon)}`,statusText(e,en,language)]
   .forEach((value,i)=>text(columns[i][0],y,value,{color,bold:i===1&&e.distance_m===near}));
  ops+=icon(M+491,y-2);links.push({rect:[M+484,y-5,M+508,y+13],url:mapsUrl(e.strike_lat,e.strike_lon)});y-=19;
 }
 if(!entries.length){text(M,y,t('Keine Meldungen im gewählten Zeitraum.','No reports in the chosen period.'));y-=19;}

 if(y<96)followPage();else y-=18;
 text(M,y,t('Datenlücken (Quelle nicht beobachtet)','Data gaps (source not observed)'),{size:11,bold:true});y-=18;
 if(!gaps.length){text(M,y,t('Für diesen Zeitraum ist keine Datenlücke vermerkt.','No data gap is recorded for this period.'),{color:MUTED});}
 for(const g of gaps){if(y<60)followPage();text(M,y,`${day(g.started_at)} ${time(g.started_at)}  ${t('bis','to')}  ${g.ended_at==null?t('offen','open'):day(g.ended_at)+' '+time(g.ended_at)}`);text(M+300,y,gapText(g.cause,en,language),{size:8.5,color:MUTED});y-=16;}
 flush();

 pages.forEach((page,i)=>{ops='';
  ops+=`0.6 w ${LINE} RG ${M} 40 m ${W-M} 40 l S\n`;
  text(M,28,t('Pfeil antippen: Einschlag in Google Maps öffnen. Vollständigkeit der Blitzdaten ist nicht nachweisbar.','Tap an arrow to open the strike in Google Maps. Completeness of the data cannot be proven.'),{size:7.5,color:MUTED});
  text(M,17,`${t('Erstellt','Created')} ${day(created*1000)} ${time(created*1000)}`,{size:7.5,color:MUTED});
  text(W-M-52,17,`${t('Seite','Page')} ${i+1} ${t('von','of')} ${pages.length}`,{size:7.5,color:MUTED});
  page.o+=ops;});
 return assemblePdf(pages,logo,t('In Google Maps öffnen','Open in Google Maps'));
}

// The wordmark has white lettering, so it is drawn on the app's dark blue and embedded as JPEG.
export async function loadLogo(url=new URL('../../assets/gewitterradar-pro-wordmark-v1.png',import.meta.url).href){
 try{
  const image=new Image();image.src=url;await image.decode();
  const pad=24,canvas=document.createElement('canvas');canvas.width=760+2*pad;canvas.height=Math.round(760*image.naturalHeight/image.naturalWidth)+2*pad;
  const context=canvas.getContext('2d');context.fillStyle='#0b1a28';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,pad,pad,760,canvas.height-2*pad);
  const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',0.92));
  return {bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height};
 }catch{return null;}
}

export function download(name,parts,type){
 const url=URL.createObjectURL(new Blob(parts,{type})),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
// ASCII only: some browsers and phone apps drop a download name with other characters.
export const fileName=(location,period,extension)=>('Blitzjournal_'+location+'_'+period)
 .replace(/[äöüÄÖÜß]/g,c=>({'ä':'ae','ö':'oe','ü':'ue','Ä':'Ae','Ö':'Oe','Ü':'Ue','ß':'ss'})[c])
 .normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^A-Za-z0-9._-]+/g,'_').slice(0,90)+'.'+extension;
