/* Kartenengine wählbar: bisherige GewitterRadar-Karte (Leaflet) oder optionale Premium Map Engine (PME).

   Regeln
   - Vorgabe ist die bisherige Karte. Ohne PME läuft alles wie immer.
   - Leaflet bleibt immer das führende Kartenmodell: Alle Module (Cluster-Browser, Radien, Wetterabrufe, Legenden, Eye)
     arbeiten unverändert mit card._map. Zeichnet die PME, ist Leaflets Bild unsichtbar und ruht; seine Kamera läuft mit.
   - Dieses Modul liest nur fertige Ergebnisse der anderen Module. Es ruft keine Wetterdaten ab und bewertet nichts.
   - Bei jeder Störung zeichnet wieder die bisherige Karte. Die Wahl bleibt gespeichert, der Grund steht in den Einstellungen.
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer. */
import {APPLICATION_RELEASE} from '../../version.js?v=41483r1';
import {mapEngineText} from './map-engine-locales.js?v=41451r1';
import {LUNAR_MASTERS} from '../lunar-engine/lunar-masters.js?v=41452r1';

export const PME_DOMAIN='premium_map_engine',PME_CLIENT='/premium_map_engine/client.js';
export const ENGINE_STORAGE_KEY='gewitterradar:map-engine:v1';
export const RETRY_DELAYS=Object.freeze([15000,60000,300000]); // höchstens drei selbsttätige Versuche
const LIMITS={handshakeTimeout:6000,loadTimeout:30000,readyTimeout:45000};
const REQUEST={required:['core.map','data.gewitterradar','lightning.clusters'],optional:['precipitation.radar_tiles','wind.flow','synoptic.pressure','synoptic.temperature','celestial.sun_moon','celestial.stars','atmosphere.clouds','atmosphere.motion','lightning.event_flash','lightning.atmospheric','terrain.relief3d'],dataContracts:{'pme.layers':[1],'weather_router.consumer':[1,2]}};
export const THEMES=Object.freeze([['mitternacht','dark'],['graphit','dark'],['meteo-dark','dark'],['aurora-dark','dark'],['horizont','dark'],['platin','light'],['bronze','light'],['meteo-light','light'],['aurora-light','light'],['aurora-color','light']]);
const STARS=['figures','stars','off'],TERRAIN=['off','shade','3d'];
/** Darstellungsaufwand. ratio = höchste Pixeldichte der Karte, clouds/motion = Wolkenstufe und -bewegung der PME. */
export const DETAIL=Object.freeze({auto:{ratio:2,clouds:'auto',motion:'calm',wind:140,storms:16},fast:{ratio:1.25,clouds:'eco',motion:'static',wind:80,storms:8},high:{ratio:3,clouds:'high',motion:'calm',wind:140,storms:24}});
export const DEFAULTS=Object.freeze({engine:'own',theme:'mitternacht',sky:true,stars:'figures',storms:true,detail:'auto',terrain:'shade'});
const TICK_MS=1000,SKY_MS=60000,CONTEXT_MS=12000;

/* ---------- Einstellung, je Gerät ---------- */
export function normalizeEngineConfig(value){
 const v=value&&typeof value==='object'?value:{};
 return {engine:v.engine==='pme'?'pme':'own',theme:THEMES.some(([id])=>id===v.theme)?v.theme:DEFAULTS.theme,sky:v.sky!==false,stars:STARS.includes(v.stars)?v.stars:DEFAULTS.stars,storms:v.storms!==false,detail:Object.hasOwn(DETAIL,v.detail)?v.detail:DEFAULTS.detail,terrain:TERRAIN.includes(v.terrain)?v.terrain:DEFAULTS.terrain};
}
let volatile=null;
export function readEngineConfig(){try{return normalizeEngineConfig(JSON.parse(globalThis.localStorage.getItem(ENGINE_STORAGE_KEY)));}catch{return normalizeEngineConfig(volatile);}}
function saveEngineConfig(config){volatile=config;try{globalThis.localStorage.setItem(ENGINE_STORAGE_KEY,JSON.stringify(config));}catch{}}

/** Gelände aus den Höhendaten der PME (Mitteleuropa). Ohne geladene Höhendaten bleibt die Karte flach. */
export const terrainScene=config=>({shading:config.terrain!=='off',shadingStrength:THEMES.some(([id,kind])=>id===config.theme&&kind==='dark')?1.7:.8,terrain:config.terrain==='3d',exaggeration:1});

/* ---------- Texte ---------- */
const textOf=card=>mapEngineText(card._languageValue?.()||'Deutsch');
const reasonText=(t,code)=>t.reasons[code]||t.reasons.other;
/* Vorübergehend: Ein späterer Versuch kann gelingen. Unverträgliche Fassungen werden nie von selbst erneut versucht. */
export const isTemporary=code=>['pme.not_installed','pme.unavailable','module.load_failed','browser.context_lost'].includes(code);

/* ---------- Zustand je Karte ---------- */
const sessions=new WeakMap();
const fail=code=>Object.assign(new Error(code),{code});
const hassOf=card=>card?._hass||null;
const installed=card=>!!card._pmeHost||!!hassOf(card)?.config?.components?.includes?.(PME_DOMAIN);
export const mapEngineState=card=>{const s=sessions.get(card);return {engine:s?.view?'pme':'own',phase:s?.phase||'off',code:s?.code||null,wanted:readEngineConfig().engine,missing:s?missingLayers(card):[],pmeVersion:s?.version||null,applied:s?.applied||0};};

/** Laufende Premiumkarte (Karte, Engine) und ihre MapLibre-Karte, für Diagnose und Prüfungen. */
export const mapEngineView=card=>sessions.get(card)?.view||null;
export const mapEngineRaw=card=>mapEngineView(card)?.raw.map||null;
/** Gemerkte Gewitterwolken, nur für Prüfungen; nicht Teil von Exporten. */
export const mapEngineStorms=card=>(sessions.get(card)?.storms||[]).map(({id,form,bearing,radiusKm,n})=>({id,form,bearing,radiusKm,n}));

/* ---------- Kamera: Leaflet zählt den Zoom um eins höher als MapLibre ---------- */
export const toPmeZoom=zoom=>zoom-1;
export const toLeafletZoom=zoom=>zoom+1;

