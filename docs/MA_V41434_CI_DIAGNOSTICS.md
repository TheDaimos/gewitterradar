# MA V4.14.34 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
  "    if(!item||!Array.isArray(item.time_modes)||!item.time_modes.includes('events_intersecting_window')\n" +
  "      ||!policy||policy.mode!=='events_intersecting_window'\n" +
  '      ||!Array.isArray(item.resource_types)||item.resource_types.length!==1\n' +
  '      ||'... 109822 more characters

    at file:///home/runner/work/gewitterradar/gewitterradar/tests/test_ma033_blitzortung_binding.mjs:19:8
    at ModuleJob.run (node:internal/modules/esm/module_job:343:25)
    at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:681:26)
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:117:5) {
  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: "import {buildRasterMosaicV2Request} from './p7-010/raster-mosaic-consumer.js?v=411229r1';\n" +
    "import {validateRasterMosaicV2} from './p7-010/raster-mosaic-contract.js?v=411229r1';\n" +
    "import { defineModule } from '../core/runtime.js?v=41109r1';\n" +
    "export const MODULE_META=Object.freeze({id:'weather.consumer-client',version:'1.2.25',group:'Weather-Engine',function:'WeatherRouter Consumer V1/V2',subfunctions:['Discovery','Capability-Katalog','Resolve','Quellenstatus','Diagnose-Trace','Weather Engine Diagnose'],file:'modules/weather/consumer-client.js'});\n" +
    '/* WeatherRouter Consumer V1 – independent, read-only adapter.\n' +
    ' * No provider binding, no internal WeatherRouter import, no implicit HA/home location.\n' +
    ' * WeatherRouter is optional; this client never touches the existing Blitzortung pipeline.\n' +
    ' */\n' +
    "export const WEATHER_ROUTER_LOGO_IMAGE = new URL('../../assets/weather-router-emblem-v004-256.png', import.meta.url).href;\n" +
    'export const WEATHER_ROUTER_CONTRACT=1;\n' +
    'export const WEATHER_ROUTER_CAPABILITIES=Object.freeze({\n' +
    "  lightningEvents:'weather.lightning.observed.events',\n" +
    "  lightningDensity:'weather.lightning.observed.density',\n" +
    "  precipitation:'weather.precipitation.layer',\n" +
    "  warnings:'weather.warning.official'\n" +
    '});\n' +
    'export const WEATHER_ROUTER_RESOURCE_TYPES=Object.freeze([\n' +
    "  'value','raster_tile','hazard_feed','event_feed','image_sequence',\n" +
    "  'live_stream','planetary_tile','data_file'\n" +
    ']);\n' +
    "const validId=id=>typeof id==='string'&&/^[a-z][a-z0-9_]*(?:\\.[a-z0-9_]+)+$/.test(id);\n" +
    "const numberBetween=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;\n" +
    "const absent=(code,message,retryable=false)=>({status:'unavailable',unavailable:{code,message,retryable}});\n" +
    'const discoveryFailure=error=>{\n' +
    "  const code=String(error?.code??error?.error?.code??error?.data?.code??'').trim().toLowerCase();\n" +
    "  const message=String(error?.message??error??'').trim().toLowerCase();\n" +
    "  const missing=code==='unknown_command'||code==='not_found'||message.includes('unknown_command')||message.includes('unknown command')||message.includes('command not found');\n" +
    "  if(missing)return {present:false,compatible:false,ready:false,router:null,domains:[],reason:'integration_not_installed',error_code:code||'unknown_command'};\n" +
    "  return {present:true,compatible:true,ready:false,router:null,domains:[],reason:'discovery_unreachable',error_code:code||'transport_error'};\n" +
    '};\n' +
    'export function validateWeatherContext(context){\n' +
    "  if(!context||typeof context!=='object')throw new TypeError('Explicit spatial context required');\n" +
    "  if(context.type==='global'&&Object.keys(context).length===1)return {...context};\n" +
    "  if(context.type==='point'&&Object.keys(context).length===3&&numberBetween(context.latitude,-90,90)&&numberBetween(context.longitude,-180,180))return {...context};\n" +
    "  if(context.type==='bbox'&&Object.keys(context).length===5&&numberBetween(context.west,-180,180)&&numberBetween(context.east,-180,180)&&numberBetween(context.south,-90,90)&&numberBetween(context.north,-90,90)&&context.south<=context.north)return {...context};\n" +
    "  throw new TypeError('Invalid WeatherRouter spatial context');\n" +
    '}\n' +
    'export function parseWeatherResolution(response,capability){\n' +
    "  if(!response||response.schema!=='weather_router.consumer.resolution.v1'||response.contract_version!==1||response.capability!==capability)throw new TypeError('Invalid Consumer V1 resolution');\n" +
    "  if(response.status==='unavailable'&&response.unavailable&&typeof response.unavailable.code==='string')return {status:'unavailable',capability,unavailable:{...response.unavailable}};\n" +
    "  if(response.status!=='ready'||!response.resource||!WEATHER_ROUTER_RESOURCE_TYPES.includes(response.resource.type)||!response.resource.payload||typeof response.resource.payload!=='object'||!response.provenance||!response.routing)throw new TypeError('Invalid Consumer V1 ready resource');\n" +
    '  const {type,payload,semantics}=response.resource;\n' +
    "  if(type==='event_feed'&&(!Array.isArray(payload.events)||!Number.isInteger(payload.event_count)))throw new TypeError('Invalid event feed');\n" +
    "  if(type==='hazard_feed'&&!Array.isArray(payload.events))throw new TypeError('Invalid hazard feed');\n" +
    "  if(type==='raster_tile'&&(!payload.tile_url||!numberBetween(payload.tile_size,1,Number.MAX_SAFE_INTEGER)||!numberBetween(payload.max_zoom,0,Number.MAX_SAFE_INTEGER)))throw new TypeError('Invalid raster tile descriptor');\n" +
    "  if(type==='value'&&(!payload.values||typeof payload.values!=='object'))throw new TypeError('Invalid value payload');\n" +
    "  if(type==='image_sequence'&&(!Array.isArray(payload.frames)||typeof payload.georeferenced!=='boolean'))throw new TypeError('Invalid image sequence');\n" +
    '\n' +
    '  if(capability===WEATHER_ROUTER_CAPABILITIES.precipitation){\n' +
    '    const intent=response.intent_contract;\n' +
    "    const requiredSemantics=['data_origin','measurement_method','observation_kind','quantity','unit'];\n" +
    "    if(type!=='raster_tile'||!intent||intent.kind!=='visual_layer'||intent.resource_type!=='raster_tile'||intent.render_interchangeable!==true||intent.numeric_interchangeable!==false)throw new TypeError('Invalid precipitation visual-layer intent contract');\n" +
    "    if(!semantics||typeof semantics!=='object'||requiredSemantics.some(key=>!Object.hasOwn(semantics,key)))throw new TypeError('Incomplete precipitation candidate semantics');\n" +
    "    if(!payload.legend||typeof payload.legend!=='object'||typeof payload.legend.url!=='string'||!payload.legend.url)throw new TypeError('Precipitation layer requires a legend');\n" +
    "    if(typeof payload.attribution!=='string'||!payload.attribution.trim())throw new TypeError('Precipitation layer requires attribution');\n" +
    '  }\n' +
    '\n' +
    "  return {status:'ready',capability,resource:response.resource,provenance:response.provenance,freshness:response.freshness??null,routing:response.routing,profile:response.profile??null,intent_contract:response.intent_contract??null};\n" +
    '}\n' +
    'export function createWeatherRouterClient(callWS,{profileId=null}={}){\n' +
    "  if(typeof callWS!=='function')throw new TypeError('Home Assistant callWS function required');\n" +
    '  let discovery=null,catalogCache=new Map(),profile=profileId;\n' +
    '  let inFlightDiscovery=null;\n' +
    '  async function discover({refresh=false}={}){\n' +
    '    if(discovery&&!refresh)return discovery;\n' +
    '    if(inFlightDiscovery)return inFlightDiscovery;\n' +
    '    inFlightDiscovery=(async()=>{\n' +
    '      try{\n' +
    "        const answer=await callWS({type:'weather_router/consumer/discovery'});\n" +
    "        if(answer?.schema!=='weather_router.consumer.discovery.v1'||answer.contract?.name!=='weather_router.consumer')throw new TypeError('Invalid discovery response');\n" +
    '        const compatible=Array.isArray(answer.contract.supported_versions)&&answer.contract.supported_versions.includes(WEATHER_ROUTER_CONTRACT);\n' +
    '        discovery={present:true,compatible,ready:compatible&&answer.router?.ready===true&&answer.router?.enabled===true,router:answer.router??null,domains:answer.domains??[]};\n' +
    '        return discovery;\n' +
    '      }catch(error){\n' +
    '        // A missing optional integration never breaks Gewitterradar.\n' +
    '        discovery=discoveryFailure(error);\n' +
    '        return discovery;\n' +
    '      }finally{inFlightDiscovery=null;}\n' +
    '    })();\n' +
    '    return inFlightDiscovery;\n' +
    '  }\n' +
    "  async function capabilities({refresh=false,filter={domains:['weather']}}={}){\n" +
    '    const state=await discover({refresh});\n' +
    "    if(!state.ready)return absent(state.compatible?'router_not_ready':'capability_not_supported','WeatherRouter not ready');\n" +
    '    const catalogKey=JSON.stringify(filter||{});\n' +
    '    if(!refresh&&catalogCache.has(catalogKey))return catalogCache.get(catalogKey);\n' +
    "    const query={type:'weather_router/consumer/capabilities',contract_version:WEATHER_ROUTER_CONTRACT,filter};\n" +
    '    if(profile)query.profile_id=profile;\n' +
    '    try{\n' +
    '      const response=await callWS(query);\n' +
    "      if(response?.schema!=='weather_router.consumer.capabilities.v1'||response.contract_version!==1||!Array.isArray(response.capabilities))throw new TypeError('Invalid capability response');\n" +
    "      const catalog={status:'ready',capabilities:response.capabilities,generated_at:response.generated_at??null};\n" +
    '      catalogCache.set(catalogKey,catalog);\n' +
    '      return catalog;\n' +
    "    }catch(error){return absent('temporarily_unavailable','Capability discovery failed',true);}\n" +
    '  }\n' +
    "  async function resolve(capability,context,{requirements,eventFilter,consumerId='gewitterradar',correlationId=null,time=null}={}){\n" +
    "    if(!validId(capability))throw new TypeError('Invalid public capability');\n" +
    '    const spatial=validateWeatherContext(context);\n' +
    '    const state=await discover();\n' +
    "    if(!state.ready)return absent(state.compatible?'router_not_ready':'capability_not_supported','WeatherRouter not ready');\n" +
    "    const request={type:'weather_router/consumer/resolve',contract_version:WEATHER_ROUTER_CONTRACT,capability,context:spatial,time:time||{mode:'latest'}};\n" +
    '    if(profile)request.profile_id=profile;\n' +
    '    request.consumer_id=consumerId;\n' +
    '    if(correlationId)request.correlation_id=correlationId;\n' +
    '    if(requirements!==undefined)request.requirements=requirements;\n' +
    '    if(eventFilter!==undefined)request.event_filter=eventFilter;\n' +
    '    try{return parseWeatherResolution(await callWS(request),capability);}\n' +
    "    catch(error){return absent('temporarily_unavailable','WeatherRouter request or response failed',true);}\n" +
    '  }\n' +
    '  async function resolveEventWindow(capability,context,{\n' +
    '    start,end,includeOngoing=false,maxFeedUpdateAgeSeconds=null,\n' +
    "    page=1,pageSize=100,consumerId='gewitterradar',correlationId=null\n" +
    '  }={}){\n' +
    "    if(!validId(capability))throw new TypeError('Invalid event capability');\n" +
    "    const catalog=await capabilities({filter:{resource_types:['event_feed','hazard_feed'],available_only:true}});\n" +
    "    if(catalog.status!=='ready')return catalog;\n" +
    '    const item=catalog.capabilities.find(row=>row.id===capability&&row.enabled&&row.available);\n' +
    '    const policy=item?.event_time_options;\n' +
    "    if(!item||!Array.isArray(item.time_modes)||!item.time_modes.includes('events_intersecting_window')\n" +
    "      ||!policy||policy.mode!=='events_intersecting_window'\n" +
    '      ||!Array.isArray(item.resource_types)||item.resource_types.length!==1\n' +
    '      ||'... 109822 more characters,
  expected: /await confirmPremium\(t\.location,t\.confirm\)/,
  operator: 'match',
  diff: 'simple'
}

Node.js v22.23.5
~~~
