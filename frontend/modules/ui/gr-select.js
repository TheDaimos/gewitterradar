// GewitterRadar choice list for every <select> inside the card. The native element
// stays the single source of truth; only the system picker is replaced.
const STYLE=`
.gr-sel-menu{position:fixed!important;inset:auto;margin:0!important;z-index:2147483647!important;box-sizing:border-box;overflow:auto!important;overscroll-behavior:contain;padding:6px!important;border:1px solid rgba(246,195,68,.30)!important;border-radius:14px!important;background:linear-gradient(180deg,rgba(20,27,38,.995),rgba(7,11,17,.995))!important;box-shadow:0 24px 64px rgba(0,0,0,.68),0 0 24px rgba(246,195,68,.055);color:#c8d0db;text-align:left;font:inherit}
.gr-sel-menu.gr-sel-menu button.gr-sel-option{all:unset!important;box-sizing:border-box!important;width:100%!important;min-height:40px!important;display:grid!important;grid-template-columns:16px minmax(0,1fr)!important;align-items:center!important;gap:8px!important;padding:5px 10px!important;border-radius:9px!important;color:#c8d0db!important;font:760 13px/1.35 system-ui!important;text-align:left!important;cursor:pointer!important;touch-action:manipulation!important;overflow-wrap:anywhere!important}
.gr-sel-menu.gr-sel-menu button.gr-sel-option:hover,.gr-sel-menu.gr-sel-menu button.gr-sel-option:focus-visible{background:rgba(255,255,255,.055)!important;color:#f0f3f7!important}
.gr-sel-menu.gr-sel-menu button.gr-sel-option:disabled{opacity:.4!important;cursor:default!important}
.gr-sel-menu .gr-sel-dot{width:6px;height:6px;border-radius:50%;justify-self:center;border:1px solid rgba(160,170,182,.35)}
.gr-sel-menu.gr-sel-menu button.gr-sel-option[aria-selected=true]{color:#ffe7a0!important;background:rgba(246,195,68,.07)!important}
.gr-sel-menu .gr-sel-option[aria-selected=true] .gr-sel-dot{border-color:#f6c344;background:#f6c344;box-shadow:0 0 8px rgba(246,195,68,.78)}
.gr-sel-menu .gr-sel-group{padding:10px 10px 4px;color:#8397ad;font:800 11px/1.3 system-ui;letter-spacing:.12em;text-transform:uppercase}
@media(forced-colors:active){.gr-sel-menu{background:Canvas!important;border:1px solid CanvasText!important}.gr-sel-menu .gr-sel-option{color:CanvasText}.gr-sel-menu .gr-sel-option[aria-selected=true]{outline:2px solid Highlight}}
`;

// Full-screen window layers that must stay between status bar and navigation bar.
const LAYERS=['.settings-backdrop','.radius-keypad-backdrop','.v407-location-search-backdrop','.compass-calibration-modal-backdrop','.medallion-calibration-modal-backdrop','.diagnostic-overlay','.diagnostic-performance-backdrop','.gr-vault-delete-overlay','#gr-ma-location-overview','#gr-ma-location-create','#gr-ma-geopoint-window','#gr-ma-tracker-settings','.gr-ma-rename-overlay','#gr-weather-source-popup','#weather-engine-diagnostic-backdrop','.gr-module-backdrop','.gr-ma-topic-overlay'];
const SAFE_STYLE=LAYERS.map(l=>':host([data-gr-insets]) '+l).join(',')+
 '{box-sizing:border-box!important;border-style:solid!important;border-color:transparent!important;border-width:var(--gr-safe-top,0px) 0 var(--gr-safe-bottom,0px)!important}'+
 LAYERS.map(l=>':host([data-gr-insets]) '+l+'>:not(style)').join(',')+
 '{max-height:calc(100dvh - var(--gr-safe-top,0px) - var(--gr-safe-bottom,0px) - 16px)!important}'+
 // A centred native dialog stays symmetric: reserve the larger bar on both sides.
 ':host([data-gr-insets]) dialog.gr-ma-wizard{height:auto!important;max-height:calc(100dvh - 2 * max(var(--gr-safe-top,0px),var(--gr-safe-bottom,0px)) - 16px)!important}'+
 '#weather-radar-preload-profile{box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important;font-size:14px!important;text-overflow:ellipsis}';