/* ---------- Eingaben aus den vorhandenen Modulen, ohne eigene Abrufe ---------- */
export function lightningInput(card,now=Date.now()){
 const home=card._home(),observation=card._observationRadiusValue(),storm=Math.min(card._stormRadiusValue(),observation),danger=Math.min(card._dangerRadiusValue(),storm);
 const visible=card._weatherStormVisible?.()!==false,grouped=hassOf(card)?.states?.[card._mapGroupingEntity?.()]?.state!=='off',intensity=Number(card._auraIntensityValue?.())||0;
 const strikes=visible?(card._mapHistory||[]).filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)):[];
 return {home:{lat:home.lat,lon:home.lon},radii:{observation,...(visible?{storm,danger}:{})},aura:card._auraEnabled?.()&&intensity>0?{width:Math.min(60,Math.max(15,Number(card._auraWidthValue?.())||30)),intensity:Math.min(70,intensity)}:false,
  strikes,now,profile:['early','balanced','late','classic'].includes(card._clusterResolutionProfileV40822)?card._clusterResolutionProfileV40822:'classic',grouped,mode:grouped?'cluster':'single',source:'Blitzortung'};
}
const alive=f=>!!f&&(f.deadline?f.deadline>Date.now():Date.parse(f.valid_until)>Date.now());
/** Nur was GewitterRadar gerade selbst zeigt und freigegeben hat. `from` ist das Ergebnis des Moduls: Nur ein neues Ergebnis zeichnet neu. */
export function weatherInput(card){
 const out=[],radar=card.__weatherRadarState,wind=card.__weatherWind,temperature=card.__weatherTemperature,synoptic=card.__weatherSynoptic;
 if(radar?.enabled&&radar.v2Snapshot?.contract_version===2)out.push({group:'radar',kind:'radar',from:radar.v2Snapshot,answer:radar.v2Snapshot,mode:['precise','soft'].includes(card._weatherDisplayStyle?.('precipitation'))?card._weatherDisplayStyle('precipitation'):'soft',opacity:card._weatherRadarEffectiveOpacity?.(1)??1});
 if(wind?.config?.visible&&wind.config.enabled&&alive(wind.field))out.push({group:'wind',kind:'wind',from:wind.field,answer:{status:'ready',frame:wind.field}});
 if(temperature?.config?.visible&&temperature.config.surface&&alive(temperature.field))out.push({group:'temperature',kind:'temperature',from:temperature.field,answer:{status:'ready',frame:temperature.field}});
 if(synoptic?.config?.visible)for(const part of ['isobars','centers','fronts'])if(synoptic.config[part]&&alive(synoptic.frames?.[part]))out.push({group:'synoptic-'+part,kind:'synoptic',from:synoptic.frames[part],answer:{status:'ready',frame:synoptic.frames[part]}});
 return out;
}
/* ---------- Gewitterwolken: Illustration an gemeldeten Blitzen ---------- */
const STORM_MINUTES=30;
const KM=111.2,cosLat=lat=>Math.max(.2,Math.cos(lat*Math.PI/180)),distanceKm=(a,b)=>Math.hypot((a.lat-b.lat)*KM,(a.lon-b.lon)*KM*cosLat(a.lat));
const STORM_REACH=52,STORM_KEEP=80,STORM_DRIFT=.8; // km je Wolke, höchstens gemerkte Wolken, km Bewegung je Abgleich
const hashOf=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);return (h^h>>>13)>>>0;};
/* Form nach Zufall aus der Kennung, gewichtet nach Zahl der Blitze beim Entstehen; nie dieselbe wie bei den nächsten Nachbarn. Reine Gestaltung, keine Einstufung. */
const STORM_FORMS={few:['growing','single','decaying','multi'],some:['single','multi','growing','decaying','line'],many:['multi','super','line','single']};
function formOf(cloud,clouds){
 const list=cloud.n>14?STORM_FORMS.many:cloud.n>3?STORM_FORMS.some:STORM_FORMS.few,near=clouds.filter(c=>c.form&&distanceKm(c,cloud)<260).sort((a,b)=>distanceKm(a,cloud)-distanceKm(b,cloud)).slice(0,2).map(c=>c.form),at=cloud.seed%list.length;
 for(let i=0;i<list.length;i++){const form=list[(at+i)%list.length];if(!near.includes(form))return form;}return list[at];
}
/** Wolken entstehen nur, wo in den letzten 30 Minuten Blitze gemeldet wurden. Lage aus den Blitzen; Form, Höhe und Größe sind Gestaltung.
    Eine Wolke behält Kennung, Form, Richtung und Größe in Kilometern, solange ihr Blitze zugeordnet sind. Zoomstufe und Ausschnitt ändern nichts daran.
    known: Ergebnis des vorigen Abgleichs. Kein Messwert, keine Vorhersage. */
export function stormAreas(strikes,{now=Date.now(),known=[]}={}){
 const recent=strikes.filter(s=>now-s.firstSeen>=0&&now-s.firstSeen<STORM_MINUTES*60000);if(!recent.length)return [];
 const clouds=known.map(c=>({...c,n:0,fresh:0,sumLat:0,sumLon:0})),free=new Map();
 const take=(c,s)=>{c.n++;c.sumLat+=s.lat;c.sumLon+=s.lon;if(now-s.firstSeen<600000)c.fresh++;};
 const nearest=(s,list)=>{let best=null,far=Infinity;for(const c of list){if(Math.abs(c.lat-s.lat)*KM>STORM_REACH*1.4)continue;const d=distanceKm(c,s);if(d<far){far=d;best=c;}}return best&&far<Math.max(STORM_REACH,best.radiusKm||0)?best:null;};
 for(const s of recent){const c=nearest(s,clouds);if(c)take(c,s);else{const k=Math.floor(s.lat*KM/40)+'/'+Math.floor(s.lon*KM*cosLat(Math.round(s.lat))/40);(free.get(k)||free.set(k,[]).get(k)).push(s);}}
 for(const [key,cell] of [...free].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]))){
  const rest=[];for(const s of cell){const c=nearest(s,clouds);if(c)take(c,s);else rest.push(s);}if(!rest.length)continue;
  const lat=rest.reduce((n,s)=>n+s.lat,0)/rest.length,lon=rest.reduce((n,s)=>n+s.lon,0)/rest.length;let id='gw-'+key.replace('/','_');while(clouds.some(c=>c.id===id))id+='b';
  const c={id,seed:hashOf(id),lat,lon,n:0,fresh:0,sumLat:0,sumLon:0};clouds.push(c);for(const s of rest)take(c,s);
 }
 const live=clouds.filter(c=>c.n).sort((a,b)=>b.n-a.n||a.id.localeCompare(b.id)).slice(0,STORM_KEEP);
 for(const c of live){
  const size=Math.min(62,20+9*Math.log2(1+c.n))*(.88+.24*(c.seed%101)/100),to={lat:c.sumLat/c.n,lon:c.sumLon/c.n};
  if(!c.form){c.lat=to.lat;c.lon=to.lon;c.radiusKm=size;c.form=formOf(c,live);c.bearing=40+(c.seed>>>8)%71;} // Schirme ziehen grob nach Osten, jede Wolke etwas anders
  else{const d=distanceKm(c,to),k=d>STORM_DRIFT?STORM_DRIFT/d:1;c.lat+=(to.lat-c.lat)*k;c.lon+=(to.lon-c.lon)*k;c.radiusKm+=Math.max(-.6,Math.min(.6,size-c.radiusKm));}
  delete c.sumLat;delete c.sumLon;
 }
 return live;
}
/** Auswahl für den Ausschnitt: schon gezeigte Wolken bleiben, danach die mit den meisten Blitzen. */
export function visibleStorms(clouds,{box=null,shown=[],limit=16}={}){
 const inside=c=>!box||(c.lat>box.south&&c.lat<box.north&&[0,360,-360].some(o=>c.lon+o>box.west&&c.lon+o<box.east)),keep=new Set(shown);
 return clouds.filter(inside).sort((a,b)=>keep.has(b.id)-keep.has(a.id)||b.n-a.n||a.id.localeCompare(b.id)).slice(0,limit);
}
const step=(v,n)=>Math.round(v*n)/n;
/** Gebiete für die PME. Ältere Engines kennen „form“ nicht und lassen es weg. */
export const stormLayer=clouds=>clouds.map(c=>({id:c.id,center:[step(c.lon,200),step(c.lat,200)],radiusKm:step(c.radiusKm,2),density:c.fresh>2?.88:c.fresh?.78:.6,style:'storm',form:c.form,bearingDeg:c.bearing}));
/** Aktivität je Wolke aus der gemeldeten Rate (Blitze je Minute der letzten zehn Minuten), logarithmisch wie in der PME; ohne frische Blitze keine. Steuert nur die Illustration. */
export const activityLevel=rate=>rate>0?Math.min(1,.45+.55*Math.log1p(rate)/Math.log(61)):0;
/** Satellitenwolken als Kachelquelle, so wie das Ebenenmenü sie freigegeben hat. */
export function satelliteInput(card){
 const g=card.__weatherGenericStates?.get('weather.satellite.clouds');if(!g?.enabled||!g.source||['failed','unavailable','aus'].includes(g.status))return null;
 return {...g.source,opacity:card._weatherDisplayOpacity?.('clouds',g.naturalOpacity??.65)??g.naturalOpacity??.65};
}
/** Eingeschaltete Ebenen, die die Premiumkarte noch nicht zeichnet. Sie werden benannt, nicht still weggelassen. */
export function missingLayers(card){
 const raster=id=>card.__weatherGenericStates?.get(id)?.enabled===true,wind=card.__weatherWind,temperature=card.__weatherTemperature,list=[];
 if(raster('weather.model.wind_10m.layer'))list.push('model_wind');
 if(wind?.config?.visible){if(wind.config.colorField)list.push('wind_colors');if(wind.config.enabled&&!alive(wind.field)&&wind.points?.length)list.push('points');}
 if(temperature?.config?.visible&&temperature.config.advection)list.push('advection');
 return list;
}
async function loadTile(card,url,{signal}={}){
 const at=new URL(url,location.href),headers={Accept:'image/png'};
 if(at.origin===location.origin){
  if(!at.pathname.startsWith('/api/weather_router/'))throw new Error('untrusted_tile_url');
  const auth=hassOf(card)?.connection?.options?.auth;if(auth?.expired)await auth.refreshAccessToken?.();
  const token=auth?.accessToken||hassOf(card)?.auth?.data?.access_token;if(!token)throw new Error('missing_opera_tile_authorization');headers.Authorization='Bearer '+token;
 }else if(at.protocol!=='https:')throw new Error('untrusted_tile_url');
 const r=await fetch(at.href,{signal,credentials:'omit',redirect:at.origin===location.origin?'error':'follow',headers});if(!r.ok)throw new Error('tile_http_'+r.status);return r.blob();
}

