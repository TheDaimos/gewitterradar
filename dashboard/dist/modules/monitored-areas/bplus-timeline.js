import {element as el} from './premium-dialog.js?v=41489r1';

export function timelinePeriods(periods=[]){return periods.filter(p=>Number.isFinite(p?.start)&&Number.isFinite(p.end)&&p.end>p.start&&Number.isSafeInteger(p.counted)&&p.counted>=0).map(p=>({...p})).sort((a,b)=>a.start-b.start);}
export const chartSelection=(rows,micros)=>rows.find(p=>p.start<=micros&&micros<p.end)||null;
export function timelineSegments(rows){
 const segments=[];let current=[];
 for(const row of rows){if(row.coverage!=='no_gap_recorded'){if(current.length)segments.push(current);current=[];continue;}if(current.length&&current.at(-1).end!==row.start){segments.push(current);current=[];}current.push(row);}
 if(current.length)segments.push(current);return segments;
}
export function timelineTick(micros,span,timeZone='UTC',locale='de-DE'){
 const date=new Date(micros/1000),days=span/864e8;
 if(days<=2)return new Intl.DateTimeFormat(locale,{timeZone,hour:'2-digit',minute:'2-digit'}).format(date);
 if(days<=21)return new Intl.DateTimeFormat(locale,{timeZone,day:'2-digit',month:'2-digit'}).format(date);
 if(days<=100){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(date).map(p=>[p.type,p.value])),day=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));day.setUTCDate(day.getUTCDate()+4-(day.getUTCDay()||7));const first=new Date(Date.UTC(day.getUTCFullYear(),0,1));return (locale.startsWith('de')?'KW ':'W ')+Math.ceil((((day-first)/864e5)+1)/7);}
 return new Intl.DateTimeFormat(locale,{timeZone,...(days<=730?{month:'short',year:'2-digit'}:{year:'numeric'})}).format(date);
}
let serial=0;
const SVG='http://www.w3.org/2000/svg',svg=(name,attrs={})=>{const n=document.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
const STYLE=`
.gr-ma-timeline{margin:12px 0;padding:12px;border:1px solid #8a765080;border-radius:12px;background:linear-gradient(150deg,#1d3441,#0b1c28);min-width:0}
.gr-ma-timeline figcaption{font:650 13px/1.5 system-ui;color:#e4cfa3;margin-bottom:6px;overflow-wrap:anywhere}
.gr-ma-timeline svg{display:block;width:100%;height:210px;touch-action:pan-y;overflow:visible}
.gr-ma-timeline svg:focus-visible{outline:2px solid #b7d9f3;outline-offset:3px;border-radius:5px}
.gr-ma-timeline .gr-ma-time-axis{display:flex;justify-content:space-between;padding:0 3.125% 0 6.875%;gap:3px;font:11px/1.5 system-ui;color:#b9c9d4;font-variant-numeric:tabular-nums}
.gr-ma-timeline .gr-ma-time-axis span{min-width:0;white-space:nowrap}
.gr-ma-timeline output{display:block;min-height:3em;font:12px/1.6 system-ui;color:#e5d7b6;margin-top:8px;white-space:pre-line;overflow-wrap:anywhere}
.gr-ma-timeline .gr-ma-timeline-note{font:11px/1.5 system-ui;color:#a8becb;margin:5px 0}
@media(max-width:600px){.gr-ma-timeline{padding:9px;margin-inline:0}.gr-ma-timeline svg{height:185px}.gr-ma-timeline .gr-ma-time-axis{font-size:10px}}
@media(forced-colors:active){.gr-ma-timeline svg path{stroke:CanvasText}.gr-ma-timeline svg circle{fill:CanvasText}}
`;
/** SVG presentation of existing server buckets; no interpolated counts or new chart engine. */
export function renderTimeline(location,{timeZone='UTC',granularity,en=false,say=(de,english)=>en?english:de}={}){
 const rows=timelinePeriods(location.periods),figure=el('figure');figure.className='gr-ma-timeline';
 const style=el('style');style.textContent=STYLE;figure.append(style,el('figcaption',say('Verlauf · gezählte Blitze','Timeline · counted strikes')+' · '+location.name));
 if(!rows.length){figure.append(el('p',say('Keine Zeiträume mit bestätigten Zählwerten vorhanden.','No periods with confirmed counts available.')));return figure;}
 const uid='gr-ma-time-'+(++serial),start=rows[0].start,end=Math.max(...rows.map(p=>p.end)),span=end-start,max=Math.max(1,...rows.map(p=>p.counted)),left=44,width=576,top=20,height=142;
 const x=time=>left+(time-start)/span*width,y=count=>top+height-count/max*height;
 const graph=svg('svg',{viewBox:'0 0 640 190',preserveAspectRatio:'none',tabindex:0,role:'slider','aria-label':say('Zeitraum auswählen','Select period'),'aria-orientation':'horizontal','aria-valuemin':1,'aria-valuemax':rows.length,'aria-valuenow':1,'aria-describedby':uid,'aria-keyshortcuts':'ArrowLeft ArrowRight Home End'});
 const defs=svg('defs'),gradient=svg('linearGradient',{id:uid+'-gold',x1:0,y1:0,x2:0,y2:1});gradient.append(svg('stop',{offset:'0%', 'stop-color':'#fff1c1'}),svg('stop',{offset:'45%','stop-color':'#a47b3d'}),svg('stop',{offset:'100%','stop-color':'#e5bf74'}));
 const pattern=svg('pattern',{id:uid+'-gap',width:8,height:8,patternUnits:'userSpaceOnUse',patternTransform:'rotate(35)'});pattern.append(svg('rect',{width:3,height:8,fill:'#c6a665',opacity:.25}));defs.append(gradient,pattern);graph.append(defs);
 for(const fraction of [0,.5,1])graph.append(svg('line',{x1:left,x2:left+width,y1:top+height*fraction,y2:top+height*fraction,stroke:'#8a9ba8',opacity:.2,'stroke-width':1}));
 let previousEnd=start;
 for(const row of rows){
  if(row.start>previousEnd)graph.append(svg('rect',{x:x(previousEnd),y:top,width:x(row.start)-x(previousEnd),height,fill:'url(#'+uid+'-gap)', 'data-kind':'missing'}));
  if(row.coverage!=='no_gap_recorded')graph.append(svg('rect',{x:x(row.start),y:top,width:Math.max(1,x(row.end)-x(row.start)),height,fill:'url(#'+uid+'-gap)','data-kind':row.coverage==='gap'?'gap':'partial'}));previousEnd=Math.max(previousEnd,row.end);
 }
 for(const segment of timelineSegments(rows))if(segment.length>1)graph.append(svg('path',{d:segment.map((p,i)=>(i?'L':'M')+x((p.start+p.end)/2)+','+y(p.counted)).join(' '),fill:'none',stroke:'url(#'+uid+'-gold)','stroke-width':3,'vector-effect':'non-scaling-stroke'}));
 rows.forEach((row,index)=>{if(row.coverage==='gap'&&row.counted===0)return;const dot=svg('circle',{cx:x((row.start+row.end)/2),cy:y(row.counted),r:4,fill:row.coverage==='no_gap_recorded'?'#f0d194':'#d99d57',stroke:'#182c37','stroke-width':2,'data-period':index});const title=svg('title');title.textContent=row.key+' · '+row.counted;dot.append(title);graph.append(dot);});
 const marker=svg('line',{x1:left,x2:left,y1:top,y2:top+height,stroke:'#dce3e4','stroke-width':1,opacity:.8});graph.append(marker);
 const axis=el('div');axis.className='gr-ma-time-axis';for(let i=0;i<5;i++)axis.append(el('span',timelineTick(start+span*i/4,span,timeZone,en?'en-GB':'de-DE')));
 const output=el('output');output.id=uid;output.setAttribute('aria-live','off');
 const note=el('p',say('Zeitzone: ','Time zone: ')+timeZone+' · '+say('Schraffiert: Datenlücke, Teilzeitraum oder fehlende Daten. Nicht als null Blitze interpretieren.','Hatched: gap, partial period or missing data. Do not interpret as zero strikes.'));note.className='gr-ma-timeline-note';
 const resolution=el('details');resolution.append(el('summary',say('Auflösung und Datenqualität','Resolution and data quality')),el('p',say('Quelle: gespeicherte GR-Auswertung. Angezeigt werden gelieferte Perioden; außerhalb davon liegt keine Messung vor. Eine Stundenachse erzeugt keine stündlichen Messwerte. Einzelquellen je Zeitraum und vollständige Abdeckung sind nicht nachgewiesen.','Source: stored GR analysis. Shows returned periods; outside these there is no measurement. An hourly axis does not create hourly measurements. Per-period source details and complete coverage are not proven.')));resolution.className='gr-ma-timeline-note';
 const granularityLabel={day:say('Tag','Day'),week:say('Woche','Week'),month:say('Monat','Month'),year:say('Jahr','Year')}[granularity]||say('Serverzeiträume','Server periods');
 figure.append(el('small',say('Skala bis ','Scale up to ')+max+' · '+say('Einteilung: ','Group: ')+granularityLabel),graph,axis,output,note,resolution);
 const when=micros=>new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone,dateStyle:'medium',timeStyle:'short'}).format(new Date(micros/1000));
 let index=0;
 function show(row,micros,announce=false){
  const text=row?when(row.start)+' – '+when(row.end)+say(' (Ende exklusiv)',' (exclusive end)')+'\n'+row.counted+' '+say('erfasst','recorded')+' · '+({gap:say('Datenlücke – tatsächliche Anzahl unbekannt','Data gap – actual count unknown'),partial:say('Teilweise erfasst','Partly recorded'),no_gap_recorded:say('Keine Lücke vermerkt; Vollständigkeit nicht belegt','No gap recorded; completeness not proven')}[row.coverage]||say('Erfassung unbekannt','Coverage unknown')):when(micros)+' · '+say('Keine Periodendaten. Keine Nullmessung.','No period data. Not a zero measurement.');
  output.setAttribute('aria-live',announce?'polite':'off');if(output.textContent!==text)output.textContent=text;
  graph.setAttribute('aria-valuetext',text);if(row){index=rows.indexOf(row);graph.setAttribute('aria-valuenow',String(index+1));}const at=x(micros);marker.setAttribute('x1',at);marker.setAttribute('x2',at);
 }
 function pointer(event){const box=graph.getBoundingClientRect(),at=Math.max(0,Math.min(1,((event.clientX-box.left)/box.width*640-left)/width)),micros=Math.min(end-1,start+span*at);show(chartSelection(rows,micros),micros,event.type==='pointerdown');}
 graph.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')pointer(event);});graph.addEventListener('pointerdown',pointer);
 graph.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;event.preventDefault();index=event.key==='Home'?0:event.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,index+(['ArrowLeft','ArrowDown'].includes(event.key)?-1:1)));const row=rows[index];show(row,(row.start+row.end)/2,true);});
 show(rows[0],(rows[0].start+rows[0].end)/2);return figure;
}
