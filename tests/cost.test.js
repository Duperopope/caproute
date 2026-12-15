import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateCost,decimal,recurringCostSettings} from '../src/cost.js';
const route={km:250,seconds:10800};
const settings={energy:'fuel',currency:'EUR',consumption:'30',price:'1,75',tolls:'25',fees:'10',returnTrip:false};
test('one-way budget and breakdown',()=>{
 const r=calculateCost(route,settings);
 assert.equal(r.quantity,75);assert.equal(r.energyCost,131.25);assert.equal(r.total,166.25);assert.equal(r.perKm,.665);assert.equal(r.seconds,10800);
});
test('return doubles distance and energy, never entered whole-journey fees',()=>{
 const r=calculateCost(route,{...settings,returnTrip:true});
 assert.equal(r.km,500);assert.equal(r.seconds,21600);assert.equal(r.total,297.5);assert.equal(r.tolls,25);
});
test('electric budgets, missing optional fees and zero entered price',()=>{
 const r=calculateCost({km:100,seconds:3600},{...settings,energy:'electric',consumption:'18.5',price:'0.3',tolls:'',fees:''});
 assert(Math.abs(r.total-5.55)<1e-12);
 assert.equal(calculateCost(route,{...settings,price:'0'}).energyCost,0);
 assert.equal(calculateCost(route,{...settings,price:''}),null);
});
test('invalid inputs never yield a partial total',()=>{
 for(const bad of ['-2','1e3','1,2.3','Infinity','NaN','text']){assert.equal(decimal(bad),null);assert.equal(calculateCost(route,{...settings,consumption:bad}),null);}
 for(const bad of [{km:0,seconds:0},{km:NaN,seconds:0},{km:4,seconds:-1}])assert.equal(calculateCost(bad,settings),null);
 assert.equal(calculateCost(route,{...settings,currency:'INVALID'}),null);
 assert.equal(calculateCost(route,{...settings,price:'9'.repeat(310)}),null);
});
test('persistence whitelist excludes route, return, fees and vehicle information',()=>{
 assert.deepEqual(recurringCostSettings({...settings,route,vehicle:'private'}),{energy:'fuel',currency:'EUR',consumption:'30',price:'1,75'});
 assert.equal(recurringCostSettings({...settings,price:''}),null);
});
