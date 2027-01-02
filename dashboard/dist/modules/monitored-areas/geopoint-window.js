import {translate} from './i18n.js?v=41487r1';
import {MA_PREMIUM_FRAME_STYLES,mountLocationLayer} from './premium-dialog.js?v=41487r1';
// MA-026: show the existing Weather Engine GeoPoint output above MA dialogs.
// All values are read from the real inspector, never synthesized here.
const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=String(text);return el;};
export function readGeoPointSnapshot(source){
 if(!source||source.hidden)return null;
 return {heading:'Geo · Information',
 lines:[...source.querySelectorAll('p')].map(p=>p.textContent?.trim()).filter(Boolean)};
}
export function openGeoPointWindow(owner,{source,verifyContext}={}){
 if(!owner?.shadow||typeof verifyContext!=='function'||!verifyContext())return null;
 const data=readGeoPointSnapshot(source);if(!data)return null;
 const previous=owner.shadow.getElementById('gr-ma-geopoint-window');
 previous?.__dispose?.();previous?.remove();
 const returnFocus=owner.shadow.activeElement||document.activeElement;
 const language=owner._languageValue?.()||'Deutsch';
 const backText=translate(language,'Zurück','Back'),closeText=translate(language,'Schließen','Close');
 const root=node('div');root.id='gr-ma-geopoint-window';
 const style=node('style');style.textContent=`#gr-ma-geopoint-window{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:#02070be6;padding:12px;box-sizing:border-box;backdrop-filter:blur(8px)}
#gr-ma-geopoint-window .panel{width:min(720px,100%);max-height:calc(100dvh - 24px);box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;border:2px solid #d5b16b;border-radius:20px;background:linear-gradient(180deg,#22313e,#081520 85%);color:#e9dfc8;font:14px/1.5 system-ui;box-shadow:0 24px 75px #000b;padding:15px}
#gr-ma-geopoint-window header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-shrink:0;border-bottom:1px solid #987749;padding-bottom:10px}
#gr-ma-geopoint-window header strong{font:clamp(22px,3vw,29px) Georgia,serif;color:#f5dcad}
#gr-ma-geopoint-window .close-premium{min-width:44px;width:44px;min-height:44px;border:0;background:transparent;padding:0;display:grid;place-items:center;cursor:pointer}
#gr-ma-geopoint-window .close-premium img{width:34px;height:34px;object-fit:contain;pointer-events:none}
#gr-ma-geopoint-window .back{appearance:none;display:inline-flex;align-items:center;gap:14px;min-height:44px;border:0;background:transparent;color:#eed08a;font:700 14px system-ui;align-self:flex-start;padding:5px 13px;cursor:pointer}
#gr-ma-geopoint-window .chevron{display:inline-block;width:11px;height:11px;border-left:3px solid #e6b961;border-bottom:3px solid #e6b961;transform:rotate(45deg)}
#gr-ma-geopoint-window button:focus-visible{outline:2px solid #ffe4a0;outline-offset:2px}
#gr-ma-geopoint-window .contents{min-height:0;overflow-y:auto;overscroll-behavior:contain;contain:paint;scrollbar-width:thin;padding:8px 0}
#gr-ma-geopoint-window .contents p{margin:7px 0;padding:12px 14px;border:1px solid #94774780;border-radius:10px;background:linear-gradient(145deg,#172e3b,#0c1a28);overflow-wrap:anywhere;white-space:pre-wrap;font-variant-numeric:tabular-nums}
/* GR-038 CLOSE START */
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close),:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):is(:hover,:active,:focus,:focus-visible,:disabled,[data-ma-tapped],[data-gr-pressed]){border:0!important;outline:0!important;outline-offset:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;appearance:none!important;-webkit-appearance:none!important;-webkit-tap-highlight-color:transparent!important}
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close)>:is(img,span,svg){border:0!important;outline:0!important;box-shadow:none!important}
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):focus-visible{filter:brightness(1.4) saturate(.8)!important}
:is(button.settings-close-premium,button.gr-premium-action[data-premium-action="close"],button.gr-ma-topic-close,button.close-premium):hover{filter:brightness(1.15)}
/* GR-038 CLOSE END */
`;
 style.textContent+=MA_PREMIUM_FRAME_STYLES;
 const panel=node('section');panel.className='panel gr-ma-premium-frame';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',data.heading);
 const close=()=>{releaseLayer();root.remove();if(returnFocus?.isConnected)returnFocus.focus?.({preventScroll:true});};
 root.__dispose=close;
 const button=(label)=>{const b=node('button');b.type='button';b.setAttribute('aria-label',label);b.addEventListener('click',close);return b;};
 const header=node('header');header.append(node('strong',data.heading));
 const exit=button(closeText);exit.className='close-premium';const img=node('img');
 img.src=new URL('../../assets/gewitterradar-close-round-gold-hires.png',import.meta.url).href;img.alt='';img.draggable=false;exit.append(img);header.append(exit);
 const back=button(backText);back.className='back';const arrow=node('span');arrow.className='chevron';arrow.setAttribute('aria-hidden','true');back.append(arrow,node('span',backText));
 const contents=node('div');contents.className='contents';for(const line of data.lines)contents.append(node('p',line));
 panel.append(header,back,contents);root.append(style,panel);
 const releaseLayer=mountLocationLayer(owner,root,{anchor:returnFocus});
 source.hidden=true; // hide only the duplicate map-card visual
 root.addEventListener('click',e=>{if(e.target===root)close();});
 root.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
   if(e.key!=='Tab')return;
   const active=owner.shadow.activeElement||document.activeElement;
   if(e.shiftKey&&active===exit){e.preventDefault();back.focus();}
   else if(!e.shiftKey&&active===back){e.preventDefault();exit.focus();}
 });
 back.focus({preventScroll:true});return root;
}
