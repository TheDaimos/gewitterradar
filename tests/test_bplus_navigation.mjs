import test from 'node:test';
import assert from 'node:assert/strict';
import {sidebarPresentation,navigationState} from '../frontend/modules/monitored-areas/bplus-navigation.js';
test('dock depends on feasible width/height, pin intention survives rotation',()=>{
 const preference={pinned:true,open:false};
 assert.equal(sidebarPresentation({...preference,width:2560,height:1440}),'docked');
 assert.equal(sidebarPresentation({...preference,width:768,height:1024}),'closed');
 assert.equal(sidebarPresentation({...preference,width:844,height:390}),'closed');
 assert.equal(sidebarPresentation({...preference,width:390,height:844,open:true}),'overlay');
 assert.equal(sidebarPresentation({...preference,width:1440,height:900}),'docked');
 assert.equal(sidebarPresentation({width:2560,height:1440,open:false}),'closed');
});
test('history returns real previous view and its state, same-view click is not a new level',()=>{
 const nav=navigationState(),context={scroll:124,selection:['stable-id'],filter:'north'};
 assert.equal(nav.current,'overview');assert.equal(nav.canBack,false);
 assert.equal(nav.visit('locations',context),true);assert.equal(nav.visit('locations',{}),false);
 assert.equal(nav.canBack,true);assert.equal(nav.back().context,context);
 assert.equal(nav.current,'overview');assert.equal(nav.back(),null);
});