/* ---------- Mond: die zwei Master der Mondengine (Silber-Vollmond, registrierter Blutmond), auf die Scheibe zugeschnitten ----------
   V4.14.52: Der Blutmond am Kartenhimmel ist das echte Blutmond-Original statt eines eingefärbten Vollmonds. */
let moon=null;
function moonImages(){
 return moon??=(async()=>{
  const tier=LUNAR_MASTERS.tiers.normal;
  const make=async kind=>{const m=tier[kind],image=new Image();image.src=new URL('../../assets/moon/engine/'+m.file.split('/').pop(),import.meta.url).href;await image.decode();
   const d=m.disc,px=m.px,r=d.r*px,c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.imageSmoothingQuality='high';
   g.drawImage(image,d.cx*px-r,d.cy*px-r,2*r,2*r,0,0,512,512);
   return URL.createObjectURL(await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('moon')),'image/png')));};
  return {silver:await make('silver'),blood:await make('blood')};
 })().catch(()=>{moon=null;return null;});
}

/* ---------- Aufbau und Rückfall ---------- */
let clientLoader=()=>import(PME_CLIENT);
/** Nur für Prüfungen ohne Home Assistant. */
export function setPmeClientLoader(fn){clientLoader=fn||(()=>import(PME_CLIENT));}
const within=(promise,ms)=>{let t;return Promise.race([promise,new Promise((_,no)=>{t=setTimeout(()=>no(fail('pme.unavailable')),ms);})]).finally(()=>clearTimeout(t));};
function session(card){let s=sessions.get(card);if(!s){s={turn:0,phase:'off',tries:0,view:null,off:[],seen:new Map(),limited:new Set()};sessions.set(card,s);}return s;}

/** Karte ist da oder Einstellung wurde geändert. Mehrfacher Aufruf ist unschädlich. */
export function syncMapEngine(card){
 const map=card._map;if(!map||!card._mapReady||!card.isConnected)return;
 const config=readEngineConfig(),s=session(card);
 if(config.engine!=='pme'){clearTimeout(s.timer);s.tries=0;s.code=null;if(s.view||s.phase==='starting')stop(card,s);s.phase='off';return renderSettings(card);}
 if(s.view){applyLook(card,s,config);draw(card,s);return renderSettings(card);}
 if(s.phase==='off'||s.phase==='ready')void start(card,s,config);
}
/** Karte wird abgebaut (Ansicht verlassen). Beim Wiederkommen baut syncMapEngine neu auf. */
export function teardownMapEngine(card){const s=sessions.get(card);if(!s)return;clearTimeout(s.timer);stop(card,s);s.phase='off';}
export function retryMapEngine(card){const s=session(card);clearTimeout(s.timer);s.tries=0;s.code=null;if(!s.view)s.phase='off';syncMapEngine(card);}

