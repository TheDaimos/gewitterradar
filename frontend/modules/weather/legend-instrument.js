import {settingsStorage} from '../core/settings-vault.js?v=41446r1';
import {ensureLegendScaleStyle} from './legend-scale.js?v=41446r1';
import {PREMIUM_INFO} from './premium-ui.js?v=41446r1';
import {legendOptions} from './legend-preferences.js?v=41446r1';
import {legendInk} from './legend-contrast.js?v=4124r1';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const controlObstacles='.leaflet-control,#weather-display-eye-control,#map-display-control,#map-display-menu-toggle,#map-instrument-controls,#compass-instrument,#map-location-overlay,#map-cluster-jump-overlay,.eye-hub-bubble,.lh-main,.lh-popout,[data-weather-radar-player],button[data-weather-display-eye-drag-bound="1"]:not(.lh-slot):not(.lh-instrument-info)';
// Reserve a real clear rectangle before laying out several tall scales. The
// existing placer still owns the final position and all native drag behavior.
export function instrumentScaleSpace(owner,count,c){
 const map=owner.shadow.getElementById('map'),r=map.getBoundingClientRect(),sx=r.width/map.clientWidth||1,sy=r.height/map.clientHeight||1;
 const fallback={width:map.clientWidth-74,height:map.clientHeight-24};if(c.orientation!=='vertical'||count<2)return fallback;
 const obstacles=[...owner.shadow.querySelectorAll(controlObstacles)].filter(n=>!n.hidden&&n.getBoundingClientRect().width).map(n=>{const b=n.getBoundingClientRect();return {left:(b.left-r.left)/sx-3,right:(b.right-r.left)/sx+3,top:(b.top-r.top)/sy-3,bottom:(b.bottom-r.top)/sy+3};});
 let best=null;const target=({S:200,M:280,L:360,XL:440})[c.size];
 for(let columns=1;columns<=Math.min(count,Math.max(1,Math.floor(fallback.width/104)));columns++){
  const width=columns*96+(columns-1)*8+60;if(width>map.clientWidth-16)continue;
  const xs=[8,map.clientWidth-8-width,...obstacles.flatMap(o=>[o.right,o.left-width])];
  for(const x of xs){if(x<8||x+width>map.clientWidth-8)continue;const spans=obstacles.filter(o=>o.right>x&&o.left<x+width).map(o=>[Math.max(8,o.top),Math.min(map.clientHeight-8,o.bottom)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);let top=8;
   for(const [a,b]of [...spans,[map.clientHeight-8,map.clientHeight-8]]){const height=a-top,rows=Math.ceil(count/columns),length=Math.min(target,(height-16)/rows-(c.showCaption?56:8)-22);if(length>=60&&(!best||length>best.length||length===best.length&&width*height<best.area))best={width:width-60,height:height-2,columns,length,area:width*height};top=Math.max(top,b);}
  }
 }
 return best||fallback;
}
// The same instrument shell serves numeric scales, categorical symbols and WR images.
// Positions remain in the owning legend's existing profile settings.
// The accepted metal finishes are copied from the existing Legend Hub platinum
// dialog and Welcome gold surface; no shared Eye/Premium selector is modified.
export const LEGEND_FRAME_GRADIENTS=Object.freeze({platinum:'linear-gradient(130deg,#586c80 0%,#eff8ff 17%,#8197ac 31%,#dce8f1 49%,#455e76 70%,#c8dbe9 88%,#637b90 100%)',gold:'linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c)'});
export function applyInstrumentSurface(element,c){
 const compact=c.presentation==='compact',alpha=compact?c.glassOpacity/100:.95,blur=compact?({clear:0,milky:6,frosted:14}[c.glassEffect])*alpha:14;element.dataset.presentation=c.presentation;
 element.style.setProperty('--lh-surface-alpha',String(alpha));element.style.setProperty('--lh-surface-blur',blur+'px');element.style.setProperty('--lh-frame-gradient',LEGEND_FRAME_GRADIENTS[compact?c.frameMaterial:'platinum']);element.style.setProperty('--lh-frame-width',(compact?({fine:.8,medium:1.5,strong:2.5}[c.frameWeight]):2)+'px');element.style.setProperty('--lh-frame-visible',compact&&!c.frameVisible?'0':'1');
}
function hasStoredPosition(owner,id,position){
 if(!position)return false;if(id==='temperature'||id==='advection')return !!owner._weatherTemperatureState().config.legendPositions[id];
 if(id==='synoptic'||id==='other'){try{
  const stored=JSON.parse(settingsStorage(owner).getItem('gewitterradar:legend-hub:v1'))?.extraPositions?.[id];
  if(!stored)return false;
  // The hub stores normalized default coordinates even before any user drag.
  // Only non-default saved positions count as explicit overrides.
  const defaultX=id==='synoptic'?1:0;
  return Math.abs(stored.x-defaultX)>.000001||Math.abs(stored.y-.12)>.000001;
 }catch{return false;}}
 return true;
}
export function ensureInstrumentStyle(shadow){
 if(shadow.getElementById('legend-instrument-style'))return;
 const style=document.createElement('style');style.id='legend-instrument-style';style.textContent=`
 .lh-instrument,.lh-surface-preview{position:relative;isolation:isolate;box-sizing:border-box;border:0;border-radius:11px;background:linear-gradient(135deg,rgba(21,35,50,var(--lh-surface-alpha,.95)),rgba(9,19,29,var(--lh-surface-alpha,.95)));box-shadow:0 4px 16px #0006,inset 0 1px #ffffff24;backdrop-filter:blur(var(--lh-surface-blur,14px));-webkit-backdrop-filter:blur(var(--lh-surface-blur,14px));color:#e4ecf5}
 .lh-instrument::before,.lh-surface-preview::before{content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;padding:var(--lh-frame-width,2px);background:var(--lh-frame-gradient);opacity:var(--lh-frame-visible,1);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
 .lh-instrument{position:absolute;z-index:2147483642;display:flex;align-items:center;gap:4px;width:max-content;max-width:calc(100% - 16px);padding:7px 5px 7px 9px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font:11px/1.3 system-ui}
 .lh-instrument[data-presentation=compact],.lh-surface-preview[data-presentation=compact]{border-radius:7px;box-shadow:0 2px 6px #0003}.lh-instrument[data-presentation=compact]{padding:3px 2px 3px 4px;gap:2px}.lh-instrument[data-presentation=compact] .lh-instrument-body{gap:3px}.lh-surface-preview{padding:10px;min-width:0;max-width:100%}.lh-surface-preview[data-presentation=compact]{padding:4px}
 .lh-instrument[hidden]{display:none!important}.lh-instrument.lh-active-window{z-index:2147483643}.lh-instrument-body{position:static;display:grid;gap:6px;min-width:0;cursor:grab;touch-action:none}.lh-instrument-body.dragging,.lh-instrument-info.dragging{cursor:grabbing}.lh-instrument-info{position:static;flex:none;display:grid;place-items:center;width:44px;height:44px;padding:7px;border:0;background:transparent;cursor:pointer;touch-action:none}.lh-instrument-info img{width:30px;height:30px;object-fit:contain;pointer-events:none}.lh-instrument-info:focus-visible{outline:2px solid #91e9ff;border-radius:50%;outline-offset:-2px}
 .lh-instrument .lh-categories{display:grid;gap:4px;color:var(--lh-category-ink);text-shadow:var(--lh-category-shadow);-webkit-text-stroke:var(--lh-category-outline);font:11px/1.3 system-ui}.lh-instrument[data-orientation=horizontal] .lh-categories{grid-template-columns:repeat(2,minmax(0,1fr))}.lh-instrument .lh-categories>p,.lh-instrument .lh-categories>div{display:flex;align-items:center;gap:4px;margin:0;min-width:0}.lh-instrument .lh-categories strong{font-size:var(--lh-category-size)!important;width:38px!important;flex:none;text-align:center}.lh-instrument .lh-categories svg{width:56px;height:24px;flex:none}.lh-instrument-caption{font:10px/1.2 system-ui;color:#d6e1eb;margin:0;max-width:100%;overflow-wrap:anywhere}.lh-instrument-body>img{max-width:100%;height:auto;object-fit:contain}
 .lh-instrument-popup{position:fixed;inset:auto;margin:0;z-index:2147483645;box-sizing:border-box;width:min(360px,calc(100vw - 20px));max-height:min(65dvh,520px);overflow:auto;padding:12px;border:1px solid #b6cbd784;border-radius:12px;background:#0c1828f5;color:#e4ecf5;box-shadow:0 8px 30px #0009;font:12px/1.5 system-ui;overscroll-behavior:contain;touch-action:pan-y}.lh-instrument-popup[hidden]{display:none}.lh-instrument-unit{font:10px/1.2 system-ui;color:#d6e1eb}.lh-instrument-popup .lh-categories{display:grid;gap:5px}.lh-instrument-popup .lh-categories>p,.lh-instrument-popup .lh-categories>div{display:flex;align-items:center;gap:8px;min-height:34px;margin:0}.lh-instrument-popup .lh-categories strong{flex:0 0 65px;text-align:center}.lh-instrument-popup .lh-categories svg{display:block;flex:0 0 65px;width:65px;height:28px;transform:translateY(2px)}.lh-information h5{font-size:12px;margin:12px 0 4px;color:#c3d9eb}.lh-information h6{font-size:11px;margin:8px 0 3px}.lh-information a{color:#9dddff;text-decoration:underline;overflow-wrap:anywhere}.lh-information details{margin-top:12px;border-top:1px solid #ffffff29;padding-top:6px}.lh-information summary{cursor:pointer;min-height:32px;display:list-item}.lh-information pre{font:10px/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}.lh-precipitation-scale>.lh-instrument-caption{margin:0 0 4px}.lh-preview>h4{font-size:13px;margin:2px 0 10px}.lh-instrument-popup h4{margin:0 0 8px;font-size:13px}.lh-instrument-popup p{margin:6px 0}.lh-instrument-popup .gr-scale-classes,.lh-instrument-popup .weather-legend-entries{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:6px}.lh-instrument-popup .gr-scale-class,.lh-instrument-popup .weather-legend-entry{display:flex;align-items:center;gap:5px}.lh-instrument-popup .gr-scale-class i,.lh-instrument-popup .weather-legend-swatch{display:inline-block;flex:none;width:18px;height:10px;background:var(--scale-color,var(--weather-legend-color));border-radius:2px}.lh-instrument-popup .gr-scale-bar{height:16px;border-radius:4px}.lh-instrument-popup .gr-scale-ticks{display:flex;justify-content:space-between;gap:5px}.lh-instrument-popup .weather-legend-discrete-bar{display:flex;height:16px}.lh-instrument-popup .weather-legend-discrete-bar span{flex:1}.lh-instrument-popup .weather-legend-bar-ticks{position:relative;height:20px;font-size:10px}.lh-instrument-popup .weather-legend-bar-ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}.lh-instrument-popup .weather-legend-bar-ticks span:first-child{transform:none}.lh-instrument-popup .weather-legend-bar-ticks span.last{transform:translateX(-100%)}.lh-instrument-popup .weather-legend-class-inspector{display:flex;gap:6px;margin:8px 0}.lh-instrument-popup select{min-width:0;max-width:100%;min-height:44px;background:#14283b;color:#fff}.lh-instrument-popup .weather-legend-inspected-color{width:26px;height:24px;flex:none}
 `;shadow.append(style);
}

export function instrumentBounds(owner,host){
 const card=owner.shadow.getElementById('map-card'),map=owner.shadow.getElementById('map'),a=card.getBoundingClientRect(),m=map.getBoundingClientRect(),sx=a.width/card.offsetWidth||1,sy=a.height/card.offsetHeight||1,vv=window.visualViewport;
 const css=getComputedStyle(owner.__legendHub?.button||host),safe=side=>parseFloat(css.getPropertyValue('--lh-safe-'+side))||0;
 const left=(Math.max(m.left,(vv?.offsetLeft||0)+safe('left'))-a.left)/sx+8,top=(Math.max(m.top,(vv?.offsetTop||0)+safe('top'))-a.top)/sy+8;
 return {originX:a.left,originY:a.top,scaleX:sx,scaleY:sy,storage:{left,top,right:Math.max(left,(Math.min(m.right,(vv?.offsetLeft||0)+(vv?.width||innerWidth)-safe('right'))-a.left)/sx-host.offsetWidth-8),bottom:Math.max(top,(Math.min(m.bottom,(vv?.offsetTop||0)+(vv?.height||innerHeight)-safe('bottom'))-a.top)/sy-host.offsetHeight-8)}};
}

function clearInstrumentPosition(owner,host,b,wanted){
 const card=owner.shadow.getElementById('map-card').getBoundingClientRect(),sx=card.width/owner.shadow.getElementById('map-card').offsetWidth||1,sy=card.height/owner.shadow.getElementById('map-card').offsetHeight||1,w=host.offsetWidth,h=host.offsetHeight;
 const obstacles=[...owner.shadow.querySelectorAll(controlObstacles+',.lh-instrument:not([hidden])')].filter(n=>n!==host&&!n.hidden&&n.getBoundingClientRect().width&&(!n.matches('.lh-instrument')||n.style.left)).map(n=>{const r=n.getBoundingClientRect();return {decorative:n.id==='compass-instrument'&&getComputedStyle(n).pointerEvents==='none',left:(r.left-card.left)/sx,top:(r.top-card.top)/sy,right:(r.right-card.left)/sx,bottom:(r.bottom-card.top)/sy};});
 // Prefer a completely clear rectangle; a noninteractive compass surround may
 // yield when a narrow map has no such rectangle. Interactive controls never do.
 for(const group of [obstacles,obstacles.filter(o=>!o.decorative)]){
  const clear=(x,y)=>group.every(o=>x+w<=o.left||x>=o.right||y+h<=o.top||y>=o.bottom);
  if(clear(wanted.x,wanted.y))return wanted;
  const xs=[wanted.x,b.left,b.right,...group.flatMap(o=>[o.left-w-5,o.right+5,o.left-w,o.right])],ys=[wanted.y,b.top,b.bottom,...group.flatMap(o=>[o.top-h-5,o.bottom+5,o.top-h,o.bottom])];let best=null;
  for(const rawX of xs)for(const rawY of ys){const x=clamp(rawX,b.left,b.right),y=clamp(rawY,b.top,b.bottom),distance=Math.hypot(x-wanted.x,y-wanted.y);if((!best||distance<best.distance)&&clear(x,y))best={x,y,distance};}
  if(best)return best;
 }
 return wanted;
}

export function createLegendInstrument(owner,{id,elementId,title,position,savePosition,onResize=()=>{},inlineCaptions=false}){
 ensureInstrumentStyle(owner.shadow);ensureLegendScaleStyle(owner.shadow);
 const host=document.createElement('section'),body=document.createElement('div'),info=document.createElement('button'),image=document.createElement('img'),popup=document.createElement('div');
 host.id=elementId;host.className='weather-legend-overlay lh-instrument';host.dataset.legendId=id;host.setAttribute('role','region');body.className='lh-instrument-body';body.dataset.legendDrag='';info.type='button';info.className='lh-instrument-info';info.dataset.premiumLegendInfo='';info.setAttribute('aria-expanded','false');image.src=PREMIUM_INFO;image.alt='';info.append(image);host.append(body,info);owner.shadow.getElementById('map-card').append(host);
 popup.id=elementId+'-info';popup.className='lh-instrument-popup';popup.setAttribute('role','dialog');popup.setAttribute('aria-label',title());popup.hidden=true;popup.setAttribute('popover','auto');owner.shadow.getElementById('map-card').append(popup);info.popoverTargetElement=popup;info.setAttribute('aria-controls',popup.id);
 const nativePopover=typeof popup.showPopover==='function';
 const state={eyeDrag:null,config:{eyePosition:position||{x:.5,y:1}}},abort=new AbortController(),bindings=[];let frame=null,renderInfo=()=>{},destroyed=false,accepted=null,explicitPosition=hasStoredPosition(owner,id,position);
 const closeInfo=()=>{if(nativePopover&&popup.matches(':popover-open'))popup.hidePopover();popup.hidden=true;info.setAttribute('aria-expanded','false');};
 const popupPosition=()=>{const r=info.getBoundingClientRect(),v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;popup.style.left=clamp(r.right-popup.offsetWidth,x+10,Math.max(x+10,x+w-popup.offsetWidth-10))+'px';popup.style.top=clamp(r.bottom+5,y+10,Math.max(y+10,y+h-popup.offsetHeight-10))+'px';};
 const toggleInfo=()=>{if(!popup.hidden){closeInfo();return;}popup.replaceChildren();const heading=document.createElement('h4');heading.textContent=title();popup.append(heading);renderInfo(popup);popup.hidden=false;if(nativePopover)popup.showPopover({source:info});info.setAttribute('aria-expanded','true');popupPosition();};
 if(!nativePopover){popup.removeAttribute('popover');owner.shadow.addEventListener('pointerdown',event=>{if(!popup.hidden&&!event.composedPath().includes(popup)&&!event.composedPath().includes(info))closeInfo();},{capture:true,signal:abort.signal});window.addEventListener('keydown',event=>{if(event.key==='Escape'&&!popup.hidden){event.preventDefault();event.stopPropagation();closeInfo();}},{capture:true,signal:abort.signal});}
 for(const type of ['pointerdown','touchstart','wheel'])popup.addEventListener(type,event=>event.stopPropagation(),{signal:abort.signal,passive:true});
 popup.addEventListener('toggle',event=>{if(event.newState==='closed'){popup.hidden=true;info.setAttribute('aria-expanded','false');}},{signal:abort.signal});
 const raise=()=>{for(const other of owner.shadow.querySelectorAll('.lh-active-window'))other.classList.remove('lh-active-window');host.classList.add('lh-active-window');};
 const positionKey=p=>p.x+','+p.y;
 const place=()=>{
  if(host.hidden||destroyed||state.eyeDrag)return;
  const b=instrumentBounds(owner,host).storage,p=state.config.eyePosition,key=positionKey(p),c=legendOptions(owner,id),area=[b.left,b.top,b.right+host.offsetWidth,b.bottom+host.offsetHeight].join(','),layout=[c.orientation,c.size,c.style,c.labels,c.ticks,c.presentation].join(',');
  if(!accepted||accepted.key!==key){const wanted={x:b.left+(b.right-b.left)*p.x,y:b.top+(b.bottom-b.top)*p.y},point=!accepted&&!explicitPosition?clearInstrumentPosition(owner,host,b,wanted):wanted;accepted={...point,key,area,layout};}
  else{const resized=accepted.area!==area||accepted.layout!==layout,outside=accepted.x<b.left-Math.max(32,host.offsetWidth*.25)||accepted.x>b.right+Math.max(32,host.offsetWidth*.25)||accepted.y<b.top-Math.max(32,host.offsetHeight*.25)||accepted.y>b.bottom+Math.max(32,host.offsetHeight*.25);if(resized||outside){accepted.x=clamp(accepted.x,b.left,b.right);accepted.y=clamp(accepted.y,b.top,b.bottom);}accepted.area=area;accepted.layout=layout;}
  // Default placements track interactive controls that appear after the instrument.
  // Explicit user positions remain untouched, including deliberate overlaps.
  if(!explicitPosition){const free=clearInstrumentPosition(owner,host,b,{x:accepted.x,y:accepted.y});accepted.x=free.x;accepted.y=free.y;}
  const left=accepted.x+'px',top=accepted.y+'px';if(host.style.left!==left)host.style.left=left;if(host.style.top!==top)host.style.top=top;if(!popup.hidden)popupPosition();
 };

 for(const target of [host,info]){
  const options={element:target,state:()=>state,activate:target===info?toggleInfo:()=>{},measure:()=>{raise();const b=instrumentBounds(owner,host),r=target.getBoundingClientRect(),h=host.getBoundingClientRect();return {...b,dx:(r.left-h.left)/b.scaleX,dy:(r.top-h.top)/b.scaleY};},place:(layout,left,top)=>{closeInfo();const b=layout.storage,x=clamp(left-layout.dx,b.left,b.right),y=clamp(top-layout.dy,b.top,b.bottom);host.style.left=x+'px';host.style.top=y+'px';// Binder normalizes these coordinates against the host's storage bounds.
   target.style.left=x+'px';target.style.top=y+'px';},save:p=>{state.config.eyePosition=p;explicitPosition=true;accepted={...accepted,x:parseFloat(host.style.left),y:parseFloat(host.style.top),key:positionKey(p)};savePosition(p);},position:place};
  owner._weatherDisplayBindEyeDrag(target,options);bindings.push(options);
 }
 for(const type of ['mousedown','dblclick','touchstart','touchmove','wheel'])host.addEventListener(type,event=>{event.stopPropagation();if(type==='wheel')event.preventDefault();},{signal:abort.signal,passive:false});
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=null;place();});};
 window.addEventListener('resize',schedule,{signal:abort.signal});window.visualViewport?.addEventListener('resize',schedule,{signal:abort.signal});window.visualViewport?.addEventListener('scroll',schedule,{signal:abort.signal});
 let mapSize='';const observer=new ResizeObserver(()=>{if(destroyed)return;const map=owner.shadow.getElementById('map'),size=map.clientWidth+','+map.clientHeight;if(mapSize&&size!==mapSize)onResize();mapSize=size;schedule();});observer.observe(host);observer.observe(owner.shadow.getElementById('map'));
 // Native controls settle and move independently of map or legend dimensions.
 const controlObserver=new MutationObserver(records=>{if(destroyed)return;if(records.some(r=>!r.target.closest?.('.lh-instrument,.lh-instrument-popup')&&(r.target.matches?.(controlObstacles)||r.type==='childList'&&[...r.addedNodes].some(n=>n.matches?.(controlObstacles)||n.querySelector?.(controlObstacles)))))schedule();});controlObserver.observe(owner.shadow.getElementById('map-card'),{subtree:true,childList:true,attributes:true,attributeFilter:['style','class','hidden']});
 return {host,body,info,state,place,update(nodes,explain){const c=legendOptions(owner,id),ink=legendInk('#0b1520',c.foreground,c.autoInvert);applyInstrumentSurface(host,c);host.dataset.orientation=c.orientation;host.setAttribute('aria-label',title());info.setAttribute('aria-label',owner._t('weather.legend.info')+' · '+title());host.style.setProperty('--lh-category-size',({S:20,M:24,L:28,XL:32})[c.size]+'px');host.style.setProperty('--lh-category-ink',ink.color);host.style.setProperty('--lh-category-shadow',c.shadow?'0 1px 3px #000':'none');host.style.setProperty('--lh-category-outline',c.outline?'.25px #0008':'0px transparent');const caption=document.createElement('p');caption.className='lh-instrument-caption';const scale=nodes.find(n=>n.matches?.('.lh-scale'))||nodes.flatMap(n=>[...n.querySelectorAll?.('.lh-scale')||[]])[0],unit=scale?.dataset.unit;caption.textContent=title()+(unit?' · '+unit:'');const unitOnly=document.createElement('span');unitOnly.className='lh-instrument-unit';unitOnly.textContent=unit||'';const ownCaptions=inlineCaptions||nodes.some(n=>n.querySelector?.('[data-lh-source-caption]'));body.replaceChildren(...(!ownCaptions?(c.showCaption?[caption]:scale?.dataset.needsUnit==='true'?[unitOnly]:[]):[]),...nodes);renderInfo=explain;if(!popup.hidden){popup.replaceChildren();const h=document.createElement('h4');h.textContent=title();popup.append(h);renderInfo(popup);}schedule();},setVisible(visible){host.hidden=!visible;if(!visible)closeInfo();},setPosition(p){if(p){state.config.eyePosition=p;explicitPosition=true;accepted=null;}place();},destroy(){destroyed=true;closeInfo();abort.abort();observer.disconnect();controlObserver.disconnect();cancelAnimationFrame(frame);for(const options of bindings)owner._weatherDisplayCancelEyeDrag?.(options);host.remove();popup.remove();}};
}
