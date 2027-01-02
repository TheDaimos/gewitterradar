import test from 'node:test';
import assert from 'node:assert/strict';
import {activationAppearance,deliveryMetrics} from '../frontend/modules/monitored-areas/bplus-statistics.js';
test('capture readiness requires actual running storage and coverage; config alone is not green',()=>{
 const ready={capture_requested:true,capture_running:true,sources_loaded:1,locations_monitored:2,locations_covered:2};
 assert.equal(activationAppearance('capture',{}).kind,'unknown');assert.equal(activationAppearance('capture',{...ready,capture_requested:false}).kind,'off');
 assert.equal(activationAppearance('capture',{...ready,capture_running:false}).kind,'bad');
 assert.equal(activationAppearance('capture',{...ready,storage_failing:true}).kind,'bad');
 assert.equal(activationAppearance('capture',{...ready,locations_covered:1}).kind,'warn');
 assert.equal(activationAppearance('capture',ready).kind,'good');
 assert.equal(activationAppearance('push',{push_requested:true,push_running:true}).de,'Versand bereit');
});
test('missing statistics remain unknown, zero is a confirmed zero, accepted is HA acceptance only',()=>{
 const metrics=deliveryMetrics({strikes:{qualified:0,accepted:3,held_back:-1,failed:NaN}});
 assert.equal(metrics.find(r=>r.key==='qualified').value,0);assert.equal(metrics.find(r=>r.key==='accepted').de,'Von HA angenommen');
 for(const key of ['held_back','failed','pending','unknown','not_sent_other'])assert.equal(metrics.find(r=>r.key===key).value,null);
 assert.equal(metrics.length,7);
});
