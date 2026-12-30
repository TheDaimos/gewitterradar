import {maskedRasterTarget} from './radar-mask.js?v=411229r1';
/*
 * P7-010 isolated Canvas composition helper; not wired into active GR.
 * Requires preloaded, provider-eligible, verified raster tiles. The rendering
 * eligibility and provider priority come from WR; freshness controls display stacking.
 */
import {rasterTilePixelCrops} from "./raster-tile-clip.js?v=41188r1";
import {measureRasterTileCoverage} from "./raster-mosaic-coverage.js?v=411229r1";

/** Presentation order only; WR still selects and prioritizes eligible sources.
 * Older satellite estimates paint first; within the same freshness class
 * preserve the original WR order. */
export function rasterMosaicRenderOrder(layers){
 if(!Array.isArray(layers))return [];
 const rank=l=>l?.freshness_class==="older_background"||
  (l?.semantics?.observation_kind==="estimate"&&
   String(l?.semantics?.measurement_method||"").includes("satellite"))?0:1;
 return layers.map((layer,index)=>({layer,index}))
   .sort((a,b)=>rank(a.layer)-rank(b.layer)||a.index-b.index)
   .map(x=>x.layer);
}
const MAX_LAYERS=4;
const MAX_TILE_SIZE=512;

export function rasterImageGeometry(layer,tile,tileSize){
 const coverage=layer.coverage_scope==="global"?{scope:"global",verified:true}
   :{scope:"bbox",bbox:layer.coverage,verified:true};
 const native=layer._p7SourceTile||tile;
 const size=layer.render?.tile_size??256;
 if(native.z>tile.z){
  const scale=2**(native.z-tile.z),world=2**tile.z;
  if(Math.floor(native.x/scale)!==((tile.x%world)+world)%world||Math.floor(native.y/scale)!==tile.y)
   return {from:[],to:[]};
  const from=rasterTilePixelCrops(native,coverage,size);
  return {from,to:from.map(crop=>({
   sx:((native.x%scale)+crop.sx/size)*tileSize/scale,
   sy:((native.y%scale)+crop.sy/size)*tileSize/scale,
   sw:crop.sw/size*tileSize/scale,sh:crop.sh/size*tileSize/scale}))};
 }
 const scale=2**(tile.z-native.z);
 const world=2**tile.z,x=((tile.x%world)+world)%world;
 if(Math.floor(x/scale)!==((native.x%2**native.z)+2**native.z)%2**native.z||
    Math.floor(tile.y/scale)!==native.y)return {from:[],to:[]};
 return {to:rasterTilePixelCrops(tile,coverage,tileSize),
   from:rasterTilePixelCrops(tile,coverage,size).map(crop=>({
    sx:((x%scale)*size+crop.sx)/scale,sy:((tile.y%scale)*size+crop.sy)/scale,
    sw:crop.sw/scale,sh:crop.sh/scale}))};
}

function subtractRect(rect,cut){
 const {sx:x,sy:y,sw:w,sh:h}=rect;
 const l=Math.max(x,cut.sx),r=Math.min(x+w,cut.sx+cut.sw);
 const t=Math.max(y,cut.sy),b=Math.min(y+h,cut.sy+cut.sh);
 if(l>=r||t>=b)return [rect];
 return [{sx:x,sy:y,sw:w,sh:t-y},{sx:x,sy:b,sw:w,sh:y+h-b},
  {sx:x,sy:t,sw:l-x,sh:b-t},{sx:r,sy:t,sw:x+w-r,sh:b-t}].filter(c=>c.sw>0&&c.sh>0);
}

export function remainingRasterGeometry(rects,cuts){
 return cuts.reduce((remaining,cut)=>remaining.flatMap(rect=>subtractRect(rect,cut)),rects);
}

/**
 * Draw independent raster images into one tile. The caller retains all
 * per-source legends, measurement semantics, provenance and data timestamps.
 * There is no numerical mixing, optical reconstruction or interpolation.
 *
 * @param {CanvasRenderingContext2D} context Destination Canvas 2D context
 * @param {object} tile Leaflet-compatible {x,y,z}
 * @param {Array<object>} layers Ordered WR mosaics, broad first
 * @param {number} tileSize Tile edge size, validated resource budget
 * @returns {object} Transparent audit of actually drawn layers
 */
