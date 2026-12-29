// GR-PME-41447: optionale Kartenengine. Reine Logik ohne Browser; Karte, Finger und Rückfall prüft die PME in echtem Home Assistant (tests/ha/gr.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {APPLICATION_RELEASE} from '../frontend/version.js';
const rev='?v='+APPLICATION_RELEASE.runtimeRevision;
const M=await import('../frontend/modules/map/map-engine.js'+rev),{MAP_ENGINE_TEXT,mapEngineText}=await import('../frontend/modules/map/map-engine-locales.js'+rev);
const read=f=>readFileSync(new URL('../frontend/modules/'+f,import.meta.url),'utf8');
const card=(over={})=>({_home:()=>({lat:53.8,lon:9.9}),_observationRadiusValue:()=>200,_stormRadiusValue:()=>300,_dangerRadiusValue:()=>10,_auraEnabled:()=>true,_auraWidthValue:()=>30,_auraIntensityValue:()=>90,_mapGroupingEntity:()=>'x',_hass:{states:{}},_mapHistory:[{id:'a',lat:53,lon:9,firstSeen:1,distance:3},{id:'b',lat:NaN,lon:9}],...over});
test('Vorgabe ist die bisherige Karte; unbekannte Werte fallen auf Vorgaben zurück',()=>{assert.deepEqual(M.normalizeEngineConfig(null),{...M.DEFAULTS});assert.equal(M.DEFAULTS.engine,'own');assert.deepEqual(M.normalizeEngineConfig({engine:'x',theme:'neon',stars:7,sky:false,storms:false,detail:'toString',terrain:null}),{engine:'own',theme:'mitternacht',sky:false,stars:'figures',storms:false,detail:'auto',terrain:'shade'});});
test('Blitze, Radien und Gruppierung kommen unverändert aus GewitterRadar',()=>{const x=M.lightningInput(card(),5);assert.deepEqual(x.radii,{observation:200,storm:200,danger:10});assert.deepEqual(x.strikes.map(s=>s.id),['a']);assert.equal(x.aura.intensity,70);assert.equal(x.mode,'cluster');assert.equal(M.lightningInput(card({_hass:{states:{x:{state:'off'}}}})).mode,'single');const off=M.lightningInput(card({_weatherStormVisible:()=>false}));assert.deepEqual([off.strikes.length,off.radii],[0,{observation:200}]);});
test('Wetterebenen nur, wenn GewitterRadar sie zeigt und die Freigabe gilt',()=>{
 const live={deadline:Date.now()+60000},old={deadline:Date.now()-1},iso=t=>new Date(Date.now()+t).toISOString();
 assert.deepEqual(M.weatherInput(card()),[]);
 const c=card({__weatherRadarState:{enabled:true,v2Snapshot:{contract_version:2}},__weatherWind:{config:{visible:true,enabled:true},field:live},__weatherTemperature:{config:{visible:true,surface:true},field:old},__weatherSynoptic:{config:{visible:true,isobars:true,fronts:true},frames:{isobars:{valid_until:iso(60000)},fronts:{valid_until:iso(-1)}}}});
 assert.deepEqual(M.weatherInput(c).map(x=>x.group),['radar','wind','synoptic-isobars']);c.__weatherRadarState.enabled=false;assert.ok(!M.weatherInput(c).some(x=>x.group==='radar'));});