async function start(card,s,config){
 const turn=++s.turn,live=()=>s.turn===turn&&card.isConnected&&!!card._map;let link=null;
 s.phase='starting';s.code=null;renderSettings(card);
 try{
  if(!installed(card))throw fail('pme.not_installed');
  const pme=await within(clientLoader(),10000).catch(e=>{throw fail(e?.code||'pme.unavailable');});s.version=pme.CLIENT_VERSION||null;
  link=await pme.connectPme(card._pmeHost||pme.hassHost(hassOf(card)),{consumer:{id:'gewitterradar',version:APPLICATION_RELEASE.version},instance:{id:card._mapWindowMode?'kartenfenster':'karte',kind:'card'},profile:'GR-DEV',...REQUEST},LIMITS);
  if(!live()){void link.dispose();return;}
  if(link.status==='fallback')throw fail(link.fallback?.reason||'pme.unavailable');
  await link.load();const images=config.sky?await moonImages():null;if(!live()){void link.dispose();return;}
  const map=card._map,center=map.getCenter(),host=document.createElement('div');
  host.className='gr-map-engine';host.dataset.grMapEngine='';host.style.cssText='position:absolute;inset:0;z-index:450;opacity:0;pointer-events:none';
  s.host=host;ensureStyle(card);map.getContainer().append(host);
  const view=await link.mount(host,{base:'openfreemap',themeId:config.theme,center:[center.lng,center.lat],zoom:toPmeZoom(map.getZoom()),pixelRatio:ratioOf(config),scene:terrainScene(config),radiusKm:Math.max(1,card._observationRadiusValue()),view:null,...(images?{moonImages:images}:{})});
  if(!live()){view.destroy();host.remove();void link.dispose();return;}
  s.link=link;s.view=view;s.seen.clear();s.storms=s.stormKey=s.satellite=s.detail=s.radar=null;s.stormAreas=[];s.limited=new Set((link.reasons||[]).filter(r=>r.code==='feature.missing').map(r=>r.detail));s.engine=view.engine?.PME_VERSION||null;s.tries=0;s.phase='active';
  takeOver(card,s);applyLook(card,s,config);draw(card,s);renderSettings(card);
 }catch(error){
  if(!live()){void link?.dispose();return;}
  const code=error?.code&&String(error.code).includes('.')?error.code:'core.init_failed';
  link?.reportFallback?.(code);s.link=link;release(card,s,code);
 }
}
/** Die Premiumkarte steht: Leaflets Bild ausblenden, Kameras koppeln, eigene Bedienelemente. */
function takeOver(card,s){
 const map=card._map,L=window.L,gl=s.view.raw.map,host=s.host,options={dragging:map.options.dragging,touchZoom:map.options.touchZoom},handlers=['dragging','touchZoom','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard'].map(k=>map[k]).filter(h=>h?.enabled?.());
 // Leaflet wertet Berührungen auf der Premiumkarte nicht aus; auch die Gestenrettung schaltet sie so nicht wieder ein.
 map.options.dragging=map.options.touchZoom=false;for(const h of handlers)h.disable();for(const n of host.children)n._leaflet_disable_events=true;
 const pane=map.getPane('mapPane'),base=card._baseTileLayer,hadBase=!!base&&map.hasLayer(base);pane.style.visibility='hidden';if(hadBase)base.remove();
 host.style.opacity='1';host.style.pointerEvents='auto';card.shadow.getElementById('map-card')?.setAttribute('data-map-engine','pme');
 const off=s.off;off.push(()=>{Object.assign(map.options,options);for(const h of handlers)h.enable();pane.style.visibility='';if(hadBase&&!map.hasLayer(base))base.addTo(map);card.shadow.getElementById('map-card')?.removeAttribute('data-map-engine');});
 // Kamera: Wer sich bewegt, führt. Der andere folgt ohne eigene Bewegung.
 let leader=null;
 const follow=()=>{if(leader==='pme')return;const c=map.getCenter();gl.jumpTo({center:[c.lng,c.lat],zoom:toPmeZoom(map.getZoom())});},
  glide=e=>{if(leader==='pme')return;gl.easeTo({center:[e.center.lng,e.center.lat],zoom:toPmeZoom(e.zoom),duration:230});},
  settle=()=>{if(leader==='pme'||gl.isMoving())return;follow();},
  report=()=>{if(leader==='leaflet')return;const c=gl.getCenter().wrap(),zoom=toLeafletZoom(gl.getZoom()),now=map.getCenter();if(Math.abs(c.lat-now.lat)<1e-6&&Math.abs(c.lng-now.lng)<1e-6&&Math.round(zoom)===map.getZoom())return;leader='pme';try{map.setView([c.lat,c.lng],zoom,{animate:false});}finally{leader=null;}};
 const led=fn=>e=>{if(leader==='pme')return;leader='leaflet';try{fn(e);}finally{leader=null;}},onMove=led(follow),onAnim=led(glide),onEnd=led(settle);
 map.on('zoomanim',onAnim);map.on('move',onMove);map.on('moveend',onEnd);off.push(()=>{map.off('zoomanim',onAnim);map.off('move',onMove);map.off('moveend',onEnd);});
 // Nur eigene Bewegungen der Person melden; Folgebewegungen tragen kein originalEvent und enden am selben Ort.
 gl.on('moveend',report);gl.on('zoom',()=>fadeStorms(s));
 // Punktabfragen der Module (z. B. GeoPoint Inspector) bleiben an Leaflets Klickereignis.
 gl.on('click',e=>{const latlng=L.latLng(e.lngLat.lat,e.lngLat.lng);map.fire('click',{latlng,containerPoint:L.point(e.point.x,e.point.y),layerPoint:map.latLngToLayerPoint(latlng),originalEvent:e.originalEvent});});
 const fit=new ResizeObserver(()=>gl.resize());fit.observe(host);off.push(()=>fit.disconnect());
 credits(card,s);controls(card,s,gl);
 off.push(s.view.map.on('context',state=>{clearTimeout(s.watch);if(state==='lost')s.watch=setTimeout(()=>release(card,s,'browser.context_lost'),CONTEXT_MS);})??(()=>{}));
 s.tick=setInterval(()=>{if(document.hidden||s.view===null)return;quiet(card);draw(card,s);},TICK_MS);s.skyTick=setInterval(()=>{if(!document.hidden)sky(card,s);},SKY_MS);
 off.push(()=>{clearInterval(s.tick);clearInterval(s.skyTick);clearTimeout(s.watch);wake(card);if(s.cloudCredit)map.attributionControl?.removeAttribution(s.cloudCredit);s.cloudCredit=null;});quiet(card);
}
/* Unsichtbare Animationen der bisherigen Karte ruhen, solange die PME zeichnet. Daten und Bedienung laufen weiter. */
const painters=card=>[card.__weatherWind?.painter,card.__weatherWind?.snakePainter,card.__weatherTemperature?.painter].filter(Boolean);
function quiet(card){for(const p of painters(card))if(!p.hidden){p.hidden=true;p.stop?.();}}
function wake(card){for(const p of painters(card))try{p.visibility?.();}catch{}}
function stop(card,s){
 s.turn++;const {view,link}=s,had=!!view;for(const f of s.off.splice(0).reverse())try{f();}catch(error){console.warn('[GewitterRadar] Kartenengine',error);}
 s.view=s.link=null;try{view?.destroy();}catch{}s.host?.remove();s.host=null;void link?.dispose?.();
 if(had)try{card._map?.invalidateSize?.({animate:false});card._renderMapMarkers?.();}catch{}
 if(had)try{card._scheduleWeatherRadarRefresh?.('map-engine-off',0,{force:true});}catch{} // V4.14.54: Leaflet zeichnet das Radar wieder selbst
}
function release(card,s,code){
 s.link?.reportFallback?.(code);stop(card,s);s.phase='failed';s.code=code;
 if(isTemporary(code)&&s.tries<RETRY_DELAYS.length){clearTimeout(s.timer);s.timer=setTimeout(()=>{s.phase='off';syncMapEngine(card);},RETRY_DELAYS[s.tries++]);}
 renderSettings(card);
}

