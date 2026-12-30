import { defineModule } from "../core/runtime.js?v=41109r1";
import { WEATHER_ROUTER_CAPABILITIES, WEATHER_ROUTER_LOGO_IMAGE } from "./consumer-client.js?v=41454r1";
import { rasterTilePixelCrops } from "./p7-010/raster-tile-clip.js?v=41188r1";
import { rasterTileUrl } from "./p7-010/raster-tile-url.js?v=41188r1";
import { CLOUD_CAPABILITY } from './eye-hub-registry.js?v=411230r1';
import { weatherSourceText } from './source-text.js?v=411150r1';

export const MODULE_META=Object.freeze({
  id:"weather.layer-menu",version:"1.1.42",group:"Weather-Engine",function:"WeatherRouter Layer Hub",
  subfunctions:["Consumer-V1-Erkennung","Kartenfähigkeiten","Schnellzugriff","Fachbereiche","Unterkategorien","benutzerorientierte Capability-Namen","Niederschlags-Layer","Zeitachse","Darstellung-Schnellzugriff","scrollbares Menü","stabiler Navigationskopf","Status & Rücknavigation"],
  file:"modules/weather/layer-menu.js"
});

const WIND_BARB_ICON=new URL('../../assets/gr-wind-barb-premium-v2-136.webp', import.meta.url).href;
const WIND_SETTINGS_ICON=new URL('../../assets/gr-wind-settings-premium-v2-136.webp', import.meta.url).href;
const CATALOG_REFRESH_MS=30000;
const GENERIC_REFRESH_MS=300000; // V1-Wetterraster im sichtbaren, unbewegten Kartenfenster erneut auflösen.
const GENERIC_RESOLVE_TIMEOUT_MS=20000,GENERIC_CYCLE_TIMEOUT_MS=30000;
// Transport deadlines only; no meteorological age/validity policy.
export function genericRasterRequest(promise,{timeoutMs=GENERIC_RESOLVE_TIMEOUT_MS,signal}={}){
 return new Promise((resolve,reject)=>{
  let timer;const finish=(error,value)=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};
  const abort=()=>finish(new Error('raster_request_cancelled'));
  timer=setTimeout(()=>finish(new Error('raster_resolve_timeout')),timeoutMs);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
  Promise.resolve(promise).then(value=>finish(null,value),finish);
 });
}
// Shared among WL-02 layers. Radar has its own established P7-010 budget;
// do not silently replace or mutate that scheduler.
// Shared bounded FIFO for the two WL-02 layers; the radar scheduler remains unchanged.
export const createGenericRasterTileBudget=({maxInFlight=8,maxQueued=64}={})=>{
  if(!Number.isInteger(maxInFlight)||maxInFlight<1||!Number.isInteger(maxQueued)||maxQueued<1)
    throw new TypeError("Invalid raster tile budget");
  const queue=[];let inFlight=0,scheduled=false;
  const schedule=()=>{
    if(scheduled)return;
    scheduled=true;
    queueMicrotask(()=>{
      scheduled=false;
      while(inFlight<maxInFlight&&queue.length){
        const job=queue.shift();
        if(job.finished)continue;
        job.active=true;inFlight++;
        try{job.run();}catch(_error){job.fail();}
      }
    });
  };
  return {
    request(run,fail=()=>{}){
      if(typeof run!=="function"||typeof fail!=="function")throw new TypeError("Invalid tile task");
      if(queue.length>=maxQueued)return null;
      const job={run,fail,active:false,finished:false};
      queue.push(job);schedule();return job;
    },
    finish(job){
      if(!job||job.finished)return;
      job.finished=true;
      if(job.active){inFlight=Math.max(0,inFlight-1);job.active=false;}
      else{const at=queue.indexOf(job);if(at>=0)queue.splice(at,1);}
      schedule();
    },
    snapshot:()=>({inFlight,queued:queue.length,maxInFlight,maxQueued})
  };
};
const GENERIC_TILE_BUDGET=createGenericRasterTileBudget();

