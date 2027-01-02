import {translate} from './i18n.js?v=41489r1';
/** Smartphone presentation only. Existing controls, records and mutation ports stay authoritative. */
export const MOBILE_WORKSPACE_STYLES=`
.gr-ma-mobile-tabs,.gr-ma-more>summary{display:none}.gr-ma-more,.gr-ma-more-body{display:contents}.gr-ma-batch-count{display:none;font:650 12px system-ui;color:#d9e8f4}
@media(max-width:600px),(max-width:1000px) and (max-height:500px){
 .gr-ma-manager{padding:max(6px,env(safe-area-inset-top),var(--gr-safe-top,0px)) max(6px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom),var(--gr-safe-bottom,0px)) max(6px,env(safe-area-inset-left))!important;box-sizing:border-box}
 .gr-ma-manager .gr-ma-panel{width:100%!important;height:100%!important;max-height:100%!important;padding:0!important;min-height:0}
 .gr-ma-panel>header{padding:7px 10px!important;flex:none}.gr-ma-panel>header h2{font-size:18px!important}.gr-ma-panel>header small{display:none}
 .gr-ma-mobile-tabs{display:flex;gap:4px;padding:5px 8px;flex:none}.gr-ma-mobile-tabs button{flex:1;min-width:0}.gr-ma-mobile-tabs button[aria-selected=true]{border-color:#59b7f4!important;background:#153b58!important}
 .gr-ma-panel .gr-ma-tools{margin:0!important;padding:4px 8px!important;flex:none;gap:4px!important}.gr-ma-tools-filter-row{display:flex;gap:5px}.gr-ma-tools-filter-row input{width:0;flex:1;min-width:0!important}.gr-ma-tools-filter-row select{width:108px;min-width:0;font-size:12px;padding:5px}
 .gr-ma-panel .gr-ma-tools-filter-row{display:flex!important;flex-direction:row!important}.gr-ma-panel .gr-ma-tools-filter-row select{width:108px!important;flex:0 0 108px!important}.gr-ma-tools-action-row{display:flex!important;position:relative;gap:5px!important}.gr-ma-tools-action-row>button{flex:1;min-width:0;padding:5px!important;font-size:12px!important}.gr-ma-more{display:block;position:relative;flex:none}.gr-ma-more>summary{display:flex;align-items:center;justify-content:center;min-height:38px;box-sizing:border-box;padding:5px 9px;border:1px solid #46667b;border-radius:9px;cursor:pointer;list-style:none;background:#102736}.gr-ma-more>summary::-webkit-details-marker{display:none}.gr-ma-more>summary:focus-visible{outline:2px solid #ffe4a0;outline-offset:1px}
 .gr-ma-more-body{display:none;position:absolute;right:0;top:42px;width:210px;max-height:50dvh;overflow:auto;padding:8px;z-index:15;border:1px solid #a48a56;border-radius:10px;background:#0b1c28;box-shadow:0 6px 20px #000b}.gr-ma-more[open]>.gr-ma-more-body{display:grid;gap:5px}.gr-ma-more-body>button{text-align:left}.gr-ma-panel .gr-ma-alphabet{display:none!important}.gr-ma-panel[data-alphabet=true] .gr-ma-alphabet:not([hidden]){display:flex!important;max-height:40px}
 .gr-ma-panel[data-mobile-pane=details] .gr-ma-tools-filter-row,.gr-ma-panel[data-mobile-pane=details][data-alphabet] .gr-ma-alphabet{display:none!important}
 .gr-ma-panel .gr-ma-workspace{display:block!important;flex:1;min-height:0;padding:4px 8px 6px!important;overflow:hidden}
 .gr-ma-workspace>.gr-ma-list,.gr-ma-workspace>.gr-ma-context-panel{height:100%;max-height:100%;min-height:0;box-sizing:border-box;overflow:auto!important}
 .gr-ma-panel[data-mobile-pane=list] .gr-ma-context-panel,.gr-ma-panel[data-mobile-pane=details] .gr-ma-workspace>.gr-ma-list{display:none!important}
 .gr-ma-panel .gr-ma-row{grid-template-columns:20px minmax(0,1fr) 70px!important;grid-template-rows:40px!important;padding:3px 5px!important;gap:3px!important;min-height:46px!important;margin:4px 0!important;align-items:center!important}
 .gr-ma-panel .gr-ma-row>.gr-ma-row-main{display:flex;grid-column:2;grid-row:1;min-width:0;align-items:center;gap:0}.gr-ma-panel .gr-ma-row .gr-ma-place-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;overflow-wrap:normal!important;min-width:0;flex:1;text-align:left;padding:4px!important;font-size:13px!important}
 .gr-ma-panel .gr-ma-row .gr-ma-row-coordinates{display:flex;flex:none;grid-row:1;grid-column:auto}.gr-ma-row-coordinates:before,.gr-ma-row-coordinates small{display:none!important}.gr-ma-panel .gr-ma-row-copy{width:28px!important;height:38px!important;padding:2px!important}.gr-ma-row-copy img{width:23px!important;height:23px!important}.gr-ma-panel .gr-ma-row>.gr-ma-actions{grid-column:3!important;grid-row:1;gap:0!important;flex-wrap:nowrap!important}.gr-ma-context>summary{min-width:30px!important;padding:0!important}.gr-ma-status-eye{width:38px!important;height:40px!important}.gr-ma-status-eye img{width:33px!important;height:33px!important}
 .gr-ma-panel .gr-ma-accordion{margin:3px 0}.gr-ma-panel .gr-ma-accordion>summary{padding:7px 6px;font-size:12px}.gr-ma-panel .gr-ma-group-selected{font-size:10px}
 .gr-ma-panel .gr-ma-batch-toolbar{display:flex!important;flex:none;padding:4px 8px;gap:4px;align-items:center;flex-wrap:nowrap!important}.gr-ma-batch-count{display:block;flex:none;max-width:65px;font-size:10px}.gr-ma-batch-toolbar button{width:auto!important;flex:1;min-width:0;min-height:34px!important;padding:4px 6px!important;font-size:11px!important}.gr-ma-batch-toolbar button:disabled{display:none}.gr-ma-panel .gr-ma-footer{flex:none;padding:3px 8px max(3px,env(safe-area-inset-bottom))!important}.gr-ma-panel .gr-ma-footer p{margin:0;max-height:30px;overflow:auto;font-size:10px;line-height:1.35}
 .gr-ma-context-panel .gr-ma-detail{height:auto;min-height:100%;max-height:none!important}.gr-ma-context-panel .gr-ma-detail-head{display:flex!important}.gr-ma-context-panel .gr-ma-detail-head strong{overflow-wrap:anywhere}.gr-ma-context-panel .gr-ma-detail-themes{grid-template-columns:repeat(2,minmax(0,1fr))!important}.gr-ma-context-panel .gr-ma-detail-theme{min-height:52px!important}.gr-ma-context-panel .gr-ma-hero{display:none!important}.gr-ma-context-panel .gr-ma-detail-intro{overflow-wrap:anywhere}
}

/* MA-045: stable action columns, content-sized details; only smartphone MA. */
@media(max-width:600px),(max-width:1000px) and (max-height:500px){
 .gr-ma-panel .gr-ma-row{grid-template-columns:30px minmax(0,1fr) 40px 40px 40px!important;grid-template-rows:40px!important;gap:4px!important;min-height:46px!important;padding:2px 4px!important;margin:2px 0!important}
 .gr-ma-panel .gr-ma-row>.gr-ma-row-main,.gr-ma-panel .gr-ma-row>.gr-ma-actions,.gr-ma-panel .gr-ma-row .gr-ma-row-coordinates{display:contents!important}
 .gr-ma-panel .gr-ma-row>.gr-ma-row-selection{grid-column:1;grid-row:1;display:grid;place-items:center;min-height:40px;cursor:pointer}
 .gr-ma-panel .gr-ma-row .gr-ma-row-selection input{width:18px;height:18px;margin:0;accent-color:#69bdf2}
 .gr-ma-panel .gr-ma-row .gr-ma-place-name{grid-column:2;grid-row:1;max-width:100%;width:100%;min-height:40px!important}
 .gr-ma-panel .gr-ma-row .gr-ma-row-copy{grid-column:3;grid-row:1;width:40px!important;height:40px!important;padding:5px!important}.gr-ma-panel .gr-ma-row-copy img{width:25px!important;height:25px!important}
 .gr-ma-panel .gr-ma-row .gr-ma-context{grid-column:4;grid-row:1;min-width:0}.gr-ma-panel .gr-ma-context>summary{width:40px;min-width:40px!important;min-height:40px!important;box-sizing:border-box}
 .gr-ma-panel .gr-ma-row .gr-ma-status-eye{grid-column:5;grid-row:1;width:40px!important;height:40px!important}.gr-ma-panel .gr-ma-status-eye img{width:32px!important;height:32px!important}
 .gr-ma-panel .gr-ma-workspace>.gr-ma-list{padding:0 2px!important}.gr-ma-panel[data-alphabet=true] .gr-ma-alphabet:not([hidden]){max-height:48px}
 .gr-ma-panel[data-mobile-pane=details]{height:auto!important;align-self:start;max-height:100%!important}.gr-ma-panel[data-mobile-pane=details] .gr-ma-workspace{flex:0 1 auto}
 .gr-ma-panel[data-mobile-pane=details] .gr-ma-context-panel{height:auto;max-height:none}.gr-ma-context-panel .gr-ma-detail{min-height:0!important;height:auto}
 .gr-ma-context-panel .gr-ma-functions{margin-bottom:4px}.gr-ma-context-panel .gr-ma-detail-details{padding-bottom:8px}
 .gr-ma-topic-panel[data-topic=location] .gr-ma-coordinate-line{display:grid;grid-template-columns:minmax(0,1fr) 40px;gap:8px;font-size:13px;font-variant-numeric:tabular-nums}
 .gr-ma-topic-panel[data-topic=location] .gr-ma-coordinate-copy{width:40px!important;height:40px!important;min-width:40px!important;padding:4px!important}
 .gr-ma-topic-panel[data-topic=location] .gr-ma-detail-grid{background:transparent;border:0;border-bottom:1px solid #40596966;border-radius:0;padding:7px 0;font-size:12px;grid-template-columns:auto minmax(0,1fr);gap:10px}
 .gr-ma-topic-panel[data-topic=location] .gr-ma-topic-save{min-height:38px!important;padding:7px 10px!important;margin-top:8px;font-size:13px}
 .gr-ma-topic-overlay{overflow:hidden!important}.gr-ma-topic-panel{max-height:100%!important}
 .gr-ma-topic-panel .gr-ma-topic-head{padding:6px 12px;gap:3px 8px;min-height:0}.gr-ma-topic-panel .gr-ma-topic-head strong{font-size:19px}.gr-ma-topic-overlay .gr-ma-topic-head .gr-ma-nav-back{min-height:34px!important;padding:3px 5px!important}
}
.gr-ma-topic-overlay{font:14px/1.5 system-ui;color:#e3edf5}.gr-ma-topic-panel .gr-ma-coordinate-copy{display:grid;place-items:center;min-width:40px;width:40px;height:40px;padding:4px;cursor:pointer;border:0;background:transparent;box-shadow:none}.gr-ma-topic-panel .gr-ma-coordinate-copy:focus-visible{outline:2px solid #b9dfff;outline-offset:2px}
@media(min-width:601px){.gr-ma-row-selection{display:contents}}

`;
export function installMobileWorkspace({root,panel,header,tools,filterRow,actionRow,alphabet,reloadButton,profileButton,selectVisibleButton,selectionToolbar,list,context,onDetails,language='Deutsch'}){
 const say=(de,en)=>translate(language,de,en);
 const lifetime=new AbortController(),options={signal:lifetime.signal};let pane='list';
 const tabs=document.createElement('nav');tabs.className='gr-ma-mobile-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',say('Standortansicht','Location view'));
 list.id='gr-ma-mobile-list';context.id='gr-ma-mobile-context';
 const buttons=['list','details'].map((value,i)=>{const b=document.createElement('button');b.type='button';b.textContent=i?say('Standortdetails','Location details'):say('Standorte','Locations');b.setAttribute('role','tab');b.setAttribute('aria-controls',i?context.id:list.id);b.onclick=()=>show(value,true);tabs.append(b);return b;});
 header.after(tabs);
 const more=document.createElement('details');more.className='gr-ma-more';const summary=document.createElement('summary');summary.textContent=say('Mehr','More');summary.setAttribute('aria-label',say('Weitere Werkzeuge','More tools'));
 const body=document.createElement('div');body.className='gr-ma-more-body';const alpha=document.createElement('button');alpha.type='button';alpha.textContent=say('Alphabetfilter A–Z','Alphabet filter A–Z');alpha.setAttribute('aria-expanded','false');
 alpha.onclick=()=>{const open=panel.dataset.alphabet!=='true';panel.dataset.alphabet=String(open);alpha.setAttribute('aria-expanded',String(open));more.open=false;if(open)alphabet.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});};
 body.append(reloadButton,profileButton,selectVisibleButton,alpha);more.append(summary,body);actionRow.append(more);alpha.className='gr-ma-mobile-alpha';
 const phone=matchMedia('(max-width:600px), (max-width:1000px) and (max-height:500px)'),syncTools=()=>{more.open=!phone.matches;};phone.addEventListener('change',syncTools,options);syncTools();body.addEventListener('click',event=>{if(phone.matches&&event.target.closest('button'))more.open=false;});
 const extra=document.createElement('style');extra.textContent='@media(min-width:601px) and (min-height:501px),(min-width:1001px){.gr-ma-mobile-alpha{display:none!important}.gr-ma-tools-action-row>button:first-of-type{order:1}.gr-ma-tools-action-row>button:nth-of-type(2){order:2}.gr-ma-profile-action{order:3}.gr-ma-more-body>button:nth-child(3){order:4}}';tools.append(extra);
 const count=document.createElement('span');count.className='gr-ma-batch-count';selectionToolbar.prepend(count);
 function show(next,focus=false){pane=next;panel.dataset.mobilePane=next;buttons.forEach((b,i)=>{b.setAttribute('aria-selected',String((i?'details':'list')===next));b.tabIndex=(i?'details':'list')===next?0:-1;});if(next==='details')onDetails();if(focus)buttons[next==='details'?1:0].focus({preventScroll:true});}
 tabs.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();show(e.key==='Home'?'list':e.key==='End'?'details':pane==='list'?'details':'list',true);};
 bindMobileViewport(root,options);show('list');
 return {show,get compact(){return phone.matches;},get pane(){return pane;},update:total=>{count.textContent=total+' '+(say('ausgewählt','selected'));},dispose:()=>lifetime.abort()};
}
export function bindMobileViewport(root,options){
 const viewport=()=>{const v=globalThis.visualViewport;if((v?.width||innerWidth)<=600||((v?.width||innerWidth)<=1000&&(v?.height||innerHeight)<=500)){for(const [property,value] of Object.entries({top:(v?.offsetTop||0)+'px',left:(v?.offsetLeft||0)+'px',width:(v?.width||innerWidth)+'px',height:(v?.height||innerHeight)+'px',bottom:'auto',right:'auto'}))root.style.setProperty(property,value,'important');}else for(const property of ['top','left','width','height','bottom','right'])root.style.removeProperty(property);};
 globalThis.addEventListener('resize',viewport,options);globalThis.visualViewport?.addEventListener('resize',viewport,options);globalThis.visualViewport?.addEventListener('scroll',viewport,options);viewport();
}