/* ---------- Zeichnen ---------- */
const ratioOf=config=>Math.min(globalThis.devicePixelRatio||1,DETAIL[config.detail].ratio);
function applyLook(card,s,config){
 const {map}=s.view,gl=s.view.raw.map,ratio=ratioOf(config);if(gl.getPixelRatio?.()!==ratio)gl.setPixelRatio?.(ratio);
 if(s.detail!==config.detail){s.detail=config.detail;s.seen.delete('wind');}
 if(s.labelView!==s.view){s.labelView=s.view;if('occlude' in map.getBaseMap())map.setBaseMap({occlude:true});} // ab Engine 0.10.3: Wolken verdecken Ortsnamen dahinter
 if(s.theme!==config.theme||s.themeView!==s.view){map.setTheme(config.theme);s.theme=config.theme;s.themeView=s.view;}
 map.setScene({...terrainScene(config),celestial:config.sky?'on':'off',stars:config.sky?config.stars:'off',moon:'real',twinkle:config.detail!=='fast'});sky(card,s);
}
function sky(card,s){
 if(!s.view)return;const {map,engine}=s.view,on=readEngineConfig().sky;
 if(!on){map.setLighting('day');return s.lookSync?.();}
 const time=Date.now(),at=map.getCamera().center;map.setLighting('auto',engine.sunAt(time,at),engine.moonAt(time,at),{time,lngLat:at});s.lookSync?.();
}
function draw(card,s){
 if(!s.view)return;const {map,engine}=s.view,A=engine.adapters,now=Date.now(),config=readEngineConfig(),input=lightningInput(card,now),strikes=input.strikes;
 try{
  drawStorms(card,s,config,strikes,now);
  // Standort und Radien nur bei Änderung setzen: Sonst entstehen Marke und Aura mit jedem Blitz neu.
  const place=JSON.stringify([input.home,input.radii,input.aura]),key=JSON.stringify([place,input.profile,input.grouped,config.storms,strikes.length,strikes.at(-1)?.id,strikes[0]?.id,strikes.reduce((n,x)=>Math.max(n,x.firstSeen),0),Math.floor(now/30000)]);
  if(s.seen.get('lightning')!==key){
   // „cluster“ und „single“ zeichnen kein Licht; „combined“ behält Marken und Gruppierung und lässt zusätzlich aufleuchten.
   const areas=s.stormAreas||[],r=A.fromGewitterRadar({...input,...(areas.length?{mode:'combined',activity:{time:now,validMinutes:15,level:0,areas:areas.map(a=>({cloudId:a.id,level:activityLevel(a.rate)}))}}:{})});
   if(areas.length)for(const l of r.layers)Object.assign(l.options,{atmosphereStrength:1.4,eventStrength:1.4});
   if(s.seen.get('place')===place){delete r.reference;delete r.radii;}s.seen.set('place',place);s.seen.set('lightning',key);A.applyAdapted(map,r,'lightning');
  }
  const weather=weatherInput(card);
  if(!weather.some(w=>w.kind==='radar'))dropRadar(s);
  for(const group of [...s.seen.keys()])if(!['lightning','place'].includes(group)&&!weather.some(w=>w.group===group)){s.seen.delete(group);A.applyAdapted(map,{layers:[]},group);}
  for(const w of weather){
   if(w.kind==='radar'){drawRadar(card,s,config,w,now);continue;}
   if(s.seen.get(w.group)?.from!==w.from){
    const r=w.kind==='wind'?A.windFromRouter(w.answer,{now}):w.kind==='temperature'?A.temperatureFromRouter(w.answer,{now}):A.synopticFromRouter(w.answer,{now});
    if(w.kind==='wind')for(const l of r.layers)l.options={...l.options,count:DETAIL[config.detail].wind};
    A.applyAdapted(map,{layers:r.layers},w.group);s.seen.set(w.group,{from:w.from});s.applied=(s.applied||0)+1;
    if(r.rejected?.length)console.info('[GewitterRadar] Kartenengine: nicht darstellbar',w.group,r.rejected.map(x=>x.reason));
   }
  }
  drawSatellite(card,s);
  const missing=missingLayers(card).join();if(missing!==s.missing){s.missing=missing;renderSettings(card);}
 }catch(error){if(s.reported!==error.message){s.reported=error.message;console.warn('[GewitterRadar] Kartenengine: Darstellung unvollständig',error);}}
}
/* Radar im Wechsel zweier Ebenen: Das bisherige Bild bleibt stehen, bis das neue geladen ist (höchstens RADAR_WAIT_MS). Keine leere Karte nach jedem Verschieben. */
const RADAR_IDS=['radar','radar-next'],RADAR_WAIT_MS=8000,HIDDEN=.001,layerId=id=>'pme-'+id; // Ebenenname der PME in MapLibre
function drawRadar(card,s,config,w,now){
 const map=s.view.map,gl=s.view.raw.map,A=s.view.engine.adapters,mode=config.detail==='fast'?'precise':w.mode,opacity=Math.min(1,Math.max(0,w.opacity)),r=s.radar??={at:-1,shown:null,next:null};
 if(r.from!==w.from||r.mode!==mode){
  const made=A.radarFromRouter(w.answer,{load:(url,o)=>loadTile(card,url,o),now,mode});if(made.rejected?.length)console.info('[GewitterRadar] Kartenengine: nicht darstellbar','radar',made.rejected.map(x=>x.reason));
  r.from=w.from;r.mode=mode;
  if(!made.layers.length)dropRadar(s,true);
  else{
   // Kommt schon wieder ein neues Bild, während eines lädt: dieselbe wartende Ebene erneuern, das sichtbare bleibt.
   const id=r.next?.id||RADAR_IDS.find(x=>x!==r.shown?.id);A.applyAdapted(map,{layers:[{...made.layers[0],id}]},id);map.setLayerOpacity(id,r.shown?HIDDEN:opacity);
   if(r.shown)r.next={id,since:now};else r.shown={id};r.opacity=opacity;
  }
 }
 if(r.next&&(now-r.next.since>RADAR_WAIT_MS||now-r.next.since>400&&gl.getSource(layerId(r.next.id))&&gl.isSourceLoaded(layerId(r.next.id))&&!gl.isMoving())){
  const old=r.shown;r.shown={id:r.next.id};r.next=null;map.setLayerOpacity(r.shown.id,opacity);A.applyAdapted(map,{layers:[]},old.id);r.opacity=opacity;
 }else if(r.opacity!==opacity&&r.shown){r.opacity=opacity;map.setLayerOpacity(r.shown.id,opacity);}
}
function dropRadar(s,keep=false){if(!s.radar)return;for(const x of [s.radar.shown,s.radar.next])if(x)s.view.engine.adapters.applyAdapted(s.view.map,{layers:[]},x.id);if(keep){s.radar.shown=s.radar.next=null;}else s.radar=null;}
/** Ganz nah steht die Kamera in der Wolke: weich ausblenden, damit die Karte frei bleibt. Unsichtbar kostet die Ebene keine Rechenzeit. */
export const stormOpacity=zoom=>Math.round(Math.min(1,Math.max(0,(10.4-zoom)/1.6))*50)/50;
function fadeStorms(s){const map=s.view?.map,gl=s.view?.raw?.map;if(!gl||!map.hasLayer('storms'))return;const o=stormOpacity(gl.getZoom());if(s.stormOpacity!==o){s.stormOpacity=o;map.setLayerOpacity('storms',o);}}
/* Bestand alle 30 Sekunden aus den Blitzen fortschreiben. Zoomen und Verschieben ändern nur, welche Wolken im Ausschnitt gezeichnet werden. */
function drawStorms(card,s,config,strikes,now){
 const map=s.view.map,gl=s.view.raw.map,d=DETAIL[config.detail],line=card._map.attributionControl,note=textOf(card).cloudCredit,due=!s.storms||now-s.stormsAt>=30000||config.storms&&strikes.length&&!s.storms.length&&now-s.stormsAt>=3000;
 if(due){s.storms=config.storms?stormAreas(strikes,{now,known:s.storms||[]}):[];s.stormsAt=now;}
 else if(!config.storms)s.storms=[];
 if(gl.isMoving()&&s.stormKey!==null&&config.storms)return;
 // Rand mindestens ein Breitengrad: Eine Wolke ragt bis rund 95 km über ihren Mittelpunkt hinaus.
 const b=gl.getBounds(),h=Math.max(1,Math.min(12,(b.getNorth()-b.getSouth())*.35)),w=Math.max(h/cosLat(gl.getCenter().lat),Math.min(30,(b.getEast()-b.getWest())*.35)),shown=visibleStorms(s.storms,{box:{west:b.getWest()-w,east:b.getEast()+w,south:b.getSouth()-h,north:b.getNorth()+h},shown:s.stormAreas.map(a=>a.id),limit:d.storms});
 const body=stormLayer(shown),key=JSON.stringify([config.detail,body]);s.stormAreas=shown.map(c=>({id:c.id,rate:c.fresh/10}));if(key===s.stormKey)return;s.stormKey=key;
 const {adapters:A}=s.view.engine;
 A.applyAdapted(map,{layers:body.length?[{id:'storms',type:'clouds',data:{areas:body},meta:A.layerSpec('clouds',{},{title:note,source:'GewitterRadar',semantics:'stylized',validAt:now}).meta,options:{style:'storm',quality:d.clouds,motion:d.motion,presence:.9,nightLight:.75}}]:[]},'storms');s.stormOpacity=null;fadeStorms(s);
 if(s.cloudCredit)line?.removeAttribution(s.cloudCredit);s.cloudCredit=body.length?note:null;if(s.cloudCredit)line?.addAttribution(s.cloudCredit);
}
/* Satellitenbild direkt als Kachelquelle, unter dem Niederschlag. Nach einem Stilwechsel fehlt es kurz und kommt mit dem nächsten Abgleich wieder. */
const SATELLITE='gr-satellite';
function drawSatellite(card,s){
 const gl=s.view.raw.map,want=satelliteInput(card),key=want&&JSON.stringify([want.url,want.size,want.minZoom,want.maxZoom,want.bounds]);if(!want&&!s.satellite)return;
 if(s.satellite!==key||!want){if(gl.getLayer(SATELLITE))gl.removeLayer(SATELLITE);if(gl.getSource(SATELLITE))gl.removeSource(SATELLITE);s.satellite=null;}
 if(!want)return;
 if(!gl.getSource(SATELLITE)){if(!gl.getLayer('pme-anchor-field'))return;gl.addSource(SATELLITE,{type:'raster',tiles:[want.url],tileSize:want.size,minzoom:want.minZoom,maxzoom:want.maxZoom,...(want.bounds?{bounds:want.bounds}:{})});gl.addLayer({id:SATELLITE,type:'raster',source:SATELLITE,paint:{'raster-opacity':want.opacity,'raster-fade-duration':0}},RADAR_IDS.map(layerId).find(id=>gl.getLayer(id))||'pme-anchor-field');s.satellite=key;s.satelliteOpacity=want.opacity;}
 else if(s.satelliteOpacity!==want.opacity){s.satelliteOpacity=want.opacity;gl.setPaintProperty(SATELLITE,'raster-opacity',want.opacity);}
}
/* Quellen der Grundkarte stehen wie bisher unten in Leaflets Zeile, sonst verdeckt eine Leiste die andere. */
function credits(card,s){
 const box=s.view.root.querySelector('.maplibregl-ctrl-attrib'),line=card._map.attributionControl;if(!box||!line)return;
 const hide=document.createElement('style');hide.textContent='.maplibregl-ctrl-attrib,.maplibregl-ctrl-scale{display:none!important}';s.view.root.append(hide);let shown=null;
 // Jede Quelle vollständig mit ihrem Wortlaut (Lizenzbedingung), Verweise bereinigt.
 const read=()=>{const parts=[[]];for(const n of box.querySelector('.maplibregl-ctrl-attrib-inner')?.childNodes||[]){if(n.nodeName==='A'){const x=document.createElement('a');x.href=/^https?:/.test(n.href)?n.href:'#';x.target='_blank';x.rel='noopener noreferrer';x.textContent=n.textContent;parts.at(-1).push(x.outerHTML);continue;}
  n.textContent.split('|').forEach((text,i)=>{if(i)parts.push([]);const x=document.createElement('span');x.textContent=text;parts.at(-1).push(x.innerHTML);});}
  const next=[...new Set(parts.map(x=>x.join('').trim()).filter(Boolean))].join(' · ');if(next===shown)return;if(shown)line.removeAttribution(shown);shown=next;if(next)line.addAttribution(next);};
 const watch=new MutationObserver(read);watch.observe(box,{childList:true,subtree:true,characterData:true});read();s.off.push(()=>{watch.disconnect();if(shown)line.removeAttribution(shown);});
 // Reicht die Quellenzeile bis unter den Standortknopf, rückt er über sie.
 const foot=line.getContainer(),frame=card.shadow.getElementById('map-card'),lift=new ResizeObserver(()=>frame?.style.setProperty('--gr-credit-lift',(frame&&foot.offsetWidth>frame.clientWidth-50?Math.max(0,foot.offsetHeight-6):0)+'px'));lift.observe(foot);s.off.push(()=>{lift.disconnect();frame?.style.removeProperty('--gr-credit-lift');});
}

