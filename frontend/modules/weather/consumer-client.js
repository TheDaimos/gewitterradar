import {openBlitzortungSetup,REMINDER_KEY} from '../monitored-areas/blitzortung-setup.js?v=41444r1';
import {openTrackerFilter,readTrackerFilter,visibleTrackers} from '../monitored-areas/tracker-filter.js?v=41444r1';
import {buildRasterMosaicV2Request} from './p7-010/raster-mosaic-consumer.js?v=411229r1';
import {validateRasterMosaicV2} from './p7-010/raster-mosaic-contract.js?v=411229r1';
import { defineModule } from '../core/runtime.js?v=41109r1';
export const MODULE_META=Object.freeze({id:'weather.consumer-client',version:'1.2.34',group:'Weather-Engine',function:'WeatherRouter Consumer V1/V2',subfunctions:['Discovery','Capability-Katalog','Resolve','Quellenstatus','Diagnose-Trace','Weather Engine Diagnose'],file:'modules/weather/consumer-client.js'});
/* WeatherRouter Consumer V1 – independent, read-only adapter.
 * No provider binding, no internal WeatherRouter import, no implicit HA/home location.
 * WeatherRouter is optional; this client never touches the existing Blitzortung pipeline.
 */
export const WEATHER_ROUTER_LOGO_IMAGE = new URL('../../assets/weather-router-emblem-v004-256.png', import.meta.url).href;
export const WEATHER_ROUTER_CONTRACT=1;
export const WEATHER_ROUTER_CAPABILITIES=Object.freeze({
  lightningEvents:'weather.lightning.observed.events',
  lightningDensity:'weather.lightning.observed.density',
  precipitation:'weather.precipitation.layer',
  warnings:'weather.warning.official'
});
export const WEATHER_ROUTER_RESOURCE_TYPES=Object.freeze([
  'value','raster_tile','hazard_feed','event_feed','image_sequence',
  'live_stream','planetary_tile','data_file'
]);
const validId=id=>typeof id==='string'&&/^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+$/.test(id);
const numberBetween=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const absent=(code,message,retryable=false)=>({status:'unavailable',unavailable:{code,message,retryable}});
const discoveryFailure=error=>{
  const code=String(error?.code??error?.error?.code??error?.data?.code??'').trim().toLowerCase();
  const message=String(error?.message??error??'').trim().toLowerCase();
  const missing=code==='unknown_command'||code==='not_found'||message.includes('unknown_command')||message.includes('unknown command')||message.includes('command not found');
  if(missing)return {present:false,compatible:false,ready:false,router:null,domains:[],reason:'integration_not_installed',error_code:code||'unknown_command'};
  return {present:true,compatible:true,ready:false,router:null,domains:[],reason:'discovery_unreachable',error_code:code||'transport_error'};
};
export function validateWeatherContext(context){
  if(!context||typeof context!=='object')throw new TypeError('Explicit spatial context required');
  if(context.type==='global'&&Object.keys(context).length===1)return {...context};
  if(context.type==='point'&&Object.keys(context).length===3&&numberBetween(context.latitude,-90,90)&&numberBetween(context.longitude,-180,180))return {...context};
  if(context.type==='bbox'&&Object.keys(context).length===5&&numberBetween(context.west,-180,180)&&numberBetween(context.east,-180,180)&&numberBetween(context.south,-90,90)&&numberBetween(context.north,-90,90)&&context.south<=context.north)return {...context};
  throw new TypeError('Invalid WeatherRouter spatial context');
}
export function parseWeatherResolution(response,capability){
  if(!response||response.schema!=='weather_router.consumer.resolution.v1'||response.contract_version!==1||response.capability!==capability)throw new TypeError('Invalid Consumer V1 resolution');
  if(response.status==='unavailable'&&response.unavailable&&typeof response.unavailable.code==='string')return {status:'unavailable',capability,unavailable:{...response.unavailable}};
  if(response.status!=='ready'||!response.resource||!WEATHER_ROUTER_RESOURCE_TYPES.includes(response.resource.type)||!response.resource.payload||typeof response.resource.payload!=='object'||!response.provenance||!response.routing)throw new TypeError('Invalid Consumer V1 ready resource');
  const {type,payload,semantics}=response.resource;
  if(type==='event_feed'&&(!Array.isArray(payload.events)||!Number.isInteger(payload.event_count)))throw new TypeError('Invalid event feed');
  if(type==='hazard_feed'&&!Array.isArray(payload.events))throw new TypeError('Invalid hazard feed');
  if(type==='raster_tile'&&(!payload.tile_url||!numberBetween(payload.tile_size,1,Number.MAX_SAFE_INTEGER)||!numberBetween(payload.max_zoom,0,Number.MAX_SAFE_INTEGER)))throw new TypeError('Invalid raster tile descriptor');
  if(type==='value'&&(!payload.values||typeof payload.values!=='object'))throw new TypeError('Invalid value payload');
  if(type==='image_sequence'&&(!Array.isArray(payload.frames)||typeof payload.georeferenced!=='boolean'))throw new TypeError('Invalid image sequence');

  if(capability===WEATHER_ROUTER_CAPABILITIES.precipitation){
    const intent=response.intent_contract;
    const requiredSemantics=['data_origin','measurement_method','observation_kind','quantity','unit'];
    if(type!=='raster_tile'||!intent||intent.kind!=='visual_layer'||intent.resource_type!=='raster_tile'||intent.render_interchangeable!==true||intent.numeric_interchangeable!==false)throw new TypeError('Invalid precipitation visual-layer intent contract');
    if(!semantics||typeof semantics!=='object'||requiredSemantics.some(key=>!Object.hasOwn(semantics,key)))throw new TypeError('Incomplete precipitation candidate semantics');
    if(!payload.legend||typeof payload.legend!=='object'||typeof payload.legend.url!=='string'||!payload.legend.url)throw new TypeError('Precipitation layer requires a legend');
    if(typeof payload.attribution!=='string'||!payload.attribution.trim())throw new TypeError('Precipitation layer requires attribution');
  }

  return {status:'ready',capability,resource:response.resource,provenance:response.provenance,freshness:response.freshness??null,routing:response.routing,profile:response.profile??null,intent_contract:response.intent_contract??null};
}
export function createWeatherRouterClient(callWS,{profileId=null}={}){
  if(typeof callWS!=='function')throw new TypeError('Home Assistant callWS function required');
  let discovery=null,catalogCache=new Map(),profile=profileId;
  let inFlightDiscovery=null;
  async function discover({refresh=false}={}){
    if(discovery&&!refresh)return discovery;
    if(inFlightDiscovery)return inFlightDiscovery;
    inFlightDiscovery=(async()=>{
      try{
        const answer=await callWS({type:'weather_router/consumer/discovery'});
        if(answer?.schema!=='weather_router.consumer.discovery.v1'||answer.contract?.name!=='weather_router.consumer')throw new TypeError('Invalid discovery response');
        const compatible=Array.isArray(answer.contract.supported_versions)&&answer.contract.supported_versions.includes(WEATHER_ROUTER_CONTRACT);
        discovery={present:true,compatible,ready:compatible&&answer.router?.ready===true&&answer.router?.enabled===true,router:answer.router??null,domains:answer.domains??[]};
        return discovery;
      }catch(error){
        // A missing optional integration never breaks Gewitterradar.
        discovery=discoveryFailure(error);
        return discovery;
      }finally{inFlightDiscovery=null;}
    })();
    return inFlightDiscovery;
  }
  async function capabilities({refresh=false,filter={domains:['weather']}}={}){
    const state=await discover({refresh});
    if(!state.ready)return absent(state.compatible?'router_not_ready':'capability_not_supported','WeatherRouter not ready');
    const catalogKey=JSON.stringify(filter||{});
    if(!refresh&&catalogCache.has(catalogKey))return catalogCache.get(catalogKey);
    const query={type:'weather_router/consumer/capabilities',contract_version:WEATHER_ROUTER_CONTRACT,filter};
    if(profile)query.profile_id=profile;
    try{
      const response=await callWS(query);
      if(response?.schema!=='weather_router.consumer.capabilities.v1'||response.contract_version!==1||!Array.isArray(response.capabilities))throw new TypeError('Invalid capability response');
      const catalog={status:'ready',capabilities:response.capabilities,generated_at:response.generated_at??null};
      catalogCache.set(catalogKey,catalog);
      return catalog;
    }catch(error){return absent('temporarily_unavailable','Capability discovery failed',true);}
  }
  async function resolve(capability,context,{requirements,eventFilter,consumerId='gewitterradar',correlationId=null,time=null}={}){
    if(!validId(capability))throw new TypeError('Invalid public capability');
    const spatial=validateWeatherContext(context);
    const state=await discover();
    if(!state.ready)return absent(state.compatible?'router_not_ready':'capability_not_supported','WeatherRouter not ready');
    const request={type:'weather_router/consumer/resolve',contract_version:WEATHER_ROUTER_CONTRACT,capability,context:spatial,time:time||{mode:'latest'}};
    if(profile)request.profile_id=profile;
    request.consumer_id=consumerId;
    if(correlationId)request.correlation_id=correlationId;
    if(requirements!==undefined)request.requirements=requirements;
    if(eventFilter!==undefined)request.event_filter=eventFilter;
    try{return parseWeatherResolution(await callWS(request),capability);}
    catch(error){return absent('temporarily_unavailable','WeatherRouter request or response failed',true);}
  }
  async function resolveEventWindow(capability,context,{
    start,end,includeOngoing=false,maxFeedUpdateAgeSeconds=null,
    page=1,pageSize=100,consumerId='gewitterradar',correlationId=null
  }={}){
    if(!validId(capability))throw new TypeError('Invalid event capability');
    const catalog=await capabilities({filter:{resource_types:['event_feed','hazard_feed'],available_only:true}});
    if(catalog.status!=='ready')return catalog;
    const item=catalog.capabilities.find(row=>row.id===capability&&row.enabled&&row.available);
    const policy=item?.event_time_options;
    if(!item||!Array.isArray(item.time_modes)||!item.time_modes.includes('events_intersecting_window')
      ||!policy||policy.mode!=='events_intersecting_window'
      ||!Array.isArray(item.resource_types)||item.resource_types.length!==1
      ||!['event_feed','hazard_feed'].includes(item.resource_types[0]))
      return absent('capability_not_supported','Event time window not advertised');
    const instant=value=>typeof value==='string'&&/[zZ]$|[+-]\d\d:\d\d$/.test(value)&&Number.isFinite(Date.parse(value));
    if(!instant(start)||!instant(end)||Date.parse(start)>Date.parse(end)
      ||Date.parse(end)>Date.now()+300000
      ||!Number.isFinite(policy.max_window_days)
      ||Date.parse(end)-Date.parse(start)>policy.max_window_days*86400000
      ||typeof includeOngoing!=='boolean'
      ||!Number.isInteger(page)||page<1||page>Math.min(5,policy.max_pages||5)
      ||!Number.isInteger(pageSize)||pageSize<1||pageSize>Math.min(200,policy.max_results||200)
      ||(maxFeedUpdateAgeSeconds!==null&&
          (!Number.isInteger(maxFeedUpdateAgeSeconds)||maxFeedUpdateAgeSeconds<60
          ||maxFeedUpdateAgeSeconds>policy.max_feed_update_age_seconds)))
      throw new TypeError('Invalid bounded UTC event window');
    const time={
      mode:'events_intersecting_window',
      window:{start:new Date(Date.parse(start)).toISOString(),end:new Date(Date.parse(end)).toISOString()},
      include_ongoing:includeOngoing,page,page_size:pageSize,
      ...(maxFeedUpdateAgeSeconds===null?{}:{max_feed_update_age_seconds:maxFeedUpdateAgeSeconds})
    };
    const answer=await resolve(capability,context,{consumerId,correlationId,time});
    if(answer?.status==='ready'){
      const payload=answer.resource?.payload;
      const metadata=payload?.event_time_policy;
      if(!Array.isArray(payload?.events)||!metadata
        ||!['fresh','stale','future','unknown'].includes(metadata.feed_status)
        ||!Number.isInteger(metadata.page)||metadata.page!==page
        ||!Number.isInteger(metadata.page_size)||metadata.page_size!==pageSize
        ||typeof metadata.has_more!=='boolean'
        ||payload.events.length>pageSize
        ||payload.events.some(event=>typeof event.temporal_status!=='string'))
        return absent('consumer_contract_invalid','Invalid event time response');
    }
    return answer;
  }
  function reset(){discovery=null;catalogCache.clear();}
  return Object.freeze({discover,capabilities,resolve,resolveEventWindow,reset,get discovery(){return discovery;},get profileId(){return profile;}});
}

