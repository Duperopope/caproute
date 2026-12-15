import test from 'node:test';
import assert from 'node:assert/strict';
import {displayValue,siValue,unitLabel} from '../src/units.js';
test('exact standard unit definitions',()=>{
 assert.equal(siValue('1','height','imperial'),.3048);
 assert.equal(siValue('1','weight','imperial'),.00045359237);
 assert.equal(siValue('60','speed','imperial'),96);
 assert.equal(unitLabel('weight','imperial','t'),'lb');
});
test('dimensions and loaded mass are not rounded',()=>{
 for(const key of ['height','width','length','weight','axle']) for(const value of [2.55,4,16.5,40,11.5]) {
  const display=displayValue(value,key,'imperial');
  assert(Math.abs(siValue(String(display),key,'imperial')-value)<1e-12);
 }
 assert.equal(siValue('','height','imperial'),'');
 assert(Number.isNaN(siValue('invalid','height','imperial')));
 assert.equal(siValue('5','axles','imperial'),5);
 assert.equal(siValue('90','speed','metric'),90);
});
