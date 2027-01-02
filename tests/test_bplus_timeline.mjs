import test from 'node:test';
import assert from 'node:assert/strict';
import {timelinePeriods,timelineSegments,chartSelection,timelineTick} from '../frontend/modules/monitored-areas/bplus-timeline.js';
const day=864e8,start=Date.UTC(2027,0,1)*1000;
const period=(n,coverage='no_gap_recorded',counted=3)=>({key:String(n),start:start+n*day,end:start+(n+1)*day,coverage,counted});
test('real periods sort without inventing missing counts or changing input',()=>{
 const input=[period(2),period(0,'gap',0),period(1,'partial',0),{start:0,end:0,counted:0}];
 const rows=timelinePeriods(input);assert.deepEqual(rows.map(p=>p.key),['0','1','2']);assert.equal(input[0].key,'2');assert.equal(rows[0].coverage,'gap');
 assert.equal(chartSelection(rows,start+day/2).coverage,'gap');assert.equal(chartSelection(rows,start+3*day),null);
});
test('line never bridges a gap, partial interval or missing period',()=>{
 const rows=[period(0),period(1),period(2,'gap',0),period(3),period(5),period(6,'partial'),period(7)];
 assert.deepEqual(timelineSegments(rows).map(s=>s.map(p=>p.key)),[['0','1'],['3'],['5'],['7']]);
 assert.equal(chartSelection(rows,start+4.5*day),null,'missing interval is not zero');
 assert.equal(chartSelection([period(0,'no_gap_recorded',0)],start+1).counted,0,'recorded zero retains its quality distinction');
});
test('adaptive ticks use real time zone, hours/week/year, including ISO year boundary',()=>{
 assert.equal(timelineTick(start,day,'UTC','de-DE'),'00:00');
 assert.equal(timelineTick(start,day,'Europe/Berlin','de-DE'),'01:00');
 assert.equal(timelineTick(Date.UTC(2027,0,4)*1000,50*day,'UTC','de-DE'),'KW 1');
 assert.equal(timelineTick(start,1000*day,'UTC','en-GB'),'2027');
});