const SENSITIVE_QUERY=/([?&](?:api[_-]?key|apikey|access[_-]?token|token|key|appid|password|secret)=)[^&#\s]+/gi;
const AUTH=/(authorization\s*[:=]\s*(?:bearer\s+)?)[^\s,;]+/gi;
const USERINFO=/(https?:\/\/[^:/@\s]+:)[^@/\s]+@/gi;
const redactString=value=>String(value).replace(SENSITIVE_QUERY,'$1<redacted>').replace(AUTH,'$1<redacted>').replace(USERINFO,'$1<redacted>@');
const sanitize=value=>{
  if(typeof value==='string')return redactString(value);
  if(value==null||typeof value==='number'||typeof value==='boolean')return value;
  if(Array.isArray(value))return value.map(sanitize);
  if(typeof value==='object'){
    const out={};
    for(const [key,item] of Object.entries(value)){
      if(/^(authorization|cookie|password|secret|token|api[_-]?key|access[_-]?token)$/i.test(key))out[key]='<redacted>';
      else out[key]=sanitize(item);
    }
    return out;
  }
  return redactString(value);
};
const pretty=value=>JSON.stringify(sanitize(value),null,2);
const fmtDate=(value,locale='de-DE')=>{
  if(!value)return '—';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?String(value):date.toLocaleString(locale);
};
const capGroup=id=>{
  const value=String(id||'').toLowerCase();
  if(/tornado|waterspout/.test(value))return 'Tornados / Wasserhosen';
  if(/lightning|thunder|storm|hail|downburst|supercell/.test(value))return 'Gewitter & Blitze';
  if(/precip|rain|radar/.test(value))return 'Niederschlag / Regen';
  if(/snow|ice|freez/.test(value))return 'Schnee & Eis';
  if(/wind|gust/.test(value))return 'Wind';
  if(/temp/.test(value))return 'Temperatur';
  if(/cloud/.test(value))return 'Wolken';
  if(/pressure/.test(value))return 'Luftdruck';
  if(/uv/.test(value))return 'UV';
  if(/pollen/.test(value))return 'Pollen';
  if(/flood|hydro|river|tsunami/.test(value))return 'Wasser & Hochwasser';
  if(/earthquake|seismic|volcan/.test(value))return 'Erdbeben & Vulkane';
  if(/warning|hazard|alert/.test(value))return 'Warnungen & Gefahren';
  if(/satellite|meteosat|goes|gibs/.test(value))return 'Satellit';
  if(/sun|moon|aurora|space/.test(value))return 'Sonne, Mond & Weltraum';
  if(/biological|wildlife|species|animal|plant/.test(value))return 'Biologische Daten';
  return 'Weitere';
};
const statusLabel=answer=>{
  if(!answer)return 'Keine Antwort';
  if(answer.status==='ready')return 'ready';
  return answer.unavailable?.code||answer.status||'unbekannt';
};
const DIAGNOSTIC_GROUP_KEYS={
  'Tornados / Wasserhosen':'diag.tornadoes',
  'Gewitter & Blitze':'weather.layer.group.thunder_lightning',
  'Niederschlag / Regen':'weather.layer.group.precipitation_radar',
  'Schnee & Eis':'diag.snowIce',
  'Wind':'eye.wind',
  'Temperatur':'eye.temperature',
  'Wolken':'eye.clouds',
  'Luftdruck':'diag.airPressure',
  'UV':null,
  'Pollen':null,
  'Wasser & Hochwasser':'weather.layer.group.flood',
  'Erdbeben & Vulkane':'diag.seismicVolcano',
  'Warnungen & Gefahren':'weather.layer.group.warnings',
  'Satellit':'weather.layer.group.satellite',
  'Sonne, Mond & Weltraum':'weather.layer.domain.space',
  'Biologische Daten':'weather.layer.domain.biological_hazards',
  'Weitere':'weather.layer.group.otherWeather'
};

// Presentation only: these labels describe observed integration/transport states,
// never the meteorological validity or availability of an individual resource.
export function weatherEngineSourceCards({lightning=null,lightningEntityStatus='initializing',discovery=null,exchange=null,haConnected=null}={}){
  const card=(state,note,checkedAt=null)=>({state,label:{connected:'Verbunden',degraded:'Gestört',unreachable:'Nicht erreichbar',unknown:'Unbekannt'}[state],note,checkedAt});
  let blitzortung=card('unknown','Noch kein belastbarer Quellenstatus');
  if(haConnected===false)blitzortung=card('unreachable','Home-Assistant-Verbindung unterbrochen',lightning?.checkedAt);
  else if(lightningEntityStatus==='available')blitzortung=card('connected','Konfigurierter HA-Blitzzähler verfügbar · kein Nachweis einer Verbindung zum externen Dienst',lightning?.checkedAt);
  else if(lightningEntityStatus==='degraded'||lightning?.status==='degraded')blitzortung=card('degraded','Integration oder konfigurierter Blitzzähler eingeschränkt',lightning?.checkedAt);
  else if(lightning?.status==='missing')blitzortung=card('unreachable','Blitzortung-Integration nicht vorhanden',lightning?.checkedAt);
  else if(lightning?.status==='available')blitzortung=card('degraded','Integration geladen · konfigurierter Blitzzähler nicht verfügbar',lightning?.checkedAt);
  else if(lightning?.error)blitzortung=card('unknown','Integrationsprüfung nicht verfügbar · lokale Quelle nicht bestätigt',lightning?.checkedAt);
  else if(lightningEntityStatus==='missing')blitzortung=card('unknown','Konfigurierter Blitzzähler nicht vorhanden',lightning?.checkedAt);

  let weatherRouter=card('unknown','Verbindung noch nicht geprüft');
  const discoveryTime=Date.parse(discovery?.checked_at||'')||0,exchangeTime=Date.parse(exchange?.completed_at||'')||0;
  if(haConnected===false)weatherRouter=card('unreachable','Home-Assistant-Verbindung unterbrochen');
  else if(exchange&&exchangeTime>discoveryTime){
    if(exchange.error)weatherRouter=card('unreachable','Letzter Consumer-Transport fehlgeschlagen',exchange.completed_at);
    else if(exchange.response&&typeof exchange.response==='object'){
      const response=exchange.response,code=String(response.unavailable?.code||'');
      const recognized=typeof response.schema==='string'&&response.schema.startsWith('weather_router.');
      const rejected=/unauthor|forbidden|incompatible|unsupported_contract|invalid_contract/i.test(code);
      const notReady=response.ready===false||response.compatible===false;
      weatherRouter=response.present===false?card('unreachable','WeatherRouter nicht vorhanden oder nicht erreichbar',exchange.completed_at):card(rejected||notReady||!recognized?'degraded':'connected',!recognized?'Consumer antwortet · Antwortformat nicht bestätigt':notReady?'Consumer antwortet · derzeit nicht betriebsbereit':rejected?'Consumer-Verbindung antwortet · Zugriff oder Vertrag abgewiesen':'Consumer API antwortet · Ressourcenstatus wird separat angezeigt',exchange.completed_at);
    }
  }
  if(weatherRouter.state==='unknown'&&discovery){
    if(discovery.reason==='discovery_unreachable'||discovery.present===false)weatherRouter=card('unreachable',discovery.present===false?'WeatherRouter nicht vorhanden oder nicht erreichbar':'Letzte Verbindungsprüfung nicht erreichbar',discovery.checked_at);
    else if(discovery.ready===true&&discovery.compatible!==false)weatherRouter=card('connected','Consumer-Schnittstelle betriebsbereit',discovery.checked_at);
    else if(discovery.present===true)weatherRouter=card('degraded',discovery.compatible===false?'Consumer-Schnittstelle nicht kompatibel':'WeatherRouter vorhanden · derzeit nicht betriebsbereit',discovery.checked_at);
  }
  return {blitzortung,weatherRouter};
}

/* Lazily bound to the CURRENT Home Assistant connection; no calls during boot. */
export const installWeatherRouter=defineModule(MODULE_META,(deps)=>({
  _weatherRouterClient(){
    if(!this.__weatherRouterClient)this.__weatherRouterClient=createWeatherRouterClient(async message=>{
      if(!this._hass||typeof this._hass.callWS!=='function')throw new Error('Home Assistant WebSocket unavailable');
      const capture=String(message?.type||'').startsWith('weather_router/consumer/');
      const store=capture?this._weatherEngineTraceStore():null;
      const started=performance.now(),startedAt=new Date().toISOString();
      try{
        const response=await this._hass.callWS(message);
        if(store){
          store.rawExchanges.push({
            id:'gr-ws-'+String(++store.exchangeSequence).padStart(5,'0'),
            started_at:startedAt,
            completed_at:new Date().toISOString(),
            duration_ms:Math.round((performance.now()-started)*1000)/1000,
            request:JSON.parse(JSON.stringify(message)),
            response:response==null?null:JSON.parse(JSON.stringify(response)),
            error:null
          });
          if(store.rawExchanges.length>store.max)store.rawExchanges.splice(0,store.rawExchanges.length-store.max);
        }
        return response;
      }catch(error){
        if(store){
          store.rawExchanges.push({
            id:'gr-ws-'+String(++store.exchangeSequence).padStart(5,'0'),
            started_at:startedAt,
            completed_at:new Date().toISOString(),
            duration_ms:Math.round((performance.now()-started)*1000)/1000,
            request:JSON.parse(JSON.stringify(message)),
            response:null,
            error:{name:error?.name||'Error',message:error?.message||String(error)}
          });
          if(store.rawExchanges.length>store.max)store.rawExchanges.splice(0,store.rawExchanges.length-store.max);
        }
        throw error;
      }finally{
        try{this._weatherEngineRenderSourceCards?.();}catch(_uiError){}
      }
    });
    return this.__weatherRouterClient;
  },
  _weatherEngineTraceStore(){
    if(!this.__weatherEngineTraceStore)this.__weatherEngineTraceStore={items:[],rawExchanges:[],v2Events:[],v2TestResult:null,v2AgeComparison:null,lastEventWindow:null,max:80,sequence:0,exchangeSequence:0,lastDiscovery:null,lastCatalog:null,displayEvents:[],displaySequence:0,displayExtended:false,displayMarkers:[]};
    return this.__weatherEngineTraceStore;
  },
  // Compact ring buffer: no network traffic, raw URLs or screen captures.
  _weatherEngineMonitorEvent(phase,detail={}){
    const store=this._weatherEngineTraceStore();
    store.displayEvents??=[];
    const safe={};
    for(const [key,value] of Object.entries(detail||{}).slice(0,30)){
      if(/url|token|secret|password|authorization|apikey/i.test(key))continue;
      if(value===null||typeof value==="boolean"||
        (typeof value==="number"&&Number.isFinite(value))||
        (typeof value==="string"&&value.length<=180))safe[key]=value;
      // RF04: keep only bounded, explicitly allowed Canvas audit shapes.
      else if((key==="render_order"||key==="source_order")&&Array.isArray(value))
        safe[key]=value.slice(0,12).filter(x=>x&&typeof x==="object"&&
          typeof x.source_id==="string"&&x.source_id.length<=120)
          .map(x=>({source_id:x.source_id,
            freshness_class:typeof x.freshness_class==="string"
              ?x.freshness_class.slice(0,32):"unknown"}));
      else if(key==="observed_draw_orders"&&Array.isArray(value))
        safe[key]=value.slice(0,12).filter(Array.isArray).map(order=>
          order.slice(0,4).filter(id=>typeof id==="string"&&id.length<=120));
      else if(Array.isArray(value)&&value.length<=12)
        safe[key]=value.filter(x=>typeof x==="string"&&x.length<=120);
      else if(key==="tile_metrics"&&value&&typeof value==="object")
        safe[key]=Object.fromEntries(Object.entries(value).filter(([k,v])=>
          /^[a-z_]+$/.test(k)&&typeof v==="number"&&Number.isFinite(v)).slice(0,12));
    }
    if(phase==="v2_layer_swapped"&&safe.render_order_verified===true&&
      (!Array.isArray(safe.observed_draw_orders)||!safe.observed_draw_orders.length))
      safe.render_order_verified=false;
    const item={seq:++store.displaySequence,at:new Date().toISOString(),
      phase:String(phase).slice(0,90),...safe};
    store.displayEvents.push(item);
    if(store.displayEvents.length>160)store.displayEvents.splice(0,store.displayEvents.length-160);
    // A user-marked window is pinned, even after the ordinary ring overwrites
    // events. Only forty following events, and at most six marks, are held.
    for(const marker of store.displayMarkers||[]){
      if(item.seq>marker.seq&&item.seq<=marker.seq+40&&marker.events?.length<81)
        marker.events.push(item);
    }
    return item;
  },
  _weatherEngineMarkFailure(){
    const store=this._weatherEngineTraceStore();
    const marker=this._weatherEngineMonitorEvent("user_marked_visual_failure",{
      correlation_id:this._weatherRadarState?.().v2CorrelationId||null,
      zoom:Number(this._map?.getZoom?.()??NaN)
    });
    store.displayMarkers??=[];
    store.displayMarkers.push({at:marker.at,seq:marker.seq,
      window_from_seq:Math.max(1,marker.seq-40),window_to_seq:marker.seq+40,
      events:store.displayEvents.slice(-41)});
    if(store.displayMarkers.length>6)store.displayMarkers.shift();
    this._weatherRadarVisualAudit?.("user_marked_snapshot");
    this._weatherEngineDiagnosticRender?.();
  },
  async _weatherRouterDiscovery(options){
    const answer=await this._weatherRouterClient().discover(options);
    this._weatherEngineTraceStore().lastDiscovery={...answer,checked_at:new Date().toISOString()};
    try{this._weatherEngineRenderSourceCards?.();}catch(_uiError){}
    return answer;
  },
  async _weatherRouterCapabilities(options){
    const answer=await this._weatherRouterClient().capabilities(options);
    this._weatherEngineTraceStore().lastCatalog=answer?.status==='ready'?{...answer,checked_at:new Date().toISOString()}:answer;
    return answer;
  },
  async _weatherRouterResolve(capability,context,options){
    const store=this._weatherEngineTraceStore();
    const started=performance.now(),startedAt=new Date().toISOString();
    let answer;
    try{
      answer=await this._weatherRouterClient().resolve(capability,context,options);
      return answer;
    }finally{
      const finished=performance.now();
      const entry={
        id:'gr-we-'+String(++store.sequence).padStart(5,'0'),
        started_at:startedAt,
        completed_at:new Date().toISOString(),
        duration_ms:Math.round((finished-started)*1000)/1000,
        capability,
        context:context?JSON.parse(JSON.stringify(context)):null,
        options:options?JSON.parse(JSON.stringify(options)):null,
        answer:answer?JSON.parse(JSON.stringify(answer)):{status:'unavailable',unavailable:{code:'client_exception',retryable:true,message:'Resolve failed before a valid answer was returned'}}
      };
      store.items.push(entry);
      if(store.items.length>store.max)store.items.splice(0,store.items.length-store.max);
      try{this._weatherEngineDiagnosticRender?.();}catch(_error){}
    }
  },
  _weatherEngineOperaProviderState(){
    const radar=this._weatherRadarState?.();
    const displayed=radar?.v2Snapshot?.layers?.find(layer=>layer.source_id==='opera/opera_rate_raster');
    const received=radar?.v2ReceivedSnapshot||radar?.v2Snapshot;
    const delivered=received?.layers?.find(layer=>layer.source_id==='opera/opera_rate_raster');
    const frame=displayed||delivered;
    const outcome=received?.source_outcomes?.find(row=>row.source_id==='opera/opera_rate_raster');
    return {scope:'regular_consumer_v2',selected:Boolean(radar?.enabled&&displayed),
      returned_by_wr:Boolean(delivered),transport_status:radar?.v2OperaTransport?.status||null,
      tile_http_status:radar?.v2OperaTransport?.http_status||null,
      tile_denial_code:radar?.v2OperaTransport?.tile_denial_code||null,
      stage_rejection_reason:radar?.v2OperaTransport?.stage_rejection_reason||null,
      wr_authorized_frame:Boolean(frame),source_id:frame?.source_id||null,
      valid_at:frame?.times?.valid_at||null,valid_until:frame?.times?.valid_until||null,
      stale:frame?.times?.stale===true,
      routing_result:outcome?.result||(delivered?'returned_by_wr':'not_returned_by_wr')};
  },

  async _weatherEngineRefreshPrecipitation(){
    if(!this._weatherRadarState?.()?.enabled)await this._setWeatherRadarEnabled?.(true);
    else await this._refreshWeatherRadar?.({reason:'regular-consumer-v2-refresh',force:true});
    this._weatherEngineDiagnosticRender?.();
  },

  async _weatherEngineOperaDiagnosticToggle({autoFromPrecipitation=false}={}){
    const store=this._weatherEngineTraceStore();
    const operaTrace=(event,details={})=>{const events=store.opera_cycle_lifecycle||(store.opera_cycle_lifecycle=[]);events.push({at:new Date().toISOString(),mono_ms:Math.round(performance.now()),event,...details});if(events.length>120)events.splice(0,events.length-120);};
    const status=this.shadow?.getElementById('weather-engine-opera-result');
    const show=value=>{if(status)status.textContent=value;};
    if(this.__operaDiagnosticEnabled){
      this.__operaDiagnosticEnabled=false;
      if(this.__operaDiagnosticTimer)clearInterval(this.__operaDiagnosticTimer);
      this.__operaDiagnosticTimer=null;
      if(this.__operaCycleEventUnsubscribe){try{this.__operaCycleEventUnsubscribe();}catch(_){}}
      this.__operaCycleEventUnsubscribe=null;
      this.__operaDiagnosticPane?.close("user_toggle");
      operaTrace("user_toggle_off");
      this.__operaDiagnosticPane=null;
      store.operaDiagnostic={status:'closed',at:new Date().toISOString(),scientific_approval:false};
      show('OPERA-Testdarstellung entfernt');this._weatherEngineDiagnosticRender?.();return;
    }
    if(this._hass?.user?.is_admin!==true){show('Administratorberechtigung erforderlich');return;}
    if(this.__operaRequestRunning)return;
    this.__operaRequestRunning=true;
    // HA frontend exposes authenticated WebSocket connection options; the legacy
    // hass.auth.data location is not guaranteed in custom-card runtime.
    const connectionAuth=this._hass?.connection?.options?.auth;
    // The WebSocket can stay connected while its HTTP Bearer token expires.
    // Ask HA's auth object for a refreshed token BEFORE any HTTP requests.
    // A refresh failure must fail closed, never trigger a tile-request burst.
    if(typeof connectionAuth?.refreshAccessToken==="function"){
      try{await connectionAuth.refreshAccessToken();}
      catch(_error){this.__operaRequestRunning=false;show('OPERA: HA-Anmeldung konnte nicht erneuert werden');return;}
    }
    const token=connectionAuth?.accessToken || this._hass?.auth?.data?.access_token;
    const viewport=this._weatherRadarViewport?.();
    if(!token||!viewport?.focus||!viewport?.context||!this._map||typeof this._hass?.callWS!=='function'){
      this.__operaRequestRunning=false;show('Karte oder Home-Assistant-Anmeldung nicht verfügbar');return;
    }
    const orientation='north_first';
    const opacity=Number(this.shadow?.getElementById('weather-engine-opera-opacity')?.value??70)/100;
    const correlationId='gr-opera-preview-'+Date.now().toString(36);
    store.operaDiagnostic={status:'requesting',correlation_id:correlationId,at:new Date().toISOString(),scientific_approval:false};
    show('OPERA wird ausdrücklich diagnostisch angefordert …');
    try{
      const {requestOperaDiagnosticPane}=await import('./p7-010/opera-diagnostic-tile.js?v=411229r1');
      const pane=await requestOperaDiagnosticPane({
        callWS:request=>this._hass.callWS(request),
        Leaflet:await deps.loadLeafletJs(),map:this._map,viewport:viewport.context,focus:viewport.focus,
        accessToken:token,correlationId,orientation,opacity,onLifecycle:operaTrace
      });
      if(autoFromPrecipitation&&!this.__grPrecipitationWantsOpera){
        pane.close("precipitation_disabled_during_request");return;
      }
      this.__operaDiagnosticPane=pane;
      operaTrace("initial_pane_ready",{valid_at:pane.validAt});
      this.__operaDiagnosticEnabled=true;
      if(this.__operaDiagnosticTimer)clearInterval(this.__operaDiagnosticTimer);
      // Periodic WS requests ask WeatherRouter for a new authorized diagnostic
      // frame. GR never selects an age limit or authorizes a stale frame.
      const pollOperaCycle=async()=>{
        if(!this.__operaDiagnosticEnabled||this.__operaCyclePollRunning)return;
        this.__operaCyclePollRunning=true;
        operaTrace("cycle_poll_started",{current_valid_at:this.__operaDiagnosticPane?.validAt||null});
        try{
          const current=this.__operaDiagnosticPane;
          const {buildRasterMosaicV2Request}=await import('./p7-010/raster-mosaic-consumer.js?v=411229r1');
          const vp=this._weatherRadarViewport?.();
          if(!vp?.context||!vp?.focus||!this._map||typeof this._hass?.callWS!=='function')return;
          const id='gr-opera-cycle-'+Date.now().toString(36);
          const req=buildRasterMosaicV2Request({viewport:vp.context,focus:vp.focus,correlationId:id,maxLayers:1,maxTileRequests:16});
          req.source_request={provider_id:'opera',product_id:'RATE',diagnostic:true,preview_orientation:'north_first'};
          const response=await this._hass.callWS(req);
          operaTrace("cycle_poll_response",{status:String(response?.status||"missing"),valid_at:response?.valid_at||null,block_reason:String(response?.block_reason||"").slice(0,80)});
          if(!this.__operaDiagnosticEnabled)return;
          if(response?.status!=='UNVERIFIED_DEV_PREVIEW'){
            current?.close("wr_not_authorized");this.__operaDiagnosticPane=null;
            store.operaDiagnostic={status:'waiting_for_wr',reason:String(response?.block_reason||response?.status||'unavailable').slice(0,100),at:new Date().toISOString()};
            show('OPERA aktiv · Warte auf WR-Freigabe');
            return;
          }
          if(current?.active&&current.validAt===response.valid_at){operaTrace('cycle_unchanged',{valid_at:response.valid_at});return;}
          const auth=this._hass?.connection?.options?.auth;
          if(typeof auth?.refreshAccessToken==='function')await auth.refreshAccessToken();
          const freshToken=auth?.accessToken||this._hass?.auth?.data?.access_token;
          if(!freshToken)throw new Error('opera_diagnostic_missing_auth');
          const authCheck=await fetch('/api/',{headers:{Authorization:'Bearer '+freshToken,Accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error'});
          if(!authCheck.ok)throw new Error('opera_auth_preflight_http_'+authCheck.status);
          const {mountOperaDiagnosticPane}=await import('./p7-010/opera-diagnostic-tile.js?v=411229r1');
          const requestedOpacity=Number(this.shadow?.getElementById('weather-engine-opera-opacity')?.value??70)/100;
          const next=mountOperaDiagnosticPane({Leaflet:await deps.loadLeafletJs(),map:this._map,response,
            correlationId:id,orientation:'north_first',opacity:0,accessToken:freshToken,onLifecycle:operaTrace});
          operaTrace('cycle_staging_started',{from_valid_at:current?.validAt||null,to_valid_at:next.validAt});
          // Stage replacement transparently until the new cycle has decoded PNGs.
          // The existing pane remains bound to its own WR-authorized lifetime.
          let ready=false;
          try{ready=await next.waitUntilReady();}catch(error){next.close("staging_error");throw error;}
          if(!this.__operaDiagnosticEnabled||!ready||!next.active){
            next.close("staging_not_ready");
            if(!ready)show('OPERA aktiv · Neue Kacheln noch nicht darstellbar');
            return;
          }
          next.setOpacity(requestedOpacity);
          current?.close("cycle_swap");this.__operaDiagnosticPane=next;
          operaTrace("cycle_swap_complete",{from_valid_at:current?.validAt||null,to_valid_at:next.validAt,loaded:next.metrics.loaded});
          store.operaDiagnostic={status:'UNVERIFIED_DEV_PREVIEW',valid_at:next.validAt,metrics:next.metrics,orientation:'north_first',at:new Date().toISOString()};
          show('OPERA · north_first · Zyklus automatisch übernommen');
        }catch(error){
          operaTrace("cycle_poll_error",{message:String(error?.message||error).slice(0,100)});
          const reason=String(error?.message||error).slice(0,100);
          if(/auth_preflight|missing_auth|authentication|401|403/i.test(reason)){
            this.__operaDiagnosticEnabled=false;
            if(this.__operaCycleEventUnsubscribe){try{this.__operaCycleEventUnsubscribe();}catch(_){}}
            this.__operaCycleEventUnsubscribe=null;
            clearInterval(this.__operaDiagnosticTimer);this.__operaDiagnosticTimer=null;
            this.__operaDiagnosticPane?.close("auth_blocked");this.__operaDiagnosticPane=null;
            store.operaDiagnostic={status:'auth_blocked',reason,at:new Date().toISOString()};
            show('OPERA gestoppt · HA-Anmeldung prüfen');
          }else{
            store.operaDiagnostic={status:'waiting_for_wr',reason,at:new Date().toISOString()};
            show('OPERA aktiv · Aktualisierung ausstehend');
          }
        }finally{this.__operaCyclePollRunning=false;this._weatherEngineDiagnosticRender?.();}
      };
      this.__operaDiagnosticTimer=setInterval(pollOperaCycle,30000);
      // HA event bus push: hint only; V2 remains the sole authorization path.
      const subscribe=this._hass?.connection?.subscribeEvents;
      if(typeof subscribe==='function'){
        Promise.resolve(subscribe.call(this._hass.connection,event=>{
          const data=event?.data;
          if(data?.provider_id!=='opera'||data?.product_id!=='RATE')return;
          operaTrace('cycle_push_received',{stamp:String(data.stamp||'').slice(0,32)});
          void pollOperaCycle();
        },'weather_router_opera_cycle_available')).then(unsubscribe=>{
          if(this.__operaDiagnosticEnabled&&typeof unsubscribe==='function')this.__operaCycleEventUnsubscribe=unsubscribe;
          else if(typeof unsubscribe==='function')unsubscribe();
        }).catch(error=>operaTrace('cycle_push_subscription_failed',{reason:String(error?.message||error).slice(0,80)}));
      }
      store.operaDiagnostic={status:'UNVERIFIED_DEV_PREVIEW',orientation,correlation_id:correlationId,
        at:new Date().toISOString(),scientific_approval:false,notice:pane.notice,
        valid_at:pane.validAt||null,metrics:pane.metrics||null};
      show('OPERA · isolierte Originaldiagnose · keine reguläre Provideransicht');
    }catch(error){
      store.operaDiagnostic={status:'blocked',correlation_id:correlationId,
        at:new Date().toISOString(),scientific_approval:false,
        reason:String(error?.message||error).slice(0,160),
        code:String(error?.code||'opera_client_error').slice(0,64),
        server_diagnostic:error?.diagnostic||null};
      show('OPERA gesperrt: '+store.operaDiagnostic.reason);
    }finally{this.__operaRequestRunning=false;this._weatherEngineDiagnosticRender?.();}
  },
  async _weatherEngineV2InterfaceTest(){
    const store=this._weatherEngineTraceStore();
    if(this.__weatherEngineV2TestRunning||this.__weatherEngineV2ComparisonRunning)return;
    this.__weatherEngineV2TestRunning=true;
    const id="gr-v2-test-"+Date.now().toString(36);
    const started=performance.now();
    const result={consumer_id:"gewitterradar",correlation_id:id,api_version:2,
      started_at:new Date().toISOString(),status:"started",phases:[]};
    store.v2TestResult=result;
    const step=(phase,extra={})=>{result.phases.push({phase,at:new Date().toISOString(),...extra});};
    try{
      const viewport=this._weatherRadarViewport?.();
      if(!viewport?.focus||!viewport.context)throw Object.assign(new Error("Kartenkontext fehlt"),{code:"missing_viewport"});
      if(typeof this._hass?.callWS!=="function")throw Object.assign(new Error("Home Assistant WebSocket fehlt"),{code:"websocket_unavailable"});
      step("preconditions_ok");
      const request=buildRasterMosaicV2Request({
        viewport:viewport.context,focus:viewport.focus,maxLayers:12,
        maxTileRequests:12,
        allowOlderSatelliteBackground:this._weatherRadarState?.()?.allowOlderSatelliteBackground===true,
        consumerId:"gewitterradar",correlationId:id
      });
      step("request_validated");
      let timer=null;
      try{
        const response=await Promise.race([
          Promise.resolve().then(()=>{step("callws_dispatched");return this._hass.callWS(request);}),
          new Promise((_resolve,reject)=>{timer=setTimeout(()=>{
            reject(Object.assign(new Error("V2 client deadline exceeded"),{code:"gr_v2_client_timeout"}));
          },20000);})
        ]);
        step("response",{response_status:String(response?.status||"missing")});
        validateRasterMosaicV2(response,{maxLayers:12});
        step("validated",{layers:response.layers.length});
        result.request_time_policy={authority:"weather_router",mode:request.time.mode,allow_older_satellite_background:request.time.allow_older_satellite_background===true};
        result.status=response.status;
        result.layer_count=response.layers.length;
        result.source_ids=response.layers.map(layer=>layer.source_id).slice(0,12);
        result.background_source_count=response.layers.filter(layer=>layer.freshness_class==="older_background").length;
        result.freshness_classes=response.layers.map(layer=>({source_id:layer.source_id,freshness_class:layer.freshness_class??"unknown",age_seconds:layer.times?.age_seconds??null,valid_at:layer.times?.valid_at||null,quality_note:layer.quality_note||null}));
        result.time_deviating=response.layers.some(layer=>layer.quality_note==="zeitlich_abweichend");
        result.limitations_count=Array.isArray(response.limitations)?response.limitations.length:0;
        result.limitations=Array.isArray(response.limitations)?response.limitations.slice(0,8).filter(item=>typeof item==="string").map(item=>item.slice(0,180)):[];
        result.note="Schnittstellentest ohne Aktivierung des Kartenrenderers";
      }finally{if(timer!==null)clearTimeout(timer);}
    }catch(error){
      result.status="error";
      result.error_code=String(error?.code||error?.error?.code||error?.name||"unknown").slice(0,80);
      step("error",{error_code:result.error_code});
    }finally{
      result.completed_at=new Date().toISOString();
      result.duration_ms=Math.round(performance.now()-started);
      this.__weatherEngineV2TestRunning=false;
      this._weatherEngineDiagnosticRender?.();
    }
    return result;
  },
  async _weatherEngineV2AgeComparisonTest(){
    // Diagnostic-only A/B probe: WR decides source validity for both consent states.
    if(this.__weatherEngineV2ComparisonRunning||this.__weatherEngineV2TestRunning)return;
    this.__weatherEngineV2ComparisonRunning=true;
    const store=this._weatherEngineTraceStore();
    const comparison={
      schema:"gewitterradar.weather_engine_v2_age_comparison.v1",
      consumer_id:"gewitterradar",api_version:2,
      started_at:new Date().toISOString(),status:"running",
      time_mode:"latest_coherent",validity_authority:"weather_router",
      requests:[],map_unchanged:true
    };
    store.v2AgeComparison=comparison;
    const finish=()=>{
      this.__weatherEngineV2ComparisonRunning=false;
      comparison.completed_at=new Date().toISOString();
      this._weatherEngineDiagnosticRender?.();
    };
    try{
      const viewport=this._weatherRadarViewport?.();
      if(!viewport?.focus||!viewport.context)throw Object.assign(new Error("Kartenkontext fehlt"),{code:"missing_viewport"});
      if(typeof this._hass?.callWS!=="function")throw Object.assign(new Error("Home Assistant WebSocket fehlt"),{code:"websocket_unavailable"});
      // Both requests share the exact same spatial snapshot and all budgets.
      const id="gr-v2-age-"+Date.now().toString(36);
      for(const allowBackground of [false,true]){
        const trial={
          allow_older_satellite_background:allowBackground,
          correlation_id:id+"-"+(allowBackground?"background":"current"),status:"started",layer_count:0,
          sources:[],limitations:[],started_at:new Date().toISOString()
        };
        comparison.requests.push(trial);
        this._weatherEngineDiagnosticRender?.();
        const request=buildRasterMosaicV2Request({
          viewport:{...viewport.context},focus:{...viewport.focus},
          maxLayers:12,maxTileRequests:12,
          allowOlderSatelliteBackground:allowBackground,consumerId:"gewitterradar",
          correlationId:trial.correlation_id
        });
        const started=performance.now();
        let timeout=null;
        try{
          const response=await Promise.race([
            Promise.resolve().then(()=>this._hass.callWS(request)),
            new Promise((_,reject)=>{timeout=setTimeout(()=>{
              reject(Object.assign(new Error("V2 comparison deadline"),{code:"gr_v2_client_timeout"}));
            },20000);})
          ]);
          validateRasterMosaicV2(response,{maxLayers:12});
          trial.status=response.status;
          trial.layer_count=response.layers.length;
          trial.reference_time=response.reference_time||null;
          trial.limitations=Array.isArray(response.limitations)?
            response.limitations.filter(x=>typeof x==="string").slice(0,8)
              .map(x=>redactString(x.slice(0,180))):[];
          trial.sources=response.layers.slice(0,12).map(layer=>{
            const millis=Date.parse(layer.times.valid_at);
            return {
              source_id:String(layer.source_id).slice(0,120),
              valid_at:layer.times.valid_at,
              age_seconds:typeof layer.times.age_seconds==="number"?layer.times.age_seconds:(Number.isFinite(millis)?Math.round((Date.now()-millis)/1000):null),
              freshness_class:layer.freshness_class||"unknown",
              reference_delta_seconds:layer.times.reference_delta_seconds,
              observation_kind:layer.semantics.observation_kind,
              measurement_method:layer.semantics.measurement_method,
              quality_note:typeof layer.quality_note==="string"?layer.quality_note.slice(0,80):null
            };
          });
        }catch(error){
          trial.status="error";
          trial.error_code=String(error?.code||error?.error?.code||error?.name||"unknown").slice(0,80);
        }finally{
          if(timeout!==null)clearTimeout(timeout);
          trial.duration_ms=Math.round(performance.now()-started);
          trial.completed_at=new Date().toISOString();
          this._weatherEngineDiagnosticRender?.();
        }
      }
      const [strict,extended]=comparison.requests;
      comparison.age_filter_supported=
        strict?.status==="unavailable"&&strict.layer_count===0&&
        ["ready","partial"].includes(extended?.status)&&extended.layer_count>0;
      comparison.conclusion=comparison.age_filter_supported?
        "Der ausdrücklich freigegebene ältere Satellitenhintergrund ermöglicht im Diagnosetest V2-Quellen; die Karte bleibt unverändert.":
        strict?.status==="unavailable"&&extended?.status==="unavailable"?
          "Beide Anfragen unavailable; serverseitige Ablehnungsgründe prüfen.":
          "Ergebnisse einzeln anhand von Status, Alter und Quellen prüfen.";
      comparison.status="completed";
    }catch(error){
      comparison.status="error";
      comparison.error_code=String(error?.code||error?.name||"unknown").slice(0,80);
    }finally{finish();}
    return comparison;
  },
  async _weatherRouterResolveEventWindow(capability,context,options){
    // Reuse the existing V1 client and discovery; never introduce new routing.
    const result=await this._weatherRouterClient().resolveEventWindow(capability,context,options);
    const store=this._weatherEngineTraceStore();
    const policy=result?.status==='ready'?result.resource?.payload?.event_time_policy:null;
    store.lastEventWindow={
      at:new Date().toISOString(),capability,status:result?.status||'unknown',
      correlation_id:options?.correlationId||null,
      event_count:result?.status==='ready'?result.resource?.payload?.events?.length||0:0,
      page:policy?.page??null,page_size:policy?.page_size??null,
      has_more:policy?.has_more??null,feed_status:policy?.feed_status??null,
      feed_age_seconds:policy?.feed_age_seconds??null,
      rejected_counts:policy?.rejected_counts||null,
      temporal_statuses:result?.status==='ready'
        ?result.resource.payload.events.slice(0,200).map(event=>event.temporal_status||'unknown'):[],
      error_code:result?.unavailable?.code||null
    };
    return result;
  },
  _weatherRouterReset(){this.__weatherRouterClient?.reset();const store=this._weatherEngineTraceStore();store.lastDiscovery=null;store.lastCatalog=null;},
_weatherEngineDiagnosticPayload(){
    const store=this.__weatherEngineTraceStore||{items:[]};
    const radar=typeof this._weatherRadarState==='function'?this._weatherRadarState():null;
    const currentLayer=radar?{
      enabled:Boolean(radar.enabled),
      layer_present:Boolean(radar.layer),
      api_version:radar.v2Snapshot?2:radar.lastReady?1:null,
      mosaic_status:radar.v2Snapshot?.status||null,
      mosaic_layer_count:Array.isArray(radar.v2Snapshot?.layers)?radar.v2Snapshot.layers.length:0,
      mosaic_sources:Array.isArray(radar.v2Snapshot?.layers)?radar.v2Snapshot.layers.map(item=>item.source_id).filter(id=>typeof id==='string').slice(0,12):[],
      current_provider:radar.lastReady?.answer?.provenance?.provider_name||null,
      current_capability:radar.lastReady?.answer?.capability||'weather.precipitation.layer',
      last_ready_at:radar.lastReady?.at?new Date(radar.lastReady.at).toISOString():null,
      last_unavailable:radar.lastUnavailable||null,
      retained_previous_layer:Boolean(radar.layer&&radar.lastUnavailable),
      timeline_frames:radar.timelineModel?.frames?.length||0,
      timeline_index:Number.isInteger(radar.timelineIndex)?radar.timelineIndex:null,
      timeline_playing:Boolean(radar.timelinePlaying),
      in_flight:Boolean(radar.inFlight),
      pending:Boolean(radar.pending),
      last_request_at:radar.lastRequestAt?new Date(radar.lastRequestAt).toISOString():null,
      last_viewport:radar.lastViewport||null,
      preload_entries:radar.preloadCache?.size||0,
      last_v2_partial:radar.v2LastPartial||null,
      raster_display_monitor:{
        enabled:Boolean(radar.enabled),
        layer_mounted:Boolean(radar.layer&&this._map?.hasLayer?.(radar.layer)),
        tile_metrics:radar.layer?.__grRadarTileMetrics||radar.v2RenderMetrics||null,
        nasa_transport:radar.layer?._p7NASADiagnostics?.()||null,
        spatial:radar.layer?._p7SpatialDiagnostics?.()||null,
        active_generation:radar.v2Snapshot?.reference_time||null,
        received_generation:radar.v2ReceivedSnapshot?.reference_time||null,
        authorized_mosaic_plan:radar.v2Snapshot||null,
        received_spatial_contract:radar.v2ReceivedSnapshot?.spatial_contract_version||null,
        zoom:Number(this._map?.getZoom?.()??NaN)
      }
    }:null;
    return sanitize({
      schema:'gewitterradar.weather_engine_diagnostic.v1',
      generated_at:new Date().toISOString(),
      application:globalThis.__GEWITTERRADAR_BOOT_DIAGNOSTICS||null,
      discovery:store.lastDiscovery||null,
      capability_catalog:store.lastCatalog||null,
      traces:[...(store.items||[])],
      raw_consumer_exchanges:[...(store.rawExchanges||[])],
      v2_attempts:[...(store.v2Events||[])],
      v2_interface_test:store.v2TestResult||null,
       opera_rate_provider:this._weatherEngineOperaProviderState(),
       opera_diagnostic:store.operaDiagnostic?{...store.operaDiagnostic,scope:'legacy_preview_only',required_for_regular_provider:false}:null,
       opera_cycle_lifecycle:[...(store.opera_cycle_lifecycle||[])],
      v2_age_comparison:store.v2AgeComparison||null,
      display_monitor:{
        schema:"gewitterradar.weather_engine_display_monitor.v1",
        limitations:["Kachelladen belegt keine deckenden Pixel/NoData-Maske"],
        events:[...(store.displayEvents||[])],
        markers:[...(store.displayMarkers||[])],
        event_count:store.displaySequence||0,
        dropped_events:Math.max(0,(store.displaySequence||0)-(store.displayEvents||[]).length),
        detail_enabled:store.displayExtended===true,
        recent_counts:(store.displayEvents||[]).reduce((acc,e)=>
          (acc[e.phase]=(acc[e.phase]||0)+1,acc),{})
      },
      event_window_last:store.lastEventWindow||null,
      local:{precipitation_radar:currentLayer,temperature:this._weatherTemperatureDiagnostics?.()||null}
    });
  },

  _weatherEngineDiagnosticFiltered(){
    const payload=this._weatherEngineDiagnosticPayload();
    const area=this.shadow?.getElementById('weather-engine-diagnostic-area')?.value||'Alle';
    const capability=this.shadow?.getElementById('weather-engine-diagnostic-capability')?.value||'Alle';
    const traces=(payload.traces||[]).filter(item=>{
      if(capability!=='Alle'&&item.capability!==capability)return false;
      if(area!=='Alle'&&capGroup(item.capability)!==area)return false;
      return true;
    });
    return {...payload,filter:{area,capability},traces};
  },

  _weatherEngineDiagnosticEnsureUi(){
    const root=this.shadow;
    if(!root)return;
    const t=key=>this._t('diag.'+key);
    this._weatherEnginePrepareSettingsUi();
    const section=root.getElementById('settings-weather-diagnostics-section')||root.getElementById('settings-diagnostic-section');
    const content=section?.querySelector('.settings-section-content');
    if(content&&section.id!=='settings-weather-diagnostics-section'&&!root.getElementById('settings-weather-engine-diagnostics-toggle')){
      const marker=content.querySelector(':scope > [data-presentation-text="diag.tests"]');
      const row=document.createElement('div');
      row.className='settings-row';
      row.dataset.weatherEngineDiagnostics='true';
      row.innerHTML=`<div class="settings-row-label"><div data-presentation-text="diag.weatherEngine">${t("weatherEngine")}</div><div style="font-size:.76rem;opacity:.68;margin-top:3px" data-presentation-text="diag.weatherSubtitle">${t("weatherSubtitle")}</div></div><button class="settings-switch" id="settings-weather-engine-diagnostics-toggle" type="button" role="switch" aria-checked="false" data-presentation-aria="diag.traceTitle" aria-label="${t("traceTitle")}"></button>`;
      if(marker)content.insertBefore(row,marker);else content.append(row);
      row.querySelector('button')?.addEventListener('click',()=>this._weatherEngineDiagnosticOpen());
    }
    if(root.getElementById('weather-engine-diagnostic-backdrop')){this._weatherEngineEmbedDiagnostics();return;}

    const backdrop=document.createElement('div');
    backdrop.id='weather-engine-diagnostic-backdrop';
    backdrop.setAttribute('aria-hidden','true');
    backdrop.innerHTML=`
      <style>
        #weather-engine-diagnostic-backdrop{position:fixed;inset:0;z-index:2147483645;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(2,6,12,.78);backdrop-filter:blur(8px)}
        #weather-engine-diagnostic-backdrop.open{display:flex}
        .we-diagnostic-dialog{width:min(980px,100%);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(246,195,68,.32);border-radius:20px;background:linear-gradient(180deg,#141b26,#080d14);box-shadow:0 28px 90px rgba(0,0,0,.72);color:var(--b-text)}
        .we-diagnostic-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08)}
        .we-diagnostic-title{font-weight:860;font-size:17px}.we-diagnostic-sub{font-size:11px;opacity:.64;margin-top:2px}
        .we-diagnostic-close{width:38px;height:38px;border:0;border-radius:9px;background:rgba(255,255,255,.05);color:#fff;font-size:22px;cursor:pointer}
        .we-diagnostic-body{overflow:auto;padding:12px;display:grid;gap:10px}
        .we-diagnostic-filter{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end}
        .we-diagnostic-filter label{display:grid;gap:4px;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
        .we-diagnostic-filter select,.we-diagnostic-filter button{min-height:38px;border:1px solid rgba(255,255,255,.12);border-radius:9px;background:#101722;color:#e8eef7;padding:7px 9px}
        .we-diagnostic-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
        .we-card{min-width:0;padding:9px 10px;border:1px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(255,255,255,.025)}
        .we-card b{display:block;font-size:10px;color:#f6c344;text-transform:uppercase;letter-spacing:.08em;margin-bottom:5px}.we-card span{font-size:12px;overflow-wrap:anywhere}
        .we-diagnostic-table{width:100%;border-collapse:collapse;font-size:11px}.we-diagnostic-table th,.we-diagnostic-table td{text-align:left;vertical-align:top;padding:6px;border-bottom:1px solid rgba(255,255,255,.07);overflow-wrap:anywhere}.we-diagnostic-table th{color:#f6c344}
        .we-diagnostic-actions{display:flex;gap:7px;flex-wrap:wrap}.we-diagnostic-actions button{min-height:36px;border:1px solid rgba(246,195,68,.24);border-radius:9px;background:rgba(246,195,68,.07);color:#f2dfa5;padding:7px 10px;cursor:pointer}
        .we-diagnostic-raw{margin:0;max-height:300px;overflow:auto;padding:10px;border-radius:10px;background:#05080d;border:1px solid rgba(255,255,255,.07);font-size:10px;white-space:pre-wrap;overflow-wrap:anywhere}
        .we-diagnostic-note{font-size:10px;opacity:.65}
        @media(max-width:720px){.we-diagnostic-filter{grid-template-columns:1fr}.we-diagnostic-summary{grid-template-columns:1fr}.we-diagnostic-table{font-size:10px}}
      </style>
      <section class="we-diagnostic-dialog" role="dialog" aria-modal="true" aria-labelledby="weather-engine-diagnostic-title">
        <div class="we-diagnostic-head">
          <div><div class="we-diagnostic-title" id="weather-engine-diagnostic-title" data-presentation-text="diag.weatherEngine">${t("weatherEngine")}</div><div class="we-diagnostic-sub" data-presentation-text="diag.requestFlow">${t("requestFlow")}</div></div>
          <button class="we-diagnostic-close" id="weather-engine-diagnostic-close" type="button" data-presentation-aria="eye.close" aria-label="${this._t('eye.close')}">×</button>
        </div>
        <div class="we-diagnostic-body">
          <div class="we-diagnostic-filter">
            <label><span data-presentation-text="diag.area">${t("area")}</span><select id="weather-engine-diagnostic-area"><option value="Alle" data-presentation-text="diag.all">${t("all")}</option></select></label>
            <label><span data-presentation-text="diag.capability">${t("capability")}</span><select id="weather-engine-diagnostic-capability"><option value="Alle" data-presentation-text="diag.all">${t("all")}</option></select></label>
            <button id="weather-engine-diagnostic-refresh" type="button" data-presentation-text="diag.refresh">${t("refresh")}</button>
          </div>
          <div class="we-diagnostic-summary">
            <div class="we-card"><b>WeatherRouter</b><span id="weather-engine-diagnostic-router">—</span></div>
            <div class="we-card"><b data-presentation-text="diag.lastResponse">${t("lastResponse")}</b><span id="weather-engine-diagnostic-response">—</span></div>
            <div class="we-card"><b data-presentation-text="diag.visibleLayer">${t("visibleLayer")}</b><span id="weather-engine-diagnostic-layer">—</span></div>
          </div>
          <div class="we-card">
            <b data-presentation-text="diag.displayMonitor">${t("displayMonitor")}</b>
            <div id="weather-engine-display-summary" style="font-size:11px;white-space:pre-wrap" data-presentation-text="diag.noDisplayEvents">${t("noDisplayEvents")}</div>
            <div class="we-diagnostic-actions" style="margin:9px 0">
              <button id="weather-engine-display-marker" type="button" data-presentation-text="diag.markImageLoss">${t("markImageLoss")}</button>
              <button id="weather-engine-display-detail" type="button" aria-pressed="false" data-presentation-text="diag.extendedMeasurement">${t("extendedMeasurement")}</button>
            </div>
            <div style="overflow:auto;max-height:240px">
              <table class="we-diagnostic-table"><thead><tr><th data-presentation-text="diag.time">${t("time")}</th><th data-presentation-text="diag.event">${t("event")}</th><th>Zoom</th><th>API</th><th data-presentation-text="diag.coverageResult">${t("coverageResult")}</th></tr></thead><tbody id="weather-engine-display-rows"></tbody></table>
            </div>
            <div class="we-diagnostic-note" data-presentation-text="diag.monitorHelp">${t("monitorHelp")}</div>
          </div>
          <div class="we-card"><b data-presentation-text="diag.interfaceTest">${t("interfaceTest")}</b><p style="font-size:11px;opacity:.8" data-presentation-text="diag.interfaceHelp">${t("interfaceHelp")}</p><button id="weather-engine-v2-test" type="button" data-presentation-text="diag.checkApi">${t("checkApi")}</button><div id="weather-engine-v2-test-result" style="margin-top:8px;font-size:11px;white-space:pre-wrap" data-presentation-text="diag.notChecked">${t("notChecked")}</div><div class="we-diagnostic-actions" style="margin-top:9px"><button id="weather-engine-v2-compare" type="button" data-presentation-text="diag.compareAge">${t("compareAge")}</button></div><div class="we-diagnostic-note" style="margin-top:6px" data-presentation-text="diag.compareHelp">${t("compareHelp")}</div><div id="weather-engine-v2-compare-result" style="margin-top:8px;font-size:11px;white-space:pre-wrap" data-presentation-text="diag.noComparison">${t("noComparison")}</div></div>
          <div class="we-card"><b data-presentation-text="diag.operaProvider">${t("operaProvider")}</b><p class="we-diagnostic-note" data-presentation-text="diag.operaHelp">${t("operaHelp")}</p><button id="weather-engine-opera-toggle" type="button" data-presentation-text="diag.refreshRain">${t("refreshRain")}</button><div id="weather-engine-opera-result" role="status" data-presentation-text="diag.waitingV2">${t("waitingV2")}</div></div><div style="overflow:auto"><table class="we-diagnostic-table"><thead><tr><th data-presentation-text="diag.time">${t("time")}</th><th data-presentation-text="diag.area">${t("area")}</th><th data-presentation-text="diag.capability">${t("capability")}</th><th data-presentation-text="diag.context">${t("context")}</th><th data-presentation-text="diag.lastResponse">${t("lastResponse")}</th><th data-presentation-text="diag.provider">${t("provider")}</th><th data-presentation-text="diag.duration">${t("duration")}</th></tr></thead><tbody id="weather-engine-diagnostic-rows"></tbody></table></div>
          <div class="we-diagnostic-actions"><button id="weather-engine-diagnostic-resolve" type="button" data-presentation-text="diag.resolveRain">${t("resolveRain")}</button><button id="weather-engine-diagnostic-copy" type="button" data-presentation-text="diag.copyDiagnostics">${t("copyDiagnostics")}</button><button id="weather-engine-diagnostic-json" type="button" data-presentation-text="diag.exportJson">${t("exportJson")}</button></div>
          <div class="we-diagnostic-note" data-presentation-text="diag.filterHelp">${t("filterHelp")}</div>
          <details><summary data-presentation-text="diag.rawData">${t("rawData")}</summary><pre class="we-diagnostic-raw" id="weather-engine-diagnostic-raw"></pre></details>
        </div>
      </section>`;
    root.append(backdrop);

    const close=()=>this._weatherEngineDiagnosticClose();
    backdrop.addEventListener('click',event=>{if(event.target===backdrop)close();});
    root.getElementById('weather-engine-diagnostic-close')?.addEventListener('click',close);
    root.getElementById('weather-engine-diagnostic-refresh')?.addEventListener('click',()=>this._weatherEngineDiagnosticRefresh({catalog:true}));
    root.getElementById('weather-engine-diagnostic-area')?.addEventListener('change',()=>this._weatherEngineDiagnosticRender());
    root.getElementById('weather-engine-diagnostic-capability')?.addEventListener('change',()=>this._weatherEngineDiagnosticRender());
    root.getElementById('weather-engine-display-marker')?.addEventListener('click',()=>this._weatherEngineMarkFailure());
    root.getElementById('weather-engine-display-detail')?.addEventListener('click',()=>{
      const store=this._weatherEngineTraceStore();
      store.displayExtended=!store.displayExtended;
      this._weatherEngineMonitorEvent("monitor_detail_changed",{detail_enabled:store.displayExtended});
      this._weatherEngineDiagnosticRender();
    });
    root.getElementById('weather-engine-opera-toggle')?.addEventListener('click',()=>this._weatherEngineRefreshPrecipitation());
    root.getElementById('weather-engine-opera-opacity')?.addEventListener('input',event=>{try{this.__operaDiagnosticPane?.setOpacity(Number(event.target.value)/100);}catch(_error){}});


     root.getElementById('weather-engine-v2-test')?.addEventListener('click',async()=>{await this._weatherEngineV2InterfaceTest();});
    root.getElementById('weather-engine-v2-compare')?.addEventListener('click',async()=>{await this._weatherEngineV2AgeComparisonTest();});
    root.getElementById('weather-engine-diagnostic-resolve')?.addEventListener('click',async()=>{if(typeof this._refreshWeatherRadar==='function')await this._refreshWeatherRadar({reason:'weather-engine-diagnostic',force:true});this._weatherEngineDiagnosticRender();});
    root.getElementById('weather-engine-diagnostic-copy')?.addEventListener('click',async()=>{
      const data=this._weatherEngineDiagnosticFiltered();
      const last=data.traces?.at(-1);
      const radar=data.local?.precipitation_radar;
      const text=[
        'GewitterRadar · '+t('traceTitle'),
        t('generated')+': '+fmtDate(data.generated_at,this._locale()),
        t('filters')+': '+(data.filter.area==='Alle'?t('all'):this._weatherEngineGroupLabel(data.filter.area))+' / '+(data.filter.capability==='Alle'?t('all'):data.filter.capability),
        t('lastResponse')+': '+(last?statusLabel(last.answer):'—'),
        t('capability')+': '+(last?.capability||'—'),
        t('context')+': '+pretty(last?.context||null),
        t('provider')+': '+(last?.answer?.provenance?.provider_name||'—'),
        t('visibleLayer')+': '+(radar?.layer_present?(radar.current_provider||t('visible')):t('none')),
        t('prevRetained')+': '+t(radar?.retained_previous_layer?'yes':'no'),
        '',
        pretty(data)
      ].join('\n');
      try{await navigator.clipboard.writeText(text);}catch(_error){}
    });
    root.getElementById('weather-engine-diagnostic-json')?.addEventListener('click',()=>{
      const data=this._weatherEngineDiagnosticFiltered();
      const blob=new Blob([pretty(data)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='gewitterradar-weather-engine-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    this._weatherEngineEmbedDiagnostics();
  },

  async _weatherEngineDiagnosticRefresh({catalog=false}={}){
    if(catalog&&typeof this._weatherRouterCapabilities==='function'){
      try{await this._weatherRouterCapabilities({refresh:true,filter:{}});}catch(_error){}
    }
    this._weatherEngineDiagnosticRender();
  },

  _weatherEngineDiagnosticRender(){
    this._weatherEngineDiagnosticEnsureUi();
    this._weatherEngineRenderSourceCards();
    const root=this.shadow;if(!root)return;
    const store=this.__weatherEngineTraceStore||{items:[]};
    const t=key=>this._t('diag.'+key);
    const labeled=(key,value)=>t(key)+': '+value;
    const ms=value=>(value??'…')+' ms';
    const statusText=(status,code)=>{
      const names={ready:'ready',partial:'limited',unavailable:'notReady',error:'error',failed:'error',checking:'checking',running:'checking',started:'checking',completed:'ready',not_checked:'notChecked'};
      const label=Object.hasOwn(names,status)?t(names[status]):status||this._t('weather.source.unknown');
      return code&&code!==status?label+' · '+code:label;
    };
    const answerText=answer=>answer?statusText(answer.status,answer.unavailable?.code):t('noMatchingTrace');
    const operaButton=root.getElementById('weather-engine-opera-toggle');
    if(operaButton){
      operaButton.disabled=this._weatherRadarState?.()?.inFlight===true;
      operaButton.textContent=t('refreshRain');
    }
    const operaResult=root.getElementById('weather-engine-opera-result');
    if(operaResult){
      const state=this._weatherEngineOperaProviderState();
      operaResult.textContent=state.selected
        ?'OPERA RATE · Consumer V2 · '+state.valid_at+(state.stale?' · '+t('staleFrame'):'')
        :state.returned_by_wr
          ?t('returnedByRouter')+' · '+(state.transport_status==='image_auth_rejected'
            ?t('imageDenied'):state.transport_status==='image_policy_rejected'
              ?labeled('tilePolicy',state.tile_denial_code):state.transport_status==='stage_rejected'
                ?t('incompleteDisplay'):t('loadingTiles'))
          :t('notReturnedByRouter')+' · '+state.routing_result;
    }
    const capabilities=new Set((store.items||[]).map(item=>item.capability).filter(Boolean));
    for(const item of store.lastCatalog?.capabilities||[])if(item?.id)capabilities.add(item.id);
    const groups=[...new Set([...capabilities].map(capGroup))].sort((a,b)=>a.localeCompare(b,'de'));
    const area=root.getElementById('weather-engine-diagnostic-area');
    const capability=root.getElementById('weather-engine-diagnostic-capability');
    if(area){
      const selected=area.value||'Alle';area.replaceChildren(new Option(t('all'),'Alle'),...groups.map(x=>new Option(this._weatherEngineGroupLabel(x),x)));area.value=[...area.options].some(o=>o.value===selected)?selected:'Alle';
    }
    if(capability){
      const selected=capability.value||'Alle';const areaValue=area?.value||'Alle';
      const caps=[...capabilities].filter(id=>areaValue==='Alle'||capGroup(id)===areaValue).sort();
      capability.replaceChildren(new Option(t('all'),'Alle'),...caps.map(id=>new Option(id,id)));capability.value=[...capability.options].some(o=>o.value===selected)?selected:'Alle';
    }
    const data=this._weatherEngineDiagnosticFiltered();
    const traces=data.traces||[];
    const last=traces.at(-1)||null;
    const discovery=data.discovery;
    const radar=data.local?.precipitation_radar;

    const router=root.getElementById('weather-engine-diagnostic-router');
    if(router)router.textContent=t(!discovery?'notChecked':discovery.ready?'ready':discovery.present?'notReady':'unreachable');
    const response=root.getElementById('weather-engine-diagnostic-response');
    if(response)response.textContent=last?answerText(last.answer)+' · '+last.capability:t('noMatchingTrace');
    const layer=root.getElementById('weather-engine-diagnostic-layer');
    if(layer)layer.textContent=!radar?'—':!radar.layer_present?t('noRasterVisible'):radar.api_version===2
      ?'API V2 · '+this._t('weather.legend.mosaicSources',{count:radar.mosaic_layer_count})
      :'API V1 · '+(radar.current_provider||t('visibleLayer'))+' · '+t(radar.retained_previous_layer?'retainedLayer':'current');

    const monitor=data.display_monitor||{},displayRows=root.getElementById('weather-engine-display-rows');
    const monitorSummary=root.getElementById('weather-engine-display-summary');
    if(monitorSummary){
      const counts=monitor.recent_counts||{};
      monitorSummary.textContent=[
        labeled('events',monitor.events?.length||0),labeled('markers',monitor.markers?.length||0),
        labeled('protectedSwitches',counts.v1_regional_replacement_prevented||0),labeled('suspectedGaps',counts.display_gap_suspected||0),
        labeled('attemptsV2',counts.v2_attempt_completed||0),labeled('fallbacksV1',counts.v1_fallback_started||0),
        labeled('tileErrors',counts.v1_tile_error||0),labeled('droppedEvents',monitor.dropped_events||0)
      ].join(' · ');
    }
    const detailBtn=root.getElementById('weather-engine-display-detail');
    if(detailBtn){detailBtn.textContent=labeled('extendedMeasurement',this._t(monitor.detail_enabled?'eye.on':'eye.off'));detailBtn.setAttribute("aria-pressed",String(monitor.detail_enabled));}
    if(displayRows){
      displayRows.replaceChildren();
      for(const e of (monitor.events||[]).slice(-36).reverse()){
        const tr=document.createElement("tr");
        const info=["coverage_fraction","old_coverage_fraction","new_coverage_fraction","uncovered_tiles","loaded_tiles","reason","elapsed_ms"]
          .filter(k=>e[k]!==undefined).map(k=>k+"="+e[k]).join(" · ");
        for(const value of [fmtDate(e.at,this._locale()),e.phase,e.zoom??"—",
          e.api_version??e.to_api??"—",info||e.provider_id||e.correlation_id||"—"]){
          const td=document.createElement("td");td.textContent=String(value);tr.append(td);
        }
        displayRows.append(tr);
      }
    }
    const rows=root.getElementById('weather-engine-diagnostic-rows');
    if(rows){
      rows.replaceChildren();
      for(const item of traces.slice(-30).reverse()){
        const tr=document.createElement('tr');
        const provider=item.answer?.provenance?.provider_name||((item.answer?.provenance?.sources||[]).map(x=>x.provider_name).filter(Boolean).join(', ')||'—');
        for(const value of [fmtDate(item.completed_at||item.started_at,this._locale()),this._weatherEngineGroupLabel(capGroup(item.capability)),
          item.capability||'—',item.context?.type||'—',answerText(item.answer),provider,ms(item.duration_ms)]){
          const cell=document.createElement('td');cell.textContent=value;tr.append(cell);
        }
        rows.append(tr);
      }
    }
    const v2Result=root.getElementById('weather-engine-v2-test-result');
    if(v2Result){
      const test=store.v2TestResult;
      v2Result.textContent=!test?t('notChecked'):[
        labeled('status',statusText(test.status,test.error_code)),labeled('sourceCount',test.layer_count??0),ms(test.duration_ms),
        labeled('identifier',test.correlation_id),test.time_deviating&&t('timeMismatch'),
        test.limitations?.length&&labeled('limitations',test.limitations.join(' · '))
      ].filter(Boolean).join(' · ');
    }
    const v2Button=root.getElementById('weather-engine-v2-test');
    if(v2Button)v2Button.disabled=Boolean(this.__weatherEngineV2TestRunning||this.__weatherEngineV2ComparisonRunning);
    const compareButton=root.getElementById('weather-engine-v2-compare');
    if(compareButton)compareButton.disabled=Boolean(this.__weatherEngineV2TestRunning||this.__weatherEngineV2ComparisonRunning);
    const comparisonLabel=root.getElementById('weather-engine-v2-compare-result');
    if(comparisonLabel){
      const comparison=store.v2AgeComparison;
      const conclusion=comparison?.age_filter_supported?'olderDataHelped':
        comparison?.requests?.length===2&&comparison.requests.every(item=>item.status==='unavailable')?'bothUnavailable':'reviewComparison';
      comparisonLabel.textContent=!comparison?t('noComparison'):[
        labeled('comparison',statusText(comparison.status)),
        ...(comparison.requests||[]).flatMap(item=>[
          labeled(item.allow_older_satellite_background?'allowSatellite':'denySatellite',statusText(item.status,item.error_code))+
            ' · '+labeled('sourceCount',item.layer_count)+' · '+ms(item.duration_ms),
          labeled('identifier',item.correlation_id),
          ...(item.sources||[]).map(source=>[source.source_id,labeled('validAt',source.valid_at),
            labeled('age',source.age_seconds+' s'),source.measurement_method].join(' · ')),
          item.limitations?.length&&labeled('limitations',item.limitations.join(' · '))
        ]),
        comparison.error_code&&labeled('error',comparison.error_code),
        comparison.conclusion&&labeled('conclusion',t(conclusion))
      ].filter(Boolean).join('\n');
    }
    const raw=root.getElementById('weather-engine-diagnostic-raw');if(raw)raw.textContent=pretty(data);
  },

  _weatherEngineGroupLabel(group){
    const key=DIAGNOSTIC_GROUP_KEYS[group];
    return typeof key==='string'?this._t(key):group;
  },

  _weatherEngineDiagnosticOpen(){
    this._weatherEngineDiagnosticEnsureUi();
    const root=this.shadow,backdrop=root?.getElementById('weather-engine-diagnostic-backdrop'),toggle=root?.getElementById('settings-weather-engine-diagnostics-toggle');
    if(backdrop?.dataset.settingsEmbedded==='true'&&this._settingsNavigateTo){
      this._settingsNavigateTo('settings-weather-diagnostics-section');
      return;
    }
    if(backdrop){backdrop.classList.add('open');backdrop.setAttribute('aria-hidden','false');}
    toggle?.setAttribute('aria-checked','true');
    this._weatherEngineDiagnosticRefresh({catalog:true});
  },

  _weatherEngineDiagnosticClose(){
    // Closing the diagnostic WINDOW must never revoke the map-owned OPERA layer.
    const root=this.shadow,backdrop=root?.getElementById('weather-engine-diagnostic-backdrop'),toggle=root?.getElementById('settings-weather-engine-diagnostics-toggle');
    if(backdrop?.dataset.settingsEmbedded==='true'){
      if(root?.getElementById('settings-weather-diagnostics-section')?.open)this._settingsNavigateBack?.();
      return;
    }
    if(backdrop){backdrop.classList.remove('open');backdrop.setAttribute('aria-hidden','true');}
    toggle?.setAttribute('aria-checked','false');
  },

  _weatherEngineOpenSourceDialog(type){
    if(type!=='blitzortung'&&type!=='weatherRouter'||!this.shadow)return null;
    const root=this.shadow,launcher=root.querySelector('[data-weather-source-card="'+type+'"]');
    root.getElementById('gr-weather-source-popup')?.remove();
    const german=/Deutsch|Boarisch|Platt|Sächs|Schwäb/i.test(this._languageValue?.()||'Deutsch');
    const t=german?{
      titleBlitz:'Blitzortung.org · Status',titleRouter:'WeatherRouter · Status',
      close:'Schließen',back:'Zurück',refresh:'Status aktualisieren',checking:'Prüfung läuft …',
      ha:'Home Assistant',integration:'Integration',api:'Consumer API',checked:'Letzte Prüfung',
      counter:'Blitzzähler',entries:'Gefundene Integrationen',capabilities:'Wetterfähigkeiten',
      present:'Vorhanden',missing:'Nicht vorhanden',unknown:'Nicht bestätigt',yes:'Betriebsbereit',
      no:'Derzeit nicht betriebsbereit',select:'Tracker zur Prüfung auswählen',
      noTrackers:'Kein bestätigter Referenztracker im Quelleninventar',
      trackerState:'Tracker-Zustand',inspect:'Tracker & Blitzortung prüfen',
      preview:'Die bestätigte Zuordnung wird in Blitzortung gespeichert und neu geladen. GR merkt sich den Zähler über seine stabile Entitätsregistrierung.',
      location:'Blitzortung-Location',counterChoice:'Blitzzähler für GewitterRadar',
      save:'Zuordnung speichern & Blitzortung neu laden',saved:'Zuordnung dauerhaft gespeichert',
      pending:'Nur HA-Administratoren können die Zuordnung ändern',
      noSources:'Keine trackerbasierte Blitzortung-Location gefunden',
      confirm:'Blitzortung-Tracker wirklich umstellen und die Integration neu laden? Die aktuelle Konfiguration wird bei Fehlern zurückgesetzt.',
      create:'Eigenen Tracker anlegen',createTitle:'Neuen GewitterRadar-Tracker anlegen',
      createName:'Standortname',createLat:'Breitengrad',createLon:'Längengrad',createSuccess:'Tracker angelegt und zugeordnet',
      createPending:'Tracker registriert – in Home Assistant noch nicht aktiv',confirmCreate:'Darf GewitterRadar den Tracker {tracker} für diese Blitzortung-Location anlegen und zuordnen? HA kann den tatsächlichen Entity-Namen bei Kollisionen anpassen.',
      confirmYes:'Bestätigen',cancel:'Abbrechen',requiredCoordinates:'Gültige Koordinaten erforderlich',
      alreadyCreated:'Für diese Location ist bereits ein GR-Tracker angelegt. Prüfe seine Aktivierung in Home Assistant.',
      convertMode:'Die Blitzortung-Location wird dabei von GPS-Koordinaten auf die verknüpfte Tracker-Entität umgestellt.',
      dataInfo:'Quellenstatus beschreibt den HA-/Consumer-Zugriff, nicht die tatsächliche Verfügbarkeit einzelner Blitze.',
      empty:'Noch keine verbindliche Statusprüfung verfügbar',error:'Statusprüfung fehlgeschlagen'
    }:{
      titleBlitz:'Blitzortung.org · Status',titleRouter:'WeatherRouter · Status',
      close:'Close',back:'Back',refresh:'Refresh status',checking:'Checking …',
      ha:'Home Assistant',integration:'Integration',api:'Consumer API',checked:'Last check',
      counter:'Lightning counter',entries:'Installed integrations',capabilities:'Weather capabilities',
      present:'Installed',missing:'Not installed',unknown:'Unverified',yes:'Ready',
      no:'Not ready',select:'Select tracker to inspect',
      noTrackers:'No confirmed reference tracker in source inventory',
      trackerState:'Tracker state',inspect:'Inspect trackers and Blitzortung',
      preview:'The confirmed association is saved in Blitzortung and reloaded. GR tracks the counter by its stable registry ID.',
      location:'Blitzortung location',counterChoice:'Lightning counter for GewitterRadar',
      save:'Save mapping & reload Blitzortung',saved:'Mapping saved persistently',
      pending:'Only Home Assistant administrators can change bindings',
      noSources:'No tracker-based Blitzortung location found',
      confirm:'Update the Blitzortung tracker and reload the integration? The previous settings will be restored if the reload fails.',
      create:'Create native tracker',createTitle:'Create GewitterRadar tracker',
      createName:'Location name',createLat:'Latitude',createLon:'Longitude',createSuccess:'Tracker created and assigned',
      createPending:'Tracker registered but not yet active in Home Assistant',confirmCreate:'May GewitterRadar create and bind {tracker} for this Blitzortung location? HA may change the actual entity ID if there is a collision.',
      confirmYes:'Confirm',cancel:'Cancel',requiredCoordinates:'Valid coordinates required',
      alreadyCreated:'A GR-owned tracker already exists for this location. Check whether it is enabled in Home Assistant.',
      convertMode:'This changes the Blitzortung location from fixed GPS coordinates to the selected tracker entity.',
      dataInfo:'Source status reflects HA/Consumer access, not actual availability of individual lightning events.',
      empty:'No verified check available yet',error:'Status check failed'
    };
    const node=(tag,value='')=>{const el=document.createElement(tag);el.textContent=String(value);return el;};
    const overlay=node('div');overlay.id='gr-weather-source-popup';
    const style=node('style');style.textContent=`
      #gr-weather-source-popup{position:fixed;inset:0;z-index:2147483640;padding:14px;box-sizing:border-box;display:grid;place-items:center;background:#020811dd;backdrop-filter:blur(8px)}
      #gr-weather-source-popup .gr-source-dialog{width:min(590px,100%);max-height:min(690px,calc(100dvh - 28px));display:flex;flex-direction:column;overflow:hidden;padding:0;border:2px solid transparent;border-radius:20px;background:linear-gradient(150deg,#233544,#09141f 70%,#060b12) padding-box,linear-gradient(142deg,#ffe4a3,#84602f 17%,#ddaf60 30%,#715023 47%,#ffe4a7 73%,#7d5929 91%,#f3d9a0) border-box;box-shadow:0 24px 70px #000d,inset 0 1px #ffecad55,0 0 18px #cb9a4633;color:#eadfc9;font:13px/1.5 system-ui}
      #gr-weather-source-popup .head{display:flex;align-items:center;gap:10px;padding:13px 15px;border-bottom:1px solid #99754a;flex:none}
      /* MA-037 HEADER START */
      #gr-weather-source-popup .head{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:3px 10px}
      #gr-weather-source-popup .head>strong{grid-column:1;grid-row:1;overflow-wrap:anywhere}
      #gr-weather-source-popup .head>.close{grid-column:2;grid-row:1;align-self:start}
      #gr-weather-source-popup .head>.gr-source-back{grid-column:1/-1;grid-row:2;justify-self:start;padding-inline:5px}
      /* MA-037 HEADER END */
      #gr-weather-source-popup .head strong{font:clamp(20px,3vw,23px) Georgia,serif;color:#f5dca0;flex:1;min-width:0}
      #gr-weather-source-popup .gr-source-back{display:flex;align-items:center;gap:8px;min-height:44px;
        padding:4px 8px;flex-shrink:0;border:0!important;border-radius:0!important;
        background:transparent!important;box-shadow:none!important;color:#eed08a!important;font:700 13px system-ui!important}
      #gr-weather-source-popup .gr-source-back-chevron{display:block;width:10px;height:10px;
        border-left:3px solid #e6b961;border-bottom:3px solid #e6b961;transform:rotate(45deg);
        filter:drop-shadow(0 1px 3px #d8a74a44)}
      #gr-weather-source-popup button{min-height:44px;cursor:pointer;border:1px solid #ac874d;border-radius:10px;background:linear-gradient(#2c4050,#122435);color:#f4dfb2;font:inherit;padding:9px 13px}
      #gr-weather-source-popup button:disabled{opacity:.5;cursor:default}
      #gr-weather-source-popup button{transition:filter .15s ease,transform .15s ease,box-shadow .15s ease}
      #gr-weather-source-popup button:active:not(:disabled),
      #gr-weather-source-popup button[data-gr-pressed=true]:not(:disabled){
        transform:translateY(2px) scale(.989);filter:brightness(.78) saturate(.9);
        box-shadow:inset 0 3px 11px #000b,inset 0 1px 5px #ffe4a344,0 1px 2px #000a!important}
      @media(prefers-reduced-motion:reduce){#gr-weather-source-popup button{transition:none!important}}
      #gr-weather-source-popup .close{min-width:44px;padding:0;border:0;background:transparent;display:grid;place-items:center}
      #gr-weather-source-popup .close img{width:34px;height:34px;object-fit:contain;pointer-events:none}
      #gr-weather-source-popup .body{overflow-y:auto;min-height:0;padding:15px;display:grid;gap:12px;overscroll-behavior:contain}
      #gr-weather-source-popup .facts{display:grid;grid-template-columns:minmax(125px,40%) minmax(0,1fr);gap:8px 12px}
      #gr-weather-source-popup .facts>span{border-top:1px solid #7d693f55;padding-top:7px;overflow-wrap:anywhere}
      #gr-weather-source-popup .facts>span:nth-child(odd){color:#adc1cc}
      #gr-weather-source-popup select{width:100%;max-width:100%;min-height:44px;background:#10293b;color:#f7d79d;border:1px solid #ac874d;border-radius:9px;padding:9px}
      #gr-weather-source-popup .actions{display:flex;flex-wrap:wrap;gap:9px}
      #gr-weather-source-popup .actions button{flex:1 1 190px}
      #gr-weather-source-popup .gr-source-create{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;
        padding:11px;border:1px solid #ad8b54a3;border-radius:12px;background:#0d2432b8}
      #gr-weather-source-popup .gr-source-create label{display:grid;gap:4px;color:#c3d1db;font-size:12px}
      #gr-weather-source-popup .gr-source-create label:first-child{grid-column:1/-1}
      #gr-weather-source-popup .gr-source-create input{box-sizing:border-box;min-width:0;width:100%;min-height:44px;
        padding:8px 10px;background:#10293b;color:#f4daac;border:1px solid #ab894d;border-radius:9px}
      #gr-weather-source-popup .gr-source-create>button,#gr-weather-source-popup .gr-source-create>p{grid-column:1/-1}
      #gr-weather-source-popup .gr-source-confirm-overlay{position:absolute;inset:0;z-index:5;display:grid;place-items:center;
        padding:12px;box-sizing:border-box;background:#03070bdb;backdrop-filter:blur(5px)}
      #gr-weather-source-popup .gr-source-confirm-panel{width:min(430px,100%);padding:16px;box-sizing:border-box;
        border:2px solid transparent;border-radius:16px;
        background:linear-gradient(145deg,#233b4a,#081823) padding-box,
        linear-gradient(140deg,#ffe5a0,#805623 20%,#edbb68 52%,#715129 73%,#ffe6b1) border-box;
        box-shadow:0 20px 60px #000d;display:grid;gap:13px}
      #gr-weather-source-popup .gr-source-confirm-panel strong{font:22px Georgia,serif;color:#ffdea4}
      #gr-weather-source-popup .gr-source-confirm-panel p{color:#d7e3eb}
      #gr-weather-source-popup .gr-source-confirm-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      #gr-weather-source-popup p{margin:0;color:#b9c9d4;overflow-wrap:anywhere}
      #gr-weather-source-popup .state{color:#e5c585;font-weight:700}
      #gr-weather-source-popup .gr-source-tracker-state[data-level=ok]{color:#9fe2b6;font-weight:700}
      #gr-weather-source-popup .gr-source-tracker-state[data-level=warning]{color:#f3cd81}
      #gr-weather-source-popup .gr-source-tracker-state[data-level=error]{color:#f6a79b}
      #gr-weather-source-popup :focus-visible{outline:2px solid #f7dba4;outline-offset:2px}
      @media(max-width:450px){#gr-weather-source-popup .facts{grid-template-columns:94px minmax(0,1fr)}}

/* GR-038 CLOSE START */
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close),:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):is(:hover,:active,:focus,:focus-visible,:disabled,[data-ma-tapped],[data-gr-pressed]){border:0!important;outline:0!important;outline-offset:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;appearance:none!important;-webkit-appearance:none!important;-webkit-tap-highlight-color:transparent!important}
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close)>:is(img,span,svg){border:0!important;outline:0!important;box-shadow:none!important}
:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action="close"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):focus-visible{filter:brightness(1.4) saturate(.8)!important}
:is(button.settings-close-premium,button.gr-premium-action[data-premium-action="close"],button.gr-ma-topic-close,button.close-premium):hover{filter:brightness(1.15)}
/* GR-038 CLOSE END */
    `;
    overlay.addEventListener('click',event=>{
      const button=event.target?.closest?.('button');
      if(!button||button.disabled)return;
      button.dataset.grPressed='true';
      setTimeout(()=>{if(button.isConnected)delete button.dataset.grPressed;},175);
    },true);
    const panel=node('section');panel.className='gr-source-dialog';
    panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
    const title=type==='blitzortung'?t.titleBlitz:t.titleRouter;
    panel.setAttribute('aria-label',title);
    const head=node('header');head.className='head';
    const heading=node('strong',title);
    const close=()=>{overlay.remove();launcher?.focus?.({preventScroll:true});};
    const backButton=node('button');backButton.type='button';backButton.className='gr-source-back';
    backButton.setAttribute('aria-label',t.back);
    const backChevron=node('span');backChevron.className='gr-source-back-chevron';
    backChevron.setAttribute('aria-hidden','true');
    backButton.append(backChevron,node('span',t.back));
    backButton.addEventListener('click',close);
    const closeButton=node('button');closeButton.type='button';closeButton.className='close';
    closeButton.setAttribute('aria-label',t.close);
    const closeIcon=node('img');closeIcon.src=new URL('../../assets/gewitterradar-close-round-gold-hires.png',import.meta.url).href;
    closeIcon.alt='';closeButton.append(closeIcon);closeButton.addEventListener('click',close);
    head.append(backButton,heading,closeButton);
    const body=node('div');body.className='body';
    const state=node('p',t.empty);state.className='state';state.setAttribute('role','status');
    const facts=node('div');facts.className='facts';
    const extra=node('div');extra.className='body';
    const actions=node('div');actions.className='actions';
    const act=(label,fn)=>{const b=node('button',label);b.type='button';b.addEventListener('click',fn);actions.append(b);return b;};
    const writeFacts=entries=>{facts.replaceChildren();for(const [label,value] of entries){facts.append(node('span',label),node('span',String(value??t.unknown)));}};
    const confirmPremium=(title,message)=>new Promise(resolve=>{
      const cover=node('div');cover.className='gr-source-confirm-overlay';
      const sheet=node('section');sheet.className='gr-source-confirm-panel';
      sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
      sheet.setAttribute('aria-label',title);
      const buttons=node('div');buttons.className='gr-source-confirm-actions';
      let finished=false;
      const done=answer=>{if(finished)return;finished=true;cover.remove();resolve(answer);};
      const abort=node('button',t.cancel),accept=node('button',t.confirmYes);
      abort.type='button';accept.type='button';
      abort.addEventListener('click',()=>done(false));
      accept.addEventListener('click',()=>done(true));
      buttons.append(abort,accept);sheet.append(node('strong',title),node('p',message),buttons);
      cover.append(sheet);overlay.append(cover);
      cover.addEventListener('click',event=>{if(event.target===cover)done(false);});
      cover.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.preventDefault();event.stopPropagation();done(false);}
        if(event.key==='Tab'&&(event.target===abort&&event.shiftKey||event.target===accept&&!event.shiftKey)){
          event.preventDefault();(event.shiftKey?accept:abort).focus();
        }
      });
      abort.focus({preventScroll:true});
    });
    const sourceState=()=>{
      const store=this.__weatherEngineTraceStore||{};
      return weatherEngineSourceCards({lightning:this._blitzortungSourceSnapshot?.(),
        lightningEntityStatus:this._lightningSourceStatus?.(),
        discovery:store.lastDiscovery,exchange:store.rawExchanges?.at(-1),
        haConnected:this._hass?.connection?.connected});
    };
    const render=()=>{
      if(!overlay.isConnected)return;
      this._weatherEngineRenderSourceCards?.();
      const summary=sourceState()[type],snapshot=this._blitzortungSourceSnapshot?.()||{};
      state.textContent=(summary?.label||t.unknown)+' · '+(summary?.note||t.empty);
      const connected=this._hass?.connection?.connected;
      const haStatus=connected===true?t.yes:connected===false?t.no:t.unknown;
      if(type==='blitzortung'){
        const installed=snapshot.installed===true?t.present:snapshot.installed===false?t.missing:t.unknown;
        const counter=snapshot.counter||{};
        writeFacts([[t.ha,haStatus],[t.integration,installed],
          [t.entries,Array.isArray(snapshot.entries)?snapshot.entries.length:t.unknown],
          [t.counter,[this._hass?.states?.[counter.entityId]?.attributes?.friendly_name,counter.state].filter(Boolean).join(' · ')||t.unknown],
          [t.checked,summary?.checkedAt||snapshot.checkedAt||t.unknown]]);
        extra.replaceChildren();
        const entries=(snapshot.entries||[]).filter(row=>typeof row.entryId==='string');
        const eligible=(snapshot.trackerCandidates||[]).filter(id=>/^(device_tracker|person|zone)\.[a-z0-9_]+$/.test(id));
        const ids=[...new Set(eligible)];
        if(!entries.length){
          extra.append(node('p',t.noSources));
          const setup=node('a','Blitzortung in Home Assistant einrichten');setup.href='/config/integrations';setup.target='_blank';setup.rel='noopener';setup.style.color='#edce8c';
          const filter=node('button','Filter · erweiterte Suche');filter.type='button';
          const results=node('p');results.setAttribute('role','status');
          const show=()=>{const rows=visibleTrackers(snapshot.trackerCatalog?.candidates||[],readTrackerFilter(this));results.textContent=rows.length?rows.map(r=>r.label||r.name).join(' · '):'Keine passenden Standortreferenzen. Filter erweitern oder eine Blitzortung-Location in Home Assistant einrichten.';};
          const user=this._hass?.user?.id,profile=this._settingsVault?.profile?.id;
          filter.onclick=()=>openTrackerFilter(this,{anchor:filter,onApply:show,valid:()=>overlay.isConnected&&this._hass?.user?.id===user&&this._settingsVault?.profile?.id===profile});
          extra.append(setup,filter,results);show();
        }else{
          const sourceLabel=node('label',t.location),sourcePicker=node('select');
          for(const entry of entries){
            const modeLabel=entry.configType==='coordinates'?' · GPS':'';
            const duplicate=entries.filter(e=>e.name===entry.name).length>1;
            const option=node('option',(entry.name||'Unbenannte Blitzortung-Location')+modeLabel+(duplicate?' · '+(entries.indexOf(entry)+1):''));
            option.value=entry.entryId;sourcePicker.append(option);
          }
          sourcePicker.value=entries.some(e=>e.entryId===snapshot.selectedSourceEntryId)
            ?snapshot.selectedSourceEntryId:entries[0].entryId;
          sourceLabel.append(sourcePicker);
          const trackerLabel=node('label',t.select),trackerPicker=node('select');
          const unset=node('option',t.noTrackers);unset.value='';trackerPicker.append(unset);
          let categories=readTrackerFilter(this);
          const catalog=snapshot.trackerCatalog?.candidates||[];
          const friendly=id=>this._hass?.states?.[id]?.attributes?.friendly_name||'Gespeicherte Standortreferenz';
          const fillTrackers=saved=>{
            trackerPicker.replaceChildren(unset);
            const known=catalog.some(r=>r.entityId===saved);
            const rows=known||!saved?catalog:[...catalog,{entityId:saved,label:friendly(saved),category:'other',selectable:/^(device_tracker|person|zone)\./.test(saved),available:!!this._hass?.states?.[saved]}];
            for(const row of visibleTrackers(rows,categories,saved)){
              const suffix=(row.entityId===saved&&!categories.includes(row.category)?(saved===(currentEntry()?.locationEntity||currentEntry()?.managedTrackerEntityId)?' · gespeichert (ausgefiltert)':' · ausgewählt (ausgefiltert)'):'')+(row.available?'':' · nicht verfügbar');
              const option=node('option',(row.label||row.name||friendly(row.entityId))+suffix);
              option.value=row.entityId;option.disabled=row.selectable===false;trackerPicker.append(option);
            }
            trackerPicker.value=saved||'';
          };
          const filterButton=node('button','Filter');filterButton.type='button';filterButton.setAttribute('aria-label','Tracker-Filter öffnen');
          filterButton.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 3v6M16 9v6M10 15v6"/></svg> Filter';
          const filterHint=node('p');filterHint.className='gr-source-filter-hint';
          const filterValid=()=>overlay.isConnected&&this._hass?.user?.id===userId&&this._settingsVault?.profile?.id===filterProfile;
          const filterProfile=this._settingsVault?.profile?.id;
          filterButton.onclick=()=>openTrackerFilter(this,{anchor:filterButton,valid:filterValid,onApply:next=>{categories=next;fillTrackers(trackerPicker.value);updateFilterHint();stateRow();}});
          const updateFilterHint=()=>{filterHint.textContent=!catalog.some(r=>r.category==='blitzortung')?'Keine Blitzortung-Standortgeräte gefunden. Locations mit festen Koordinaten oder Personen-/Ortsreferenz bleiben oben auswählbar. Mit Filter weitere Quellen suchen oder unten ein Standortgerät einrichten.':!visibleTrackers(catalog,categories).length?'Keine Treffer. Filter erweitern; gespeicherte Zuordnungen bleiben erhalten.':'Filter betrifft nur die Auswahl. Der Blitzempfang bleibt unverändert.';};
          updateFilterHint();
          const trackerRow=node('div');trackerRow.style.cssText='display:flex;gap:8px;align-items:center;min-width:0';
          trackerPicker.style.cssText='flex:1;min-width:0;width:0';filterButton.style.cssText='flex:0 0 auto;display:flex;align-items:center;gap:6px;white-space:nowrap';
          trackerRow.append(trackerPicker,filterButton);trackerLabel.append(trackerRow);
          const counterLabel=node('label',t.counterChoice),counterPicker=node('select');
          counterLabel.append(counterPicker);
          const selected=node('p');selected.className='gr-source-tracker-state';
          selected.setAttribute('role','status');

          const createFields=node('div');createFields.className='gr-source-create';
          const field=(title,type)=>{
            const label=node('label',title),input=node('input');input.type=type;
            if(type==='number'){input.step='any';input.inputMode='decimal';}
            label.append(input);createFields.append(label);return input;
          };
          const newName=field(t.createName,'text');newName.maxLength=120;
          const latitude=field(t.createLat,'number');
          const longitude=field(t.createLon,'number');
          latitude.min='-90';latitude.max='90';longitude.min='-180';longitude.max='180';
          const create=node('button',t.create);create.type='button';createFields.append(create);
          const createNotice=node('p');createNotice.setAttribute('role','status');
          createFields.append(createNotice);

          const save=node('button',t.save);save.type='button';
          const userId=this._hass?.user?.id,isAdmin=this._hass?.user?.is_admin===true;
          const currentEntry=()=>entries.find(e=>e.entryId===sourcePicker.value);
          const isManaged=entry=>Object.hasOwn(snapshot.managedTrackerEntityIds||{},entry?.entryId||'');
          const effectiveCounter=entry=>{
            const candidates=(entry?.sensors||[]).filter(s=>/^sensor\.[a-z0-9_]+$/.test(s.entityId)&&!s.disabled);
            return candidates.find(s=>s.entityId===snapshot.counterBindings?.[entry.entryId]?.counterEntityId)
              ||candidates.find(s=>s.isLightningCounter)||null;
          };
          const stateRow=()=>{
            const entry=currentEntry(),chosen=trackerPicker.value;
            const current=this._hass?.states?.[chosen];
            const matched=entry?.locationEntity===chosen;
            const valid=!!current&&!['unknown','unavailable'].includes(current.state)&&ids.includes(chosen);
            selected.dataset.level=matched&&valid?'ok':valid?'warning':'error';
            selected.textContent=t.trackerState+': '+(chosen?friendly(chosen):t.missing)+' · '+
              (current?.state||t.unknown)+(matched&&valid?' · '+t.yes:' · '+t.no);
            save.disabled=!isAdmin||!valid;
          };
          const renderEntry=()=>{
            const entry=currentEntry();
            if(!entry)return;
            fillTrackers(entry.locationEntity||entry.managedTrackerEntityId||'');
            counterPicker.replaceChildren();
            const auto=node('option','—');auto.value='';counterPicker.append(auto);
            const sensors=(entry.sensors||[]).filter(s=>/^sensor\.[a-z0-9_]+$/.test(s.entityId)&&!s.disabled);
            for(const [sensorIndex,sensor] of sensors.entries()){
              const option=node('option',(sensor.name||this._hass?.states?.[sensor.entityId]?.attributes?.friendly_name||'Blitzortung-Sensor')+(sensors.filter(other=>(other.name||'Blitzortung-Sensor')===(sensor.name||'Blitzortung-Sensor')).length>1?' · '+(sensorIndex+1):'')+(sensor.available?'':' · nicht verfügbar'));
              option.value=sensor.entityId;option.disabled=!sensor.isLightningCounter||!sensor.available;counterPicker.append(option);
            }
            counterPicker.value=effectiveCounter(entry)?.entityId||'';
            const reference=snapshot.referenceCoordinates||{};
            const entryCoords=entry.coordinates||{};
            newName.value=entry.name||'GewitterRadar';
            latitude.value=String(Number.isFinite(Number(entryCoords.latitude))&&entryCoords.latitude!==null?
              entryCoords.latitude:reference.latitude??'');
            longitude.value=String(Number.isFinite(Number(entryCoords.longitude))&&entryCoords.longitude!==null?
              entryCoords.longitude:reference.longitude??'');
            create.disabled=!isAdmin||isManaged(entry);
            createNotice.textContent=isManaged(entry)?t.alreadyCreated:'';
            stateRow();
          };
          sourcePicker.addEventListener('change',renderEntry);
          trackerPicker.addEventListener('change',stateRow);
          renderEntry();
          save.addEventListener('click',async()=>{
            if(save.disabled||this._hass?.user?.is_admin!==true||this._hass?.user?.id!==userId)return;
            const entry=currentEntry();
            if(!entry||!ids.includes(trackerPicker.value))return;
            const changingMode=entry.configType==='coordinates';
            const prompt=t.confirm+(changingMode?' '+t.convertMode:'');
            if(!await confirmPremium(t.location,prompt))return;
            save.disabled=true;selected.textContent=t.checking;
            try{
              const response=await this._hass.callWS({
                type:'gewitterradar/blitzortung_assign',entry_id:entry.entryId,
                tracker_entity_id:trackerPicker.value,expected_location_entity:entry.locationEntity||'',
                counter_entity_id:counterPicker.value,auto_counter:counterPicker.value==='',
                allow_coordinates_conversion:changingMode
              });
              if(response?.saved!==true)throw Error(t.error);
              await this._blitzortungEnsureBinding?.({force:true});
              await this._refreshBlitzortungSources?.();
              if(!overlay.isConnected)return;
              render();state.textContent=t.saved;
            }catch(error){
              if(overlay.isConnected)selected.textContent=t.error+' · '+String(error?.message||error);
            }finally{if(overlay.isConnected)save.disabled=false;}
          });
          create.addEventListener('click',async()=>{
            const entry=currentEntry();
            if(!entry||!isAdmin||this._hass?.user?.id!==userId||isManaged(entry))return;
            const name=newName.value.trim(),lat=Number(latitude.value),lon=Number(longitude.value);
            if(!name||name.length>120||latitude.value.trim()===''||longitude.value.trim()===''||
              !Number.isFinite(lat)||!Number.isFinite(lon)||lat< -90||lat>90||lon< -180||lon>180){
              createNotice.textContent=t.requiredCoordinates;return;
            }
            const slug=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
              .replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,39)||'location';
            const primary=ids.length===0;
            const proposed=primary?'device_tracker.gewitterradar':'device_tracker.gewitterradar_'+slug;
            const message=t.confirmCreate.replace('{tracker}',name)+
              (entry.configType==='coordinates'?' '+t.convertMode:'');
            if(!await confirmPremium(t.createTitle,message))return;
            create.disabled=true;createNotice.textContent=t.checking;
            try{
              const creation=await this._hass.callWS({
                type:'gewitterradar/blitzortung_tracker_create',
                entry_id:entry.entryId,label:name,latitude:lat,longitude:lon,
                use_primary_name:primary
              });
              if(!creation?.created&&!creation?.alreadyExists)throw Error(t.error);
              if(!creation?.ready||!creation.entityId){
                createNotice.textContent=t.createPending;
                return;
              }
              const mapped=await this._hass.callWS({
                type:'gewitterradar/blitzortung_assign',
                entry_id:entry.entryId,
                tracker_entity_id:creation.entityId,
                expected_location_entity:entry.locationEntity||'',
                counter_entity_id:effectiveCounter(entry)?.entityId||'',
                auto_counter:true,
                allow_coordinates_conversion:entry.configType==='coordinates'
              });
              if(mapped?.saved!==true)throw Error(t.error);
              await this._blitzortungEnsureBinding?.({force:true});
              await this._refreshBlitzortungSources?.();
              if(!overlay.isConnected)return;
              render();state.textContent=t.createSuccess+' · '+name;
            }catch(error){
              if(overlay.isConnected)createNotice.textContent=t.error+' · '+String(error?.message||error);
            }finally{if(create.isConnected)create.disabled=false;}
          });
          const parameters=node('p');const showParameters=()=>{const settings=currentEntry()?.settings;parameters.textContent=settings?'Blitzortung-Parameter: Radius '+settings.radius+' '+settings.radiusUnit+' · Zeitfenster '+settings.timeWindow+' min · Maximum '+settings.maxTrackedLightnings:'Parameter noch nicht verfügbar.';};sourcePicker.addEventListener('change',showParameters);showParameters();extra.append(parameters);
          const configLink=node('a','Parameter in Home Assistant konfigurieren');configLink.href='/config/integrations/integration/blitzortung';configLink.target='_blank';configLink.rel='noopener';extra.append(configLink);
          const technical=node('details'),technicalTitle=node('summary','Technische Details');technical.append(technicalTitle,node('p',JSON.stringify({entry:currentEntry()?.entryId,tracker:currentEntry()?.locationEntity,counter:counterPicker.value})));
          extra.append(sourceLabel,trackerLabel,filterHint,counterLabel,selected,save,createFields,node('p',t.preview),technical);
          if(!isAdmin)extra.append(node('p',t.pending));
        }
      }else{
        const store=this.__weatherEngineTraceStore||{},d=store.lastDiscovery||{};
        writeFacts([[t.ha,haStatus],
          [t.integration,d.present===true?t.present:d.present===false?t.missing:t.unknown],
          [t.api,d.compatible===true?t.yes:d.compatible===false?t.no:t.unknown],
          [t.capabilities,Array.isArray(d.capabilities)?d.capabilities.length:t.unknown],
          [t.checked,d.checked_at||summary?.checkedAt||t.unknown]]);
        extra.replaceChildren(node('p',t.dataInfo));
      }
    };
    const refresh=async()=>{
      if(!overlay.isConnected)return;
      refreshButton.disabled=true;state.textContent=t.checking;
      try{
        if(type==='blitzortung')await this._refreshBlitzortungSources?.();
        else await this._weatherRouterDiscovery?.({refresh:true});
      }catch{if(overlay.isConnected)state.textContent=t.error;}
      finally{if(overlay.isConnected){refreshButton.disabled=false;render();}}
    };
    const refreshButton=act(t.refresh,()=>void refresh());
    if(type==='blitzortung'){act('Neue Blitzortung-Location einrichten',()=>{close();openBlitzortungSetup(this);});act('Einrichtungshinweis wieder aktivieren',()=>{this._settingsVault?.setItem(REMINDER_KEY,'0');this.__boSetupSession=null;state.textContent='Einrichtungshinweis wieder aktiviert.';});}
    if(type==='blitzortung')act(t.inspect,()=>{
      const oldSetup=root.getElementById('weather-engine-blitz-setup');
      if(oldSetup){close();oldSetup.click();}
    });
    body.append(state,facts,extra,actions);panel.append(head,body);overlay.append(style,panel);
    overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
    overlay.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
      if(event.key==='Tab'){
        const controls=[...overlay.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled)')]
          .filter(el=>el.getClientRects().length>0);
        const first=controls[0],last=controls.at(-1),active=overlay.getRootNode()?.activeElement;
        if(!first)return;
        if(event.shiftKey&&(active===first||!overlay.contains(active))){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&(active===last||!overlay.contains(active))){event.preventDefault();first.focus();}
      }
    });
    // The Settings backdrop forms a stacking context above the map.
    // Portal into that open backdrop, not behind it in the ShadowRoot.
    const settingsLayer=root.getElementById('settings-backdrop');
    const fullscreenLayer=root.getElementById('map-fullscreen-dialog');
    const portal=settingsLayer?.classList.contains('open')?settingsLayer:
      fullscreenLayer?.open?fullscreenLayer:root;
    portal.append(overlay);
    render();closeButton.focus({preventScroll:true});
    void refresh();
    return overlay;
  },
  _weatherEnginePrepareSettingsUi(){
    const root=this.shadow,regular=root?.querySelector('#weather-engine-section > .settings-section-content');
    if(!regular)return;
    let cards=root.getElementById('weather-engine-source-cards');
    if(!cards){
      cards=document.createElement('div');cards.id='weather-engine-source-cards';cards.className='gr-weather-source-cards';
      cards.innerHTML='<button type="button" class="gr-weather-source-card" data-weather-source-card="blitzortung" aria-haspopup="dialog" aria-label="Blitzortung.org · Status und Tracker"><strong>BLITZORTUNG.ORG</strong><span class="gr-weather-card-state" id="weather-engine-blitz-card-state" role="status" aria-live="polite">Unbekannt</span><span class="gr-weather-card-note" id="weather-engine-blitz-card-note"></span></button><button type="button" class="gr-weather-source-card" data-weather-source-card="weatherRouter" aria-haspopup="dialog" aria-label="WeatherRouter · Status"><strong>WEATHERROUTER</strong><span class="gr-weather-card-state" id="weather-engine-router-card-state" role="status" aria-live="polite">Unbekannt</span><span class="gr-weather-card-note" id="weather-engine-router-card-note"></span></button>';
      const blitzStatus=root.getElementById('weather-engine-blitz-status');
      if(blitzStatus){cards.querySelector('[data-weather-source-card="blitzortung"]').append(blitzStatus);blitzStatus.hidden=true;}
      const activeApi=root.getElementById('weather-engine-active-api');
      if(activeApi)cards.querySelector('[data-weather-source-card="weatherRouter"]').append(activeApi);
      // Preserve the existing, permission-gated tracker setup handler. It is now launched from the dialog.
      const legacyBlitzRow=regular.querySelector('.gr-weather-source-row');
      if(legacyBlitzRow)legacyBlitzRow.style.display='none';
      regular.prepend(cards);
      for(const type of ['blitzortung','weatherRouter']){
        const button=cards.querySelector('[data-weather-source-card="'+type+'"]');
        button?.addEventListener('click',()=>this._weatherEngineOpenSourceDialog(type));
      }
    }
    const diagnostics=root.querySelector('#settings-weather-diagnostics-section > .settings-section-content');
    if(diagnostics){
      const nodes=[regular.querySelector('.gr-weather-router-row'),regular.querySelector('.gr-weather-data-row'),regular.querySelector('#weather-engine-results-row'),regular.querySelector('[data-weather-display-refresh]')?.closest('.weather-display-row')].filter(Boolean);
      const pane=diagnostics.querySelector('#weather-engine-diagnostic-backdrop');
      for(const node of nodes){if(pane)diagnostics.insertBefore(node,pane);else diagnostics.append(node);}
    }
    if(!root.getElementById('weather-engine-menu-status-style')){
      const style=document.createElement('style');style.id='weather-engine-menu-status-style';style.textContent=`
        .gr-weather-source-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:11px 12px}
        .gr-weather-source-card{display:flex;flex-direction:column;gap:7px;min-width:0;padding:13px;border:1px solid rgba(211,169,83,.38);border-radius:12px;background:linear-gradient(135deg,rgba(171,124,43,.10),rgba(5,12,21,.65));box-shadow:inset 0 1px rgba(255,231,171,.11),0 3px 9px #0004;text-align:left;cursor:pointer;color:inherit;font:inherit;width:100%;touch-action:manipulation}
        .gr-weather-source-card:hover{border-color:#e4b85c;filter:brightness(1.09)}
        .gr-weather-source-card:focus-visible{outline:2px solid #f9db95;outline-offset:3px}
        .gr-weather-source-card:after{content:"›";position:absolute;align-self:flex-end;font:24px/1 Georgia,serif;color:#d4ae65}
        .gr-weather-source-card{position:relative}
        .gr-weather-source-card>strong{font-size:11px;letter-spacing:.08em;color:#e6c67e;overflow-wrap:anywhere}
        .gr-weather-card-state{display:flex;align-items:center;gap:7px;font-weight:750;font-size:12px;color:#b6becb}
        .gr-weather-card-state::before{content:'';width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:currentColor}
        .gr-weather-source-card[data-state="connected"] .gr-weather-card-state{color:#9fdbb1}.gr-weather-source-card[data-state="degraded"] .gr-weather-card-state{color:#efc473}.gr-weather-source-card[data-state="unreachable"] .gr-weather-card-state{color:#ee9b98}
        .gr-weather-card-note,.gr-weather-source-card #weather-engine-active-api{font-size:10px;line-height:1.45;overflow-wrap:anywhere}
        #settings-weather-diagnostics-section>.settings-section-content{padding:11px 12px;box-sizing:border-box}
        #settings-weather-diagnostics-section .gr-weather-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;min-width:0}
        #settings-weather-diagnostics-section .gr-weather-caption{min-width:0;display:flex;flex-direction:column;gap:4px}
        #settings-weather-diagnostics-section .gr-weather-action{min-width:130px;max-width:100%;min-height:40px;white-space:normal}
        #settings-weather-diagnostics-section .gr-weather-results-row{white-space:pre-line;overflow-wrap:anywhere;font-size:11px;padding:10px 0}
        #settings-weather-diagnostics-section .gr-weather-results-row[hidden]{display:none!important}
        /* Preserve the legacy ID rule's specificity even in ID-free inert snapshots. */
        :is(#weather-engine-diagnostic-backdrop,[data-settings-embedded="true"])[data-settings-embedded="true"]{display:block;position:static;inset:auto;z-index:auto;padding:10px 0 0;background:none;backdrop-filter:none}
        :is(#weather-engine-diagnostic-backdrop,[data-settings-embedded="true"])[data-settings-embedded="true"]>.we-diagnostic-dialog{width:100%;max-height:none;overflow:visible;border:0;border-radius:0;background:none;box-shadow:none}
        :is(#weather-engine-diagnostic-backdrop,[data-settings-embedded="true"])[data-settings-embedded="true"] .we-diagnostic-head{display:none}
        :is(#weather-engine-diagnostic-backdrop,[data-settings-embedded="true"])[data-settings-embedded="true"] .we-diagnostic-body{overflow:visible;padding:0;min-width:0}
        @media(max-width:460px){.gr-weather-source-cards{grid-template-columns:minmax(0,1fr)}#settings-weather-diagnostics-section .gr-weather-row{align-items:stretch;flex-direction:column}}
      `;root.append(style);
    }
    this._weatherEngineRenderSourceCards();
  },
  _weatherEngineRenderSourceCards(){
    const root=this.shadow;if(!root?.getElementById('weather-engine-source-cards'))return;
    const noteKeys={
      "Noch kein belastbarer Quellenstatus": "noConfirmedStatus",
      "Home-Assistant-Verbindung unterbrochen": "haDisconnected",
      "Konfigurierter HA-Blitzzähler verfügbar · kein Nachweis einer Verbindung zum externen Dienst": "lightningAvailable",
      "Integration oder konfigurierter Blitzzähler eingeschränkt": "lightningLimited",
      "Blitzortung-Integration nicht vorhanden": "lightningMissing",
      "Integration geladen · konfigurierter Blitzzähler nicht verfügbar": "counterUnavailable",
      "Integrationsprüfung nicht verfügbar · lokale Quelle nicht bestätigt": "integrationCheckUnavailable",
      "Konfigurierter Blitzzähler nicht vorhanden": "counterMissing",
      "Verbindung noch nicht geprüft": "routerUnchecked",
      "WeatherRouter nicht vorhanden oder nicht erreichbar": "routerNotReachable",
      "Letzte Verbindungsprüfung nicht erreichbar": "routerCheckFailed",
      "Letzter Consumer-Transport fehlgeschlagen": "routerTransportFailed",
      "Consumer antwortet · Antwortformat nicht bestätigt": "routerFormatUnknown",
      "Consumer antwortet · derzeit nicht betriebsbereit": "routerNotReady",
      "Consumer-Verbindung antwortet · Zugriff oder Vertrag abgewiesen": "routerContractRejected",
      "Consumer API antwortet · Ressourcenstatus wird separat angezeigt": "routerResponse",
      "Consumer-Schnittstelle betriebsbereit": "routerReady",
      "Consumer-Schnittstelle nicht kompatibel": "routerIncompatible",
      "WeatherRouter vorhanden · derzeit nicht betriebsbereit": "routerPresent"
    };
    const store=this.__weatherEngineTraceStore||{};
    const states=weatherEngineSourceCards({lightning:this._blitzortungSourceSnapshot?.(),lightningEntityStatus:this._lightningSourceStatus?.(),discovery:store.lastDiscovery,exchange:store.rawExchanges?.at(-1),haConnected:this._hass?.connection?.connected});
    for(const [key,value] of Object.entries(states)){
      const card=root.querySelector('[data-weather-source-card="'+key+'"]');if(!card)continue;
      if(card.dataset.state!==value.state)card.dataset.state=value.state;
      const prefix=key==='blitzortung'?'blitz':'router';
      const label=this._t('weather.source.'+value.state);
      const status=root.getElementById('weather-engine-'+prefix+'-card-state');
      if(status&&status.textContent!==label)status.textContent=label;
      const note=root.getElementById('weather-engine-'+prefix+'-card-note'),noteKey=noteKeys[value.note];
      const text=(noteKey?this._t('weather.source.'+noteKey):value.note)+(value.checkedAt?' · '+value.checkedAt:'');
      if(note&&note.textContent!==text)note.textContent=text;
    }
  },
  _weatherEngineEmbedDiagnostics(){
    const root=this.shadow,section=root?.getElementById('settings-weather-diagnostics-section'),content=section?.querySelector(':scope > .settings-section-content'),pane=root?.getElementById('weather-engine-diagnostic-backdrop');
    if(!content||!pane)return;
    if(pane.parentNode!==content)content.append(pane);
    pane.dataset.settingsEmbedded='true';pane.setAttribute('aria-hidden','false');
    const region=pane.querySelector('.we-diagnostic-dialog');region?.setAttribute('role','region');region?.removeAttribute('aria-modal');
    if(!section.dataset.weatherEngineBound){
      section.dataset.weatherEngineBound='true';section.dataset.grDynamicHeight='true';
      section.addEventListener('toggle',()=>{if(section.open)this._weatherEngineDiagnosticRefresh({catalog:true});});
    }
  },
  _mountWeatherEngineDiagnostics(){this._weatherEngineDiagnosticEnsureUi();},
  _mountWeatherRouterSettings(){
    this._weatherEnginePrepareSettingsUi();
    const root=this.shadow;
    const title=root?.querySelector('#weather-engine-section .settings-section-title');
    if(title&&!title.querySelector('[data-weather-router-logo]')){
      const logo=document.createElement('img');
      logo.src=WEATHER_ROUTER_LOGO_IMAGE;
      logo.alt='';
      logo.setAttribute('aria-hidden','true');
      logo.dataset.weatherRouterLogo='true';
      logo.style.cssText='width:34px;height:34px;object-fit:contain;vertical-align:middle;margin-right:9px;flex-shrink:0;';
      title.prepend(logo);
    }
    const check=root?.getElementById('weather-engine-check');
    const inspect=root?.getElementById('weather-engine-inspect');
    const status=root?.getElementById('weather-engine-status');
    const results=root?.getElementById('weather-engine-results');
    if(!check||!inspect||!status||!results)return;
    if(check.dataset.weatherEngineBound==='true')return;
    check.dataset.weatherEngineBound='true';
    const t=key=>this._t('diag.'+key);
    const show=(key,state='neutral',count=null)=>{
      const label=document.createElement('span');
      label.dataset.presentationText='diag.'+key;
      label.textContent=t(key);
      delete status.dataset.presentationText;
      status.replaceChildren(label);
      if(count!==null){
        const capabilities=document.createElement('span');
        capabilities.dataset.presentationText='diag.capability';
        capabilities.textContent=t('capability');
        status.append(' · ',capabilities,': '+count+' · Consumer API V1');
      }
      status.dataset.state=state;
    };
    let currentCatalog=null;
    check.addEventListener('click',async()=>{
      check.disabled=true;inspect.disabled=true;currentCatalog=null;
      show('checkingConnection','checking');
      try{
        this._weatherRouterReset();
        const state=await this._weatherRouterDiscovery({refresh:true});
        if(!state.present){show('unreachable','error');return;}
        if(!state.compatible){show('invalidApi','error');return;}
        if(!state.ready){show('notReady','error');return;}
        const found=await this._weatherRouterCapabilities({filter:{domains:['weather']}});
        if(found.status!=='ready'){show('capabilitiesUnavailable','error');return;}
        currentCatalog=found.capabilities;
        const usable=currentCatalog.filter(item=>item.enabled&&item.available);
        show('ready','ready',usable.length);
        inspect.disabled=false;
      }catch(_error){show('connectionFailed','error');}
      finally{check.disabled=false;}
    });
    inspect.addEventListener('click',async()=>{
      if(!currentCatalog)return;
      results.closest('#weather-engine-results-row')?.removeAttribute('hidden');
      const map=this._map;
      if(!map||typeof map.getBounds!=='function'){results.textContent=t('mapNotReady');return;}
      const bounds=map.getBounds(),center=map.getCenter();
      const wrap=n=>((n+180)%360+360)%360-180;
      const bbox={type:'bbox',west:wrap(bounds.getWest()),south:Math.max(-90,bounds.getSouth()),east:wrap(bounds.getEast()),north:Math.min(90,bounds.getNorth())};
      const point={type:'point',latitude:center.lat,longitude:wrap(center.lng)};
      results.textContent=t('requestingMapData');
      inspect.disabled=true;
      const wanted=[
        ['weather.precipitation.layer','eye.precipitation'],
        ['weather.lightning.observed.events','weather.layer.group.thunder_lightning'],
        ['weather.warning.official','weather.layer.group.warnings']
      ];
      const output=[];
      try{
        for(const [id,labelKey] of wanted){
          const label=this._t(labelKey);
          const entry=currentCatalog.find(item=>item.id===id);
          if(!entry||!entry.enabled||!entry.available){output.push(label+': '+t('unavailableAdapter'));continue;}
          const supported=entry.spatial_contexts||[];
          const context=supported.includes('bbox')?bbox:supported.includes('point')?point:supported.includes('global')?{type:'global'}:null;
          if(!context){output.push(label+': '+t('noSpatialContext'));continue;}
          const answer=await this._weatherRouterResolve(id,context);
          if(answer.status!=='ready'){output.push([label,this._t('weather.layer.unavailable'),answer.unavailable?.code].filter(Boolean).join(' · '));continue;}
          const provider=answer.provenance?.mode==='aggregate'?(answer.provenance.sources||[]).map(x=>x.provider_name).join(', '):(answer.provenance?.provider_name||t('unnamedSource'));
          const count=answer.resource.type==='event_feed'?answer.resource.payload.event_count:answer.resource.type==='hazard_feed'?answer.resource.payload.events.length:null;
          const age=Number.isFinite(answer.freshness?.age_seconds)?t('age')+': '+Math.round(answer.freshness.age_seconds)+' s':null;
          output.push([label,answer.resource.type,count===null?null:t('events')+': '+count,provider,age,answer.routing?.degraded?t('limited'):null].filter(Boolean).join(' · '));
        }
        results.textContent=output.join('\n');
      }catch(_error){results.textContent=t('requestFailed');}
      finally{inspect.disabled=false;}
    });
  }
}));