/** Space the system bars cover when the web view is drawn edge to edge. */
export function viewportInsets(root){
 const probe=document.createElement('div');
 probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding-top:max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px),var(--app-safe-area-inset-top,0px));padding-bottom:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px),var(--app-safe-area-inset-bottom,0px))';
 root.append(probe);
 const style=getComputedStyle(probe);let top=parseFloat(style.paddingTop)||0,bottom=parseFloat(style.paddingBottom)||0;
 probe.remove();
 // Some Android app versions report no inset although the bars lie over the page.
 const phone=window.matchMedia?.('(pointer:coarse)')?.matches&&/Android/i.test(navigator.userAgent);
 if(phone&&window.screen?.height&&window.innerHeight>=window.screen.height-8){top=Math.max(top,48);bottom=Math.max(bottom,48);}
 return {top,bottom};
}

const eligible=node=>node?.tagName==='SELECT'&&!node.multiple&&!(node.size>1)&&!node.disabled;

export function installGrSelect(root){
 let open=null,touch=null,touched=0,insetKey='';
 const publish=()=>{const {top,bottom}=viewportInsets(root),key=top+'/'+bottom;
  if(key!==insetKey){insetKey=key;root.host?.style.setProperty('--gr-safe-top',top+'px');root.host?.style.setProperty('--gr-safe-bottom',bottom+'px');root.host?.toggleAttribute('data-gr-insets',top>0||bottom>0);}
  return {top,bottom};};
 const close=(focus=false)=>{if(!open)return;const {menu,select,off}=open;open=null;off();menu.remove();
  select.setAttribute('aria-expanded','false');if(focus&&select.isConnected)select.focus({preventScroll:true});};
 const show=select=>{
  // A second report of the same tap must not close the list again.
  if(open?.select===select){if(performance.now()-open.since>600)close(true);return;}
  close();
  const menu=document.createElement('div');menu.className='gr-sel-menu';menu.setAttribute('role','listbox');
  menu.setAttribute('aria-label',select.getAttribute('aria-label')||select.labels?.[0]?.firstChild?.textContent?.trim()||'');
  const style=document.createElement('style');style.textContent=STYLE;menu.append(style);
  let group=null,current=null;
  for(const option of select.options){
   if(option.hidden)continue;
   const parent=option.parentElement;
   if(parent?.tagName==='OPTGROUP'&&parent!==group){group=parent;const head=document.createElement('div');head.className='gr-sel-group';head.textContent=parent.label;menu.append(head);}
   const item=document.createElement('button');item.type='button';item.className='gr-sel-option';item.setAttribute('role','option');
   item.setAttribute('aria-selected',String(option.selected));item.disabled=option.disabled||Boolean(parent?.disabled);
   const dot=document.createElement('i'),text=document.createElement('span');dot.className='gr-sel-dot';dot.setAttribute('aria-hidden','true');text.textContent=option.label||option.textContent;
   item.append(dot,text);if(option.selected)current=item;
   item.addEventListener('click',event=>{event.preventDefault();const changed=!option.selected;close(true);
    if(changed&&select.isConnected){option.selected=true;select.dispatchEvent(new Event('input',{bubbles:true,composed:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}});
   menu.append(item);
  }
  menu.addEventListener('click',event=>event.stopPropagation());
  menu.addEventListener('keydown',event=>{
   const items=[...menu.querySelectorAll('.gr-sel-option:not(:disabled)')],at=items.indexOf(root.activeElement);
   const next={ArrowDown:at+1,ArrowUp:at-1,Home:0,End:items.length-1}[event.key];
   if(event.key==='Escape'||event.key==='Tab'){if(event.key==='Escape')event.preventDefault();event.stopPropagation();close(true);}
   else if(next!==undefined&&items.length){event.preventDefault();event.stopPropagation();items[(next+items.length)%items.length].focus();}
  });
  // Inside the surrounding window, so that "click outside closes" and modal dialogs keep working.
  const label=select.closest('label');
  const host=select.closest('dialog,[role=dialog],[role=menu],[popover]')||label?.parentElement||select.parentElement;
  host.append(menu);
  const {top,bottom}=publish(),margin=8,gap=6;
  if(menu.showPopover){menu.popover='manual';menu.showPopover();}
  const rect=select.getBoundingClientRect(),width=Math.min(Math.max(rect.width,200),window.innerWidth-2*margin);
  menu.style.width=width+'px';
  menu.style.left=Math.round(Math.min(Math.max(margin,rect.left),window.innerWidth-width-margin))+'px';
  const first=top+margin,last=window.innerHeight-bottom-margin,wanted=menu.scrollHeight+2;
  const below=last-Math.max(rect.bottom+gap,first),above=Math.min(rect.top-gap,last)-first;
  const down=wanted<=below||below>=above;
  const height=Math.max(Math.min(wanted,down?below:above),Math.min(wanted,160,last-first));
  menu.style.maxHeight=Math.round(height)+'px';
  menu.style.top=Math.round(Math.max(first,Math.min(down?rect.bottom+gap:Math.min(rect.top-gap,last)-height,last-height)))+'px';
  const outside=event=>{const path=event.composedPath();if(!path.includes(menu)&&!path.includes(select))close();};
  // Live content scrolls and the bars resize the page: close only when the field itself moved.
  const moved=()=>{const now=select.getBoundingClientRect();if(Math.abs(now.left-rect.left)>8||Math.abs(now.top-rect.top)>8)close();};
  const gone=new MutationObserver(()=>{if(!select.isConnected||!menu.isConnected)close();});
  window.addEventListener('pointerdown',outside,true);window.addEventListener('resize',moved);
  root.addEventListener('scroll',moved,true);window.addEventListener('scroll',moved,true);
  gone.observe(root,{childList:true,subtree:true});
  open={menu,select,since:performance.now(),off:()=>{gone.disconnect();window.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',moved);
   root.removeEventListener('scroll',moved,true);window.removeEventListener('scroll',moved,true);}};
  select.setAttribute('aria-expanded','true');
  (current||menu.querySelector('.gr-sel-option'))?.focus({preventScroll:true});
  if(current)menu.scrollTop=Math.max(0,current.offsetTop-menu.clientHeight/2);
 };
 const target=event=>{const node=event.composedPath()[0];return eligible(node)?node:null;};
 // Touch: act on release, so that scrolling a panel over a field does not open it.
 root.addEventListener('touchstart',event=>{const select=target(event),point=event.touches[0];
  touch=select&&point?{select,x:point.clientX,y:point.clientY}:null;},{capture:true,passive:true});
 root.addEventListener('touchend',event=>{const start=touch,point=event.changedTouches[0];touch=null;
  if(!start||target(event)!==start.select||Math.hypot(point.clientX-start.x,point.clientY-start.y)>10)return;
  event.preventDefault();touched=performance.now();show(start.select);},{capture:true,passive:false});
 root.addEventListener('mousedown',event=>{const select=target(event);if(!select||event.button!==0)return;event.preventDefault();
  if(performance.now()-touched>800)show(select);},true);
 root.addEventListener('keydown',event=>{const select=target(event);
  if(select&&['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();event.stopPropagation();show(select);}},true);
 const safe=document.createElement('style');safe.textContent=SAFE_STYLE;root.append(safe);
 publish();window.addEventListener('resize',publish);
 return {close,publish};
}
