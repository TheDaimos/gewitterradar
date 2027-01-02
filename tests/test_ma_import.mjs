// Round trip export file -> preview -> import calls, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPackage,readPackage,parseEvents,runImport,resumeRows,resumeImport} from '../frontend/modules/monitored-areas/transfer.js';

const row={report_id:'r1',source_key:'=cmd,"x"',observed_at:null,received_at:5,time_quality:'unknown',strike_lat:1.5,strike_lon:-2,location_lat:1,location_lon:-2,distance_m:10,record_radius_m:100,alarm_radius_m:100,provenance_json:'{"a":"b\\nc"}'};

test('what was exported is read back unchanged and sent in order',async()=>{
 const manifest={format:'gewitterradar-ma-export',format_version:1,schema_version:12,created_at:1,until:2,locations:[{location_id:'x',name:'A',report_count:1,sessions:[],gaps:[{started_at:1,ended_at:2,cause:'paused'}]}]};
 const made=await buildPackage({ids:['x'],withData:true,call:async op=>op==='export_manifest'?manifest:{entries:[row],next:null}});
 const bytes=new Uint8Array(await new Blob(made.parts).arrayBuffer());
 const {request,files}=await readPackage(bytes);
 assert.deepEqual(parseEvents(new TextDecoder().decode(files.get('locations/1/events.csv'))),[row]);
 const calls=[];let id=0;
 const done=await runImport({request,files,take:[0],withData:true,newId:()=>'id'+(++id),call:async(op,payload,requestId)=>{
  calls.push([op,payload,requestId]);return op==='import_commit'?{created:[{index:0,location_id:'n'}]}:{added:payload.reports.length};}});
 assert.deepEqual(done,{created:1,added:1,total:1});
 assert.deepEqual(calls.map(c=>c[0]),['import_commit','import_events']);
 assert.equal(calls[0][1].package.locations[0].gaps.length,1);
 assert.equal(calls[1][1].import_request_id,calls[0][2]);
 const resume={location_id:'n',import_request_id:'id1',expected:1,first:5,last:5};
 assert.equal(resumeRows(files,0,{...resume,expected:2}),null);
 const rows=resumeRows(files,0,resume);
 const sentAgain=[];
 assert.deepEqual(await resumeImport({resume,rows,newId:()=>'n1',call:async(op,payload)=>{sentAgain.push([op,payload.import_request_id]);return {added:0};}}),{added:0,total:1});
 assert.deepEqual(sentAgain,[['import_events','id1']]);
 assert.throws(()=>parseEvents('a,b\r\n1,2\r\n'),/MA_ZIP_INVALID/);
});

test('import messages stay below the server limit',async()=>{
 const {batches,wireBytes,BATCH_BYTES,runImport}=await import('../frontend/modules/monitored-areas/transfer.js');
 const rows=Array.from({length:600},(_,n)=>({report_id:'r'+n,provenance_json:'ü'.repeat(4000)}));
 const parts=batches(rows);
 assert.equal(parts.flat().length,600);
 assert.ok(parts.every(part=>part.length<=500&&wireBytes(part)<=BATCH_BYTES+30000));
 assert.equal(wireBytes('ü'),8);
 const gaps=Array.from({length:5001},(_,n)=>({started_at:n,ended_at:n+1,cause:'x'}));
 const files=new Map([['locations/1/gaps.json',new TextEncoder().encode(JSON.stringify(gaps))]]);
 await assert.rejects(runImport({request:{locations:[{name:'a'}]},files,take:[0],withData:true,newId:()=>'id',
  call:async()=>{throw new Error('must not be sent');}}),{code:'import_too_large'});
});
