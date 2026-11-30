import {MA_PREMIUM_FRAME_STYLES} from './premium-dialog.js?v=41442r1';
import {WORLD_PATHS} from './world-atlas.js?v=41441r1';
/** Local Natural Earth atlas, read-only location projection. No map-provider traffic. */
export const VIEWPORT_BOX=Object.freeze({width:1000,height:480});
const NS='http://www.w3.org/2000/svg';
const node=(tag,value='')=>{const el=document.createElement(tag);el.textContent=String(value);return el;};
const button=(text,fn)=>{const el=node('button',text);el.type='button';el.addEventListener('click',fn);return el;};
const svgNode=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
export function projectLocation({latitude,longitude},box=VIEWPORT_BOX){
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<-90||latitude>90||longitude<-180||longitude>180) return null;
  const x=(longitude+180)/360*box.width;
  const y=(90-latitude)/180*box.height;
  return {x,y};
}
export function locationOverlapGroups(places=[],epsilon=0.00001){
  const valid=places.filter(p=>projectLocation(p)!==null);
  const groups=[];
  for(const item of valid){
    const group=groups.find(g=>Math.abs(g[0].latitude-item.latitude)<=epsilon&&
      Math.abs(g[0].longitude-item.longitude)<=epsilon);
    if(group)group.push(item);else groups.push([item]);
  }
  return groups.filter(g=>g.length>1);
}
export function overviewInventory(places=[],query='',scope='active'){
  const q=String(query).trim().toLocaleLowerCase();
  return places.filter(p=>projectLocation(p)!==null&&
    (scope==='all'||scope==='archived'&&p.archived===true||scope==='active'&&p.archived!==true)&&
    String(p.name||p.summary||'').toLocaleLowerCase().includes(q));
}
const overviewViewCache=new WeakMap();
export function openLocationOverview(owner,{places=[],onDetails,onMap,onGeoPoint,verifyContext,bindKeys,getPlaces,onSelection,initialLocationId}={}){
  if(!owner?.shadow||typeof verifyContext!=='function')return null;
  owner.shadow.getElementById('gr-ma-location-overview')?.__dispose?.();
  const identity=String(owner._hass?.user?.id)+'|'+String(owner._settingsVault?.profile?.id),previousView=overviewViewCache.get(owner);
  const savedView=previousView?.identity===identity?previousView:null;
  const german=/Deutsch|Boarisch|Platt|Sächs|Schwäb/i.test(owner._languageValue?.()||'Deutsch');
  const t=german?{
    title:'Standort-Sichtfenster',subtitle:'Weltkarte · Natural Earth · offline verfügbar',
    back:'Zurück',active:'Aktiv',archived:'Archiviert',all:'Alle',filter:'Standort suchen',close:'Schließen',
    map:'Auf Hauptkarte',inspector:'Geo · Information',details:'Details',locations:'Standorte',
    doubles:'Mehrere Einträge an gleichen Koordinaten',empty:'Keine passenden Standorte',
    unselected:'Standort auswählen',origin:'Herkunft',coords:'Koordinaten',noMap:'Standortkarte nicht verfügbar',
    noGeo:'GeoPoint nicht verfügbar',readOnly:'Nur Übersicht – keine Standort- oder Tracker-Änderung'
  }:{
    title:'Location overview',subtitle:'World atlas · Natural Earth · offline available',
    back:'Back',active:'Active',archived:'Archived',all:'All',filter:'Search locations',close:'Close',
    map:'Show on main map',inspector:'Geo · Information',details:'Details',locations:'Locations',
    doubles:'Multiple records at the same coordinates',empty:'No matching locations',
    unselected:'Select a location',origin:'Origin',coords:'Coordinates',noMap:'Map unavailable',
    noGeo:'GeoPoint unavailable',readOnly:'Read-only overview – no location or tracker edits'
  };
  let clean=places.filter(p=>p&&typeof p.uid==='string'&&projectLocation(p)!==null);
  const root=node('div');root.id='gr-ma-location-overview';
  const style=node('style');style.textContent=`#gr-ma-location-overview{position:fixed;inset:0;z-index:2147483608;background:#02070be6;display:grid;place-items:center;padding:12px;box-sizing:border-box;backdrop-filter:blur(8px)}
#gr-ma-location-overview[hidden]{display:none}\n#gr-ma-location-overview .panel{width:min(1060px,100%);height:min(740px,80dvh);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;min-height:0;overflow:hidden;padding:15px;box-sizing:border-box;color:#f2e8d2;font:14px/1.5 system-ui;border:2px solid #cba35c;border-radius:22px;background:linear-gradient(155deg,#253645,#091722 72%);box-shadow:0 28px 80px #000b}
#gr-ma-location-overview header{flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid #b08a4d80;padding-bottom:10px}
#gr-ma-location-overview header strong{font:clamp(20px,3vw,27px) Georgia,serif;color:#f5dcad}
#gr-ma-location-overview header small{display:block;color:#a8becb}
#gr-ma-location-overview button,#gr-ma-location-overview select,#gr-ma-location-overview input{font:inherit;min-height:42px;border:1px solid #a48a56;border-radius:9px;background:#142b39;color:#f4e3bf;padding:8px;box-sizing:border-box}
#gr-ma-location-overview button{cursor:pointer}#gr-ma-location-overview button:disabled{opacity:.45}
#gr-ma-location-overview button:focus-visible,#gr-ma-location-overview input:focus-visible,#gr-ma-location-overview select:focus-visible{outline:2px solid #ffe4a0;outline-offset:2px}
#gr-ma-location-overview .close-premium{width:44px;min-width:44px;border:0!important;background:transparent!important;padding:0!important;display:grid;place-items:center}#gr-ma-location-overview .close-premium img{width:34px;height:34px;object-fit:contain;pointer-events:none}
\n\n#gr-ma-location-overview .ma-back{flex:0 0 auto;display:inline-flex!important;align-self:flex-start;width:max-content!important;max-width:100%;min-height:44px!important;border-radius:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:#eed08a!important}\n#gr-ma-location-overview .ma-back,#gr-ma-location-create .ma-back{appearance:none!important;background:transparent!important;border:0!important;box-shadow:none!important;display:inline-flex;align-items:center;gap:14px;padding:5px 13px;min-height:44px;color:#eed08a;font:700 14px system-ui;cursor:pointer;align-self:flex-start}\n#gr-ma-location-overview .ma-back span:first-child,#gr-ma-location-create .ma-back span:first-child{width:11px;height:11px;display:inline-block;border-left:3px solid #e6b961;border-bottom:3px solid #e6b961;transform:rotate(45deg);filter:drop-shadow(0 0 3px #d8a74a44)}\n#gr-ma-location-overview .ma-back:focus-visible,#gr-ma-location-create .ma-back:focus-visible{outline:2px solid #ffe4a0;outline-offset:2px}\n#gr-ma-location-overview .toolbar{display:flex;flex-wrap:wrap;gap:8px;padding:12px 0;align-items:center;flex:0 0 auto}
#gr-ma-location-overview .toolbar input{flex:1;min-width:135px}#gr-ma-location-overview .main{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(260px,1fr);gap:12px;flex:1 1 auto;min-height:0}
#gr-ma-location-overview .plot{position:relative;min-height:200px;background:radial-gradient(ellipse at 50% 40%,#1d3b4c,#071721 80%);border:1px solid #9a794d;border-radius:14px;overflow:hidden}
#gr-ma-location-overview svg{width:100%;height:100%;display:block}
#gr-ma-location-overview .plot circle{cursor:pointer;stroke:#0b141f;stroke-width:2}
#gr-ma-location-overview .plot circle[data-selected=true]{stroke:#f9f0c2;stroke-width:4;filter:drop-shadow(0 0 6px #f4c578)}
#gr-ma-location-overview .sidebar{display:flex;flex-direction:column;min-height:0;gap:8px}
#gr-ma-location-overview .results{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;contain:paint;border:1px solid #886d43;border-radius:12px;padding:6px;scrollbar-width:thin}
#gr-ma-location-overview .results button{display:block;width:100%;text-align:left;margin:3px 0;padding:9px}
#gr-ma-location-overview .results button[aria-pressed=true]{border-color:#f5d991;background:#35463f}
#gr-ma-location-overview .details{flex:0 0 auto;border:1px solid #997749;border-radius:12px;padding:12px;background:#122737}
#gr-ma-location-overview .details strong{display:block;color:#ffe4a6;font:19px Georgia,serif}
#gr-ma-location-overview .actions{display:flex;gap:7px;flex-wrap:wrap}
#gr-ma-location-overview .foot{font-size:12px;color:#b9c9d4;flex:0 0 auto;margin:10px 0 0}
@media(max-width:700px){#gr-ma-location-overview .panel{height:min(740px,90dvh)}#gr-ma-location-overview .main{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(180px,1fr) minmax(175px,1fr)}#gr-ma-location-overview .sidebar{min-height:0}#gr-ma-location-overview .results{min-height:58px}#gr-ma-location-overview .sidebar{overflow:hidden}#gr-ma-location-overview .details{padding:7px;min-height:0;overflow:auto;flex:0 1 auto}#gr-ma-location-overview .details strong{font-size:17px}#gr-ma-location-overview .details p{margin:4px 0;font-size:12px;line-height:1.4}#gr-ma-location-overview .actions{gap:5px;flex-wrap:nowrap}#gr-ma-location-overview .actions button{flex:1;min-width:0;font-size:12px;padding:6px}#gr-ma-location-overview .foot{font-size:10px;line-height:1.35;margin-top:6px}}

/* GR-038 CLOSE START */
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close),:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):is(:hover,:active,:focus,:focus-visible,:disabled,[data-ma-tapped],[data-gr-pressed]){border:0!important;outline:0!important;outline-offset:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;appearance:none!important;-webkit-appearance:none!important;-webkit-tap-highlight-color:transparent!important}
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close)>:is(img,span,svg){border:0!important;outline:0!important;box-shadow:none!important}
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):focus-visible{filter:brightness(1.4) saturate(.8)!important}
:is(button.settings-close-premium,button.gr-premium-action[data-premium-action="close"],button.gr-ma-topic-close,button.close-premium):hover{filter:brightness(1.15)}
/* GR-038 CLOSE END */
`;
  style.textContent+=`@media(max-height:500px){#gr-ma-location-overview .panel{padding:8px;height:calc(100dvh - 16px);max-height:calc(100dvh - 16px)}#gr-ma-location-overview header small{display:none}#gr-ma-location-overview header strong{font-size:18px}#gr-ma-location-overview .ma-back{min-height:30px;padding:3px}#gr-ma-location-overview .toolbar{flex-wrap:nowrap;overflow:auto;padding:5px 0;flex-shrink:0}#gr-ma-location-overview .toolbar>*{flex:0 0 auto;white-space:nowrap}#gr-ma-location-overview .toolbar input{width:135px;min-width:110px}#gr-ma-location-overview .plot{min-height:0}#gr-ma-location-overview .main{grid-template-columns:minmax(0,1fr) 230px;grid-template-rows:minmax(0,1fr)}#gr-ma-location-overview .details{padding:6px;font-size:11px}#gr-ma-location-overview .details p{margin:3px 0}#gr-ma-location-overview .details strong{font-size:15px}#gr-ma-location-overview .actions{flex-wrap:nowrap;overflow:auto}#gr-ma-location-overview .actions button{white-space:nowrap}#gr-ma-location-overview .foot{font-size:10px;white-space:nowrap;overflow:hidden;margin:3px 0}}` ;
  style.textContent+=MA_PREMIUM_FRAME_STYLES;
  const panel=node('section');panel.className='panel gr-ma-premium-frame';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',t.title);
  const returnFocus=owner.shadow.activeElement||document.activeElement;
  const close=()=>{overviewViewCache.set(owner,{identity,filter:filter.value,scope:scope.value,camera:{...camera},current,scroll:results.scrollTop});root.remove();if(returnFocus?.isConnected)returnFocus.focus?.({preventScroll:true});};
  const header=node('header'),heading=node('div'),exit=button('',close);
  exit.setAttribute('aria-label',t.close);exit.className='close-premium';
  const closeIcon=node('img');closeIcon.src=new URL('../../assets/gewitterradar-close-round-gold-hires.png',import.meta.url).href;
  closeIcon.alt='';closeIcon.draggable=false;exit.append(closeIcon);
  heading.append(node('strong',t.title),node('small',t.subtitle));header.append(heading,exit);
  const back=button('',close);back.className='ma-back';back.setAttribute('aria-label',t.back);
  const chevron=node('span');chevron.setAttribute('aria-hidden','true');back.append(chevron,node('span',t.back));
  const toolbar=node('div');toolbar.className='toolbar';
  const filter=node('input');filter.type='search';filter.placeholder=t.filter;filter.setAttribute('aria-label',t.filter);
  const scope=node('select');scope.setAttribute('aria-label',t.locations);
  for(const [key,title] of [['active',t.active],['archived',t.archived],['all',t.all]]){const option=node('option',title);option.value=key;scope.append(option);}
  filter.value=savedView?.filter||'';scope.value=savedView?.scope||'active';toolbar.append(filter,scope);
  const main=node('div');main.className='main';
  const plot=node('div');plot.className='plot';const svg=svgNode('svg',{viewBox:'0 0 1000 480',role:'img','aria-label':t.title});
  const grid=svgNode('g',{'aria-hidden':'true'}),markers=svgNode('g');
  for(let lon=-150;lon<=150;lon+=30){const x=(lon+180)/360*1000;grid.append(svgNode('line',{x1:x,y1:0,x2:x,y2:480,stroke:'#71899b','stroke-opacity':0.18,'stroke-width':.5,'vector-effect':'non-scaling-stroke'}));}
  for(let lat=-60;lat<=60;lat+=30){const y=projectLocation({latitude:lat,longitude:0}).y;grid.append(svgNode('line',{x1:0,y1:y,x2:1000,y2:y,stroke:'#71899b','stroke-opacity':0.18,'stroke-width':.5,'vector-effect':'non-scaling-stroke'}));}
  const land=svgNode('g',{'aria-hidden':'true',class:'ma-atlas-land'});
  for(const offset of [-1000,0,1000]){const group=svgNode('g',{transform:'translate('+offset+',0)'});for(const path of WORLD_PATHS)group.append(svgNode('path',{d:path,fill:'#203e4b',stroke:'#6b8c97','stroke-width':.55,'vector-effect':'non-scaling-stroke'}));land.append(group);}
  svg.append(land,grid,markers);plot.append(svg);
  const attribution=node('a','Made with Natural Earth · Public Domain');attribution.href='https://www.naturalearthdata.com/';attribution.target='_blank';attribution.rel='noopener';attribution.style.cssText='position:absolute;bottom:5px;left:8px;font:10px system-ui;color:#b6cbd5;background:#081722cc;padding:3px;border-radius:4px';plot.append(attribution);
  svg.tabIndex=0;svg.setAttribute('aria-label','Weltkarte – Pfeiltasten verschieben, + und − zoomen');svg.style.touchAction='none';
  let camera=savedView?.camera?{...savedView.camera}:{x:0,y:0,width:1000,height:480},drag=null,dragged=false;
  const applyCamera=()=>{camera.width=Math.min(1000,Math.max(60,camera.width));camera.height=camera.width*.48;camera.x=((camera.x%1000)+1000)%1000;camera.y=Math.max(0,Math.min(480-camera.height,camera.y));svg.setAttribute('viewBox',[camera.x,camera.y,camera.width,camera.height].join(' '));for(const marker of markers.children)marker.setAttribute('r',(marker.dataset.selected==='true'?9:5)*camera.width/1000);};
  const point=event=>{const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());};
  const zoom=(factor,anchor={x:camera.x+camera.width/2,y:camera.y+camera.height/2})=>{const next=Math.max(60,Math.min(1000,camera.width*factor)),ratio=next/camera.width;camera.x=anchor.x-(anchor.x-camera.x)*ratio;camera.y=anchor.y-(anchor.y-camera.y)*ratio;camera.width=next;applyCamera();};
  const fit=()=>{const positions=overviewInventory(clean,filter.value,scope.value).map(projectLocationSafe);if(!positions.length){camera={x:0,y:0,width:1000,height:480};applyCamera();return;}
    const xs=positions.map(p=>p.x).sort((a,b)=>a-b);let gap=-1,start=0;for(let i=0;i<xs.length;i++){const next=i===xs.length-1?xs[0]+1000:xs[i+1];if(next-xs[i]>gap){gap=next-xs[i];start=next%1000;}}
    const mapped=positions.map(p=>({...p,x:p.x<start?p.x+1000:p.x})),minY=Math.min(...mapped.map(p=>p.y)),maxY=Math.max(...mapped.map(p=>p.y)),width=Math.max(90,(1000-gap)*1.18,(maxY-minY)*2.4);camera={x:start-(width-(1000-gap))/2,y:(minY+maxY)/2-width*.24,width,height:width*.48};applyCamera();};
  function projectLocationSafe(place){return projectLocation(place);}
  toolbar.append(button('＋',()=>zoom(.7)),button('−',()=>zoom(1.4)),button('Auf Standorte einpassen',fit),button('Welt',()=>{camera={x:0,y:0,width:1000,height:480};applyCamera();}));
  svg.addEventListener('wheel',event=>{event.preventDefault();zoom(event.deltaY<0?.8:1.25,point(event));},{passive:false});
  svg.addEventListener('pointerdown',event=>{if(event.button!==0)return;drag={point:point(event),x:camera.x,y:camera.y,clientX:event.clientX,clientY:event.clientY,id:event.target.getAttribute('data-location-id')};dragged=false;svg.setPointerCapture(event.pointerId);});
  svg.addEventListener('pointermove',event=>{if(!drag)return;const now=point(event);if(Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)>4)dragged=true;camera.x=drag.x+drag.point.x-now.x;camera.y=drag.y+drag.point.y-now.y;applyCamera();drag.point=point(event);drag.x=camera.x;drag.y=camera.y;});
  svg.addEventListener('pointerup',()=>{const id=drag?.id;if(id&&!dragged){current=id;onSelection?.(clean.find(p=>p.uid===id));render();}drag=null;});svg.addEventListener('pointercancel',()=>{drag=null;});
  svg.addEventListener('keydown',event=>{const step=camera.width*.1;if(event.key==='+'||event.key==='=')zoom(.7);else if(event.key==='-')zoom(1.4);else if(event.key.startsWith('Arrow')){camera.x+=event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0;camera.y+=event.key==='ArrowDown'?step*.48:event.key==='ArrowUp'?-step*.48:0;applyCamera();}else return;event.preventDefault();event.stopPropagation();});
  const sidebar=node('div');sidebar.className='sidebar';
  const results=node('div');results.className='results';results.setAttribute('role','region');results.setAttribute('aria-label',t.locations);
  const detail=node('div');detail.className='details';sidebar.append(results,detail);main.append(plot,sidebar);
  const footer=node('p',t.readOnly);footer.className='foot';
  panel.append(header,back,toolbar,main,footer);root.append(style,panel);
  const host=owner.shadow.getElementById('map-fullscreen-dialog');
  (host?.open?host:owner.shadow).append(root);
  let current=initialLocationId||savedView?.current||clean[0]?.uid||null;
  const render=()=>{
    if(!root.isConnected)return;
    const visible=overviewInventory(clean,filter.value,scope.value);
    if(!visible.some(p=>p.uid===current))current=visible[0]?.uid||null;
    const duplicates=locationOverlapGroups(visible);
    markers.replaceChildren();results.replaceChildren();detail.replaceChildren();
    for(let i=0;i<visible.length;i++){
      const p=visible[i],coord=projectLocation(p),coLocated=duplicates.some(group=>group.includes(p));
      for(const offset of [-1000,0,1000]){const circle=svgNode('circle',{cx:coord.x+offset,cy:coord.y,r:p.uid===current?9:coLocated?7:5,
        fill:p.archived?'#a7acb4':'#e9b65a','vector-effect':'non-scaling-stroke','data-selected':String(p.uid===current),'data-location-id':p.uid});
      const tip=svgNode('title');tip.textContent=String(p.name||p.summary||'')+' · '+p.latitude.toFixed(5)+', '+p.longitude.toFixed(5);
      circle.append(tip);markers.append(circle);}
      const label=button(String(p.name||p.summary||'')+' · '+(p.archived?t.archived:t.active),()=>{current=p.uid;onSelection?.(p);render();});
      label.setAttribute('aria-pressed',String(p.uid===current));results.append(label);
    }
    const selected=visible.find(p=>p.uid===current);
    if(!selected){detail.append(node('p',t.empty));return;}
    detail.append(node('strong',selected.name||selected.summary||t.unselected),
      node('p',t.coords+': '+selected.latitude.toFixed(6)+', '+selected.longitude.toFixed(6)),
      node('p',selected.archived?t.archived:t.active));
    if(duplicates.some(group=>group.includes(selected)))detail.append(node('p',t.doubles));
    const actions=node('div');actions.className='actions';
    if(typeof onDetails==='function')actions.append(button(t.details,()=>{
      if(!verifyContext())return;
      close();onDetails(selected);
    }));
    if(typeof onMap==='function')actions.append(button(t.map,()=>{if(!verifyContext())return;close();onMap(selected);}));
    if(typeof onGeoPoint==='function')actions.append(button(t.inspector,async()=>{if(!verifyContext())return;try{close();await onGeoPoint(selected);}catch{footer.textContent=t.noGeo;}}));
    detail.append(actions);
    applyCamera();footer.textContent=visible.length+' '+t.locations+' · '+duplicates.length+' '+t.doubles+' · '+t.readOnly;
  };

  filter.addEventListener('input',render);scope.addEventListener('change',render);
  root.addEventListener('click',e=>{if(e.target===root)close();});
  if(bindKeys)bindKeys(root,close);
  else root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
  root.__dispose=close;render();results.scrollTop=savedView?.scroll||0;exit.focus({preventScroll:true});return root;
}
