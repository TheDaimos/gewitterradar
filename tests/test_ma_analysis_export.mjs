import assert from 'node:assert/strict';
import test from 'node:test';
import {buildAnalysisCsv,buildAnalysisPdf,periodLabel,durationText} from '../frontend/modules/monitored-areas/analysis-export.js';

const moment=1798797600000000;
const location={name:'=1+1; "x"',record_radius_m:50000,recorded_since:moment,
 totals:{reports:3,counted:2,repeats:1,double:0,multiple:0,min_distance_m:1200},
 periods:Array.from({length:90},()=>({key:'2026-W53',counted:1,repeats:0,double:0,multiple:0,sessions:0,min_distance_m:null,coverage:'gap'})),
 hours:Array(24).fill(0),distances:[{up_to_m:1000,count:0},{up_to_m:null,count:2}],
 sessions:{total:1,duration_us:5400e6,longest_us:5400e6,recent:[{started_at:moment,last_event_at:moment+5400e6,status:'closed',event_count:4,min_distance_m:900,gap_seen:1}]},
 gaps:{count:1,total_us:60e6,by_cause:{restart:1}},hotspots:[{lat:1,lon:2,hits:3,days:2}]};
const data={locations:[location],zone:'Europe/Berlin'};

test('analysis CSV: all tables, no formula execution, completeness caveat',()=>{
 const csv=buildAnalysisCsv(data);
 assert.equal(csv.charCodeAt(0),0xfeff);assert.match(csv,/nicht nachweisbar/);assert.match(csv,/"'=1\+1; ""x""";Zeiträume;KW 53\/2026;1;/);
 assert.match(csv,/über 1 km;2/);assert.match(csv,/1 h 30 min;4;0,9 km;mit Datenlücke/);
});
test('analysis PDF: consistent cross reference and page breaks',()=>{
 const text=Buffer.from(buildAnalysisPdf(data)).toString('latin1');
 assert.ok(text.startsWith('%PDF-1.4'));assert.ok(text.match(/\/Type \/Page /g).length>=2);
 const start=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(start,start+4),'xref');
 [...text.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].forEach((m,i)=>assert.ok(text.startsWith(`${i+1} 0 obj`,Number(m[1]))));
});
test('labels',()=>{assert.equal(periodLabel('2027-01-01'),'01.01.2027');assert.equal(periodLabel('2027-01'),'01/2027');assert.equal(durationText(0),'0 min');});
