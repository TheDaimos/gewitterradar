import {translate,localize} from './i18n.js?v=41483r1';
import {MA_PREMIUM_FRAME_STYLES,MA_METAL_CONTROLS_STYLES,MA_PROFILE_CHEVRON_STYLES,observePremiumChevrons,mountLocationLayer} from './premium-dialog.js?v=41483r1';
import {WORLD_PATHS} from './world-atlas.js?v=41441r1';
import {bindMobileViewport} from './mobile-workspace.js?v=41445r1';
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
export function overviewInventory(places=[],query='',scope='active',monitored){
  const q=String(query).trim().toLocaleLowerCase();
  return places.filter(p=>projectLocation(p)!==null&&
    (scope==='all'||scope==='archived'&&p.archived===true||scope==='active'&&p.archived!==true||
      scope==='monitored'&&monitored?.(p)===true)&&
    String(p.name||p.summary||'').toLocaleLowerCase().includes(q));
}
const overviewViewCache=new WeakMap();
export function openLocationOverview(owner,{places=[],onDetails,onMap,onGeoPoint,verifyContext,bindKeys,getPlaces,onSelection,initialLocationId,monitoring}={}){
  if(!owner?.shadow||typeof verifyContext!=='function')return null;
  owner.shadow.getElementById('gr-ma-location-overview')?.__dispose?.();
  const identity=String(owner._hass?.user?.id)+'|'+String(owner._settingsVault?.profile?.id),previousView=overviewViewCache.get(owner);
  const savedView=previousView?.identity===identity?previousView:null;
  const language=owner._languageValue?.()||'Deutsch',say=(de,en)=>translate(language,de,en);
  const t=localize(language,{
    title:'Standort-Sichtfenster',subtitle:'Weltkarte · Natural Earth · offline verfügbar',
    back:'Zurück',active:'Aktiv',archived:'Archiviert',all:'Alle',filter:'Standort suchen',close:'Schließen',
    map:'Auf Hauptkarte',inspector:'Geo · Information',details:'Details',locations:'Standorte',
    doubles:'Mehrere Einträge an gleichen Koordinaten',empty:'Keine passenden Standorte',
    unselected:'Standort auswählen',origin:'Herkunft',coords:'Koordinaten',noMap:'Standortkarte nicht verfügbar',
    noGeo:'GeoPoint nicht verfügbar',readOnly:'Nur Übersicht – keine Standort- oder Tracker-Änderung'
  },{
    title:'Location overview',subtitle:'World atlas · Natural Earth · offline available',
    back:'Back',active:'Active',archived:'Archived',all:'All',filter:'Search locations',close:'Close',
    map:'Show on main map',inspector:'Geo · Information',details:'Details',locations:'Locations',
    doubles:'Multiple records at the same coordinates',empty:'No matching locations',
    unselected:'Select a location',origin:'Origin',coords:'Coordinates',noMap:'Map unavailable',
    noGeo:'GeoPoint unavailable',readOnly:'Read-only overview – no location or tracker edits'
  });
  const seenIds=new Set();let clean=places.filter(p=>p&&typeof p.uid==='string'&&!seenIds.has(p.uid)&&projectLocation(p)!==null&&seenIds.add(p.uid));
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
  style.textContent+=`
 #gr-ma-location-overview .ma-atlas-hit{pointer-events:all;cursor:pointer;stroke:none!important}#gr-ma-location-overview .ma-atlas-hit:focus-visible{stroke:#fff1b1!important;stroke-width:2!important;outline:none}#gr-ma-location-overview .ma-atlas-group{position:absolute;top:8px;right:8px;z-index:3;max-height:65%;overflow:auto;width:min(310px,calc(100% - 16px));box-sizing:border-box;padding:9px;border:1px solid #cba35c;border-radius:12px;background:#0b1c28;box-shadow:0 6px 20px #000b}#gr-ma-location-overview .ma-atlas-group[hidden]{display:none}#gr-ma-location-overview .ma-atlas-group button{display:block;width:100%;margin-top:5px;text-align:left;font-size:12px;overflow-wrap:anywhere}#gr-ma-location-overview .ma-atlas-views,#gr-ma-location-overview .ma-atlas-detail-toggle{display:none}
 @media(max-width:600px){#gr-ma-location-overview{padding:max(6px,env(safe-area-inset-top)) 6px max(6px,env(safe-area-inset-bottom))}#gr-ma-location-overview .panel{height:100%;max-height:100%;padding:8px}#gr-ma-location-overview header strong{font:750 18px system-ui}#gr-ma-location-overview header small{display:none}#gr-ma-location-overview .ma-back{min-height:32px!important;padding:2px 7px}#gr-ma-location-overview .toolbar{padding:4px 0;gap:4px}#gr-ma-location-overview .toolbar input{flex:1;min-width:100px;width:0}#gr-ma-location-overview .toolbar button{min-height:34px;padding:4px;font-size:11px}#gr-ma-location-overview .toolbar select{font-size:12px;width:85px}#gr-ma-location-overview .ma-atlas-views{display:flex;gap:4px;padding:4px 0;flex:none}#gr-ma-location-overview .ma-atlas-views button{flex:1;min-height:34px;padding:4px}#gr-ma-location-overview .ma-atlas-views button[aria-pressed=true]{border-color:#59b7f4;background:#153b58}#gr-ma-location-overview .main{display:flex;flex-direction:column;min-height:0}#gr-ma-location-overview .plot{flex:1;min-height:0}#gr-ma-location-overview .sidebar{flex:1;min-height:0}#gr-ma-location-overview[data-view=map] .sidebar,#gr-ma-location-overview[data-view=list] .plot{display:none}#gr-ma-location-overview .details{position:absolute;bottom:26px;left:6px;right:6px;max-height:45%;overflow:auto;padding:6px;background:#0b1c28ee;z-index:2}#gr-ma-location-overview .details>strong{display:none}#gr-ma-location-overview .ma-atlas-detail-toggle{display:block;width:100%;text-align:left;overflow-wrap:anywhere;min-height:36px;font-size:13px;font-weight:700}#gr-ma-location-overview .details:not([data-expanded=true])>p{display:none}#gr-ma-location-overview .details p{font-size:11px}#gr-ma-location-overview .actions{margin-top:4px}#gr-ma-location-overview .actions button{min-height:34px;font-size:11px}#gr-ma-location-overview .foot{max-height:26px;overflow:auto;font-size:9px}#gr-ma-location-overview .results{contain:content}}
 `;
  const panel=node('section');panel.className='panel gr-ma-premium-frame';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',t.title);
  style.textContent+=MA_METAL_CONTROLS_STYLES+MA_PROFILE_CHEVRON_STYLES+`
 #gr-ma-location-overview .ma-atlas-filter-row,#gr-ma-location-overview .ma-atlas-map-row{display:flex;align-items:center;gap:6px;min-width:0}#gr-ma-location-overview .ma-atlas-filter-row{flex:1}#gr-ma-location-overview .ma-atlas-filter-row input{min-width:140px;width:0}
 #gr-ma-location-overview .gr-ma-select-shell{flex:none}#gr-ma-location-overview .gr-ma-select-shell>.release-history-future-chevron{display:block;width:10px;height:10px;border-right:2px solid #f1ca74;border-bottom:2px solid #f1ca74;transform:rotate(45deg);top:calc(50% - 7px);right:13px;filter:drop-shadow(0 1px 1px #4c301c)}
 #gr-ma-location-overview .ma-atlas-group{display:flex;flex-direction:column;overflow:hidden;padding:7px;gap:5px;max-height:70%}#gr-ma-location-overview .ma-atlas-group>strong,#gr-ma-location-overview .ma-atlas-group>button{flex:none}#gr-ma-location-overview .ma-atlas-group-list{overflow:auto;min-height:0;overscroll-behavior:contain;scrollbar-width:thin}#gr-ma-location-overview .ma-atlas-group-list button{min-height:40px;padding:6px 8px;line-height:1.35;margin-top:3px;border-color:#587181;background:linear-gradient(#1b3546,#102433)}
 @media(max-width:600px){
 #gr-ma-location-overview .toolbar{display:grid!important;grid-template-columns:minmax(0,1fr);gap:5px;padding:5px 0!important;overflow:visible}
 #gr-ma-location-overview .ma-atlas-filter-row{display:grid;grid-template-columns:minmax(0,1fr) 94px;gap:5px;width:100%}#gr-ma-location-overview .ma-atlas-filter-row input{width:100%!important;min-width:0!important;font-size:12px;min-height:40px}#gr-ma-location-overview .ma-atlas-filter-row select{width:94px;min-height:40px;padding-left:9px}
 #gr-ma-location-overview .ma-atlas-map-row{display:grid;grid-template-columns:40px 40px minmax(0,1fr) 60px;gap:5px;width:100%}#gr-ma-location-overview .ma-atlas-map-row button{min-height:40px!important;min-width:0;padding:5px;font-size:12px;white-space:nowrap}#gr-ma-location-overview .ma-atlas-map-row button:nth-child(-n+2){font-size:19px}
 #gr-ma-location-overview .ma-atlas-group{max-height:70%;font-size:12px}#gr-ma-location-overview .ma-atlas-group>button{min-height:36px;margin-top:0;padding:5px 8px}
 }
`;
  const returnFocus=owner.shadow.activeElement||document.activeElement;
  const lifetime=new AbortController();let disposed=false;const close=()=>{if(disposed)return;disposed=true;releaseLayer?.();lifetime.abort();disposeChevrons();resizeObserver?.disconnect();mobileMedia.removeEventListener('change',moveDetail);pointers.clear();overviewViewCache.set(owner,{identity,filter:filter.value,scope:scope.value,camera:{...camera},current,scroll:results.scrollTop});root.remove();if(returnFocus?.isConnected)returnFocus.focus?.({preventScroll:true});};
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
  if(monitoring){const option=node('option',monitoring.option);option.value='monitored';scope.append(option);}
  filter.value=savedView?.filter||'';scope.value=savedView?.scope||'active';const filterRow=node('div');filterRow.className='ma-atlas-filter-row';filterRow.append(filter,scope);const mapRow=node('div');mapRow.className='ma-atlas-map-row';toolbar.append(filterRow,mapRow);
  const main=node('div');main.className='main';
  const plot=node('div');plot.className='plot';const svg=svgNode('svg',{viewBox:'0 0 1000 480',role:'group','aria-label':t.title});
  const grid=svgNode('g',{'aria-hidden':'true'}),markers=svgNode('g'),hits=svgNode('g');
  for(let lon=-150;lon<=150;lon+=30){const x=(lon+180)/360*1000;grid.append(svgNode('line',{x1:x,y1:0,x2:x,y2:480,stroke:'#71899b','stroke-opacity':0.18,'stroke-width':.5,'vector-effect':'non-scaling-stroke'}));}
  for(let lat=-60;lat<=60;lat+=30){const y=projectLocation({latitude:lat,longitude:0}).y;grid.append(svgNode('line',{x1:0,y1:y,x2:1000,y2:y,stroke:'#71899b','stroke-opacity':0.18,'stroke-width':.5,'vector-effect':'non-scaling-stroke'}));}
  const land=svgNode('g',{'aria-hidden':'true',class:'ma-atlas-land'});
  for(const offset of [-1000,0,1000]){const group=svgNode('g',{transform:'translate('+offset+',0)'});for(const path of WORLD_PATHS)group.append(svgNode('path',{d:path,fill:'#203e4b',stroke:'#6b8c97','stroke-width':.55,'vector-effect':'non-scaling-stroke'}));land.append(group);}
  svg.append(land,grid,markers,hits);plot.append(svg);
  const groupPicker=node('section');groupPicker.className='ma-atlas-group';groupPicker.hidden=true;groupPicker.setAttribute('aria-label',say('Standorte an diesem Punkt','Locations at this point'));plot.append(groupPicker);
  const attribution=node('a','Made with Natural Earth · Public Domain');attribution.href='https://www.naturalearthdata.com/';attribution.target='_blank';attribution.rel='noopener';attribution.style.cssText='position:absolute;bottom:5px;left:8px;font:10px system-ui;color:#b6cbd5;background:#081722cc;padding:3px;border-radius:4px';plot.append(attribution);
  svg.tabIndex=0;svg.setAttribute('aria-label',say('Weltkarte – Pfeiltasten verschieben, + und − zoomen','World map – arrow keys pan, + and − zoom'));svg.style.touchAction='none';
  let camera=savedView?.camera?{...savedView.camera}:{x:0,y:0,width:1000,height:480},drag=null,dragged=false,pinch=null;const pointers=new Map();let hitGroups=[];
  const applyCamera=()=>{camera.width=Math.min(1000,Math.max(60,camera.width));camera.height=camera.width*.48;camera.x=((camera.x%1000)+1000)%1000;camera.y=Math.max(0,Math.min(480-camera.height,camera.y));svg.setAttribute('viewBox',[camera.x,camera.y,camera.width,camera.height].join(' '));for(const marker of markers.children)marker.setAttribute('r',(marker.dataset.selected==='true'?9:5)/(svg.getScreenCTM()?.a||1));updateHits();};
  const point=event=>{const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());};
  const zoom=(factor,anchor={x:camera.x+camera.width/2,y:camera.y+camera.height/2})=>{const next=Math.max(60,Math.min(1000,camera.width*factor)),ratio=next/camera.width;camera.x=anchor.x-(anchor.x-camera.x)*ratio;camera.y=anchor.y-(anchor.y-camera.y)*ratio;camera.width=next;applyCamera();};
  const fit=()=>{const positions=overviewInventory(clean,filter.value,scope.value,monitoring?.monitored).map(projectLocationSafe);if(!positions.length){camera={x:0,y:0,width:1000,height:480};applyCamera();return;}
    const xs=positions.map(p=>p.x).sort((a,b)=>a-b);let gap=-1,start=0;for(let i=0;i<xs.length;i++){const next=i===xs.length-1?xs[0]+1000:xs[i+1];if(next-xs[i]>gap){gap=next-xs[i];start=next%1000;}}
    const mapped=positions.map(p=>({...p,x:p.x<start?p.x+1000:p.x})),minY=Math.min(...mapped.map(p=>p.y)),maxY=Math.max(...mapped.map(p=>p.y)),width=Math.max(90,(1000-gap)*1.18,(maxY-minY)*2.4);camera={x:start-(width-(1000-gap))/2,y:(minY+maxY)/2-width*.24,width,height:width*.48};applyCamera();};
  function projectLocationSafe(place){return projectLocation(place);}
  mapRow.append(button('＋',()=>zoom(.7)),button('−',()=>zoom(1.4)),Object.assign(button(say('Einpassen','Fit'),fit),{ariaLabel:say('Auf Standorte einpassen','Fit locations'),title:say('Auf Standorte einpassen','Fit locations')}),button(say('Welt','World'),()=>{camera={x:0,y:0,width:1000,height:480};applyCamera();}));
  svg.addEventListener('wheel',event=>{event.preventDefault();zoom(event.deltaY<0?.8:1.25,point(event));},{passive:false});
  svg.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});svg.setPointerCapture(event.pointerId);
    if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),midX:(a.x+b.x)/2,midY:(a.y+b.y)/2,camera:{...camera},unit:1/(svg.getScreenCTM()?.a||1),anchor:point({clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2})};dragged=true;return;}
    const target=event.target.closest('[data-location-id],[data-group-id]');drag={point:point(event),x:camera.x,y:camera.y,clientX:event.clientX,clientY:event.clientY,id:target?.dataset.locationId,group:target?.dataset.groupId};dragged=false;groupPicker.hidden=true;
  });
  svg.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId))return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinch&&pointers.size>=2){const [a,b]=[...pointers.values()],width=Math.max(60,Math.min(1000,pinch.camera.width*pinch.distance/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)))),ratio=width/pinch.camera.width;camera={...pinch.camera,width,x:pinch.anchor.x-(pinch.anchor.x-pinch.camera.x)*ratio+(pinch.midX-(a.x+b.x)/2)*pinch.unit*ratio,y:pinch.anchor.y-(pinch.anchor.y-pinch.camera.y)*ratio+(pinch.midY-(a.y+b.y)/2)*pinch.unit*ratio};applyCamera();return;}
    if(!drag)return;if(Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)>6)dragged=true;if(!dragged)return;
    const now=point(event);camera.x=drag.x+drag.point.x-now.x;camera.y=drag.y+drag.point.y-now.y;applyCamera();drag.point=point(event);drag.x=camera.x;drag.y=camera.y;
  });
  // A touch-generated click must not hit a newly opened chooser under that finger.
  // A new physical pointerdown clears the gate, so the next intentional tap works.
  let touchClickGate=null;
  root.addEventListener('pointerdown',()=>{touchClickGate=null;},{capture:true});
  root.addEventListener('click',event=>{const gate=touchClickGate;if(gate&&performance.now()<gate.until&&Math.hypot(event.clientX-gate.x,event.clientY-gate.y)<8){touchClickGate=null;event.preventDefault();event.stopPropagation();}},{capture:true});
  const endPointer=(event,cancel=false)=>{pointers.delete(event.pointerId);if(!cancel&&!dragged&&!pinch&&drag){if(event.pointerType==='touch'&&drag.group!==undefined)touchClickGate={x:event.clientX,y:event.clientY,until:performance.now()+600};activate(drag.id,drag.group);}if(pointers.size===0){pinch=null;drag=null;}else{pinch=null;drag=null;dragged=true;}};
  svg.addEventListener('pointerup',event=>endPointer(event));svg.addEventListener('pointercancel',event=>endPointer(event,true));
  svg.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&event.target.closest('[data-location-id],[data-group-id]')){event.preventDefault();event.stopPropagation();const d=event.target.dataset;activate(d.locationId,d.groupId);}});
  svg.addEventListener('keydown',event=>{const step=camera.width*.1;if(event.key==='+'||event.key==='=')zoom(.7);else if(event.key==='-')zoom(1.4);else if(event.key.startsWith('Arrow')){camera.x+=event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0;camera.y+=event.key==='ArrowDown'?step*.48:event.key==='ArrowUp'?-step*.48:0;applyCamera();}else return;event.preventDefault();event.stopPropagation();});
  const sidebar=node('div');sidebar.className='sidebar';
  const results=node('div');results.className='results';results.setAttribute('role','region');results.setAttribute('aria-label',t.locations);
  const detail=node('div');detail.className='details';sidebar.append(results,detail);main.append(plot,sidebar);
  const mobileMedia=matchMedia('(max-width:600px)');
  const moveDetail=()=>{(mobileMedia.matches?plot:sidebar).append(detail);};mobileMedia.addEventListener('change',moveDetail);moveDetail();
  const views=node('nav');views.className='ma-atlas-views';views.setAttribute('aria-label',say('Kartenansicht','Atlas view'));
  for(const [key,title] of [['map',say('Weltkarte','World map')],['list',t.locations]]){const b=button(title,()=>{root.dataset.view=key;for(const x of views.children)x.setAttribute('aria-pressed',String(x===b));});b.setAttribute('aria-pressed',String(key==='map'));views.append(b);}root.dataset.view='map';
  toolbar.after(views);
  const footer=node('p',t.readOnly);footer.className='foot';
  panel.append(header,back,toolbar,views,main,footer);root.append(style,panel);
  const disposeChevrons=observePremiumChevrons(toolbar);const releaseLayer=mountLocationLayer(owner,root,{anchor:returnFocus});
  let current=initialLocationId||savedView?.current||clean[0]?.uid||null;
  function activate(id,group){
    if(!root.isConnected||!verifyContext())return;
    if(group!==undefined){const items=hitGroups[Number(group)];if(!items)return;groupPicker.replaceChildren(node('strong',(say('Standorte an diesem Punkt','Locations at this point'))+' · '+items.length));
      const dismiss=button(say('Auswahl schließen','Close selection'),()=>{groupPicker.hidden=true;svg.focus({preventScroll:true});});groupPicker.append(dismiss);const groupList=node('div');groupList.className='ma-atlas-group-list';groupPicker.append(groupList);
      for(const [index,p] of [...items].sort((a,b)=>a.uid.localeCompare(b.uid)).entries()){const b=button((index+1)+'. '+(p.name||p.summary||'Standort')+' · '+p.latitude.toFixed(5)+', '+p.longitude.toFixed(5)+' · '+(p.archived?t.archived:t.active),()=>activate(p.uid));b.dataset.locationId=p.uid;groupList.append(b);}groupPicker.hidden=false;groupPicker.querySelector('button')?.focus({preventScroll:true});return;}
    const place=clean.find(p=>p.uid===id);if(!place)return;current=id;groupPicker.hidden=true;onSelection?.(place);root.dataset.view='map';render();
  }
  groupPicker.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();groupPicker.hidden=true;svg.focus({preventScroll:true});}});
  function updateHits(){
    if(disposed||!root.isConnected)return;hits.replaceChildren();const visible=overviewInventory(clean,filter.value,scope.value,monitoring?.monitored),scale=svg.getScreenCTM()?.a||1;
    hitGroups=[];const groups=[];
    for(const p of visible){const q=projectLocation(p);let x=q.x;while(x<camera.x)x+=1000;while(x>camera.x+1000)x-=1000;
      if(x<camera.x-22/scale||x>camera.x+camera.width+22/scale||q.y<camera.y-22/scale||q.y>camera.y+camera.height+22/scale)continue;
      const group=groups.find(g=>Math.hypot((g.x-x)*scale,(g.y-q.y)*scale)<32);if(group)group.items.push(p);else groups.push({x,y:q.y,items:[p]});}
    for(const g of groups){const many=g.items.length>1,group=hitGroups.length;hitGroups.push(g.items);
      const hit=svgNode('circle',{cx:g.x,cy:g.y,r:22/scale,fill:'transparent',stroke:'none',tabindex:0,role:'button','aria-label':many?(say('Standortgruppe: ','Location group: '))+g.items.length:(g.items[0].name||g.items[0].summary||'Standort')});hit.classList.add('ma-atlas-hit');hit.dataset[many?'groupId':'locationId']=many?String(group):g.items[0].uid;hits.append(hit);
      if(many){const badge=svgNode('text',{x:g.x,y:g.y-10/scale,'font-size':12/scale,fill:'#fff1bc','text-anchor':'middle','pointer-events':'none'});badge.textContent=String(g.items.length);hits.append(badge);}
    }
  }
  const resizeObserver=new ResizeObserver(()=>applyCamera());resizeObserver.observe(svg);
  const render=()=>{
    if(!root.isConnected)return;
    if(typeof getPlaces==='function'){const fresh=getPlaces();if(Array.isArray(fresh))clean=fresh.filter(p=>p&&typeof p.uid==='string'&&projectLocation(p)!==null);}
    const visible=overviewInventory(clean,filter.value,scope.value,monitoring?.monitored);
    if(!visible.some(p=>p.uid===current))current=visible[0]?.uid||null;
    const duplicates=locationOverlapGroups(visible);
    const scroll=results.scrollTop;markers.replaceChildren();results.replaceChildren();detail.replaceChildren();
    for(let i=0;i<visible.length;i++){
      const p=visible[i],coord=projectLocation(p),coLocated=duplicates.some(group=>group.includes(p));
      for(const offset of [-1000,0,1000]){const circle=svgNode('circle',{cx:coord.x+offset,cy:coord.y,r:p.uid===current?9:coLocated?7:5,
        fill:p.archived?'#a7acb4':monitoring?monitoring.marker(p):'#e9b65a','vector-effect':'non-scaling-stroke','data-selected':String(p.uid===current),'data-location-id':p.uid,'pointer-events':'none','aria-hidden':'true'});
      const tip=svgNode('title');tip.textContent=String(p.name||p.summary||'')+' · '+p.latitude.toFixed(5)+', '+p.longitude.toFixed(5)+(monitoring?.text(p)?' · '+monitoring.text(p):'');
      circle.append(tip);markers.append(circle);}
      const label=button(String(p.name||p.summary||'')+' · '+(p.archived?t.archived:t.active),()=>activate(p.uid));
      label.setAttribute('aria-pressed',String(p.uid===current));results.append(label);
    }
    const selected=visible.find(p=>p.uid===current);
    if(!selected){detail.append(node('p',t.empty));return;}
    const detailToggle=button((selected.name||selected.summary||t.unselected)+' · '+(selected.archived?t.archived:t.active),()=>{detail.dataset.expanded=String(detail.dataset.expanded!=='true');detailToggle.setAttribute('aria-expanded',detail.dataset.expanded);});detailToggle.className='ma-atlas-detail-toggle';detailToggle.setAttribute('aria-expanded',String(detail.dataset.expanded==='true'));detail.append(detailToggle,node('strong',selected.name||selected.summary||t.unselected),
      node('p',t.coords+': '+selected.latitude.toFixed(6)+', '+selected.longitude.toFixed(6)),
      node('p',selected.archived?t.archived:t.active));
    if(monitoring?.text(selected))detail.append(node('p',monitoring.text(selected)));
    if(duplicates.some(group=>group.includes(selected)))detail.append(node('p',t.doubles));
    const actions=node('div');actions.className='actions';
    if(typeof onDetails==='function')actions.append(button(t.details,()=>{
      if(!verifyContext())return;
      close();onDetails(selected);
    }));
    if(typeof onMap==='function')actions.append(button(t.map,()=>{if(!verifyContext())return;close();onMap(selected);}));
    if(typeof onGeoPoint==='function')actions.append(button(t.inspector,async()=>{if(!verifyContext())return;try{close();await onGeoPoint(selected);}catch{footer.textContent=t.noGeo;}}));
    detail.append(actions);
    results.scrollTop=scroll;applyCamera();footer.textContent=visible.length+' '+t.locations+' · '+duplicates.length+' '+t.doubles+' · '+t.readOnly;
  };

  filter.addEventListener('input',render);scope.addEventListener('change',render);
  root.addEventListener('click',e=>{if(e.target===root)close();});
  if(bindKeys)bindKeys(root,close);
  else root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
  bindMobileViewport(root,{signal:lifetime.signal});root.__dispose=close;render();results.scrollTop=savedView?.scroll||0;exit.focus({preventScroll:true});return root;
}
