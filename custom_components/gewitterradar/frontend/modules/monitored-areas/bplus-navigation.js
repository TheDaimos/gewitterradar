import silverBack from '../fullscreen/compass-picker-chevron-left-silver.js';

/** Pin preference is independent of the currently feasible presentation. */
export function sidebarPresentation({width,height,pinned=false,open=false}={}){
 return pinned&&width>=1180&&height>=540?'docked':open?'overlay':'closed';
}
export function navigationState(initial='overview'){
 let current=initial;const history=[];
 return {get current(){return current;},get canBack(){return history.length>0;},
  visit(next,context){if(next===current)return false;history.push({view:current,context});current=next;return true;},
  back(){const previous=history.pop();if(!previous)return null;current=previous.view;return previous;}};
}
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(className)n.className=className;return n;};
const STYLES=`
#gr-ma-location-manager .gr-ma-bplus-shell{display:flex;flex:1;min-height:0;position:relative;overflow:hidden}
#gr-ma-location-manager .gr-ma-bplus-content{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0}
#gr-ma-location-manager .gr-ma-bplus-locations{display:flex;flex-direction:column;flex:1;min-height:0;min-width:0}
#gr-ma-location-manager .gr-ma-bplus-locations[hidden],#gr-ma-location-manager .gr-ma-bplus-home[hidden]{display:none!important}
#gr-ma-location-manager .gr-ma-bplus-bar{display:flex;align-items:center;gap:14px;padding:5px 16px;flex:none;min-height:45px;border-bottom:1px solid #927a4a40}
#gr-ma-location-manager .gr-ma-bplus-bar h3{margin:0;color:#e3ddcb;font:650 15px system-ui}
#gr-ma-location-manager .gr-ma-bplus-back{display:flex;align-items:center;gap:4px;background:transparent!important;border:0!important;box-shadow:none!important;min-height:44px!important;padding:0 6px!important;color:#d9e3eb!important}
#gr-ma-location-manager .gr-ma-bplus-back[hidden]{display:none!important}
#gr-ma-location-manager .gr-ma-bplus-back img{width:26px;height:26px;object-fit:contain;pointer-events:none}
#gr-ma-location-manager .gr-ma-bplus-open{display:grid;place-items:center;min-width:44px;min-height:44px;margin-right:10px;border:1px solid #9a7d45!important;background:linear-gradient(145deg,#34444b,#172b38)!important;color:#f1d8a1!important}
#gr-ma-location-manager .gr-ma-bplus-open svg{width:21px;height:21px}
#gr-ma-location-manager .gr-ma-bplus-drawer{width:226px;min-width:226px;display:flex;flex-direction:column;min-height:0;background:linear-gradient(160deg,#203441,#0b1c28);border-right:1px solid #b394595e;overflow:auto;scrollbar-width:thin;padding:12px;box-sizing:border-box}
#gr-ma-location-manager .gr-ma-bplus-drawer[hidden]{display:none!important}
#gr-ma-location-manager .gr-ma-bplus-shell[data-sidebar=overlay] .gr-ma-bplus-drawer{position:absolute;inset:0 auto 0 0;z-index:3;max-width:calc(100% - 44px);box-shadow:14px 0 30px #0008}
#gr-ma-location-manager .gr-ma-bplus-shade{position:absolute;inset:0;border:0!important;border-radius:0!important;background:#020a11c9!important;z-index:2;backdrop-filter:blur(2px)}
#gr-ma-location-manager .gr-ma-bplus-shade[hidden]{display:none!important}
#gr-ma-location-manager .gr-ma-bplus-drawer-head{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #977b4855;padding-bottom:7px;gap:5px}
#gr-ma-location-manager .gr-ma-bplus-drawer-head strong{font:650 12px system-ui;color:#e8d9b8}
#gr-ma-location-manager .gr-ma-bplus-pin{min-width:44px;min-height:44px;padding:7px!important;border-color:#967a4a!important;background:linear-gradient(#36444b,#132733)!important}
#gr-ma-location-manager .gr-ma-bplus-pin svg{width:25px;height:25px;display:block;filter:drop-shadow(0 1px 1px #0009)}
#gr-ma-location-manager .gr-ma-bplus-pin[aria-pressed=true]{box-shadow:inset 0 0 0 1px #f4cf89!important}
#gr-ma-location-manager .gr-ma-bplus-nav-group{padding:9px 0 0}
#gr-ma-location-manager .gr-ma-bplus-nav-group>strong{display:block;color:#aabfcb;font:650 10px system-ui;letter-spacing:.07em;margin:4px 5px 6px}
#gr-ma-location-manager .gr-ma-bplus-link{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;min-height:44px!important;text-align:left;font:13px system-ui!important;border:1px solid transparent!important;box-shadow:none!important;background:transparent!important;padding:8px!important;margin:3px 0;color:#d4e0e8!important;white-space:normal!important}
#gr-ma-location-manager .gr-ma-bplus-link[aria-current=page]{border-color:#a88b4c66!important;background:#2c414b!important;color:#f9e3b2!important}
#gr-ma-location-manager .gr-ma-bplus-forward{width:7px;height:7px;flex:none;display:inline-block;border-right:2px solid #c8a667;border-top:2px solid #e8ca85;transform:rotate(45deg);margin-right:4px}
#gr-ma-location-manager .gr-ma-bplus-home{flex:1;min-height:0;overflow:auto;padding:17px 19px;scrollbar-width:thin;overscroll-behavior:contain}
#gr-ma-location-manager .gr-ma-bplus-intro{margin:0 0 15px;color:#b8cad5;font:13px/1.5 system-ui}
#gr-ma-location-manager .gr-ma-bplus-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:13px;align-items:start}
#gr-ma-location-manager .gr-ma-bplus-card{border:1px solid #8a744a80;border-radius:12px;overflow:hidden;background:linear-gradient(145deg,#23384588,#0c1e2b)}
#gr-ma-location-manager .gr-ma-bplus-card h4{margin:0;padding:12px 14px;background:#a8925510;color:#e8cfa0;border-bottom:1px solid #65778355;font:650 13px system-ui}
#gr-ma-location-manager .gr-ma-bplus-card .gr-ma-bplus-link{width:calc(100% - 12px);margin:3px 6px;min-height:49px!important}
#gr-ma-location-manager .gr-ma-bplus-card .gr-ma-bplus-link small{display:block;margin-top:3px;font:11px/1.4 system-ui;color:#aebfca}
#gr-ma-location-manager .gr-ma-bplus-link:hover:not(:disabled){filter:brightness(1.13);background:#263e4d!important}
#gr-ma-location-manager :is(.gr-ma-bplus-card,.gr-ma-bplus-nav-group)[hidden]{display:none!important}
#gr-ma-location-manager .gr-ma-bplus-link[hidden]{display:none!important}
#gr-ma-location-manager :is(.gr-ma-bplus-open,.gr-ma-bplus-back,.gr-ma-bplus-link,.gr-ma-bplus-pin):focus-visible{outline:2px solid #a6d9fc!important;outline-offset:2px!important}
@media(max-width:600px){#gr-ma-location-manager .gr-ma-bplus-home{padding:12px 10px}#gr-ma-location-manager .gr-ma-bplus-grid{grid-template-columns:1fr}#gr-ma-location-manager .gr-ma-bplus-bar{padding:2px 9px}#gr-ma-location-manager .gr-ma-bplus-drawer{width:250px;min-width:0}#gr-ma-location-manager .gr-ma-bplus-locations .gr-ma-mobile-tabs{flex:none}}
@media(prefers-reduced-motion:reduce){#gr-ma-location-manager .gr-ma-bplus-shell *{transition:none!important;animation:none!important}}
`;

