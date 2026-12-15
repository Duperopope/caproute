import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateOfflineTrip,listOfflineTrips,saveOfflineTrip,deleteOfflineTrip} from '../src/offlineTrips.js';
const sample=JSON.parse(await readFile(new URL('../src/example.json',import.meta.url)));
const fixture=()=>({...structuredClone(sample),calculatedAt:'2026-01-01T10:00:00.000Z'});
const now=Date.parse('2026-01-02T10:00:00.000Z');
test('offline trip keeps the calculation, date and configuration without unrelated data',()=>{
 const input=fixture();input.privateToken='excluded';input.vehicle.other='excluded';
 const result=validateOfflineTrip(input,now);
 assert.deepEqual(Object.keys(result),['places','vehicle','prefs','route','calculatedAt']);
 assert.equal(result.privateToken,undefined);assert.equal(result.vehicle.other,undefined);
 assert.deepEqual(result.route,input.route);assert.deepEqual(result.places,input.places);
 result.route.points[0][0]=0;assert.notEqual(input.route.points[0][0],0);
});
test('missing, future and impossible calendar dates are rejected',()=>{
 for(const value of [undefined,'tomorrow','2026-02-30T12:00:00Z','2026-01-03T10:00:00Z','2026-01-01']){
  const input=fixture();input.calculatedAt=value;assert.throws(()=>validateOfflineTrip(input,now));
 }
 assert.equal(validateOfflineTrip({...fixture(),calculatedAt:'2026-01-01T10:00:00Z'},now).calculatedAt,'2026-01-01T10:00:00.000Z');
});
test('corrupt coordinates, instructions, vehicle and options are rejected',()=>{
 const mutations=[v=>v.places[0].lat=91,v=>v.route.points[0][1]=Infinity,v=>v.route.steps[0].index=-1,v=>v.route.steps[0].index=v.route.points.length,v=>v.route.steps[0].at=NaN,v=>v.route.steps[0].at=1000000,v=>v.places[0].lat=0,v=>v.route.steps[0].instruction='',v=>v.route.seconds=-1,v=>v.route.hasToll='false',v=>v.vehicle.height=0,v=>v.prefs.tolls=1,v=>v.prefs.language='invalid',v=>v.route.points=[],v=>v.route.steps=[]];
 for(const change of mutations){const input=fixture();change(input);assert.throws(()=>validateOfflineTrip(input,now));}
});
test('nonmonotonic instructions and excessive content are rejected',()=>{
 const input=fixture();input.route.steps[1].at=-1;assert.throws(()=>validateOfflineTrip(input,now));
 input.route.steps[1].at=1;input.route.steps[0].instruction='x'.repeat(2001);assert.throws(()=>validateOfflineTrip(input,now));
});
test('missing or blocked IndexedDB gives controlled failures',async()=>{
 await assert.rejects(listOfflineTrips(null),/stockage|storage/i);
 await assert.rejects(saveOfflineTrip(fixture(),null),/stockage|storage/i);
 await assert.rejects(deleteOfflineTrip('test',null),/stockage|storage/i);
 await assert.rejects(listOfflineTrips({open(){throw new Error('restricted')}}),/stockage|storage/i);
});
