import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCsv,buildPdf,bearing,fileName,mapsUrl,validColumns,FULL_COLUMNS} from '../frontend/modules/monitored-areas/journal-export.js';

const entry={source_key:'blitzortung',observed_at:1798797600000000,received_at:1798797604000000,distance_m:1234,
 strike_lat:10.01,strike_lon:20,location_lat:10,location_lon:20,record_radius_m:50000,repeat:false};
const data={location:{name:'=1+1; "x"',lat:10,lon:20,record_radius_m:50000,alarm_radius_m:20000},
 entries:[entry,{...entry,repeat:true}],gaps:[{started_at:1798797600000000,ended_at:null,cause:'source_unavailable'}],zone:'Europe/Berlin'};

test('CSV: BOM, semicolon, map link, gaps, no formula execution',()=>{
 const csv=buildCsv(data),lines=csv.trimEnd().split('\r\n');
 assert.equal(csv.charCodeAt(0),0xfeff);assert.equal(lines.length,4);
 assert.match(lines[1],/;1,2;N;4,0;gezählt;/);assert.match(lines[2],/Wiederholung/);
 assert.match(lines[3],/^Datenlücke;.*;offen;$/);assert.match(lines[1],/"'=1\+1; ""x"""/);
 assert.ok(lines[1].includes(mapsUrl(10.01,20)));
});
test('PDF: one link per report, consistent cross reference, page breaks',()=>{
 const text=Buffer.from(buildPdf({...data,period:'x',entries:Array(130).fill(entry)})).toString('latin1');
 assert.ok(text.startsWith('%PDF-1.4'));assert.equal(text.match(/\/Subtype \/Link/g).length,130);
 assert.equal(text.match(/\/Type \/Page /g).length,4);
 const start=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(start,start+4),'xref');
 [...text.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].forEach((m,i)=>assert.ok(text.startsWith(`${i+1} 0 obj`,Number(m[1]))));
});
test('PDF: optional logo is embedded on the first page only',()=>{
 const logo={bytes:new Uint8Array([255,216,255,217]),width:808,height:270};
 const text=Buffer.from(buildPdf({...data,period:'x',logo,entries:Array(130).fill(entry)})).toString('latin1');
 assert.equal(text.match(/\/Logo Do/g).length,1);assert.match(text,/\/Filter \/DCTDecode \/Length 4 /);
 const start=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(start,start+4),'xref');
});
test('direction and file name',()=>{
 assert.equal(bearing({...entry,strike_lat:10,strike_lon:20.1}),'O');
 assert.equal(fileName('Süd / Ort','01.01.2027','pdf'),'Blitzjournal_Sued_Ort_01.01.2027.pdf');
});

test('status names, gap causes and the cache key of the changed port',async()=>{
 const {statusText,gapText}=await import('../frontend/modules/monitored-areas/journal-export.js');
 assert.deepEqual(['counted','repeat','double','multiple'].map(status=>statusText({status})),['gezählt','Wiederholung','Doppelter Einschlag','Mehrfacher Einschlag']);
 assert.equal(statusText({repeat:true}),'Wiederholung');
 assert.equal(gapText('unclean_stop'),'unerwarteter Stopp');assert.equal(gapText('restart'),'Neustart');assert.equal(gapText('other'),'other');
 const fs=await import('node:fs'),read=file=>fs.readFileSync(new URL('../frontend/'+file,import.meta.url),'utf8');
 const revision=read('version.js').match(/runtimeRevision:"([^"]+)"/)[1];
 assert.ok(read('modules/ui/controls.js').includes('location-port.js?v='+revision));
});

test('a column profile keeps the chosen order and falls back to all columns',()=>{
 const csv=buildCsv({...data,columns:['distance','date','unknown','date']}).trimEnd().split('\r\n');
 assert.equal(csv[0],'\ufeffEntfernung km;Datum');
 assert.ok(csv.every(line=>line.split(';').length===2));
 assert.equal(buildCsv({...data,columns:[]}).split('\r\n')[0].split(';').length,FULL_COLUMNS.length);
 assert.deepEqual(validColumns('date'),[]);
});

test('PDF embeds fonts only for letters the built-in ones cannot show, and every gap cause has a text',async()=>{
 const {parsePdfFonts}=await import('../frontend/modules/monitored-areas/pdf-fonts.js');
 const fs=await import('node:fs');
 const fonts=parsePdfFonts(new Uint8Array(fs.readFileSync(new URL('../frontend/assets/gewitterradar-pdf-fonts-v1.bin',import.meta.url))));
 const make=(name,language)=>Buffer.from(buildPdf({location:{name,lat:1,lon:2,record_radius_m:1000,alarm_radius_m:1000},entries:[],zone:'UTC',period:'x',en:language!=='Deutsch',language,fonts})).toString('latin1');
 const western=make('Müßiger Ort – „Süd“ …','Deutsch');
 assert.ok(!western.includes('/FontFile2'));assert.ok(western.includes('/BaseFont /Helvetica '));assert.ok(western.includes('\x85'));
 for(const [name,language] of [['Łódź żółć','Polski'],['Žďár příliš','Čeština'],['Αθήνα','Ελληνικά'],['tükörfúrógép ű','Magyar'],['Łódź','Deutsch']]){
  const pdf=make(name,language);
  assert.equal((pdf.match(/\/FontFile2/g)||[]).length,3,language);assert.ok(pdf.includes('/ToUnicode'));
  // No letter fell back to the question mark (glyph of "?").
  assert.ok(!pdf.includes(`<${fonts.F1.gids.get(63).toString(16).toUpperCase().padStart(4,'0')}> <003F>`),language);}
 const source=fs.readFileSync(new URL('../custom_components/gewitterradar/monitored_areas/capture.py',import.meta.url),'utf8');
 const {gapText}=await import('../frontend/modules/monitored-areas/journal-export.js');
 for(const cause of [...source.matchAll(/_gap\([^)]*?"([a-z_]+)"/g)].map(m=>m[1]).concat('restart','unclean_stop','events_lost'))assert.notEqual(gapText(cause),cause,cause);
});