/** Moves existing manager nodes; never recreates forms or changes permissions. */
export function installBplusNavigation({root,panel,header,locations,actions,say=(de)=>de,activeElement=()=>document.activeElement}){
 const lifetime=new AbortController(),options={signal:lifetime.signal};
 const model=navigationState(),buttons=[],viewContexts=new Map();let pinned=false,open=false;
 const shell=el('div',null,'gr-ma-bplus-shell'),drawer=el('nav',null,'gr-ma-bplus-drawer');drawer.setAttribute('aria-label',say('Monitored-Areas-Navigation','Monitored Areas navigation'));
 const content=el('div',null,'gr-ma-bplus-content'),bar=el('div',null,'gr-ma-bplus-bar'),home=el('div',null,'gr-ma-bplus-home'),list=el('div',null,'gr-ma-bplus-locations');
 const style=el('style');style.textContent=STYLES;root.append(style);
 const toggle=el('button',null,'gr-ma-bplus-open');toggle.type='button';toggle.setAttribute('aria-label',say('Verwaltungsnavigation öffnen oder schließen','Toggle management navigation'));toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg>';header.prepend(toggle);
 header.querySelector('h2').textContent=say('Monitored Areas','Monitored Areas');panel.setAttribute('aria-label',say('Monitored Areas','Monitored Areas'));
 const back=el('button',null,'gr-ma-bplus-back');back.type='button';const arrow=el('img');arrow.src=silverBack;arrow.alt='';back.append(arrow,el('span',say('Zurück','Back')));
 const title=el('h3');title.tabIndex=-1;bar.append(back,title);
 const intro=el('p',say('Standorte verwalten und vorhandene Funktionen öffnen.','Manage locations and open available functions.'),'gr-ma-bplus-intro'),grid=el('div',null,'gr-ma-bplus-grid');home.append(intro,grid);
 const tabs=panel.querySelector('.gr-ma-mobile-tabs');for(const n of [tabs,...locations])if(n)list.append(n);
 content.append(bar,home,list);shell.append(content);panel.insertBefore(shell,panel.querySelector('.gr-ma-footer'));
 const shade=el('button',null,'gr-ma-bplus-shade');shade.type='button';shade.setAttribute('aria-label',say('Navigation schließen','Close navigation'));shell.prepend(shade,drawer);
 const drawerHead=el('div',null,'gr-ma-bplus-drawer-head'),pin=el('button',null,'gr-ma-bplus-pin');pin.type='button';pin.setAttribute('aria-label',say('Navigation auf breiten Displays anheften','Pin navigation on wide displays'));
 pin.innerHTML='<svg viewBox="0 0 28 28" aria-hidden="true"><defs><linearGradient id="ma-bplus-pin-metal" x2="1" y2="1"><stop stop-color="#fff0c1"/><stop offset=".38" stop-color="#d7b16a"/><stop offset=".7" stop-color="#87632f"/><stop offset="1" stop-color="#e8cb8e"/></linearGradient></defs><path d="M10 3h8v3l-1.6 1.5v5L21 17v2H15v6l-1 2-1-2v-6H7v-2l4.6-4.5v-5L10 6Z" fill="url(#ma-bplus-pin-metal)" stroke="#efcf8e" stroke-width=".65"/></svg>';
 drawerHead.append(el('strong',say('Verwaltung','Management')),pin);drawer.append(drawerHead);
 const route={id:'locations',group:say('Standorte','Locations'),label:say('Standortverwaltung','Location manager'),note:say('Suche, Auswahl und Details','Search, selection and details'),run:()=>visit('locations')};
 const entries=[{id:'overview',group:say('Orientierung','Overview'),label:say('Verwaltungsübersicht','Management overview'),run:()=>visit('overview')},route,...actions];
 const groups=new Map();
 for(const action of entries){
  if(!groups.has(action.group))groups.set(action.group,[]);groups.get(action.group).push(action);
 }
 function makeButton(action,card=false){const b=el('button',null,'gr-ma-bplus-link');b.type='button';b.dataset.bplusAction=action.id;const text=el('span',action.label);if(card&&action.note)text.append(el('small',action.note));const next=el('span',null,'gr-ma-bplus-forward');next.setAttribute('aria-hidden','true');b.append(text,next);b.addEventListener('click',()=>{if(b.disabled)return;open=false;sync();Promise.resolve().then(()=>action.run(b)).catch(error=>{const message=el('p',say('Ansicht konnte nicht geöffnet werden. Vorhandene Daten bleiben unverändert.','Could not open view. Existing data remains unchanged.'));message.setAttribute('role','alert');home.prepend(message);});},options);buttons.push({action,b});return b;}
 for(const [name,entries] of groups){const group=el('div',null,'gr-ma-bplus-nav-group');group.append(el('strong',name));entries.forEach(a=>group.append(makeButton(a)));drawer.append(group);const choices=entries.filter(a=>a.id!=='overview');if(choices.length){const card=el('section',null,'gr-ma-bplus-card');card.append(el('h4',name));choices.forEach(a=>card.append(makeButton(a,true)));grid.append(card);}}
 function capture(){return {focus:activeElement(),scroll:[...content.querySelectorAll('*')].filter(n=>n.scrollTop||n.scrollLeft).map(n=>[n,n.scrollTop,n.scrollLeft]),details:[...content.querySelectorAll('details')].map(n=>[n,n.open])};}
 function restore(saved){if(!saved)return;for(const [n,top,left] of saved.scroll||[])if(n.isConnected){n.scrollTop=top;n.scrollLeft=left;}for(const [n,value] of saved.details||[])if(n.isConnected)n.open=value;if(saved.focus?.isConnected&&saved.focus.getClientRects().length)saved.focus.focus({preventScroll:true});else title.focus({preventScroll:true});}
 function visit(next){if(!model.visit(next,capture()))return;renderView();restore(viewContexts.get(next));}
 function renderView(){viewContexts.set(home.hidden?'locations':'overview',capture());home.hidden=model.current!=='overview';list.hidden=model.current!=='locations';title.textContent=model.current==='locations'?route.label:say('Verwaltungsübersicht','Management overview');back.hidden=!model.canBack;buttons.forEach(({action,b})=>{if(action.id===model.current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});refresh();}
 function refresh(){for(const {action,b} of buttons){b.disabled=action.disabled?.()===true;b.hidden=action.hidden?.()===true;}for(const group of [...drawer.querySelectorAll('.gr-ma-bplus-nav-group'),...grid.children])group.hidden=[...group.querySelectorAll('.gr-ma-bplus-link')].every(b=>b.hidden);}
 function sync(){const view=sidebarPresentation({width:globalThis.visualViewport?.width||innerWidth,height:globalThis.visualViewport?.height||innerHeight,pinned,open});shell.dataset.sidebar=view;drawer.hidden=view==='closed';drawer.inert=view==='closed';shade.hidden=view!=='overlay';content.inert=view==='overlay';pin.setAttribute('aria-pressed',String(pinned));toggle.setAttribute('aria-expanded',String(view!=='closed'));}
 toggle.addEventListener('click',()=>{if(shell.dataset.sidebar==='docked'){pinned=false;open=false;}else open=!open;sync();if(open)drawer.querySelector('.gr-ma-bplus-link')?.focus();},options);
 shade.addEventListener('click',()=>{open=false;sync();toggle.focus();},options);
 pin.addEventListener('click',()=>{pinned=!pinned;open=false;sync();if(shell.dataset.sidebar==='closed')toggle.focus();},options);
 back.addEventListener('click',()=>{viewContexts.set(model.current,capture());const prior=model.back();if(!prior)return;renderView();restore(prior.context);},options);
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&shell.dataset.sidebar==='overlay'){event.preventDefault();event.stopImmediatePropagation();open=false;sync();toggle.focus();}}, {...options,capture:true});
 globalThis.addEventListener('resize',sync,options);globalThis.visualViewport?.addEventListener('resize',sync,options);
 const dockMedia=matchMedia('(min-width:1180px) and (min-height:540px)');dockMedia.addEventListener('change',sync,options);
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(sync):null;resize?.observe(panel);
 renderView();sync();
 return {refresh,visit,get current(){return model.current;},focus:()=>title.focus({preventScroll:true}),dispose(){lifetime.abort();resize?.disconnect();content.inert=false;drawer.inert=false;}};
}
