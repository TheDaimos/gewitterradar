// Embedded PDF fonts for text the built-in Helvetica/Times cannot show (Polish, Czech, Greek, …).
// Subsets of Liberation (SIL OFL 1.1, licence text inside the asset), same metrics as Helvetica/Times,
// so the layout does not change. Built by scripts/make-pdf-fonts.py; loaded only for a PDF export.
const FONT_URL=new URL('../../assets/gewitterradar-pdf-fonts-v1.bin',import.meta.url).href;

export function parsePdfFonts(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(String.fromCharCode(...bytes.subarray(0,4))!=='GRF1')throw new Error('MA_PDF_FONT_INVALID');
 const length=view.getUint32(4,true),head=JSON.parse(new TextDecoder().decode(bytes.subarray(8,8+length))),faces={};
 for(const face of head.faces){
  const start=8+length+face.offset,data=bytes.subarray(start,start+face.size);
  if(data.length!==face.size)throw new Error('MA_PDF_FONT_INVALID');
  faces[face.key]={...face,data,gids:new Map(face.map)};}
 return faces;
}

let cached=null;
export async function loadPdfFonts(url=FONT_URL){
 if(!cached)cached=fetch(url).then(async answer=>{if(!answer.ok)throw new Error('MA_PDF_FONT_MISSING');return parsePdfFonts(new Uint8Array(await answer.arrayBuffer()));})
  .catch(()=>{cached=null;return null;});
 return cached;
}
