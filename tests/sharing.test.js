import test from 'node:test';
import assert from 'node:assert/strict';
import {routeFragment,readFragment} from '../src/sharing.js';
test('Shared stops contain coordinates only, with no identity or profile',()=>{
  const text=routeFragment([{name:'private',lat:45.90001,lon:-0.8},{name:'private',lat:-34.5,lon:123.75}]);
  assert.ok(!text.includes('private'));
  assert.equal(readFragment(text)[1].lat,-34.5);
});
test('Reject invalid links',()=>{
  for(const s of ['#trajet=0,0','#trajet=0,0|95,0','#trajet=0,0|0,181','#trajet=0,0|<b>','#trajet=0,0|%'])assert.equal(readFragment(s),null);
});