/* ---------- Bedienelemente auf der Karte ---------- */
const ICON={north:'<path d="M12 3l4.2 9H7.800z" fill="#e2574c"/><path d="M12 21l4.200-9H7.800z" fill="currentColor"/>',tilt:'<path d="M5 8h14l3 9H2z" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/><path d="M12 8v9M3.600 12.300h16.800" stroke="currentColor" stroke-width="1.200"/>',
 look:'<circle cx="9.500" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.700"/><path d="M9.500 4.500v1.800M9.500 17.700v1.800M2 12h1.800M4.200 6.700l1.300 1.300M4.200 17.300l1.300-1.300" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/><path d="M18.500 5.500a5.500 5.500 0 1 0 2.700 8.800 4.800 4.800 0 0 1-2.700-8.800z" fill="currentColor"/>'};
function controls(card,s,gl){
 const L=window.L,bar=L.control({position:'topleft'}),t=()=>textOf(card);
 bar.onAdd=()=>{const box=document.createElement('div');box.className='leaflet-bar leaflet-control gr-map-engine-bar';
  for(const id of ['north','tilt','look']){const b=document.createElement('button');b.type='button';b.dataset.grEngineAction=id;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[id]+'</svg>';box.append(b);}
  L.DomEvent.disableClickPropagation(box);L.DomEvent.disableScrollPropagation(box);return box;};
 bar.addTo(card._map);const box=bar.getContainer(),at=id=>box.querySelector('[data-gr-engine-action='+id+']'),ease=o=>s.view.map.setCamera({duration:900,...o});let from=null;
 const target=()=>{const k=s.view.map.getSky(),figure=k.stars?.figures?.filter?.(f=>f.altitudeDeg>12&&f.altitudeDeg<65).sort((a,b)=>a.altitudeDeg-b.altitudeDeg)[0];return k.moon&&(!k.sun||k.sun.altitudeDeg<0)?k.moon:k.sun||figure||null;};
 const label=(b,text)=>{b.title=text;b.setAttribute('aria-label',text);};
 s.lookSync=()=>{if(!s.view)return;const x=t(),bearing=gl.getBearing(),pitch=gl.getPitch(),b=at('look'),goal=target();
  at('north').querySelector('svg').style.transform='rotate('+(-bearing)+'deg)';at('north').toggleAttribute('data-turned',Math.abs(bearing)>.5);label(at('north'),x.north);
  label(at('tilt'),pitch>10?x.flat:x.tilt);at('tilt').setAttribute('aria-pressed',String(pitch>10));
  b.hidden=!readEngineConfig().sky;b.disabled=!goal&&!from;label(b,from?x.back:goal?x.look:x.covered);b.setAttribute('aria-pressed',String(!!from));};
 box.addEventListener('click',e=>{const id=e.target.closest?.('[data-gr-engine-action]')?.dataset.grEngineAction;if(!id||!s.view)return;
  if(id==='north')ease({bearing:0});
  else if(id==='tilt'){from=null;ease({pitch:gl.getPitch()>10?0:55});}
  else if(from){ease({...from,duration:1500});from=null;}
  else{const goal=target();if(goal){from={pitch:gl.getPitch(),bearing:gl.getBearing()};ease({bearing:((goal.azimuthDeg+540)%360)-180,pitch:83,duration:2000});}}
  s.lookSync();});
 gl.on('move',()=>s.lookSync?.());s.lookSync();s.off.push(()=>{bar.remove();s.lookSync=null;});
}
function ensureStyle(card){
 if(card.shadow.getElementById('gr-map-engine-style'))return;const style=document.createElement('style');style.id='gr-map-engine-style';
 style.textContent=`.gr-map-engine-bar button{display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-bottom:1px solid rgba(255,255,255,.1);background:rgba(14,17,24,.92);color:#dfe4ec;cursor:pointer}
 .gr-map-engine-bar button:last-child{border-bottom:0}.gr-map-engine-bar button[hidden]{display:none}.gr-map-engine-bar button svg{width:20px;height:20px}
 .leaflet-touch .gr-map-engine-bar button{width:44px;height:44px}.leaflet-touch .gr-map-engine-bar button svg{width:26px;height:26px}
 .gr-map-engine-bar button[aria-pressed=true]{color:#e7c06a}.gr-map-engine-bar button:disabled{color:#5d6675;cursor:default}.gr-map-engine-bar button:focus-visible{outline:2px solid #f1d58c;outline-offset:-2px}
 .gr-map-engine-bar.leaflet-control{border:1px solid rgba(255,255,255,.12);border-radius:10px;overflow:hidden}
 .gr-engine-status{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font-size:.82rem;line-height:1.45}.gr-engine-status p{margin:0;flex:1 1 220px;min-width:0}.gr-engine-status[data-tone=error]{color:#f0b27a}
 .gr-engine-row{flex-wrap:wrap}.gr-engine-row>.settings-row-label{flex:1 1 130px;min-width:0}
 .gr-pick{appearance:none;display:inline-flex;align-items:center;gap:9px;max-width:62%;min-height:44px;padding:5px 11px 5px 12px;border:1px solid rgba(206,160,72,.42);border-radius:11px;background:linear-gradient(145deg,rgba(38,40,42,.72),rgba(10,15,23,.86));color:#f3e3bd;font-family:inherit;font-size:.76rem;font-weight:650;line-height:1.2;text-align:left;cursor:pointer;transition:border-color .16s,background .16s}
 .gr-pick[data-shot]{padding-left:6px}.gr-pick>span{overflow:hidden;text-overflow:ellipsis}.gr-pick>svg{flex:none;width:11px;height:11px;fill:none;stroke:#dcae52;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .18s}
 .gr-pick[aria-expanded=true]{border-color:#dcae52;background:linear-gradient(145deg,rgba(74,57,24,.62),rgba(18,20,26,.9))}.gr-pick[aria-expanded=true]>svg{transform:rotate(180deg)}
 .gr-pick:focus-visible,.gr-choice:focus-visible,.gr-switch:focus-visible{outline:2px solid #f1d58c;outline-offset:2px}
 .gr-shot{flex:none;display:block;aspect-ratio:8/5;background-image:var(--gr-shots);background-size:500% 200%;border-radius:7px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}.gr-pick .gr-shot{width:50px}
 .gr-choices{flex:1 0 100%;margin-top:10px;padding:11px;border:1px solid rgba(206,160,72,.3);border-radius:13px;background:rgba(5,9,15,.62);animation:gr-pick-in .18s ease-out}.gr-choices[hidden]{display:none}
 .gr-choices p{margin:2px 2px 8px;color:#dcae52;font-size:.64rem;font-weight:750;letter-spacing:.12em;text-transform:uppercase}.gr-choices p:not(:first-child){margin-top:14px}
 .gr-choices div{display:grid;gap:7px}.gr-choices[data-kind=theme] div{grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:7px}
 .gr-choice{appearance:none;position:relative;display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 38px 8px 12px;border:1px solid rgba(255,255,255,.1);border-radius:10px;background:rgba(255,255,255,.035);color:#dfe5ec;font-family:inherit;font-size:.76rem;font-weight:600;line-height:1.25;text-align:left;cursor:pointer}
 .gr-choices[data-kind=theme] .gr-choice{flex-direction:column;align-items:stretch;gap:5px;padding:4px 4px 7px;font-size:.76rem}.gr-choices[data-kind=theme] .gr-choice>span:last-of-type{padding:0 2px;overflow-wrap:anywhere}.gr-choice .gr-shot{width:100%}
 .gr-choice::after{content:"";position:absolute;right:12px;top:50%;width:16px;height:16px;margin-top:-8px;border:1.5px solid rgba(255,255,255,.28);border-radius:50%}.gr-choices[data-kind=theme] .gr-choice::after{display:none}
 .gr-choice[aria-checked=true]{border-color:#dcae52;background:rgba(206,160,72,.13);color:#fff0c9}.gr-choice[aria-checked=true]::after,.gr-choices[data-kind=theme] .gr-choice[aria-checked=true]::after{display:block;border-color:#dcae52;background:#dcae52 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%2311161e' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 8.4l2.7 2.6L12 5.4'/%3E%3C/svg%3E") center/100%}
 .gr-choices[data-kind=theme] .gr-choice[aria-checked=true]{box-shadow:0 0 0 1px #dcae52}.gr-choices[data-kind=theme] .gr-choice[aria-checked=true]::after{top:8px;right:8px;width:18px;height:18px;margin:0}
 .gr-switch{appearance:none;flex:none;position:relative;width:62px;height:44px;padding:0;border:0;background:none;cursor:pointer}.gr-switch::before{content:"";position:absolute;inset:8px 4px;border:1px solid rgba(255,255,255,.2);border-radius:99px;background:rgba(255,255,255,.07);transition:background .18s,border-color .18s}
 .gr-switch::after{content:"";position:absolute;left:8px;top:12px;width:20px;height:20px;border-radius:50%;background:#9aa4b0;transition:transform .18s,background .18s}.gr-switch[aria-checked=true]::before{border-color:#dcae52;background:linear-gradient(90deg,rgba(206,160,72,.34),rgba(206,160,72,.62))}.gr-switch[aria-checked=true]::after{transform:translateX(26px);background:#ffe3a0}
 @media(hover:hover){.gr-pick:hover,.gr-choice:hover{border-color:rgba(220,174,82,.8)}}@keyframes gr-pick-in{from{opacity:0;transform:translateY(-5px)}}@media(prefers-reduced-motion:reduce){.gr-choices{animation:none}.gr-pick>svg,.gr-switch::before,.gr-switch::after{transition:none}}
 #map-card[data-map-engine=pme] .map-recenter-btn{margin-bottom:var(--gr-credit-lift,0px)}
 .gr-engine-row .settings-row-note{display:block}.gr-engine-row[hidden],.gr-engine-status [hidden]{display:none}`;
 card.shadow.append(style);
}