export function drawVerifiedRasterMosaicTile(context,tile,layers,tileSize=256){
 if(!context||typeof context.drawImage!=="function")throw new TypeError("Canvas context required");
 if(!Array.isArray(layers)||layers.length>256||new Set(layers.map(l=>l?.source_id)).size>MAX_LAYERS)
   throw new RangeError("Too many simultaneous layers");
 if(layers.length>MAX_LAYERS){
   const keys=new Set();let ordinary=0;
   for(const layer of layers){
     // GR 4.14.53: NASA source tiles granted by WR (spatial_policy) are planned fragments as well;
     // at zoom 4–6 one map tile holds up to 16 of them (DEV error 30.12.2026 "Too many ordinary layers").
     const native=layer?._p7SourceTile,plan=layer?.raster_plan||
       (['exclusive_tiles_v1','radar_mask_v2'].includes(layer?.spatial_policy?.kind)?layer.spatial_policy:null);
     if(layer._p7ReplacementRects)continue; // Previously validated image.
     if(!plan){if(++ordinary>MAX_LAYERS)throw new RangeError('Too many ordinary layers');continue;}
     const key=layer?.source_id+':'+native?.z+'/'+native?.x+'/'+native?.y;
     if(!native||!['source_tiles_v1','exclusive_tiles_v1','radar_mask_v2'].includes(plan?.kind)||native.z!==plan.zoom||
       !plan.tiles.some(([x,y])=>x===native.x&&y===native.y)||keys.has(key))
       throw new RangeError('Only distinct WR-planned fragments may exceed four images');
     keys.add(key);
   }
 }
 if(!Number.isInteger(tileSize)||tileSize<1||tileSize>MAX_TILE_SIZE)
   throw new RangeError("Invalid resource-bounded tile size");
 const drawn=[],rejected=[],paintedRects=[],currentRects=[];
 const dwdPainted=layers.filter(layer=>layer?.image&&layer.dwd_nodata_mask&&
   tile.z>=layer.render.min_zoom).map(layer=>{
   const crops=remainingRasterGeometry(rasterImageGeometry(layer,tile,tileSize).to,layer._p7ReplacementRects||[]);
   return {mask:layer.dwd_nodata_mask,crops};
 });
 for(const item of rasterMosaicRenderOrder(layers)){
   const layer=item?.source_id==="opera/opera_rate_raster"&&dwdPainted.length
     ?{...item,_p7DwdPainted:dwdPainted}:item;
   const id=typeof layer?.source_id==="string"?layer.source_id:"unbekannt";
   if(!layer||!layer.image||layer.resource_type!=="raster_tile"
     ||layer.coverage_verified!==true||!layer.attribution
     ||!layer.semantics||!layer.times||!layer.legend){
     rejected.push({source_id:id,reason:"unverified_or_incomplete_source"});
     continue;
   }
   const coverage=layer.coverage_scope==="global"
     ?{scope:"global",verified:true}
     :layer.coverage_scope==="bbox"&&layer.coverage
       ?{scope:"bbox",bbox:layer.coverage,verified:true}
       :null;
   if(!coverage){
     rejected.push({source_id:id,reason:"unknown_geographic_mask"});
     continue;
   }
   const render=layer.render||{
     tile_size:256,min_zoom:0,max_zoom:18,opacity:1
   };
   if(![128,256,512].includes(render.tile_size)
     ||![render.min_zoom,render.max_zoom,render.opacity].every(Number.isFinite)
     ||render.min_zoom<0||render.max_zoom>24
     ||render.min_zoom>render.max_zoom||render.opacity<0||render.opacity>1){
     rejected.push({source_id:id,reason:"invalid_render_parameters"});
     continue;
   }
   if(tile.z<render.min_zoom){
     rejected.push({source_id:id,reason:"outside_zoom_coverage"});
     continue;
   }
   const nativeTile=layer._p7SourceTile||tile;
   const {from:sourceCrops,to:destCrops}=rasterImageGeometry(layer,tile,tileSize);
   if(!sourceCrops.length||sourceCrops.length!==destCrops.length){
     rejected.push({source_id:id,reason:"outside_tile_coverage"});
     continue;
   }
   const previousAlpha=Number.isFinite(context.globalAlpha)?context.globalAlpha:1;
   let cropsPainted=0,maskedRectangles=0;
   const target=maskedRasterTarget(context,layer,tile,tileSize);
   const paintContext=target?.context||context;
   try{
     context.globalAlpha=previousAlpha*render.opacity;
     for(let index=0;index<sourceCrops.length;index++){
       const from=sourceCrops[index],to=destCrops[index];
       // Convert native tile pixel coordinates to viewport tile pixels.
       paintContext.drawImage(layer.image,from.sx,from.sy,from.sw,from.sh,
         to.sx,to.sy,to.sw,to.sh);
       cropsPainted++;
       paintedRects.push({sx:to.sx,sy:to.sy,sw:to.sw,sh:to.sh});
       if(!layer._p7Retained)currentRects.push(to);
     }
     if(target)maskedRectangles=target.finish();
   }finally{
     context.globalAlpha=previousAlpha;
   }
   drawn.push({
     source_id:id,rectangles:cropsPainted,source_tile:{...nativeTile},mask_applied:Boolean(target),protected_rectangles:maskedRectangles,
     retained:Boolean(layer._p7Retained),
     attribution:layer.attribution,times:layer.times,
     semantics:layer.semantics,legend:layer.legend,render,
   });
 }
 return {drawn,rejected,no_pixel_blending:true,tile_size:tileSize,
   tile_coverage:measureRasterTileCoverage(paintedRects,tileSize),
   current_tile_coverage:measureRasterTileCoverage(currentRects,tileSize)};
}
