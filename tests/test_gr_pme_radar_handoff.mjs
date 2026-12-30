// GR 4.14.54: Mit aktiver Premium Map Engine lädt die verdeckte Leaflet-Karte keine Radarkacheln.
import test from 'node:test';
import assert from 'node:assert/strict';
import {installWeatherRadar} from '../frontend/modules/weather/precipitation-layer.js';

const now=new Date().toISOString(),later=new Date(Date.now()+3600000).toISOString();
const layer={source_id:'dwd/radar_precipitation',resource_type:'raster_tile',coverage_verified:true,coverage_scope:'bbox',
 coverage:{west:2,east:18,south:46,north:56},tile_url:'https://example.invalid/{z}/{x}/{y}.png',attribution:'Synthetic',legend:{unit:'mm/h'},
 semantics:{quantity:'precipitation_rate',unit:'mm/h',measurement_method:'radar',observation_kind:'measurement'},
 times:{valid_at:now,retrieved_at:now,reference_delta_seconds:0,valid_until:later},render:{tile_size:256,min_zoom:0,max_zoom:12,opacity:1}};
const answer={contract_version:2,capability:'weather.precipitation.layer',status:'ready',viewport:{west:9,east:11,south:53,north:54},layers:[layer]};

function rig(pme){
 const Card=class{};let added=0;
 const L={GridLayer:{extend(methods){return class{constructor(options){this.options={...(options||{})};Object.assign(this,methods);}on(){}addTo(){added++;return this;}setOpacity(){}remove(){}};}}};
 installWeatherRadar(Card,{loadLeafletJs:async()=>L});
 const card=new Card(),state=card._weatherRadarState();
 state.enabled=true;card._weatherRadarPmeActive=()=>pme;
 card._map={getZoom:()=>8,getSize:()=>({x:400,y:300}),getPane:()=>null,createPane:()=>({style:{}}),on(){},off(){}};
 card._hass={callWS:async()=>structuredClone(answer)};
 card._weatherRadarRenderCurrentLegend=()=>{};card._weatherRadarUpdateControls=()=>{};
 const viewport={signature:'v',context:{type:'bbox',west:9,east:11,south:53,north:54},focus:{latitude:53.5,longitude:10}};
 card._weatherRadarViewport=()=>viewport;
 return {card,state,viewport,added:()=>added};
}

test('Premium Map Engine aktiv: Antwort geht direkt an die Engine, keine Leaflet-Ebene',async()=>{
 const {card,state,viewport,added}=rig(true),old={removed:0,_p7AbortPending(){},remove(){this.removed++;}};
 state.layer=old;state.v2Generation=1;
 assert.equal(await card._weatherRadarTryMosaic(viewport,1),true);
 assert.equal(added(),0,'keine Leaflet-Radarebene auf der Karte');
 assert.equal(state.v2Snapshot.layers[0].source_id,'dwd/radar_precipitation');
 assert.equal(state.layer,null);assert.equal(old.removed,1,'bisherige Leaflet-Ebene entfernt, ihre Downloads enden');
 assert.equal(state.pmeHandoff,true);
});

test('Ohne Engine bleibt der bisherige Leaflet-Weg',async()=>{
 const {card,state,viewport,added}=rig(false);state.v2Generation=1;
 const run=card._weatherRadarTryMosaic(viewport,1).catch(()=>{});
 for(let i=0;i<50&&!added();i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(state.pmeHandoff,false);assert.ok(added()>=1,'Leaflet stellt die Ebene wie bisher auf');
 state.v2Generation++;await run; // veraltet: Bereitstellung endet ohne Wartezeit
});

test('Engine aktiv: Vorladen ruht, keine 8-s-Wiederholung bei gleichem Ausschnitt',()=>{
 const {card,state}=rig(true);let planned=false;
 card._weatherRadarActivePayload=()=>({tile_url:'x'});card._weatherRadarPreloadPolicy=()=>{planned=true;return {percent:1,maxTiles:1};};
 card._weatherRadarRunPreload();assert.equal(planned,false);
});
