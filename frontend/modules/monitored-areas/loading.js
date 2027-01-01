import {translate} from './i18n.js?v=41472r1';
// Waiting indicator: golden ring with a lightning bolt. A percentage is only shown
// when the progress is really known; otherwise the elapsed seconds reassure.
// The animation uses transform and opacity only, so it keeps moving while busy.
const SVG='http://www.w3.org/2000/svg';
const STYLE=`
.gr-ma-load{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;padding:18px 8px;text-align:center}
.gr-ma-load[hidden]{display:none}
.gr-ma-load-dial{position:relative;width:84px;height:84px}
.gr-ma-load-dial svg{position:absolute;inset:0;width:100%;height:100%}
.gr-ma-load-spin{animation:gr-ma-spin 1.4s linear infinite;filter:drop-shadow(0 0 5px #e9b95e88)}
.gr-ma-load-bolt{animation:gr-ma-flash 1.4s ease-in-out infinite;transform-origin:center;filter:drop-shadow(0 0 6px #ffd877aa)}
.gr-ma-load-percent{position:absolute;inset:0;display:grid;place-items:center;color:#f7e1a8;font:700 18px system-ui;font-variant-numeric:tabular-nums}
.gr-ma-load-text{color:#f5dc9c;font:600 14px system-ui}
.gr-ma-load-time{color:#93a6b4;font:12px system-ui;min-height:16px}
@keyframes gr-ma-spin{to{transform:rotate(360deg)}}
@keyframes gr-ma-flash{0%,100%{opacity:.55;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
@media(prefers-reduced-motion:reduce){.gr-ma-load-spin,.gr-ma-load-bolt{animation-duration:4s}.gr-ma-load-bolt{animation-name:none}}
`;
const svg=(tag,attributes)=>{const node=document.createElementNS(SVG,tag);for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value);return node;};
// Lets the browser paint the indicator before a long calculation blocks it.
export const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve)));

export function createLoader({en=false,delay=250,language=en?'English':'Deutsch'}={}){
 const t=(de,english)=>translate(language,de,english);
 const make=(name,className,text)=>{const node=document.createElement(name);node.className=className;if(text)node.textContent=text;return node;};
 const element=make('div','gr-ma-load');element.hidden=true;element.setAttribute('role','status');
 const style=document.createElement('style');style.textContent=STYLE;
 const dial=make('div','gr-ma-load-dial');dial.setAttribute('aria-hidden','true');
 const track=svg('svg',{viewBox:'0 0 84 84'});track.append(svg('circle',{cx:42,cy:42,r:36,fill:'none',stroke:'#2b3f4e','stroke-width':6}));
 const spin=svg('svg',{viewBox:'0 0 84 84',class:'gr-ma-load-spin'});spin.append(svg('path',{d:'M42 6a36 36 0 0 1 36 36',fill:'none',stroke:'#e9bf6a','stroke-width':6,'stroke-linecap':'round'}));
 const arc=svg('svg',{viewBox:'0 0 84 84'}),value=svg('circle',{cx:42,cy:42,r:36,fill:'none',stroke:'#f3d58e','stroke-width':6,'stroke-linecap':'round','stroke-dasharray':'226.2','stroke-dashoffset':'226.2',transform:'rotate(-90 42 42)'});arc.append(value);
 const bolt=svg('svg',{viewBox:'0 0 84 84',class:'gr-ma-load-bolt'});bolt.append(svg('path',{d:'M46 20 28 46h12l-4 18 20-28H43Z',fill:'#ffd877'}));
 const percent=make('div','gr-ma-load-percent'),text=make('div','gr-ma-load-text'),time=make('div','gr-ma-load-time');
 time.setAttribute('aria-hidden','true');dial.append(track,arc,spin,bolt,percent);element.append(style,dial,text,time);
 let pending=null,ticker=null,since=0;
 const stop=()=>{clearTimeout(pending);clearInterval(ticker);pending=ticker=null;element.hidden=true;};
 function start(label){
  stop();since=Date.now();text.textContent=label;time.textContent='';percent.textContent='';percent.hidden=true;arc.style.display='none';bolt.style.display='';
  pending=setTimeout(()=>{element.hidden=false;},delay);
  ticker=setInterval(()=>{if(!element.isConnected&&!element.hidden){stop();return;}
   const seconds=Math.round((Date.now()-since)/1000);
   if(seconds>=3)time.textContent=t(`seit ${seconds} s`,`${seconds} s`)+(seconds>=15?' · '+t('läuft noch','still working'):'');},1000);
 }
 // Known progress only; done/total must be counted values.
 function progress(done,total,label){
  if(!ticker)start(label??'');
  if(label)text.textContent=label;
  if(!(total>0))return;
  const share=Math.max(0,Math.min(1,done/total));
  percent.textContent=Math.floor(share*100)+' %';percent.hidden=false;arc.style.display='';bolt.style.display='none';
  value.setAttribute('stroke-dashoffset',String(226.2*(1-share)));
 }
 return {element,start,progress,stop};
}
