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
import {trafficMap} from '../src/sharing.js';
test('The external traffic map only uses a rounded centre and no driving directions',()=>{
  const url=new URL(trafficMap([-33.865143,151.209900]));
  assert.equal(url.searchParams.get('center'),'-33.87,151.21');
  assert.equal(url.searchParams.get('layer'),'traffic');
  assert.equal(url.searchParams.get('map_action'),'map');
  assert.equal(url.searchParams.has('destination'),false);
  assert.equal(trafficMap([NaN,24]),null);
});