/* ---------- Einstellungen → Kartendarstellung ---------- */
const FIELDS=['engine','theme','terrain','storms','sky','stars','detail'],SWITCHES=['sky','storms'];
/** Vorschau je Stil: fünf mal zwei Bilder in der Reihenfolge von THEMES, gezeichnet von der Premium Map Engine selbst. */
const SHOTS=new URL('../../assets/gr-map-styles-240.webp',import.meta.url).href;
export const shotPosition=id=>{const i=Math.max(0,THEMES.findIndex(([t])=>t===id));return (i%5)*25+'% '+Math.floor(i/5)*100+'%';};
const shotOf=id=>{const n=document.createElement('span');n.className='gr-shot';n.setAttribute('aria-hidden','true');n.style.backgroundPosition=shotPosition(id);return n;};
const spanOf=text=>{const n=document.createElement('span');n.textContent=text;return n;};
export function mountMapEngineSettings(card){
 const section=card.shadow?.querySelector('#settings-map-section>.settings-section-content');if(!section||card.shadow.getElementById('gr-map-engine-settings'))return;ensureStyle(card);
 const box=document.createElement('div');box.id='gr-map-engine-settings';box.style.setProperty('--gr-shots','url("'+SHOTS+'")');
 for(const key of FIELDS){const row=document.createElement('div'),id='gr-engine-'+key;row.className='settings-row gr-engine-row';row.dataset.field=key;
  row.innerHTML='<div class="settings-row-label"><span data-text id="'+id+'-label"></span><span class="settings-row-note" data-note id="'+id+'-note"></span></div>'+(SWITCHES.includes(key)
   ?'<button type="button" class="gr-switch" role="switch" id="'+id+'" aria-labelledby="'+id+'-label" aria-describedby="'+id+'-note"></button>'
   :'<button type="button" class="gr-pick" id="'+id+'" aria-expanded="false" aria-controls="'+id+'-choices" aria-labelledby="'+id+'-label '+id+'-value" aria-describedby="'+id+'-note"><span id="'+id+'-value"></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg></button><div class="gr-choices" id="'+id+'-choices" data-kind="'+key+'" role="radiogroup" aria-labelledby="'+id+'-label" hidden></div>');
  box.append(row);}
 const status=document.createElement('div');status.className='settings-row gr-engine-status';status.setAttribute('role','status');status.innerHTML='<p></p><button type="button" class="settings-control" data-engine-retry hidden></button>';box.append(status);section.prepend(box);
 const panelOf=key=>box.querySelector('#gr-engine-'+key+'-choices'),buttonOf=key=>box.querySelector('#gr-engine-'+key);
 const open=(key,on)=>{for(const f of FIELDS){const p=panelOf(f);if(!p)continue;const show=on&&f===key;p.hidden=!show;buttonOf(f).setAttribute('aria-expanded',String(show));}
  if(on)requestAnimationFrame(()=>{const p=panelOf(key);p.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});p.querySelector('[aria-checked=true]')?.focus({preventScroll:true});});};
 const choose=(key,value)=>{const config=readEngineConfig();if(config[key]===value)return;config[key]=value;saveEngineConfig(normalizeEngineConfig(config));if(key==='engine')retryMapEngine(card);else syncMapEngine(card);renderSettings(card);};
 box.addEventListener('click',e=>{
  const row=e.target.closest('.gr-engine-row'),key=row?.dataset.field;if(!key)return;
  if(e.target.closest('.gr-switch'))return choose(key,!readEngineConfig()[key]);
  if(e.target.closest('.gr-pick'))return open(key,panelOf(key).hidden);
  const choice=e.target.closest('.gr-choice');if(choice){choose(key,choice.dataset.value);open(key,false);buttonOf(key).focus({preventScroll:true});}
 });
 box.addEventListener('keydown',e=>{
  const panel=e.target.closest('.gr-choices'),key=e.target.closest('.gr-engine-row')?.dataset.field;if(!key||!panelOf(key)||panelOf(key).hidden)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();open(key,false);buttonOf(key).focus({preventScroll:true});return;} // schließt nur die Auswahl, nicht die Einstellungen
  if(!panel)return;const all=[...panel.querySelectorAll('.gr-choice')],i=all.indexOf(e.target.closest('.gr-choice')),to={ArrowRight:i+1,ArrowDown:i+1,ArrowLeft:i-1,ArrowUp:i-1,Home:0,End:all.length-1}[e.key];
  if(to!==undefined){e.preventDefault();all[(to+all.length)%all.length].focus();}
 });
 box.querySelector('[data-engine-retry]').addEventListener('click',()=>retryMapEngine(card));
 renderSettings(card);
}
function options(t){return {engine:[['own',t.own],['pme',t.pme]],theme:THEMES.map(([id])=>[id,t.themes[id]]),detail:[['auto',t.detail_auto],['fast',t.detail_fast],['high',t.detail_high]],terrain:[['off',t.off],['shade',t.terrain_shade],['3d',t.terrain_3d]],stars:[['figures',t.figures],['stars',t.plain],['off',t.off]]};}
function fillChoices(panel,key,t){
 const button=([id,text])=>{const b=document.createElement('button');b.type='button';b.className='gr-choice';b.dataset.value=id;b.setAttribute('role','radio');if(key==='theme')b.append(shotOf(id));b.append(spanOf(text));return b;};
 const group=list=>{const d=document.createElement('div');d.append(...list.map(button));return d;},all=options(t)[key];
 panel.replaceChildren(...(key==='theme'?['dark','light'].flatMap(kind=>{const head=document.createElement('p');head.textContent=t[kind];return [head,group(all.filter(([id])=>THEMES.some(([x,k])=>x===id&&k===kind)))];}):[group(all)]));
}
/** Schreibt nur bei Änderungen; eine geöffnete Auswahl bleibt unberührt. */
function renderSettings(card){
 const box=card.shadow?.getElementById('gr-map-engine-settings');if(!box)return;const t=textOf(card),config=readEngineConfig(),s=sessions.get(card),on=config.engine==='pme',set=(n,text)=>{if(n.textContent!==text)n.textContent=text;},mark=(n,yes)=>{const v=String(yes);if(n.getAttribute('aria-checked')!==v)n.setAttribute('aria-checked',v);};
 for(const key of FIELDS){
  const row=box.querySelector('[data-field='+key+']'),value=config[key];
  set(row.querySelector('[data-text]'),t[key]);set(row.querySelector('[data-note]'),(key==='terrain'&&s?.view&&value!=='off'&&!s.view.map.getScene().terrainAvailable?t.terrainMissing:t[key+'Note'])||'');row.hidden=key!=='engine'&&!on||key==='stars'&&!config.sky;
  if(SWITCHES.includes(key)){mark(row.querySelector('.gr-switch'),value);continue;}
  const pick=row.querySelector('.gr-pick'),panel=row.querySelector('.gr-choices');
  if(panel.dataset.language!==t.engine){panel.dataset.language=t.engine;fillChoices(panel,key,t);}
  set(pick.querySelector('[id$=-value]'),options(t)[key].find(([id])=>id===value)?.[1]??value);
  if(key==='theme'&&pick.dataset.shot!==value){pick.dataset.shot=value;pick.querySelector('.gr-shot')?.remove();pick.prepend(shotOf(value));}
  for(const c of panel.querySelectorAll('.gr-choice')){mark(c,c.dataset.value===value);c.tabIndex=c.dataset.value===value?0:-1;}
 }
 const missing=s?.view?missingLayers(card).map(id=>t[id]):[],lines=[];let tone='ok';
 if(!installed(card)&&!s?.view){lines.push(t.not_installed);if(on){lines.push(t.failed);tone='error';}}
 else if(!on)lines.push(t.off_state);
 else if(s?.view){lines.push(t.active+(s.engine?' (Engine '+s.engine+')':''));if(missing.length)lines.push(t.missing.replace('{list}',missing.join(', ')));if(s.limited.size)lines.push(t.limited.replace('{list}',[...s.limited].join(', ')));}
 else if(s?.phase==='failed'){lines.push(reasonText(t,s.code),t.failed);tone='error';}
 else lines.push(t.starting);
 const status=box.querySelector('.gr-engine-status');status.dataset.tone=tone;set(status.querySelector('p'),lines.join(' '));const retry=status.querySelector('button');retry.hidden=!(on&&s?.phase==='failed');set(retry,t.retry);
}
