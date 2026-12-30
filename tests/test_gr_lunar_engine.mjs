// V4.14.52 DEV · Dynamic Lunar Engine in GewitterRadar (taken over from Weather Station Premium 3.9.2, commit 7aed80f).
// Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as moon from '../frontend/modules/weather/moon-legend.js';
import {LUNAR_MASTERS,DEFAULT_LOOK,lunarGeometry} from '../frontend/modules/lunar-engine/lunar-engine.js';

const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');

test('Engine-Module tragen ihre Herkunft und unterscheiden sich vom WSP-Original nur in Pfaden und Cache-Kennungen',()=>{
 for(const f of readdirSync(new URL('frontend/modules/lunar-engine/',root))){
  const s=read('frontend/modules/lunar-engine/'+f);
  assert.match(s,/Herkunft: Weather Station Premium 3\.9\.2 DEV/);
  assert.match(s,/7aed80f39fca18d2c5bfecee113af46b2570ef64/);
  assert.doesNotMatch(s,/\?v=3\.9\.2/,f+' keeps no WSP cache key');
 }
});

test('Zwei Master in drei Stufen statt Phasenbilder; Laufzeit enthält keine Phasen-PNGs mehr',()=>{
 const inv=JSON.parse(read('frontend/assets.json'));
 for(const tier of ['normal','high','extra'])for(const kind of ['silver','blood']){
  const file='assets/moon/engine/'+LUNAR_MASTERS.tiers[tier][kind].file.split('/').pop();
  const bytes=readFileSync(new URL('frontend/'+file,root)),entry=inv.find(a=>a.file===file);
  assert.ok(entry,file);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 }
 assert.deepEqual(readdirSync(new URL('frontend/assets/moon/',root)).filter(n=>/\.png$/.test(n)&&/^0[0-7]_|platinum_master/.test(n)),[]);
 assert.equal(LUNAR_MASTERS.tiers.extra.silver.px,1254,'extra tier keeps the original 1254 px');
});

test('Erdschatten aus WeatherRouter: Positionswinkel von Nord über Ost in das Engine-Bild (Nord oben, Ost links)',()=>{
 const sh=(pa,d=1.2)=>moon.eclipseFromRouter({now:{stage:'partial',shadow:{offset_moon_radii:d,position_angle_deg:pa,umbra_radius_moon_radii:2.7,penumbra_radius_moon_radii:4.75}}});
 const near=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-9);
 assert.ok(near(sh(0).center,[0,1.2]),'north = up');
 assert.ok(near(sh(90).center,[-1.2,0]),'east = left');
 assert.ok(near(sh(180).center,[0,-1.2]),'south = down');
 assert.ok(near(sh(270).center,[1.2,0]),'west = right');
 assert.equal(sh(0).umbra,2.7);assert.equal(sh(0).penumbra,4.75);
 assert.equal(moon.eclipseFromRouter({now:{stage:'none',shadow:null}}),null);
 assert.equal(moon.eclipseFromRouter(undefined),null,'older WeatherRouter without eclipse block');
 assert.equal(moon.eclipseFromRouter({now:{stage:'total',shadow:{offset_moon_radii:'x'}}}),null);
});

test('Großer Mond: Beleuchtung aus WeatherRouter, Ausrichtung am Ort zum Zeitpunkt der Daten',()=>{
 const data={latitude:52.52,longitude:13.405,illumination_percent:53.2,cycle_fraction:.72,timestamp_utc:'2026-12-30T12:00:00+00:00'};
 const s=moon.heroState(data),g=lunarGeometry(Date.parse(data.timestamp_utc),52.52,13.405);
 assert.equal(s.fraction,.532);assert.equal(s.waxing,false);assert.equal(s.orientation,'zenith-up');
 assert.ok(Math.abs(s.rotation-g.parallactic)<1e-9,'zenith-up rotation = parallactic angle');
 assert.equal(s.source,'weatherrouter');
});

test('Heller Blutmond für die große GR-Darstellung, sonst Engine-Vorgaben',()=>{
 assert.equal(moon.GR_LUNAR_LOOK.umbraDepth,.2);assert.equal(moon.GR_LUNAR_LOOK.umbraGain,1.4);
 for(const k of Object.keys(DEFAULT_LOOK))if(!['umbraDepth','umbraGain'].includes(k))assert.deepEqual(moon.GR_LUNAR_LOOK[k],DEFAULT_LOOK[k],k);
});

test('Mondfenster: Finsternis-Vorschau als Simulation, Finsternis-Zeile nur mit Daten, Kartenhimmel mit echtem Blutmond',()=>{
 const s=read('frontend/modules/weather/moon-legend.js'),map=read('frontend/modules/map/map-engine.js');
 assert.match(s,/moonEclipseSimulation/);assert.match(s,/eclipseAt\('total',p\)/);
 assert.match(s,/if\(le\?\.next\?\.contacts\?\.max/);
 assert.match(s,/canonicalPhase\(i,hem\)/,'phase overview uniform');
 assert.match(map,/make\('blood'\)/);assert.doesNotMatch(map,/multiply/,'no tinted silver moon any more');
});