test('nicht dargestellte Ebenen werden benannt',()=>{const c=card({__weatherGenericStates:new Map([['weather.satellite.clouds',{enabled:true}]]),__weatherWind:{config:{visible:true,colorField:true}},__weatherTemperature:{config:{visible:true,advection:true}}});assert.deepEqual(M.missingLayers(c),['wind_colors','advection']);});
test('selbsttätige Versuche nur bei vorübergehenden Störungen, höchstens drei',()=>{assert.ok(M.isTemporary('pme.unavailable')&&!M.isTemporary('consumer.version_incompatible')&&!M.isTemporary('browser.webgl_unavailable'));assert.equal(M.RETRY_DELAYS.length,3);});
test('Texte in allen registrierten Sprachen vollständig',()=>{const names=[...read('core/base-context.js').matchAll(/\{ value:['"]([^'"]+)['"], code:/g)].map(m=>m[1]);assert.equal(names.length,19);const shape=x=>JSON.stringify([Object.keys(x).sort(),Object.keys(x.reasons).sort(),Object.keys(x.themes).sort()]);
 for(const n of names){const t=mapEngineText(n);assert.equal(shape(t),shape(MAP_ENGINE_TEXT.de),n);assert.ok([...Object.values(t),...Object.values(t.reasons),...Object.values(t.themes)].every(v=>typeof v==='string'&&v||typeof v==='object'),n);assert.ok(t.missing.includes('{list}')&&t.limited.includes('{list}'),n);if(!['English','Deutsch','Boarisch','Plattdüütsch','Sächs’sch','Schwäbisch'].includes(n))assert.notEqual(t.engine,MAP_ENGINE_TEXT.en.engine,n);}});
test('Leaflet bleibt führend; Gestenrettung lässt die Premiumkarte in Ruhe; Modul ruft keine Wetterdaten ab',()=>{const r=read('location/radii-map.js'),m=read('map/map-engine.js');assert.ok(r.includes('[data-gr-map-engine]')&&r.includes('this._baseTileLayer = L.tileLayer('));assert.ok(!/callWS|weather_router\/consumer/.test(m));assert.ok(/syncMapEngine\(this\)/.test(read('core/card-lifecycle.js'))&&/teardownMapEngine\(this\)/.test(read('core/card-lifecycle.js')));});
test('nur ein neues Ergebnis des Moduls zeichnet neu: gleiche Felder bleiben dieselbe Herkunft',()=>{const live={deadline:Date.now()+60000},c=card({__weatherWind:{config:{visible:true,enabled:true},field:live},__weatherTemperature:{config:{visible:true,surface:true},field:live}});const a=M.weatherInput(c),b=M.weatherInput(c);assert.equal(a.length,2);a.forEach((x,i)=>assert.equal(x.from,b[i].from));c.__weatherWind.field={...live};assert.notEqual(M.weatherInput(c)[0].from,a[0].from);assert.match(read('map/map-engine.js'),/s\.seen\.get\(w\.group\)\?\.from!==w\.from/);});
test('Gewitterwolken nur an gemeldeten Blitzen der letzten 30 Minuten',()=>{const now=1e12,at=(lat,lon,min)=>({lat,lon,firstSeen:now-min*60000});assert.deepEqual(M.stormAreas([],{now}),[]);assert.deepEqual(M.stormAreas([at(40,-70,31)],{now}),[]);
 const one=M.stormAreas([at(40,-70,5),at(40.01,-70.01,20)],{now});assert.equal(one.length,1);assert.ok(Math.abs(one[0].lon+70)<.1&&Math.abs(one[0].lat-40)<.1);assert.equal(one[0].fresh,1);
 assert.deepEqual(M.stormAreas([at(40,-70,31)],{now,known:one}),[],'ohne Blitze keine Wolke');});
test('Eine Wolke bleibt dieselbe: Kennung, Form, Richtung; Lage und Größe nur langsam',()=>{const now=1e12,at=(lat,lon,min=2)=>({lat,lon,firstSeen:now-min*60000});
 const list=[at(40,-70),at(40.1,-70.1),at(42,-66)],first=M.stormAreas(list,{now});assert.equal(first.length,2);let known=first;
 for(let i=0;i<20;i++){list.push(at(40.2,-70.3));const next=M.stormAreas(list,{now,known});assert.deepEqual(next.map(c=>[c.id,c.form,c.bearing]).sort(),first.map(c=>[c.id,c.form,c.bearing]).sort());
  for(const c of next){const p=known.find(k=>k.id===c.id);assert.ok(Math.hypot((c.lat-p.lat)*111.2,(c.lon-p.lon)*85)<1.2);assert.ok(Math.abs(c.radiusKm-p.radiusKm)<=.61);}known=next;}
 assert.ok(!('zoom' in first[0])&&M.stormAreas.length===1);});
test('Dreißig Wolken nebeneinander: verschiedene Formen, nie dieselbe beim nächsten Nachbarn',()=>{const now=1e12,strikes=[];for(let i=0;i<30;i++)for(let k=0;k<1+i%20;k++)strikes.push({lat:35+Math.floor(i/6)*1.3,lon:-80+(i%6)*1.6,firstSeen:now-60000});
 const clouds=M.stormAreas(strikes,{now}),layer=M.stormLayer(clouds);assert.equal(clouds.length,30);assert.ok(new Set(clouds.map(c=>c.form)).size>=5);assert.equal(new Set(layer.map(a=>[a.form,a.bearingDeg,a.radiusKm].join())).size,30);
 for(const c of clouds){const [n]=clouds.filter(o=>o!==c).sort((a,b)=>Math.hypot(a.lat-c.lat,(a.lon-c.lon)*.78)-Math.hypot(b.lat-c.lat,(b.lon-c.lon)*.78));assert.ok(n);}
 const same=clouds.filter(c=>{const near=clouds.filter(o=>o!==c&&Math.hypot(o.lat-c.lat,(o.lon-c.lon)*.78)<1.4);return near.length&&near.every(o=>o.form===c.form);});assert.equal(same.length,0);
 assert.equal(M.visibleStorms(clouds,{limit:8}).length,8);const some=M.visibleStorms(clouds,{box:{west:-81,east:-75,south:34,north:37},limit:99});assert.ok(some.length>2&&some.length<30);
 const weak=clouds.at(-1).id;assert.ok(M.visibleStorms(clouds,{limit:3,shown:[weak]}).some(c=>c.id===weak),'gezeigte Wolken bleiben');});
test('Satellitenwolken folgen dem Ebenenmenü',()=>{const source={url:'https://x/{z}/{x}/{y}.png'},c=s=>card({__weatherGenericStates:new Map([['weather.satellite.clouds',s]])});assert.equal(M.satelliteInput(card()),null);assert.equal(M.satelliteInput(c({enabled:false,source})),null);assert.equal(M.satelliteInput(c({enabled:true,status:'failed',source})),null);assert.equal(M.satelliteInput(c({enabled:true,status:'loading',source,naturalOpacity:.5})).opacity,.5);});

test('Leuchten in Wolken nur bei frischen Blitzen',async()=>{
 const {activityLevel}=await import('../frontend/modules/map/map-engine.js');
 assert.equal(activityLevel(0),0);assert.ok(activityLevel(.1)>=.45);assert.ok(activityLevel(10)>activityLevel(1));assert.equal(activityLevel(1000),1);
});

test('Wolken blenden erst ganz nah weich aus',()=>{assert.equal(M.stormOpacity(4),1);assert.equal(M.stormOpacity(8.8),1);assert.equal(M.stormOpacity(10.4),0);assert.equal(M.stormOpacity(14),0);let last=1;for(let z=4;z<14;z+=.1){const o=M.stormOpacity(z);assert.ok(o<=last&&last-o<=.1);last=o;}});

test('Jeder Kartenstil hat genau ein Vorschaubild',()=>{const all=M.THEMES.map(([id])=>M.shotPosition(id));assert.equal(all.length,10);assert.equal(new Set(all).size,10);assert.equal(all[0],'0% 0%');assert.equal(all[9],'100% 100%');});
test('Gelände: Schattierung und 3D getrennt, unbekannte Werte fallen auf Schattierung',()=>{assert.equal(M.DEFAULTS.terrain,'shade');assert.equal(M.normalizeEngineConfig({terrain:'x'}).terrain,'shade');
 assert.deepEqual(['off','shade','3d'].map(terrain=>M.terrainScene(M.normalizeEngineConfig({terrain}))),[{shading:false,shadingStrength:1.7,terrain:false,exaggeration:1},{shading:true,shadingStrength:1.7,terrain:false,exaggeration:1},{shading:true,shadingStrength:1.7,terrain:true,exaggeration:1}]);assert.equal(M.terrainScene(M.normalizeEngineConfig({theme:'platin'})).shadingStrength,.8);assert.ok(read('map/map-engine.js').includes("'terrain.relief3d'],dataContracts"));});