const GENERIC_RASTERS=Object.freeze({
  "weather.satellite.clouds":{label:"Wolken",pane:"gr-wr-clouds",zIndex:215},
  "weather.model.wind_10m.layer":{label:"Wind 10 m",pane:"gr-wr-wind",zIndex:220}
});
const genericRasterId=capability=>Object.hasOwn(GENERIC_RASTERS,capability?.id||"")&&capability?.resource_types?.includes("raster_tile")?capability.id:null;
const safeRasterUrl=url=>{
  if(typeof url!=="string"||!/^https:\/\/[^\s<>]+$/i.test(url)||/^https:\/\/[^/?#]*@/i.test(url)||
     url.includes("#")||/(?:token|apikey|api_key|password)=/i.test(url))return false;
  try{rasterTileUrl(url,{x:0,y:0,z:0});return true;}catch(_){return false;}
};
const safeLegendUrl=url=>typeof url==="string"&&/^https:\/\/[^\s<>]+$/i.test(url)&&
  !/^https:\/\/[^/?#]*@/i.test(url)&&!url.includes("#")&&!/(?:token|apikey|api_key|password)=/i.test(url);
export const parseGenericRasterUtc=value=>{
  if(typeof value!=="string"||!/(?:[zZ]|[+-]\d{2}:\d{2})$/.test(value))return null;
  const millis=Date.parse(value);
  return Number.isFinite(millis)?new Date(millis).toISOString():null;
};
export const genericRasterCycleStatus=({drawn=0,failed=0}={})=>
  drawn>0?(failed>0?"partial":"ready"):(failed>0?"failed":"unavailable");
// Leaflet may provide unwrapped world copies past +/-180 longitude.
// Resolve the complete visible extent, including a genuine antimeridian crossing.
export const genericRasterViewportBbox=({west,south,east,north}={})=>{
  if(![west,south,east,north].every(Number.isFinite))return null;
  const bottom=Math.max(-85,south),top=Math.min(85,north);
  if(top<=bottom)return null;
  let width=east-west;
  if(width<0&&width> -360)width+=360;
  if(width<=0)return null;
  if(width>=360)return {type:"bbox",west:-180,south:bottom,east:180,north:top};
  const wrap=lng=>((lng+180)%360+360)%360-180;
  const w=wrap(west),e=wrap(west+width);
  return w===e?null:{type:"bbox",west:w,south:bottom,east:e,north:top};
};
export const parseGenericRasterCoverage=provenance=>{
  const spatial=provenance?.spatial_coverage;
  if(!spatial||typeof spatial!=="object")return null;
  if(spatial.scope==="global")return {scope:"global"};
  if(spatial.scope!=="bbox"||!spatial.bbox||typeof spatial.bbox!=="object"||Array.isArray(spatial.bbox))return null;
  const {west,south,east,north}=spatial.bbox;
  if(![west,south,east,north].every(Number.isFinite)||west< -180||west>180||east< -180||east>180||
    south< -90||north>90||south>=north||west===east)return null;
  return {scope:"bbox",west,south,east,north,antimeridian:west>east};
};

const MAP_RESOURCE_TYPES=Object.freeze(new Set(["raster_tile","hazard_feed","event_feed","planetary_tile"]));
const MAP_SPATIAL_CONTEXTS=Object.freeze(new Set(["bbox","global"]));
const DOMAIN_ORDER=Object.freeze(["weather","space","pollen","natural_hazards","civil_protection","aviation","biological_hazards","security"]);
const DOMAIN_LABELS=Object.freeze({weather:"Wetter",space:"Weltraum",pollen:"Umwelt & Pollen",natural_hazards:"Naturgefahren",civil_protection:"Bevölkerungsschutz",aviation:"Luftfahrt",biological_hazards:"Biologische Gefahren",security:"Sicherheit"});
const QUICK_ACCESS=Object.freeze([
  Object.freeze({id:"precipitation",label:"Niederschlag",phenomena:["precipitation","rain"],preferredCapability:WEATHER_ROUTER_CAPABILITIES.precipitation}),
  Object.freeze({id:"clouds",label:"Wolken",phenomena:["clouds"]}),
  Object.freeze({id:"wind",label:"Wind",phenomena:["wind"]}),
  Object.freeze({id:"uv",label:"UV",phenomena:["uv"]})
]);
const RESOURCE_LABELS=Object.freeze({raster_tile:"Kartenraster",hazard_feed:"Gefahren",event_feed:"Ereignisse",planetary_tile:"Planetenkacheln",image_sequence:"Bildfolge"});
const safeArray=value=>Array.isArray(value)?value:[];
const escapeHtml=value=>String(value??"").replace(/[&<>"]/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[char]));
const labelDomain=id=>DOMAIN_LABELS[id]||String(id||"Weitere").replaceAll("_"," ").replace(/(^|\s)\S/g,char=>char.toUpperCase());
const rendererId=capability=>capability?.id===WEATHER_ROUTER_CAPABILITIES.precipitation?"precipitation":genericRasterId(capability);
const resourceSummary=(capability,owner)=>safeArray(capability?.resource_types)
  .filter(type=>Object.hasOwn(RESOURCE_LABELS,type)).map(type=>owner._t('weather.layer.resource.'+type)).join(" · ")||owner._t('weather.layer.resource.default');
const GROUPED_DOMAINS=Object.freeze(new Set(["weather","space","natural_hazards","biological_hazards"]));
const SOURCE_LEADS=Object.freeze(new Set(["gbif","dwd","noaa","nasa","nasa gibs","eumetsat","eumetview","usgs","ecmwf","smhi","fmi","jma","met norway","open-meteo","rainviewer","glofas","bbk","nina","bmkg","bom","gdacs","smithsonian","aviation weather"]));
const SUBCATEGORY_LABELS=Object.freeze({
  weather:Object.freeze({
    thunder_lightning:"Gewitter & Blitze",precipitation_radar:"Niederschlag & Radar",wind:"Wind",satellite:"Satellit & Fernerkundung",
    models:"Wettermodelle",clouds_visibility:"Wolken & Sicht",atmosphere:"Temperatur & Atmosphäre",warnings:"Warnungen",other:"Weitere Wetterdaten"
  }),
  space:Object.freeze({moon:"Mond",sun:"Sonne & Sonnenaktivität",orbit:"ISS & Erdorbit",other:"Weitere Weltraumdaten"}),
  natural_hazards:Object.freeze({
    flood:"Hochwasser & Überschwemmungen",tsunami:"Tsunami",seismic:"Erdbeben & Seismik",volcano:"Vulkane",
    tropical:"Tropische Wirbelstürme",disaster:"Katastrophenlage",other:"Weitere Naturgefahren"
  }),
  biological_hazards:Object.freeze({
    predators:"Raubtiere",large_wildlife:"Große Wildtiere",crocodilians:"Krokodilartige",marine:"Marine Großtiere",
    marine_venomous:"Marine Gifttiere",venomous_snakes:"Giftschlangen",snakes:"Weitere Schlangen",
    venomous_other:"Weitere Gifttiere",toxic_plants:"Giftige Pflanzen",toxic_fungi:"Giftpilze",
    vectors:"Krankheitsüberträger",other:"Weitere biologische Gefahren"
  })
});
const SUBCATEGORY_ORDER=Object.freeze({
  weather:Object.freeze(["thunder_lightning","precipitation_radar","wind","satellite","models","clouds_visibility","atmosphere","warnings","other"]),
  space:Object.freeze(["moon","sun","orbit","other"]),
  natural_hazards:Object.freeze(["flood","tsunami","seismic","volcano","tropical","disaster","other"]),
  biological_hazards:Object.freeze(["predators","large_wildlife","crocodilians","marine","marine_venomous","venomous_snakes","snakes","venomous_other","toxic_plants","toxic_fungi","vectors","other"])
});
const hasPhenomenon=(capability,id)=>safeArray(capability?.phenomena).includes(id);
const familyOf=capability=>String(capability?.family||"");
const sourceLead=value=>{
  const text=String(value||"").trim(),lower=text.toLocaleLowerCase("de");
  if(SOURCE_LEADS.has(lower))return true;
  const compact=text.replace(/[^A-Za-z0-9]/g,"");
  return compact.length>=2&&compact.length<=30&&compact===compact.toUpperCase()&&/[A-Z]/.test(compact);
};
export function formatWeatherLayerCapabilityLabel(capability){
  const raw=String(capability?.name||capability?.id||"Kartenfähigkeit").trim();
  const parts=raw.split("·").map(item=>item.trim()).filter(Boolean);
  if(parts.length>=3&&sourceLead(parts[0])){
    const source=parts[0],descriptor=parts[1],subject=parts.slice(2).join(" · ");
    return {primary:subject,secondary:`${descriptor} · ${source}`,full:`${subject} · ${descriptor} · ${source}`};
  }
  return {primary:raw,secondary:"",full:raw};
}
export function weatherLayerSubcategory(capability){
  const domain=String(capability?.domain||"other"),family=familyOf(capability);
  if(domain==="weather"){
    if(family==="convection"||family.startsWith("lightning")||hasPhenomenon(capability,"lightning")||hasPhenomenon(capability,"thunderstorm"))return "thunder_lightning";
    if(family==="radar"||family==="precipitation"||((family==="nowcast"||family==="point"||family==="observation")&&(hasPhenomenon(capability,"precipitation")||hasPhenomenon(capability,"rain")||hasPhenomenon(capability,"snow"))))return "precipitation_radar";
    if(hasPhenomenon(capability,"wind"))return "wind";
    if(family==="satellite")return "satellite";
    if(family==="model")return "models";
    if(hasPhenomenon(capability,"clouds")||hasPhenomenon(capability,"fog")||hasPhenomenon(capability,"visibility"))return "clouds_visibility";
    if(hasPhenomenon(capability,"temperature")||hasPhenomenon(capability,"dew_point")||hasPhenomenon(capability,"humidity")||hasPhenomenon(capability,"pressure"))return "atmosphere";
    if(family==="warning")return "warnings";
    return "other";
  }
  if(domain==="space"){
    if(family==="moon")return "moon";
    if(family==="sun"||family==="solar")return "sun";
    if(family==="iss")return "orbit";
    return "other";
  }
  if(domain==="natural_hazards"){
    if(family==="flood")return "flood";
    if(family==="tsunami")return "tsunami";
    if(family==="earthquake"||family==="seismic_non_earthquake")return "seismic";
    if(family==="volcano")return "volcano";
    if(family==="tropical_cyclone")return "tropical";
    if(family==="disaster_awareness")return "disaster";
    return "other";
  }
  if(domain==="biological_hazards"){
    if(hasPhenomenon(capability,"toxic_fungus"))return "toxic_fungi";
    if(hasPhenomenon(capability,"toxic_plant"))return "toxic_plants";
    if(hasPhenomenon(capability,"vector"))return "vectors";
    if(hasPhenomenon(capability,"crocodilian"))return "crocodilians";
    if(hasPhenomenon(capability,"marine")&&hasPhenomenon(capability,"venomous"))return "marine_venomous";
    if(hasPhenomenon(capability,"marine"))return "marine";
    if(hasPhenomenon(capability,"snake")&&hasPhenomenon(capability,"venomous"))return "venomous_snakes";
    if(hasPhenomenon(capability,"snake"))return "snakes";
    if(hasPhenomenon(capability,"predator"))return "predators";
    if(hasPhenomenon(capability,"venomous"))return "venomous_other";
    if(hasPhenomenon(capability,"wildlife"))return "large_wildlife";
    return "other";
  }
  return "other";
}
const subcategoryLabel=(domain,id)=>SUBCATEGORY_LABELS[domain]?.[id]||String(id||"Weitere").replaceAll("_"," ").replace(/(^|\s)\S/g,char=>char.toUpperCase());
const sortCapabilities=items=>items.sort((a,b)=>formatWeatherLayerCapabilityLabel(a).full.localeCompare(formatWeatherLayerCapabilityLabel(b).full,"de"));
const buildSubcategories=(domain,items)=>{
  if(!GROUPED_DOMAINS.has(domain))return [];
  const grouped=new Map();
  for(const capability of items){const id=weatherLayerSubcategory(capability);if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(capability);}
  const order=new Map(safeArray(SUBCATEGORY_ORDER[domain]).map((id,index)=>[id,index]));
  return [...grouped.entries()].map(([id,capabilities])=>({id,label:subcategoryLabel(domain,id),capabilities:sortCapabilities(capabilities)}))
    .sort((a,b)=>(order.get(a.id)??999)-(order.get(b.id)??999)||a.label.localeCompare(b.label,"de"));
};
const capabilityMetaLabel=(capability,owner)=>formatWeatherLayerCapabilityLabel(capability).secondary||resourceSummary(capability,owner);


export function isWeatherLayerCapability(capability){
  if(!capability||capability.enabled!==true||capability.available!==true)return false;
  const spatial=safeArray(capability.spatial_contexts);
  if(!spatial.some(context=>MAP_SPATIAL_CONTEXTS.has(context)))return false;
  const resources=safeArray(capability.resource_types);
  if(resources.some(type=>MAP_RESOURCE_TYPES.has(type)))return true;
  if(resources.includes("image_sequence")){
    const intent=capability.intent_contract;
    return Boolean(intent&&intent.kind==="visual_layer"&&intent.resource_type==="image_sequence");
  }
  return false;
}

export function buildWeatherLayerCatalog(capabilities){
  const usable=safeArray(capabilities).filter(isWeatherLayerCapability).map(item=>({...item,phenomena:safeArray(item.phenomena),resource_types:safeArray(item.resource_types),spatial_contexts:safeArray(item.spatial_contexts)}));
  const byDomain=new Map();
  for(const capability of usable){const domain=String(capability.domain||"other");if(!byDomain.has(domain))byDomain.set(domain,[]);byDomain.get(domain).push(capability);}
  const order=new Map(DOMAIN_ORDER.map((id,index)=>[id,index]));
  const categories=[...byDomain.entries()].map(([id,items])=>{const capabilities=sortCapabilities(items);const groups=buildSubcategories(id,capabilities);return {id,label:labelDomain(id),capabilities,groups,grouped:groups.length>0};}).sort((a,b)=>(order.get(a.id)??999)-(order.get(b.id)??999)||a.label.localeCompare(b.label,"de"));
  const quick=QUICK_ACCESS.map(definition=>{
    const matches=usable.filter(item=>definition.phenomena.some(phenomenon=>item.phenomena.includes(phenomenon)));
    if(!matches.length)return null;
    const capability=matches.find(item=>item.id===definition.preferredCapability)||matches.find(item=>rendererId(item))||matches[0];
    return {...definition,capability,count:matches.length,renderer:rendererId(capability)};
  }).filter(Boolean);
  return {capabilities:usable,categories,quick};
}

export const installWeatherLayerMenu=defineModule(MODULE_META,(deps)=>({

  _weatherGenericLabAdapter(id){
    const spec=GENERIC_RASTERS[id];
    if(!spec||!this._rasterLabRegisterAdapter)return;
    if(!this.__weatherGenericLabOriginal)this.__weatherGenericLabOriginal=new WeakMap();
    this._rasterLabRegisterAdapter({
      id:id==="weather.satellite.clouds"?"clouds":id==="weather.model.wind_10m.layer"?"wind":id,
      label:spec.label,
      getAvailability:()=>{
        const state=this._weatherGenericState(id);
        if(!state.enabled)return "off";
        if(state.status==="loading")return "loading";
        if(!state.layer||!state.map||state.status==="unavailable"||state.status==="failed")return "no-data";
        return state.status==="ready"||state.status==="partial"?"active":"no-data";
      },
      getPane:()=>{
        const state=this._weatherGenericState(id);
        if(!state.enabled||!state.layer||!state.map||!["ready","partial"].includes(state.status))return null;
        return state.map.getPane?.(spec.pane)||null;
      },
      getNativeZoom:()=>this._weatherGenericState(id).layer?.options?.maxNativeZoom,
      getTuning:()=>({blur:0,contrast:1,saturate:1,brightness:1}),
      restore:()=>{
        const pane=this._map?.getPane?.(spec.pane),original=pane&&this.__weatherGenericLabOriginal?.get(pane);
        if(pane&&original){pane.style.filter=original.filter;pane.style.opacity=original.opacity;this.__weatherGenericLabOriginal.delete(pane);}
        if(pane)delete pane.dataset.rasterLabPreview;
      },
      beforePreview:pane=>{
        if(!this.__weatherGenericLabOriginal.has(pane))
          this.__weatherGenericLabOriginal.set(pane,{filter:pane.style.filter,opacity:pane.style.opacity});
      }
    });
  },
  _weatherGenericState(id){
    if(!this.__weatherGenericStates)this.__weatherGenericStates=new Map();
    if(!this.__weatherGenericStates.has(id))this.__weatherGenericStates.set(id,{enabled:false,status:"aus",generation:0,layer:null,map:null,error:null,loaded:0,failed:0,provider:null,validAt:null,attribution:null,legend:null,ageSeconds:null,stale:false,observationKind:null,abortTiles:new Set(),hookMap:null,onMapMove:null,onVisibility:null,refreshTimer:null,pollTimer:null});
    return this.__weatherGenericStates.get(id);
  },
  _weatherGenericDescribe(id){
    const state=this._weatherGenericState(id);
    const labels={aus:'off',loading:'loadingData',ready:'mapActive',partial:'partial',unavailable:'noData',failed:'failure'};
    return this._t('weather.layer.'+(state.enabled?(labels[state.status]||'loadingData'):'off'));
  },
  _weatherGenericDetach(id){
    const state=this._weatherGenericState(id);
    state.resolveAbort?.abort();state.resolveAbort=null;clearTimeout(state.cycleTimer);state.cycleTimer=null;
    if(this.__rasterLabState?.selected===(id==="weather.satellite.clouds"?"clouds":id==="weather.model.wind_10m.layer"?"wind":id))this._rasterLabRestore?.();
    for(const abort of state.abortTiles){try{abort();}catch(_){}}state.abortTiles.clear();
    if(state.layer){try{state.map?.removeLayer(state.layer);}catch(_){}state.layer=null;}
    state.map=null;
  },
  _weatherGenericUnbind(id){
    const state=this._weatherGenericState(id);
    if(state.onMapMove&&state.hookMap){state.hookMap.off("moveend",state.onMapMove);state.hookMap.off("zoomend",state.onMapMove);}
    if(state.onVisibility&&typeof document!=="undefined")document.removeEventListener("visibilitychange",state.onVisibility);
    if(state.refreshTimer)clearTimeout(state.refreshTimer);
    if(state.pollTimer)clearInterval(state.pollTimer);
    state.onMapMove=null;state.onVisibility=null;state.refreshTimer=null;state.pollTimer=null;state.hookMap=null;
  },
  _weatherGenericBind(id){
    const state=this._weatherGenericState(id),map=this._map;
    if(state.onMapMove&&state.hookMap===map)return;
    this._weatherGenericUnbind(id);
    state.hookMap=map;
    state.onMapMove=()=>{if(!state.enabled)return;state.generation++;this._weatherGenericDetach(id);state.status="loading";if(state.refreshTimer)clearTimeout(state.refreshTimer);state.refreshTimer=setTimeout(()=>{state.refreshTimer=null;void this._weatherGenericRefresh(id);},900);};
    map?.on("moveend",state.onMapMove);map?.on("zoomend",state.onMapMove);
    state.onVisibility=()=>{if(document.visibilityState==="visible"&&state.enabled)state.onMapMove();};
    if(typeof document!=="undefined")document.addEventListener("visibilitychange",state.onVisibility);
    state.pollTimer=setInterval(()=>{
      if(!state.enabled||state.hookMap!==this._map||state.refreshTimer||
        (typeof document!=="undefined"&&document.visibilityState==="hidden"))return;
      void this._weatherGenericRefresh(id);
    },GENERIC_REFRESH_MS);
  },
  async _weatherGenericToggle(id){
    if(!Object.hasOwn(GENERIC_RASTERS,id))return;
    const state=this._weatherGenericState(id);
    state.enabled=!state.enabled;state.generation++;
    if(id===CLOUD_CAPABILITY)this._weatherCloudsSaveVisibility?.(state.enabled);
    this._weatherGenericLabAdapter(id);
    if(!state.enabled){this._weatherGenericUnbind(id);this._weatherGenericDetach(id);state.status="aus";state.error=null;this._weatherLayerMenuRender();return;}
    state.status="loading";
    this._weatherGenericBind(id);
    this._weatherLayerMenuRender();
    await this._weatherGenericRefresh(id);
  },
  async _weatherGenericRefresh(id){
    const state=this._weatherGenericState(id),token=++state.generation,map=this._map;
    try{
    if(state.enabled&&state.hookMap!==map)this._weatherGenericBind(id);
    if(!state.enabled||!map){state.status="unavailable";state.error="Karte nicht bereit";this._weatherLayerMenuRender();return;}
    if(typeof document!=="undefined"&&document.visibilityState==="hidden")return;
    const catalog=this._weatherLayerMenuState().model.capabilities.find(c=>c.id===id);
    if(!genericRasterId(catalog)){this._weatherGenericDetach(id);state.status="unavailable";state.error="Nicht im aktuellen Katalog";this._weatherLayerMenuRender();return;}
    const bounds=map.getBounds?.();
    if(!bounds){state.status='unavailable';state.error='Kartenausschnitt nicht bereit';this._weatherLayerMenuRender();return;}
    const bbox=genericRasterViewportBbox({west:bounds.getWest(),south:bounds.getSouth(),east:bounds.getEast(),north:bounds.getNorth()});
    if(!bbox){state.status="unavailable";state.error="Kartenausschnitt nicht unterstützt";this._weatherLayerMenuRender();return;}
    state.status="loading";state.error=null;state.loaded=0;state.failed=0;this._weatherLayerMenuRender();
    const correlation="gr-wl02-"+id.split(".").pop()+"-"+token+"-"+Date.now();
    const report=(phase,data={})=>this._weatherEngineMonitorEvent?.("generic_v1_raster",{capability:id,phase,correlation_id:correlation,...data});
    report("resolve_start");
    state.resolveAbort?.abort();state.resolveAbort=new AbortController();
    let answer;try{answer=await genericRasterRequest(this._weatherRouterClient().resolve(id,bbox,{consumerId:"gewitterradar",correlationId:correlation,time:{mode:"latest"}}),{signal:state.resolveAbort.signal});}catch(error){if(token===state.generation){this._weatherGenericDetach(id);state.status="failed";state.error=error.message==='raster_resolve_timeout'?'Zeitüberschreitung bei der WR-Rasterauflösung':'WeatherRouter nicht erreichbar';report('resolve_failed',{code:error.message});this._weatherLayerMenuRender();}return;}
    if(!state.enabled||token!==state.generation||map!==this._map)return;
    if(answer?.status!=="ready"){this._weatherGenericDetach(id);state.status="unavailable";state.error=answer?.unavailable?.code||"Keine Daten";report("unavailable",{code:state.error});this._weatherLayerMenuRender();return;}
    const payload=answer.resource?.payload,attribution=weatherSourceText(payload?.attribution||answer.provenance?.attribution);
    const maxZoom=payload?.max_zoom,minZoom=payload?.min_zoom??0,coverage=parseGenericRasterCoverage(answer.provenance);
    const validAt=answer.freshness?.data_time||answer.freshness?.valid_at||answer.provenance?.valid_at;
    const normalizedValidAt=parseGenericRasterUtc(validAt);
    if(answer.resource?.type!=="raster_tile"||!safeRasterUrl(payload?.tile_url)||![256,512].includes(payload?.tile_size)||
      !Number.isInteger(maxZoom)||maxZoom<0||maxZoom>22||!Number.isInteger(minZoom)||minZoom<0||minZoom>maxZoom||
      !coverage||answer.freshness?.stale===true||typeof attribution!=="string"||!attribution.trim()||!normalizedValidAt){
      this._weatherGenericDetach(id);state.status="failed";state.error="Rastervertrag unvollständig";report("contract_rejected");this._weatherLayerMenuRender();return;
    }
    let L=null;try{L=await genericRasterRequest(deps.loadLeafletJs?.(),{signal:state.resolveAbort?.signal});}catch(_error){if(token!==state.generation||!state.enabled)return;this._weatherGenericDetach(id);state.status="failed";state.error="Leaflet konnte nicht geladen werden";this._weatherLayerMenuRender();return;}
    if(!L){state.status="failed";state.error="Leaflet nicht verfügbar";this._weatherLayerMenuRender();return;}
    if(!state.enabled||token!==state.generation||map!==this._map)return;
    state.resolveAbort=null;
    this._weatherGenericDetach(id);
    const spec=GENERIC_RASTERS[id];
    if(!map.getPane(spec.pane)){const pane=map.createPane(spec.pane);pane.style.zIndex=String(spec.zIndex);pane.style.pointerEvents="none";}
    let loaded=0,drawn=0,skipped=0,failed=0,completed=false;
    const drawnTiles=new WeakSet();
    // Reuse the established P7-010 geographic pixel-crop geometry.
    // A bounded browser image budget is intentionally separate from radar's scheduler.
    state.naturalOpacity=Math.min(1,Math.max(0,payload.default_opacity??0.65));
    const layer=L.gridLayer({pane:spec.pane,tileSize:payload.tile_size,minZoom,
      maxNativeZoom:Math.min(maxZoom,18),noWrap:false,opacity:id==="weather.satellite.clouds"?this._weatherDisplayOpacity?.("clouds",state.naturalOpacity)??state.naturalOpacity:state.naturalOpacity,
      attribution:escapeHtml(attribution),updateWhenIdle:true,keepBuffer:0});
    const validCoverage=coverage.scope==="global"?{scope:"global",verified:true}:
      {scope:"bbox",verified:true,bbox:{west:coverage.west,south:coverage.south,east:coverage.east,north:coverage.north}};
    layer.createTile=(coords,done)=>{
      const canvas=document.createElement("canvas");
      canvas.width=payload.tile_size;canvas.height=payload.tile_size;
      const rects=rasterTilePixelCrops(coords,validCoverage,payload.tile_size);
      if(!rects.length){queueMicrotask(()=>done(null,canvas));return canvas;}
      let url;try{url=rasterTileUrl(payload.tile_url,coords);}
      catch(_){queueMicrotask(()=>done(new Error("raster_tile_url_invalid"),canvas));return canvas;}
      const image=new Image();image.crossOrigin="anonymous";
      let settled=false,timer=null,ticket=null;
      const finish=(error=null)=>{
        if(settled)return;settled=true;
        clearTimeout(timer);image.onload=null;image.onerror=null;
        state.abortTiles.delete(abort);GENERIC_TILE_BUDGET.finish(ticket);done(error,canvas);
      };
      const abort=()=>{
        image.onload=null;image.onerror=null;
        if(ticket?.active){try{image.src="";}catch(_){}}
        finish(new Error("tile_cancelled"));
      };
      state.abortTiles.add(abort);
      ticket=GENERIC_TILE_BUDGET.request(()=>{
        timer=setTimeout(()=>{try{image.src="";}catch(_){}finish(new Error("tile_timeout"));},12000);
        image.onload=()=>{
          if(!state.enabled||token!==state.generation){finish(new Error("stale_tile"));return;}
          try{
            const ctx=canvas.getContext("2d");
            if(!ctx)throw new Error("canvas_unavailable");
            for(const rect of rects)ctx.drawImage(image,rect.sx,rect.sy,rect.sw,rect.sh,rect.sx,rect.sy,rect.sw,rect.sh);
            drawnTiles.add(canvas); // Draw operation, not proof of nontransparent data pixels.
            finish();
          }catch(_error){finish(new Error("tile_crop_failed"));}
        };
        image.onerror=()=>finish(new Error("tile_image_failed"));
        try{image.src=url;}catch(_){finish(new Error("tile_image_failed"));}
      },()=>finish(new Error("tile_scheduler_failed")));
      if(!ticket)queueMicrotask(()=>finish(new Error("tile_queue_full")));
      return canvas;
    };
    layer.on("tileload",({tile}={})=>{if(state.generation!==token)return;loaded++;if(tile&&drawnTiles.has(tile))drawn++;else skipped++;state.loaded=loaded;state.status=completed?genericRasterCycleStatus({drawn,failed}):"loading";report("tile_loaded",{loaded,drawn,skipped,failed});this._weatherLayerMenuRender();});
    layer.on("tileerror",()=>{if(state.generation!==token)return;failed++;state.failed=failed;state.status=genericRasterCycleStatus({drawn,failed});state.error="Bildkachel konnte nicht geladen werden";report("tile_failed",{loaded,drawn,skipped,failed});this._weatherLayerMenuRender();});
    layer.on("load",()=>{if(state.generation!==token)return;completed=true;clearTimeout(state.cycleTimer);state.cycleTimer=null;state.status=genericRasterCycleStatus({drawn,failed});if(!drawn&&!failed)state.error="Keine gezeichneten Rasterkacheln innerhalb der Abdeckung";else if(!failed)state.error=null;report("tile_cycle_complete",{loaded,drawn,skipped,failed,completed,drawn_means:"canvas_draw_operation_not_pixel_verification"});this._weatherLayerMenuRender();if(id==="weather.satellite.clouds")this._weatherDisplayApplyCloudStyle?.();if(this.__rasterLabState?.selected===(id==="weather.satellite.clouds"?"clouds":id==="weather.model.wind_10m.layer"?"wind":id))this._rasterLabReapplyPreview?.();});
    const watchCycle=()=>{clearTimeout(state.cycleTimer);state.cycleTimer=setTimeout(()=>{
      if(token!==state.generation||!state.enabled)return;
      state.generation++;for(const abort of state.abortTiles){try{abort();}catch(_){}}state.abortTiles.clear();state.cycleTimer=null;
      state.status=drawn?'partial':'failed';state.error='Zeitüberschreitung beim Raster-Kacheltransport';report('tile_cycle_timeout',{loaded,drawn,failed});this._weatherLayerMenuRender();
    },GENERIC_CYCLE_TIMEOUT_MS);};
    layer.on("loading",()=>{if(state.generation!==token)return;completed=false;state.status="loading";watchCycle();this._weatherLayerMenuRender();});
    state.layer=layer;state.map=map;state.source={url:payload.tile_url,size:payload.tile_size,minZoom,maxZoom:Math.min(maxZoom,18),bounds:coverage.scope==="global"?null:[coverage.west,coverage.south,coverage.east,coverage.north]};state.provider=answer.provenance?.provider_id||"WeatherRouter";state.validAt=normalizedValidAt;state.attribution=attribution;state.legend=safeLegendUrl(payload?.legend?.url)?payload.legend.url:null;state.ageSeconds=Number.isFinite(answer.freshness?.age_seconds)?answer.freshness.age_seconds:null;state.observationKind=answer.resource?.semantics?.observation_kind||null;state.stale=answer.freshness?.stale===true;state.loaded=0;state.failed=0;
    watchCycle();try{layer.addTo(map);if(typeof layer.isLoading==='function'&&!layer.isLoading()&&!completed){completed=true;clearTimeout(state.cycleTimer);state.cycleTimer=null;state.status=genericRasterCycleStatus({drawn,failed});state.error='Keine ladbaren Kacheln im aktuellen Kartenausschnitt';}report("layer_staged",{max_zoom:maxZoom,tile_size:payload.tile_size});}
    catch(_){this._weatherGenericDetach(id);state.status="failed";state.error="Karte konnte nicht eingebunden werden";}
    this._weatherLayerMenuRender();
    this._rasterLabRefreshOptions?.();
    }catch(error){
      if(token!==state.generation||!state.enabled)return;
      this._weatherGenericDetach(id);state.status='failed';state.error='Rasterdarstellung konnte nicht abgeschlossen werden';
      this._weatherEngineMonitorEvent?.('generic_v1_raster',{capability:id,phase:'stage_failed',code:error?.name||'render_error'});this._weatherLayerMenuRender();
    }
  },

  _weatherLayerMenuState(){
    if(!this.__weatherLayerMenuState)this.__weatherLayerMenuState={bound:false,view:"map-display",category:null,subcategory:null,focusCapability:null,discovery:null,catalog:null,model:{capabilities:[],categories:[],quick:[]},probing:false,lastProbeAt:0,generation:0,busyCapability:null,renderSignature:null};
    return this.__weatherLayerMenuState;
  },

  _weatherLayerMenuEnsureStyle(){
    const root=this.shadow;if(!root||root.getElementById("weather-layer-menu-style"))return;
    const style=document.createElement("style");style.id="weather-layer-menu-style";style.textContent=`
      .weather-layer-entry-wrap{display:grid;gap:4px;margin-top:3px;padding-top:5px;border-top:1px solid rgba(255,95,126,.16)}
      .weather-layer-entry{appearance:none;border:1px solid rgba(255,91,128,.24);min-height:40px;padding:6px 8px;border-radius:9px;display:flex;align-items:center;gap:7px;background:linear-gradient(135deg,rgba(92,22,43,.22),rgba(71,23,91,.16));color:#efbac8;font:780 10px/1.15 inherit;cursor:pointer;touch-action:manipulation;text-align:left;box-shadow:inset 0 0 0 1px rgba(214,89,255,.025),0 0 13px rgba(199,55,255,.04)}
      .weather-layer-entry:hover,.weather-layer-action:hover,.weather-layer-category:hover{border-color:rgba(255,104,144,.40);background-color:rgba(255,92,137,.075)}
      .weather-layer-entry:focus-visible,.weather-layer-back:focus-visible,.weather-layer-action:focus-visible,.weather-layer-category:focus-visible,.weather-layer-refresh:focus-visible{outline:2px solid rgba(255,122,173,.78);outline-offset:1px}
      .weather-layer-entry img{width:22px;height:22px;object-fit:contain;flex:0 0 22px;filter:drop-shadow(0 0 7px rgba(216,78,255,.18))}
      .weather-layer-entry-label{min-width:0;flex:1}.weather-layer-entry-label b{display:block;font-size:10.5px}.weather-layer-entry-label small{display:block;margin-top:2px;font-size:8px;opacity:.67;font-weight:650;white-space:normal}
      .weather-layer-dot{width:7px;height:7px;border-radius:50%;flex:0 0 7px;background:#b17447;box-shadow:0 0 7px rgba(231,151,74,.36)}.weather-layer-dot.ready{background:#6bd9a3;box-shadow:0 0 8px rgba(82,223,157,.52)}.weather-layer-dot.busy{background:#d28cff;box-shadow:0 0 8px rgba(204,96,255,.58)}
      .map-display-menu.weather-layer-view{width:min(304px,calc(100vw - 28px));min-width:min(304px,calc(100vw - 28px));max-width:min(304px,calc(100vw - 28px));padding:8px;border-color:rgba(255,88,126,.34);background:radial-gradient(circle at 86% 10%,rgba(174,55,225,.14),transparent 46%),linear-gradient(160deg,rgba(55,12,27,.97),rgba(17,11,28,.97) 58%,rgba(9,13,19,.98));box-shadow:0 18px 46px rgba(0,0,0,.55),0 0 28px rgba(205,57,242,.12),inset 0 1px 0 rgba(255,174,199,.055);backdrop-filter:blur(18px)}
      .map-display-menu.weather-layer-view::after{background:rgba(22,11,24,.98);border-right-color:rgba(255,88,126,.34);border-bottom-color:rgba(255,88,126,.34)}
      .map-display-menu.weather-layer-view [data-map-display-mode]{display:none!important}
      .map-display-menu.weather-layer-view [data-weather-layer-entry-wrap]{display:none!important}
      .weather-layer-panel{display:grid;gap:8px;min-width:0;width:calc(100% + 5px);margin-right:-5px;padding-right:8px;box-sizing:border-box;max-height:min(68vh,520px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:rgba(255,112,149,.34) transparent;-webkit-overflow-scrolling:touch;touch-action:pan-y;color:#ebdfe6;font-family:inherit}
      .weather-layer-head{position:sticky;top:0;z-index:2;display:grid;grid-template-columns:42px 1fr 42px;gap:4px;align-items:center;min-height:52px;padding:3px 0 7px;background:linear-gradient(180deg,rgba(43,12,27,.98) 0%,rgba(32,11,25,.94) 78%,rgba(32,11,25,0) 100%)}.weather-layer-back{appearance:none;width:34px;height:34px;justify-self:center;align-self:center;border:1px solid rgba(255,118,151,.22);border-radius:9px;background:rgba(255,255,255,.035);color:#efb3c4;font:900 18px/1 inherit;cursor:pointer;touch-action:manipulation}.weather-layer-back-slot{width:34px;height:34px;display:block;justify-self:center}.weather-layer-head-main{min-width:0;text-align:center;align-self:center}.weather-layer-kicker{font-size:7.5px;font-weight:850;letter-spacing:.10em;text-transform:uppercase;color:#d989b2}.weather-layer-title{margin-top:2px;font-size:12px;font-weight:860;color:#ffe4ec;overflow-wrap:anywhere}.weather-layer-logo{width:27px;height:27px;justify-self:start;align-self:center;object-fit:contain;opacity:.92;filter:drop-shadow(0 0 8px rgba(211,74,255,.22))}
      .weather-layer-status{padding:7px 9px;border:1px solid rgba(255,106,145,.14);border-radius:10px;background:rgba(255,255,255,.025);font-size:9px;line-height:1.35;color:#d7c9d0}.weather-layer-status b{color:#ffb8cb}.weather-layer-status.ready b{color:#8be7b8}.weather-layer-status.warn b{color:#f2b377}
      .weather-layer-section{display:grid;gap:5px}.weather-layer-section-title{padding:0 3px;font-size:7.5px;font-weight:850;letter-spacing:.10em;text-transform:uppercase;color:#b989a3}
      .weather-layer-quick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.weather-layer-action,.weather-layer-category{appearance:none;border:1px solid rgba(255,112,149,.18);border-radius:10px;background:rgba(255,255,255,.028);color:#e8dce2;min-height:44px;padding:7px 8px;font:760 9.5px/1.2 inherit;cursor:pointer;touch-action:manipulation;text-align:left}.weather-layer-action[disabled]{cursor:default;opacity:.72}.weather-layer-action strong,.weather-layer-category strong{display:block;color:#ffd5e0;font-size:10px}.weather-layer-action small,.weather-layer-category small{display:block;margin-top:3px;opacity:.65;font-size:7.8px;font-weight:650}.weather-layer-action.active{border-color:rgba(103,226,168,.38);background:rgba(46,141,102,.12)}.weather-layer-action.busy{border-color:rgba(210,140,255,.42);box-shadow:0 0 14px rgba(203,84,255,.08)}
      .weather-layer-wind-tile{grid-column:1/-1;min-height:44px;min-width:0;box-sizing:border-box;border:1px solid rgba(255,112,149,.18);border-radius:10px;background:rgba(255,255,255,.028);padding:5px 7px;display:flex;align-items:center;gap:4px}
      .weather-layer-wind-tile.active{border-color:rgba(103,226,168,.38);background:rgba(46,141,102,.12)}
      .weather-layer-wind-label{flex:1;min-width:0;color:#e8dce2}.weather-layer-wind-label strong{display:block;color:#ffd5e0;font-size:10px}.weather-layer-wind-label small{display:block;margin-top:3px;opacity:.65;font-size:7.8px;font-weight:650}
      .weather-layer-wind-actions{display:flex;align-items:center;gap:1px;flex:0 0 auto}
      .weather-layer-wind-icon{appearance:none;border:0;background:transparent;box-shadow:none;min-width:44px;min-height:44px;width:44px;height:44px;padding:2px;display:grid;place-items:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
      .weather-layer-wind-icon img{width:34px;height:34px;object-fit:contain;pointer-events:none;display:block}
      .weather-layer-wind-icon:focus-visible{outline:2px solid #f1d38a;outline-offset:-2px;border-radius:8px}
            .weather-layer-categories{display:grid;gap:4px}.weather-layer-category{display:grid;grid-template-columns:1fr auto;align-items:center;min-height:42px}.weather-layer-category-count{font-size:8px;color:#cb92ad;padding-left:8px}
      .weather-layer-capabilities{display:grid;gap:5px}.weather-layer-capability{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px;align-items:center;padding:7px 8px;border:1px solid rgba(255,255,255,.07);border-radius:10px;background:rgba(5,7,12,.22)}.weather-layer-capability.focus{border-color:rgba(255,115,151,.35);box-shadow:0 0 16px rgba(203,84,255,.08)}.weather-layer-capability-name{font-size:9.5px;font-weight:800;color:#f8dae3}.weather-layer-capability-meta{margin-top:3px;font-size:7.5px;line-height:1.3;color:#ad9da5;overflow-wrap:anywhere}.weather-layer-capability-state{font-size:7.4px;line-height:1.25;text-align:right;color:#a98d9b;white-space:nowrap}
      .weather-layer-legend-link{display:inline-flex;align-items:center;min-height:40px;color:#f0c478;text-decoration:underline;text-underline-offset:2px;touch-action:manipulation}
      .weather-layer-empty{padding:10px;border:1px dashed rgba(255,114,151,.17);border-radius:10px;font-size:8.5px;line-height:1.4;color:#bfaab4}.weather-layer-refresh{appearance:none;border:0;background:transparent;color:#b788a0;font:720 8px/1 inherit;padding:5px;cursor:pointer}
      @media(max-width:720px){.map-display-menu.weather-layer-view{width:min(290px,calc(100vw - 20px));min-width:min(290px,calc(100vw - 20px));max-width:min(290px,calc(100vw - 20px))}.weather-layer-panel{max-height:min(60vh,460px)}.weather-layer-entry,.weather-layer-action,.weather-layer-category{min-height:46px}}
      #card-root.ipad-device .weather-layer-entry,#card-root.ipad-device .weather-layer-action,#card-root.ipad-device .weather-layer-category,#card-root.ipad-device .weather-layer-back{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    `;style.textContent+='.weather-layer-wind-label{appearance:none;border:0;background:transparent;color:inherit;text-align:left;min-width:0;flex:1;padding:7px;cursor:pointer;touch-action:manipulation}.weather-layer-wind-label strong,.weather-layer-wind-label small{display:block;overflow-wrap:anywhere}.weather-layer-wind-label:focus-visible{outline:2px solid #f1d58c}.weather-layer-wind-actions{flex-shrink:0}';root.append(style);
  },

  _weatherLayerMenuSyncEntry(){
    const state=this._weatherLayerMenuState(),menu=this.shadow?.getElementById("map-display-switch");if(!menu)return;
    menu.classList.add('gr-premium-metal-surface');
    menu.querySelectorAll('[data-weather-wind-entry],[data-weather-temperature-entry]').forEach(node=>node.remove());
    const shouldShow=Boolean(state.discovery?.present&&state.discovery?.compatible);
    let wrap=menu.querySelector('[data-weather-layer-entry-wrap="true"]');
    if(!shouldShow){wrap?.remove();return;}
    if(!wrap){wrap=document.createElement("div");wrap.className="weather-layer-entry-wrap";wrap.dataset.weatherLayerEntryWrap="true";const button=document.createElement("button");button.type="button";button.className="weather-layer-entry";button.dataset.weatherLayerEntry="true";button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();this._weatherLayerMenuOpenHub();});wrap.append(button);menu.append(wrap);}
    const button=wrap.querySelector("[data-weather-layer-entry]"),ready=Boolean(state.discovery?.ready),busy=state.probing;
    if(button){button.innerHTML=`<img src="${escapeHtml(WEATHER_ROUTER_LOGO_IMAGE)}" alt="" aria-hidden="true"><span class="weather-layer-entry-label"><b>WeatherRouter</b><small>${escapeHtml(this._t(ready?'weather.layer.catalog':'weather.layer.notReady'))}</small></span><span class="weather-layer-dot${ready?" ready":busy?" busy":""}" aria-hidden="true"></span>`;button.setAttribute("aria-label",'WeatherRouter · '+this._t(ready?'weather.layer.hub':'weather.layer.notReady'));}
    wrap.hidden=state.view!=="map-display";
  },

  async _weatherLayerMenuProbe({refresh=false}={}){
    const state=this._weatherLayerMenuState(),now=Date.now();
    if(state.probing)return;
    const due=refresh||!state.discovery||(now-state.lastProbeAt)>=CATALOG_REFRESH_MS;
    if(!due){this._weatherLayerMenuSyncEntry();return;}
    const generation=++state.generation;state.probing=true;state.lastProbeAt=now;this._weatherLayerMenuSyncEntry();if(state.view!=="map-display")this._weatherLayerMenuRender();
    try{
      const discovery=await this._weatherRouterDiscovery?.({refresh:true});
      if(generation!==state.generation)return;
      state.discovery=discovery||null;state.catalog=null;state.model={capabilities:[],categories:[],quick:[]};
      if(discovery?.present&&discovery?.compatible&&discovery?.ready){
        const catalog=await this._weatherRouterCapabilities?.({refresh:true,filter:{available_only:true}});
        if(generation!==state.generation)return;
        state.catalog=catalog||null;
        if(catalog?.status==="ready")state.model=buildWeatherLayerCatalog(catalog.capabilities);
      }
    }catch(_error){if(generation===state.generation){state.discovery=state.discovery||{present:false,compatible:false,ready:false};state.catalog=null;state.model={capabilities:[],categories:[],quick:[]};}}
    finally{if(generation===state.generation){state.probing=false;this._weatherDisplaySyncFromWeatherLayerMenu?.(state.discovery,state.catalog);this._weatherCloudsResume?.();this._weatherCloudsSync?.();this._weatherLayerMenuSyncEntry();if(state.view!=="map-display")this._weatherLayerMenuRender();}}
  },

  _weatherLayerMenuSetView(view,{category=null,subcategory=null,focusCapability=null}={}){
    const state=this._weatherLayerMenuState(),menu=this.shadow?.getElementById("map-display-switch");if(!menu)return;
    const viewChanged=state.view!==view||state.category!==category||state.subcategory!==subcategory||state.focusCapability!==focusCapability;
    state.view=view;state.category=category;state.subcategory=subcategory;state.focusCapability=focusCapability;
    if(viewChanged)state.renderSignature=null;
    const weatherView=view!=="map-display";menu.classList.toggle("weather-layer-view",weatherView);
    const title=this.shadow?.getElementById("map-display-menu-title");if(title)title.hidden=weatherView;
    menu.querySelectorAll("[data-map-display-mode]").forEach(node=>{node.hidden=weatherView;});
    const entry=menu.querySelector('[data-weather-layer-entry-wrap="true"]');if(entry)entry.hidden=weatherView;
    const windEntry=menu.querySelector('[data-weather-wind-entry]');if(windEntry)windEntry.hidden=weatherView;
    let panel=menu.querySelector('[data-weather-layer-panel="true"]');
    if(!weatherView){state.renderSignature=null;panel?.remove();return;}
    if(!panel){
      panel=document.createElement("div");panel.className="weather-layer-panel";panel.dataset.weatherLayerPanel="true";
      panel.addEventListener("click",event=>this._weatherLayerMenuHandleAction(event));
      panel.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();this._setMapDisplayMenuOpen?.(false);}});
      panel.addEventListener("wheel",event=>event.stopPropagation(),{passive:true});
      panel.addEventListener("touchmove",event=>event.stopPropagation(),{passive:true});
      menu.append(panel);
    }
    this._weatherLayerMenuRender();
  },

  _weatherLayerMenuOpenHub(){this._weatherLayerMenuSetView("weather-router");this._weatherLayerMenuProbe();},

  _weatherLayerMenuStatusMarkup(){
    const state=this._weatherLayerMenuState(),discovery=state.discovery;
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    if(state.probing)return `<div class="weather-layer-status"><b>WeatherRouter</b> · ${t('checking')}</div>`;
    if(!discovery)return `<div class="weather-layer-status"><b>WeatherRouter</b> · ${t('notChecked')}</div>`;
    if(!discovery.ready){
      const version=escapeHtml(discovery.router?.integration_version||"");
      return `<div class="weather-layer-status warn"><b>${t('notReady')}</b>${version?` · ${version}`:""}<br>${t('notReadyNote')}</div>`;
    }
    if(state.catalog?.status!=="ready")return `<div class="weather-layer-status warn"><b>WeatherRouter · ${t('ready')}</b> · ${t('catalogUnavailable')}</div>`;
    return `<div class="weather-layer-status ready"><b>${t('ready')}</b> · ${t('readyNote',{count:state.model.capabilities.length})}</div>`;
  },

  _weatherLayerMenuPrecipitationState(){
    const t=(key,vars)=>this._t('weather.layer.'+key,vars);
    const radar=typeof this._weatherRadarState==="function"?this._weatherRadarState():null;if(!radar)return {enabled:false,label:t('notConnected')};
    if(this._weatherLayerMenuState().busyCapability===WEATHER_ROUTER_CAPABILITIES.precipitation)return {enabled:Boolean(radar.enabled),label:t('switching'),busy:true};
    if(!radar.enabled)return {enabled:false,label:t('off')};
    const code=radar.lastUnavailable?.code;if(code==="outside_coverage")return {enabled:true,label:t('noCoverage')};
    if(radar.layer)return {enabled:true,label:t('on')};if(code)return {enabled:true,label:t('waiting')};return {enabled:true,label:t('loading')};
  },

  _weatherLayerMenuTimelineState(){
    const t=(key,vars)=>this._t('weather.layer.'+key,vars);
    const radar=typeof this._weatherRadarState==="function"?this._weatherRadarState():null;if(!radar)return {enabled:false,label:t('notConnected')};
    const frames=radar.timelineModel?.frames?.length||0;
    if(!radar.timelineVisible)return {enabled:false,label:t('off')};
    if(!radar.enabled)return {enabled:true,label:t('withPrecipitation')};
    if(frames>1)return {enabled:true,label:t('timelineCount',{count:frames})};
    return {enabled:true,label:t('waitingTimes')};
  },

  _weatherLayerMenuQuickMarkup(){
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    const state=this._weatherLayerMenuState();if(!state.model.quick.length)return "";
    const quick=state.model.quick.map(item=>{const capability=item.capability,label=item.id==='uv'?item.label:this._t('eye.quick.'+item.id);
      if(item.id==="wind"||capability.id==="weather.model.wind_10m.layer"){
        const wind=this._weatherWindState?.(),active=wind?.config.visible===true;
        return `<div class="weather-layer-wind-tile${active?' active':''}" role="group" aria-label="${escapeHtml(this._t('eye.wind'))}">
          <button type="button" class="weather-layer-wind-label" data-weather-layer-action="wind-toggle" aria-pressed="${active}" aria-label="${t(active?'windDisable':'windEnable')}"><strong>${escapeHtml(this._t('eye.wind'))}</strong><small>${active?(wind.status?escapeHtml(this._weatherStatusText(wind.status)):t('on')):t('off')}</small></button>
          <div class="weather-layer-wind-actions">
            <button class="weather-layer-wind-icon" type="button" data-weather-layer-action="wind-settings" aria-label="${t('windAnimation')}" title="${t('windAnimation')}"><img src="${WIND_SETTINGS_ICON}" alt="" aria-hidden="true"></button>
            <button class="weather-layer-wind-icon" type="button" data-weather-layer-action="wind-barbs-toggle" aria-label="${t(wind?.config.barbsVisible?'hideBarbs':'showBarbs')}" aria-pressed="${wind?.config.barbsVisible===true}" title="${t('onlyBarbs')}"><img src="${WIND_BARB_ICON}" alt="" aria-hidden="true"></button>
          </div>
        </div>`;
      }
      if(genericRasterId(capability)){return `<button class="weather-layer-action${this._weatherGenericState(capability.id).enabled?" active":""}" data-weather-layer-action="toggle" data-capability="${escapeHtml(capability.id)}"><strong>${escapeHtml(label)}</strong><small>${escapeHtml(this._weatherGenericDescribe(capability.id))}</small></button>`;}if(item.renderer==="precipitation"){const layerState=this._weatherLayerMenuPrecipitationState();return `<button class="weather-layer-action${layerState.enabled?" active":""}${layerState.busy?" busy":""}" type="button" data-weather-layer-action="toggle" data-capability="${escapeHtml(capability.id)}" ${layerState.busy?"disabled":""}><strong>${escapeHtml(label)}</strong><small>${escapeHtml(layerState.label)}</small></button>`;}return `<button class="weather-layer-action" type="button" data-weather-layer-action="focus" data-category="${escapeHtml(capability.domain)}" data-capability="${escapeHtml(capability.id)}"><strong>${escapeHtml(label)}</strong><small>${item.count>1?t('featuresCount',{count:item.count}):`${t('available')} · ${escapeHtml(resourceSummary(capability,this))}`}</small></button>`;}).join("");
    const hasPrecipitation=state.model.quick.some(item=>item.renderer==="precipitation");
    const timelineState=hasPrecipitation?this._weatherLayerMenuTimelineState():null;
    const timeline=timelineState?`<button class="weather-layer-action${timelineState.enabled?" active":""}" type="button" data-weather-layer-action="timeline"><strong>${t('timeline')}</strong><small>${escapeHtml(timelineState.label)}</small></button>`:"";
    return `<div class="weather-layer-section"><div class="weather-layer-section-title">${t('quick')}</div><div class="weather-layer-quick">${quick}${timeline}</div></div>`;
  },

  _weatherLayerMenuUiCategories(){
    const categories=[...this._weatherLayerMenuState().model.categories];
    if(this._weatherWindOpen&&!categories.some(item=>item.id==='weather'))categories.unshift({id:'weather',label:'Wetter',grouped:true,capabilities:[],groups:[{id:'wind',label:'Wind',capabilities:[]}]});
    const items=categories.map(category=>category.id==='weather'&&this._weatherTemperatureOpen?{...category,grouped:true,groups:[...(category.groups||[]).filter(g=>g.id!=='temperature'),{id:'temperature',label:'Temperatur',capabilities:[]}]}:category);
    const other={weather:'otherWeather',space:'otherSpace',natural_hazards:'otherNatural',biological_hazards:'otherBiological'};
    return items.map(category=>({
      ...category,
      label:Object.hasOwn(DOMAIN_LABELS,category.id)?this._t('weather.layer.domain.'+category.id):category.label,
      groups:category.groups?.map(group=>({
        ...group,
        label:group.id==='wind'||group.id==='temperature'?this._t('eye.'+group.id):
          Object.hasOwn(SUBCATEGORY_LABELS[category.id]||{},group.id)?this._t('weather.layer.group.'+(group.id==='other'?other[category.id]:group.id)):group.label
      }))
    }));
  },
  _weatherLayerMenuCategoriesMarkup(){
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    const categories=this._weatherLayerMenuUiCategories();if(!categories.length)return `<div class="weather-layer-empty">${t('emptyCatalog')}</div>`;
    return `<div class="weather-layer-section"><div class="weather-layer-section-title">${t('categories')}</div><div class="weather-layer-categories">${categories.map(category=>{const detail=this._t(category.grouped?'weather.layer.categoriesCount':'weather.layer.featuresCount',{count:category.grouped?category.groups.length:category.capabilities.length});return `<button class="weather-layer-category" type="button" data-weather-layer-action="category" data-category="${escapeHtml(category.id)}"><span><strong>${escapeHtml(category.label)}</strong><small>${escapeHtml(detail)}</small></span><span class="weather-layer-category-count">${category.capabilities.length} ›</span></button>`;}).join("")}</div></div>`;
  },

  _weatherLayerMenuCapabilitiesMarkup(capabilities){
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    const state=this._weatherLayerMenuState();
    return `<div class="weather-layer-capabilities">${safeArray(capabilities).map(capability=>{const focus=state.focusCapability===capability.id,label=formatWeatherLayerCapabilityLabel(capability),meta=capabilityMetaLabel(capability,this);if(genericRasterId(capability)){const g=this._weatherGenericState(capability.id);return `<div class="weather-layer-capability"><div><div class="weather-layer-capability-name">${escapeHtml(label.primary)}</div><div class="weather-layer-capability-meta">${escapeHtml(meta)} · ${escapeHtml(g.provider||this._t('weather.layer.pendingSource'))} · ${escapeHtml(g.validAt||this._t('weather.layer.pendingTime'))} · ${escapeHtml(weatherSourceText(g.attribution)||this._t('weather.layer.pendingCredit'))} · ${g.ageSeconds==null?t('unknownAge'):t('ageMinutes',{count:Math.round(g.ageSeconds/60)})} · ${escapeHtml(g.observationKind||this._t('weather.layer.unknownKind'))} ${g.legend?` · <a class="weather-layer-legend-link" href="${escapeHtml(g.legend)}" target="_blank" rel="noopener noreferrer" aria-label="${t('legendWindow')}">${t('legendOpen')}</a>`:""} ${g.error?" · "+escapeHtml(g.error):""}</div></div><button class="weather-layer-action${g.enabled?" active":""}" data-weather-layer-action="toggle" data-capability="${escapeHtml(capability.id)}">${escapeHtml(this._weatherGenericDescribe(capability.id))}</button></div>`;}if(rendererId(capability)==="precipitation"){const layerState=this._weatherLayerMenuPrecipitationState();return `<div class="weather-layer-capability${focus?" focus":""}" title="${escapeHtml(label.full)}"><div><div class="weather-layer-capability-name">${escapeHtml(label.primary)}</div><div class="weather-layer-capability-meta">${escapeHtml(meta)}</div></div><button class="weather-layer-action${layerState.enabled?" active":""}${layerState.busy?" busy":""}" type="button" data-weather-layer-action="toggle" data-capability="${escapeHtml(capability.id)}" ${layerState.busy?"disabled":""}>${escapeHtml(layerState.label)}</button></div>`;}return `<div class="weather-layer-capability${focus?" focus":""}" title="${escapeHtml(label.full)}"><div><div class="weather-layer-capability-name">${escapeHtml(label.primary)}</div><div class="weather-layer-capability-meta">${escapeHtml(meta)}</div></div><div class="weather-layer-capability-state">${t('available')}<br>${t('rendererLater')}</div></div>`;}).join("")}</div>`;
  },

  _weatherLayerMenuCategoryMarkup(categoryId){
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    const state=this._weatherLayerMenuState(),category=this._weatherLayerMenuUiCategories().find(item=>item.id===categoryId);if(!category)return `<div class="weather-layer-empty">${t('noCategory')}</div>`;
    const groups=[...(category.groups||[])];if(categoryId==='weather'&&this._weatherWindOpen&&!groups.some(g=>g.id==='wind'))groups.push({id:'wind',label:this._t('eye.wind'),capabilities:[]});
    if(!category.grouped&&!groups.length)return this._weatherLayerMenuCapabilitiesMarkup(category.capabilities);
    return `<div class="weather-layer-section"><div class="weather-layer-section-title">${t('subcategories')}</div><div class="weather-layer-categories">${groups.map(group=>`<button class="weather-layer-category" type="button" data-weather-layer-action="subcategory" data-category="${escapeHtml(category.id)}" data-subcategory="${escapeHtml(group.id)}"><span><strong>${escapeHtml(group.label)}</strong><small>${t('featuresCount',{count:group.capabilities.length})}</small></span><span class="weather-layer-category-count">${group.capabilities.length} ›</span></button>`).join("")}</div></div>`;
  },

  _weatherLayerMenuSubcategoryMarkup(categoryId,subcategoryId){
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    const category=this._weatherLayerMenuUiCategories().find(item=>item.id===categoryId),group=category?.groups?.find(item=>item.id===subcategoryId);
    const wind=categoryId==='weather'?(subcategoryId==='wind'?(this._weatherWindMenuMarkup?.()||''):subcategoryId==='temperature'?(this._weatherTemperatureMenuMarkup?.()||''):''):'';
    if(!category||!group)return wind+`<div class="weather-layer-empty">${t('noSubcategory')}</div>`;
    return wind+this._weatherLayerMenuCapabilitiesMarkup(group.capabilities);
  },

  _weatherLayerMenuOpenCapability(capabilityId){
    const state=this._weatherLayerMenuState(),category=state.model.categories.find(item=>item.capabilities.some(capability=>capability.id===capabilityId));if(!category)return;
    const group=category.grouped?category.groups.find(item=>item.capabilities.some(capability=>capability.id===capabilityId)):null;
    if(group)this._weatherLayerMenuSetView(`weather-router-subcategory:${category.id}:${group.id}`,{category:category.id,subcategory:group.id,focusCapability:capabilityId});
    else this._weatherLayerMenuSetView(`weather-router-category:${category.id}`,{category:category.id,focusCapability:capabilityId});
    requestAnimationFrame(()=>this.shadow?.querySelector(".weather-layer-capability.focus")?.scrollIntoView?.({block:"nearest"}));
  },

  _weatherLayerMenuRender(){
    const t=(key,vars)=>escapeHtml(this._t('weather.layer.'+key,vars));
    this._weatherQuickSync?.();
    this._weatherCloudsSync?.();
    this._eyeHubSync?.();
    this._rasterLabRefreshOptions?.();
    const state=this._weatherLayerMenuState();if(state.view==="map-display")return;
    const panel=this.shadow?.querySelector('[data-weather-layer-panel="true"]');if(!panel)return;
    const category=state.category?this._weatherLayerMenuUiCategories().find(item=>item.id===state.category):null;
    const subgroup=category&&state.subcategory?(category.groups?.find(item=>item.id===state.subcategory)||(category.id==='weather'&&state.subcategory==='wind'?{id:'wind',label:'Wind'}:null)):null;
    const title=subgroup?.label||category?.label||"WeatherRouter";
    const kicker=subgroup?(category?.label||this._t('weather.layer.category')):category?this._t('weather.layer.category'):this._t('weather.layer.hub');
    const backAction=subgroup?"back-category":category?"back-hub":null;
    const back=backAction?`<button class="weather-layer-back" type="button" data-weather-layer-action="${backAction}" aria-label="${escapeHtml(this._t('vault.back'))}">‹</button>`:'<span class="weather-layer-back-slot" aria-hidden="true"></span>';
    const displayMarkup=(this._weatherDisplayLayerMenuMarkup?.()||"")+(this._weatherWindMenuMarkup?.()||"")+(this._weatherTemperatureMenuMarkup?.()||"")+`<button class="weather-layer-action" type="button" data-weather-layer-action="precipitation-settings"><strong>${t('precipitationToggle')}</strong><small>${t('positionHelp')}</small></button>`;
    const body=subgroup?this._weatherLayerMenuSubcategoryMarkup(category.id,subgroup.id):category?this._weatherLayerMenuCategoryMarkup(category.id):`${this._weatherLayerMenuStatusMarkup()}${displayMarkup}${this._weatherLayerMenuQuickMarkup()}${state.discovery?.ready&&state.catalog?.status==="ready"?this._weatherLayerMenuCategoriesMarkup():""}`;
    const refresh=!category&&state.discovery?.present&&state.discovery.compatible?`<button class="weather-layer-refresh" type="button" data-weather-layer-action="refresh">${t('recheck')}</button>`:"";
    const markup=`<div class="weather-layer-head">${back}<div class="weather-layer-head-main"><div class="weather-layer-kicker">${escapeHtml(kicker)}</div><div class="weather-layer-title">${escapeHtml(title)}</div></div><img class="weather-layer-logo" src="${escapeHtml(WEATHER_ROUTER_LOGO_IMAGE)}" alt="" aria-hidden="true"></div>${body}${refresh}`;
    if(state.renderSignature===markup&&panel.dataset.weatherLayerRendered==="true")return;
    const scrollTop=panel.scrollTop;
    panel.innerHTML=markup;
    panel.dataset.weatherLayerRendered="true";
    state.renderSignature=markup;
    if(scrollTop>0)requestAnimationFrame(()=>{if(panel.isConnected)panel.scrollTop=Math.min(scrollTop,Math.max(0,panel.scrollHeight-panel.clientHeight));});
  },

  async _weatherLayerMenuToggle(capabilityId){
    if(Object.hasOwn(GENERIC_RASTERS,capabilityId)){await this._weatherGenericToggle(capabilityId);return;}
    if(capabilityId!==WEATHER_ROUTER_CAPABILITIES.precipitation||typeof this._setWeatherRadarEnabled!=="function")return;
    const state=this._weatherLayerMenuState();if(state.busyCapability)return;state.busyCapability=capabilityId;this._weatherLayerMenuRender();
    try{const radar=this._weatherRadarState?.();await this._setWeatherRadarEnabled(!radar?.enabled);}catch(_error){}finally{state.busyCapability=null;this._weatherLayerMenuRender();this._weatherLayerMenuSyncEntry();}
  },

  _weatherLayerMenuHandleAction(event){
    const button=event.target?.closest?.("[data-weather-layer-action]");if(!button)return;event.preventDefault();event.stopPropagation();const action=button.dataset.weatherLayerAction;
    if(action==="back-map"){this._weatherLayerMenuSetView("map-display");return;}
    if(action==="back-hub"){this._weatherLayerMenuSetView("weather-router");return;}
    if(action==="back-category"){const category=button.dataset.category||this._weatherLayerMenuState().category;if(category)this._weatherLayerMenuSetView(`weather-router-category:${category}`,{category});return;}
    if(action==="refresh"){this._weatherLayerMenuProbe({refresh:true});return;}
    if(action==="precipitation-settings"){this._weatherPrecipitationOpen?.();return;}
    if(action==="display"){this._weatherDisplayOpenFromLayerMenu?.();return;}
    if(action==="wind-barbs-toggle"){const c=this._weatherWindState?.().config;if(c)this._weatherWindSet?.({barbsVisible:!c.barbsVisible});return;}
    if(action==="wind-toggle"){this._weatherWindToggle?.();return;}
    if(action==="temperature-settings"){this._weatherTemperatureOpen?.();return;}
    if(action==="wind-settings"){this._weatherWindOpen?.();return;}
    if(action==="toggle"){this._weatherLayerMenuToggle(button.dataset.capability);return;}
    if(action==="timeline"){const radar=this._weatherRadarState?.();this._setWeatherRadarTimelineVisible?.(!radar?.timelineVisible);return;}
    if(action==="category"){const category=button.dataset.category;if(category)this._weatherLayerMenuSetView(`weather-router-category:${category}`,{category});return;}
    if(action==="subcategory"){const category=button.dataset.category,subcategory=button.dataset.subcategory;if(category&&subcategory)this._weatherLayerMenuSetView(`weather-router-subcategory:${category}:${subcategory}`,{category,subcategory});return;}
    if(action==="focus"){const capability=button.dataset.capability;if(capability)this._weatherLayerMenuOpenCapability(capability);}
  },

  _bindMapDisplayMenuExtension(){const state=this._weatherLayerMenuState();if(state.bound||!this.shadow)return;state.bound=true;this._weatherLayerMenuEnsureStyle();this._weatherLayerMenuSyncEntry();if(this._hass)this._weatherLayerMenuProbe();},
  _mapDisplayMenuExtensionOpenChanged(open){const state=this._weatherLayerMenuState();if(!open){if(state.view!=="map-display")this._weatherLayerMenuSetView("map-display");return;}this._weatherLayerMenuProbe();},
  _syncMapDisplayMenuExtension(){this._weatherLayerMenuSyncEntry();if(this._weatherLayerMenuState().view!=="map-display")this._weatherLayerMenuRender();},
  _teardownMapDisplayMenuExtension(){for(const id of Object.keys(GENERIC_RASTERS)){const layerState=this._weatherGenericState(id);layerState.generation++;this._weatherGenericUnbind(id);layerState.enabled=false;layerState.status="aus";this._weatherGenericDetach(id);}const state=this._weatherLayerMenuState();state.generation+=1;state.probing=false;state.bound=false;state.view="map-display";state.category=null;state.subcategory=null;state.focusCapability=null;state.renderSignature=null;}
}));
