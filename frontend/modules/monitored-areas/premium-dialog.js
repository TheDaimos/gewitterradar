import {FRAMELESS_CLOSE_STYLES,PREMIUM_CLOSE} from '../weather/premium-ui.js?v=41443r1';
export const element=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
// MA-042: material and Chevron geometry copied from the existing worldwide-search/settings components.
export const MA_PREMIUM_FRAME_STYLES=`
.gr-ma-premium-frame{position:relative;isolation:isolate;border:1px solid transparent!important;border-radius:18px!important;background:radial-gradient(circle at 12% 0,rgba(31,64,88,.26),transparent 38%),linear-gradient(180deg,rgba(11,24,35,.992),rgba(5,14,22,.997))!important;box-shadow:0 30px 95px rgba(0,0,0,.76),0 0 42px rgba(67,157,231,.08),inset 0 1px 0 rgba(255,255,255,.025)!important}
.gr-ma-premium-frame:before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1.6px;background:linear-gradient(145deg,#d4aa69 0%,#76502e 15%,#f3dcb0 29%,#76532f 43%,#bc9057 57%,#fce2b6 73%,#725031 87%,#c79b62 100%);-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;z-index:3;filter:drop-shadow(0 0 2px #cda25855)}
`;
export const MA_PROFILE_CHEVRON_STYLES=`
.gr-ma-select-shell{position:relative;display:block;min-width:0}.gr-ma-select-shell select{appearance:none!important;-webkit-appearance:none!important;padding-right:38px!important;margin-top:0!important}.gr-ma-select-shell>.release-history-future-chevron{position:absolute;right:14px;top:calc(50% - 8px);pointer-events:none}
.gr-ma022-panel .release-history-future-chevron,.gr-ma039-panel .release-history-future-chevron{display:inline-block;width:12px;height:12px;flex:none;border-right:2px solid #f1ca74;border-bottom:2px solid #f1ca74;transform:rotate(45deg);margin:-5px 2px 0 0;filter:drop-shadow(0 1px .5px #4c301c) drop-shadow(0 0 3px #d8a74a66);transition:transform .2s ease,filter .2s ease}
.gr-ma022-panel details>summary,.gr-ma039-panel details>summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:40px;cursor:pointer}.gr-ma022-panel details>summary::-webkit-details-marker,.gr-ma039-panel details>summary::-webkit-details-marker{display:none}
.gr-ma022-panel details[open]>summary>.release-history-future-chevron,.gr-ma039-panel details[open]>summary>.release-history-future-chevron{transform:rotate(225deg);margin-top:5px;filter:brightness(1.14) drop-shadow(0 1px .5px #4c301c) drop-shadow(0 0 4px #d8a74a88)}
.gr-ma-select-shell select:open+.release-history-future-chevron{transform:rotate(225deg);filter:brightness(1.14) drop-shadow(0 1px .5px #4c301c) drop-shadow(0 0 4px #d8a74a88)}
.gr-ma022-panel .gr-ma-select-shell>.release-history-future-chevron,.gr-ma039-panel .gr-ma-select-shell>.release-history-future-chevron{box-sizing:border-box;top:calc(50% - 6px);margin:0!important}
.gr-ma039-body label>.gr-ma-select-shell{margin-top:7px}
.gr-ma-select-shell:focus-within>.release-history-future-chevron{filter:brightness(1.3) drop-shadow(0 1px .5px #4c301c)}
@media(prefers-reduced-motion:reduce){.gr-ma022-panel .release-history-future-chevron,.gr-ma039-panel .release-history-future-chevron{transition:none}}
@media(forced-colors:active){.gr-ma-select-shell select{appearance:auto!important}.gr-ma-select-shell>.release-history-future-chevron{display:none}}
`;
export function observePremiumChevrons(root){
 const decorate=()=>{
  for(const select of root.querySelectorAll('select'))if(!select.parentElement.classList.contains('gr-ma-select-shell')){
   const shell=element('span');shell.className='gr-ma-select-shell';select.replaceWith(shell);shell.append(select,chevron());
  }
  for(const summary of root.querySelectorAll('details>summary'))if(![...summary.children].some(n=>n.classList.contains('release-history-future-chevron')))summary.append(chevron());
 };
 function chevron(){const n=element('span');n.className='release-history-future-chevron';n.setAttribute('aria-hidden','true');return n;}
 decorate();const observer=new MutationObserver(decorate);observer.observe(root,{childList:true,subtree:true});return ()=>observer.disconnect();
}
export function premiumDialog(owner,title,{anchor,valid=()=>true,onClose}={}){
 const overlay=element('div');overlay.className='gr-ma039-overlay';
 const panel=element('section');panel.className='gr-ma039-panel gr-ma-premium-frame';panel.role='dialog';panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);
 const header=element('header'),heading=element('strong',title),exit=element('button');exit.type='button';exit.className='gr-ma-topic-close';exit.setAttribute('aria-label','Schließen');
 const image=element('img');image.src=PREMIUM_CLOSE;image.alt='';exit.append(image);
 const back=element('button');back.type='button';back.className='gr-ma039-back';const chevron=element('span');chevron.className='gr-ma039-chevron';chevron.setAttribute('aria-hidden','true');back.append(chevron,element('span','Zurück'));header.append(heading,exit,back);
 const body=element('div');body.className='gr-ma039-body';const footer=element('footer');panel.append(header,body,footer);
 const style=element('style');style.textContent=`
 .gr-ma039-overlay{position:fixed!important;inset:0!important;z-index:2147483647!important;display:grid;place-items:center;padding:12px;box-sizing:border-box;background:#02080de0;backdrop-filter:blur(7px)}
 .gr-ma039-panel{width:min(640px,100%);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #d8b66e;border-radius:19px;background:linear-gradient(155deg,#203542,#091722);color:#eddfc1;font:14px/1.5 system-ui;box-shadow:0 24px 70px #000c,inset 0 1px #fff4}
 .gr-ma039-panel header{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:3px 12px;align-items:center;padding:10px 18px 5px;border-bottom:1px solid #b89a5b77;flex-shrink:0}.gr-ma039-panel header strong{grid-column:1;grid-row:1;font:clamp(19px,3vw,24px) Georgia,serif}.gr-ma039-panel header>.gr-ma-topic-close{grid-column:2;grid-row:1}
 .gr-ma039-panel .gr-ma-topic-close{display:grid;place-items:center;width:44px;min-width:44px;height:44px;padding:0;cursor:pointer}.gr-ma039-panel .gr-ma-topic-close img{width:34px;height:34px;object-fit:contain;pointer-events:none}
 .gr-ma039-body{padding:16px 20px;overflow:auto;min-height:0;overscroll-behavior:contain}.gr-ma039-panel footer{display:flex;flex-wrap:wrap;gap:10px;padding:12px 20px;border-top:1px solid #b89a5b66;flex-shrink:0}
 .gr-ma039-panel button:not(.gr-ma-topic-close),.gr-ma039-panel select{min-height:44px;border:1px solid #b79a5f;border-radius:9px;background:linear-gradient(#304651,#102536);color:#f3dfb0;padding:8px 12px;font:inherit;cursor:pointer}
 .gr-ma039-panel input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;min-height:42px;padding:8px 10px;margin-top:6px;border:1px solid #b79a5f;border-radius:9px;background:#102536;color:#f3dfb0;font:inherit}
 .gr-ma039-panel button:disabled{opacity:.5;cursor:default}.gr-ma039-panel :is(button,select,input):focus-visible{outline:2px solid #ffe3a0;outline-offset:2px}.gr-ma039-panel label{display:block;margin:10px 0}.gr-ma039-panel select{display:block;width:100%;margin-top:6px}.gr-ma039-panel small{display:block;color:#becdd5}.gr-ma039-panel input[type=checkbox]{width:20px;height:20px;accent-color:#dcb66a;vertical-align:middle;margin-right:10px}.gr-ma039-panel details{margin:14px 0}.gr-ma039-panel p{margin:8px 0}.gr-ma039-panel [role=status]{white-space:pre-line}
 .gr-ma039-panel button.gr-ma039-back{grid-column:1/-1;grid-row:2;justify-self:start;display:flex;align-items:center;gap:10px;padding:5px 3px;border:0;box-shadow:none;background:transparent;font-weight:700;color:#e6c781}.gr-ma039-chevron{width:10px;height:10px;border-left:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-left:4px}
 `+FRAMELESS_CLOSE_STYLES+MA_PREMIUM_FRAME_STYLES+MA_PROFILE_CHEVRON_STYLES;
 overlay.append(style,panel);
 const previous=anchor||owner.shadow.activeElement;
 const underlying=previous?.closest('[role=dialog]');const inert=underlying?.inert;
 if(underlying)underlying.inert=true;
 const portal=owner.shadow.getElementById('map-fullscreen-dialog')?.open?owner.shadow.getElementById('map-fullscreen-dialog'):owner.shadow.getElementById('settings-backdrop')?.classList.contains('open')?owner.shadow.getElementById('settings-backdrop'):owner.shadow;
 portal.append(overlay);
 const disposeChevrons=observePremiumChevrons(panel);
 function close(){if(!overlay.isConnected)return;disposeChevrons();overlay.remove();onClose?.();if(underlying)underlying.inert=inert;if(previous?.isConnected&&valid())previous.focus({preventScroll:true});}
 exit.onclick=back.onclick=close;
 overlay.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}
  if(event.key==='Tab'){
   const items=[...panel.querySelectorAll('button,input,select,summary,[tabindex="0"]')].filter(n=>!n.disabled&&n.getClientRects().length);
   const first=items[0],last=items.at(-1),active=owner.shadow.activeElement;
   if(event.shiftKey&&active===first||!event.shiftKey&&active===last){event.preventDefault();(event.shiftKey?last:first)?.focus();}
   event.stopPropagation();
  }
 });
 exit.focus({preventScroll:true});return {overlay,panel,body,footer,close};
}
