/* Herkunft: Weather Station Premium 3.9.2 DEV, Dynamic Lunar Engine (WSP-LUNAR-ENGINE-001),
   Repo TheDaimos/EcoWitt_WS90_WeatherStation_Pub, Commit 7aed80f39fca18d2c5bfecee113af46b2570ef64.
   Übernommen nach GewitterRadar V4.14.52 DEV (30.12.2026); die Mondengine stammt ursprünglich aus GewitterRadar.
   Inhaltlich unverändert bis auf Importpfade/Cache-Kennungen und den Ablageort der zwei Master. */
/* Weather Station Premium · Dynamic Lunar Engine · master loading and texture sampling
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   Exactly two masters (silver full moon, registered blood moon) in three tiers.
   Each master is fetched/decoded at most once per tier and kept in a bounded cache.
   The blood master is only loaded when an eclipse is actually drawn.
   Textures are sampled once per (tier, tile size) and reused for every lighting state. */
import {LUNAR_MASTERS} from './lunar-masters.js?v=41452r1';
import {LunarCache} from './lunar-cache.js?v=41452r1';

export const LUNAR_TIERS=['normal','high','extra'];
// GewitterRadar: literal URLs, so the release build sees every master in its asset inventory.
const MASTER_FILES={
 'silver-normal.webp':new URL('../../assets/moon/engine/silver-normal.webp',import.meta.url).href,
 'silver-high.webp':new URL('../../assets/moon/engine/silver-high.webp',import.meta.url).href,
 'silver-extra.webp':new URL('../../assets/moon/engine/silver-extra.webp',import.meta.url).href,
 'blood-normal.webp':new URL('../../assets/moon/engine/blood-normal.webp',import.meta.url).href,
 'blood-high.webp':new URL('../../assets/moon/engine/blood-high.webp',import.meta.url).href,
 'blood-extra.webp':new URL('../../assets/moon/engine/blood-extra.webp',import.meta.url).href
};
export const masterURL=(tier,kind)=>MASTER_FILES[LUNAR_MASTERS.tiers[tier][kind].file.split('/').pop()]+'?v=41452r1';
export const tierPx=(tier,kind='silver')=>LUNAR_MASTERS.tiers[tier]?.[kind]?.px||0;
/** Smallest tier that covers the tile without upscaling, capped by the selected quality. */
export function pickTier(quality,tilePx){
 const cap=LUNAR_TIERS.includes(quality)?quality:'high',max=LUNAR_TIERS.indexOf(cap);
 for(let i=0;i<=max;i++)if(tierPx(LUNAR_TIERS[i])>=tilePx)return LUNAR_TIERS[i];
 return cap;
}
export function makeCanvas(w,h){
 if(typeof OffscreenCanvas==='function'){try{return new OffscreenCanvas(w,h);}catch{}}
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 throw new Error('lunar-engine: no canvas available');
}
const releaseImage=im=>{try{im?.close?.();}catch{}};

export class LunarAssets{
 constructor({fetchImpl}={}){
  this.fetch=fetchImpl||(typeof fetch==='function'?fetch.bind(globalThis):null);
  this.images=new LunarCache(64*1024*1024,6,v=>releaseImage(v.image));     // decoded masters
  this.textures=new LunarCache(48*1024*1024,12);                            // sampled tile textures
  this.pending=new Map();this.loads=0;this.decodeMs=0;this.errors=0;
 }
 /** Decoded master or undefined; starts loading. */
 image(tier,kind){
  const key=tier+':'+kind,hit=this.images.get(key);if(hit)return hit;
  if(!this.pending.has(key))this.pending.set(key,this.#load(tier,kind,key));
  return undefined;
 }
 whenImage(tier,kind){const key=tier+':'+kind;const hit=this.images.get(key);if(hit)return Promise.resolve(hit);this.image(tier,kind);return this.pending.get(key);}
 async #load(tier,kind,key){
  const t0=performance.now(),url=masterURL(tier,kind);
  try{
   let image;
   if(typeof createImageBitmap==='function'&&this.fetch){
    const res=await this.fetch(url,{cache:'force-cache'});if(!res.ok)throw new Error('HTTP '+res.status);
    image=await createImageBitmap(await res.blob(),{premultiplyAlpha:'premultiply',colorSpaceConversion:'none'});
   }else{
    image=new Image();image.decoding='async';image.src=url;await image.decode();
   }
   const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight;
   const meta=LUNAR_MASTERS.tiers[tier][kind];
   const rec={image,tier,kind,w,h,disc:meta.disc,url};
   this.images.set(key,rec,w*h*4);this.loads++;this.decodeMs+=performance.now()-t0;
   return rec;
  }catch(err){this.errors++;throw err;}
  finally{this.pending.delete(key);}
 }
 /** RGBA pixels of a master sampled into an N×N tile with the silver disc geometry. */
 texture(tier,kind,N){
  const key=tier+':'+kind+':'+N,hit=this.textures.get(key);if(hit)return hit;
  const rec=this.images.get(tier+':'+kind);if(!rec)return undefined;
  const c=makeCanvas(N,N),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  const sd=LUNAR_MASTERS.silverDisc;
  if(kind==='silver'){ctx.drawImage(rec.image,0,0,N,N);}
  else{
   // place the blood disc exactly onto the silver disc of the tile
   const k=sd.r*N/(rec.disc.r*rec.w);
   ctx.drawImage(rec.image,sd.cx*N-rec.disc.cx*rec.w*k,sd.cy*N-rec.disc.cy*rec.h*k,rec.w*k,rec.h*k);
  }
  const data=ctx.getImageData(0,0,N,N).data;
  if('width' in c){c.width=c.height=1;}
  this.textures.set(key,data,data.length);
  return data;
 }
 stats(){return {masters:this.images.stats(),textures:this.textures.stats(),loads:this.loads,decodeMs:Math.round(this.decodeMs),errors:this.errors,pending:this.pending.size};}
 clear(){this.images.clear();this.textures.clear();}
}
