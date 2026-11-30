import {FRAMELESS_CLOSE_STYLES,PREMIUM_CLOSE} from '../weather/premium-ui.js?v=41441r1';
export const element=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
export function premiumDialog(owner,title,{anchor,valid=()=>true,onClose}={}){
 const overlay=element('div');overlay.className='gr-ma039-overlay';
 const panel=element('section');panel.className='gr-ma039-panel';panel.role='dialog';panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);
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
 `+FRAMELESS_CLOSE_STYLES;
 overlay.append(style,panel);
 const previous=anchor||owner.shadow.activeElement;
 const underlying=previous?.closest('[role=dialog]');const inert=underlying?.inert;
 if(underlying)underlying.inert=true;
 const portal=owner.shadow.getElementById('map-fullscreen-dialog')?.open?owner.shadow.getElementById('map-fullscreen-dialog'):owner.shadow.getElementById('settings-backdrop')?.classList.contains('open')?owner.shadow.getElementById('settings-backdrop'):owner.shadow;
 portal.append(overlay);
 function close(){if(!overlay.isConnected)return;overlay.remove();onClose?.();if(underlying)underlying.inert=inert;if(previous?.isConnected&&valid())previous.focus({preventScroll:true});}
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
