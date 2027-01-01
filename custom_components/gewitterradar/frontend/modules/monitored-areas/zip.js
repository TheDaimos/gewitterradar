// Minimal ZIP: writes stored entries, reads stored or deflated ones. No dependencies.
const LIMIT=200*1048576,MAX_FILES=500;
const TABLE=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=TABLE[(c^bytes[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;}
const record=(size,fields)=>{const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);let at=0;
 for(const [width,value] of fields){if(width===2)view.setUint16(at,value,true);else view.setUint32(at,value,true);at+=width;}return bytes;};
export function writeZip(files){
 const parts=[],central=[];let offset=0;
 for(const {name,data} of files){
  const label=new TextEncoder().encode(name),crc=crc32(data);
  const head=record(30,[[4,0x04034b50],[2,20],[2,0x800],[2,0],[2,0],[2,33],[4,crc],[4,data.length],[4,data.length],[2,label.length],[2,0]]);
  central.push(record(46,[[4,0x02014b50],[2,20],[2,20],[2,0x800],[2,0],[2,0],[2,33],[4,crc],[4,data.length],[4,data.length],[2,label.length],[2,0],[2,0],[2,0],[2,0],[4,0],[4,offset]]),label);
  parts.push(head,label,data);offset+=head.length+label.length+data.length;
 }
 const size=central.reduce((n,p)=>n+p.length,0);
 return [...parts,...central,record(22,[[4,0x06054b50],[2,0],[2,0],[2,files.length],[2,files.length],[4,size],[4,offset],[2,0]])];
}
export async function readZip(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),fail=()=>{throw new Error('MA_ZIP_INVALID');};
 let end=bytes.length-22;while(end>=0&&end>=bytes.length-22-65535&&view.getUint32(end,true)!==0x06054b50)end--;
 if(end<0||view.getUint32(end,true)!==0x06054b50)fail();
 const count=view.getUint16(end+10,true);let at=view.getUint32(end+16,true),total=0;const files=new Map();
 if(count>MAX_FILES)fail();
 for(let i=0;i<count;i++){
  if(view.getUint32(at,true)!==0x02014b50)fail();
  const method=view.getUint16(at+10,true),crc=view.getUint32(at+16,true),packed=view.getUint32(at+20,true),size=view.getUint32(at+24,true);
  const nameLength=view.getUint16(at+28,true),local=view.getUint32(at+42,true);
  const name=new TextDecoder().decode(bytes.subarray(at+46,at+46+nameLength));
  at+=46+nameLength+view.getUint16(at+30,true)+view.getUint16(at+32,true);
  total+=size;if(total>LIMIT)fail();
  const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true),raw=bytes.subarray(start,start+packed);
  let data=raw;
  if(method===8){const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),out=new Uint8Array(size);let used=0;
   for(;;){const {done,value}=await reader.read();if(done)break;if(used+value.length>size){await reader.cancel();fail();}out.set(value,used);used+=value.length;}
   if(used!==size)fail();data=out;}
  else if(method!==0)fail();
  if(data.length!==size||crc32(data)!==crc)fail();
  if(files.has(name))fail();
  files.set(name,data);
 }
 return files;
}
