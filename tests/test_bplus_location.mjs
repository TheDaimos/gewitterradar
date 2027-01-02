import test from 'node:test';
import assert from 'node:assert/strict';
import {compactMonitoring,locationDisplayName,decimalCoordinate,coordinatePair} from '../frontend/modules/monitored-areas/bplus-location.js';
test('compact status keeps configuration separate from observed readiness',()=>{
 const ready={monitoring:'on',coverage:'covered',source_state:'available',capture_state:'ready',session_state:'none',period_strikes:0};
 assert.equal(compactMonitoring().kind,'unknown');assert.equal(compactMonitoring({monitoring:'off'}).kind,'off');
 assert.equal(compactMonitoring({monitoring:'paused'}).kind,'paused');assert.equal(compactMonitoring({monitoring:'on'}).kind,'unknown');
 assert.equal(compactMonitoring(ready).kind,'good');assert.equal(compactMonitoring({...ready,coverage:'unknown'}).kind,'unknown');
 assert.equal(compactMonitoring({...ready,coverage:'not_covered'}).kind,'warn');
 assert.equal(compactMonitoring({...ready,capture_state:'limited'}).kind,'warn');
 assert.equal(compactMonitoring({...ready,source_state:'disrupted'}).kind,'bad');
 assert.equal(compactMonitoring({...ready,capture_state:'failed'}).de,'Speicherfehler');
 assert.equal(compactMonitoring({...ready,capture_state:'interrupted'}).kind,'warn');
 assert.equal(compactMonitoring({...ready,session_state:'uncertain'}).kind,'warn');
 assert.equal(compactMonitoring({...ready,session_state:'active'}).de,'Gewitter aktiv');
 assert.equal(compactMonitoring(ready,{archived:true}).kind,'off');
});
test('clipboard decimal pair retains actual numeric precision without rounding, grouping, degrees or exponent',()=>{
 assert.equal(coordinatePair({latitude:53.91820123456789,longitude:9.88310123456789}),'53.91820123456789, 9.88310123456789');
 assert.equal(coordinatePair({latitude:0,longitude:-180}),'0, -180');
 assert.equal(decimalCoordinate(1e-8),'0.00000001');assert.equal(decimalCoordinate(-1.23e-8),'-0.0000000123');
 assert.equal(decimalCoordinate(-0),'-0');assert.throws(()=>decimalCoordinate(Infinity));
});
test('duplicate names use real region or stable ordinal, no technical ids',()=>{
 const records=[{uid:'b',name:'Beispiel'},{uid:'a',name:'Beispiel'}, {uid:'c',name:'Anders'}];
 assert.equal(locationDisplayName(records[0],records),'Beispiel · 2');
 assert.equal(locationDisplayName(records[1],[...records].reverse()),'Beispiel · 1');
 assert.equal(locationDisplayName(records[2],records),'Anders');
 records[0].region='Nord';assert.equal(locationDisplayName(records[0],records),'Beispiel · Nord');
 assert.equal(locationDisplayName({uid:'d'},[{uid:'d'}]),'Standort');
});
