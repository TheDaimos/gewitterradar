// GR 4.14.53: WR-granted NASA source tiles (spatial_policy) are planned fragments, not "ordinary" layers.
// Reproduces the DEV error of 30.12.2026 (Chrome Android, zoom 4–7): RangeError "Too many ordinary layers".
import test from 'node:test';
import assert from 'node:assert/strict';
import {drawVerifiedRasterMosaicTile} from '../frontend/modules/weather/p7-010/raster-compositor.js';

const now=Date.now(),iso=t=>new Date(t).toISOString();
const tile={z:4,x:8,y:5};                       // display tile; NASA grant zoom 6 -> 4×4 native tiles inside
const tiles=[[32,20],[33,20],[34,20],[32,21],[33,21],[34,21]];
const nasa={source_id:'nasa_gibs/satellite_precipitation_imerg_30min',resource_type:'raster_tile',coverage_verified:true,
 coverage_scope:'global',attribution:'NASA GIBS',semantics:{observation_kind:'estimate',measurement_method:'satellite'},
 times:{valid_at:iso(now-1800e3),valid_until:iso(now+1800e3)},legend:{kind:'test'},
 render:{tile_size:256,min_zoom:0,max_zoom:6,opacity:1},
 spatial_policy:{kind:'exclusive_tiles_v1',zoom:6,padding_factor:1.3,reservation_status:'verified_envelopes',tiles}};
const ctx=()=>{const calls=[];return {calls,drawImage:(...a)=>calls.push(a),save(){},restore(){},beginPath(){},rect(){},clip(){},
 fillRect(){},clearRect(){},globalAlpha:1,globalCompositeOperation:'source-over'};};
const frag=([x,y])=>({...nasa,image:{width:256,height:256},_p7SourceTile:{z:6,x,y}});

test('six distinct granted NASA fragments in one zoom-4 tile are drawn, not rejected as ordinary layers',()=>{
 const c=ctx();
 const r=drawVerifiedRasterMosaicTile(c,tile,tiles.map(frag),256);
 assert.ok(c.calls.length>=6,'all granted fragments painted');
 assert.equal(r.rejected.length,0);
});

test('fragments outside the grant or duplicated still exceed the bound',()=>{
 assert.throws(()=>drawVerifiedRasterMosaicTile(ctx(),tile,[...tiles.map(frag),frag([35,23])],256),/Only distinct WR-planned/);
 assert.throws(()=>drawVerifiedRasterMosaicTile(ctx(),tile,[...tiles.map(frag),frag([32,20])],256),/Only distinct WR-planned/);
 const ordinary=tiles.slice(0,5).map(t=>{const f=frag(t);delete f.spatial_policy;return f;});
 assert.throws(()=>drawVerifiedRasterMosaicTile(ctx(),tile,ordinary,256),/Too many ordinary layers/);
});
