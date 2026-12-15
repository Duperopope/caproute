import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tclModels,findTclModel,createTclProfile,missingChecks,tclProfileError} from '../src/tclFleet.js';
import {vehicleError} from '../src/routing.js';

test('Each documented variant has unique sources and keeps unknown mass and axle load unset',()=>{
  assert.equal(new Set(tclModels.map(x=>x.id)).size,tclModels.length);
  for(const model of tclModels){
    for(const url of [model.network,model.source])assert.equal(new URL(url).protocol,'https:');
    const vehicle=createTclProfile(model);
    assert.equal(tclProfileError(vehicle),'');
    assert.equal(vehicle.weight,null);
    assert.equal(vehicle.axle,null);
    assert(vehicleError(vehicle),'A transit reference cannot be routed as a road vehicle');
    assert(!missingChecks(vehicle).includes('largeur'));
    assert.equal(findTclModel(vehicle.modelId),model);
  }
});
test('Different generations and rooftop equipment retain full precision',()=>{
  for(const size of [12,18]){
    assert.equal(findTclModel('urbanway-'+size+'-cng3').height,3.3);
    assert.equal(findTclModel('urbanway-'+size+'-cng4').height,3.327);
    assert.notEqual(findTclModel('urbanway-'+size+'-diesel').length,findTclModel('urbanway-'+size+'-cng4').length);
  }
  assert.equal(findTclModel('hess-19dc').height,null);
  assert.equal(findTclModel('citelis-18').length,null);
  assert.equal(findTclModel('crossway-le').height,null);
});
test('Optional limits stay unknown, invalid values never become profile data',()=>{
  const trolley=createTclProfile(findTclModel('hess-19dc'));
  assert.deepEqual(missingChecks(trolley),['hauteur','masse totale','charge par essieu']);
  for(const patch of [{type:'car'},{height:-1},{width:0},{length:NaN},{weight:8,axle:9},{modelId:'other'},{fleetNumber:'1'.repeat(17)}]){
    assert(tclProfileError({...trolley,...patch}));
  }
  const amended={...trolley,height:3.58,weight:25,axle:10,fleetNumber:'TEST'};
  assert.equal(tclProfileError(amended),'');
  assert.deepEqual(missingChecks(amended),[]);
  assert.equal(findTclModel('hess-19dc').height,null);
});
