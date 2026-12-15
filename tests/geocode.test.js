import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinates, normalizeResults } from '../src/geocode.js';
test('coordinates respect geographic bounds and require explicit separator', () => {
  assert.deepEqual(coordinates('45.75, 4.85'), { name:'45.75000, 4.85000', lat:45.75,lon:4.85 });
  for (const value of ['Paris', '91, 4', '45,181', 'NaN,4', '45 4', '4,5,6']) assert.equal(coordinates(value),null);
});
test('IGN results retain valid numbers, deduplicate and limit results', () => {
  assert.deepEqual(normalizeResults({results:[{x:4,y:45,fulltext:' Lyon '},{x:4,y:45,fulltext:'doublon'},{x:'4',y:45,fulltext:'invalide'},{x:4,y:Infinity,fulltext:'invalide'}]}),[{name:'Lyon',lat:45,lon:4}]);
  assert.deepEqual(normalizeResults({}),[]);
  assert.equal(normalizeResults({results:Array.from({length:10},(_,i)=>({x:i,y:45,fulltext:'Lieu '+i}))}).length,8);
});
test('Photon names and coordinates are normalized without invalid geometries', async () => {
  const { normalizePhoton } = await import('../src/geocode.js');
  assert.deepEqual(normalizePhoton({features:[
    {geometry:{type:'Point',coordinates:[13.4,52.5]},properties:{name:'Berlin',city:'Berlin',country:'Allemagne'}},
    {geometry:{type:'LineString',coordinates:[13,52]},properties:{name:'invalide'}}
  ]}), [{name:'Berlin, Allemagne',lon:13.4,lat:52.5}]);
});
test('world search quota allows six requests including same millisecond, persists, then expires', async () => {
  const { reserveWorldRequest } = await import('../src/geocode.js');
  const data = new Map(), storage = { getItem:key=>data.get(key), setItem:(key,value)=>data.set(key,value) };
  const time = 9000000;
  for (let i=0;i<6;i++) assert.equal(reserveWorldRequest(storage,time),true);
  assert.equal(reserveWorldRequest(storage,time),false);
  assert.equal(reserveWorldRequest(storage,time+3600010),true);
});
test('map links yield explicit coordinates locally', () => {
  for (const value of [
    'https://www.openstreetmap.org/?mlat=45.75&mlon=4.85#map=15/0/0',
    'https://openstreetmap.org/#map=14/45.75/4.85',
    'https://maps.google.com/?q=45.75,4.85',
    'https://www.google.fr/maps/place/45.75,4.85',
    'https://www.google.com/maps/@45.75,4.85,15z',
    'https://maps.apple.com/?ll=45.75,4.85',
    'geo:45.75,4.85;u=30',
  ]) assert.deepEqual(coordinates(value), {name:'45.75000, 4.85000',lat:45.75,lon:4.85}, value);
});
test('unresolved links are recognized and cannot become address searches', async () => {
  const { isLocationLink } = await import('../src/geocode.js');
  for (const value of ['https://maps.app.goo.gl/abc', 'https://google.com/maps?q=My%20private%20address',
    'https://maps.google.com.attacker.test/?q=45,4', 'https://google.com@evil.test/?q=45,4',
    'https://maps.apple.com/?ll=99,4', 'javascript:alert(1)', 'www.google.com/maps/abc']) {
    assert.equal(coordinates(value),null);
    assert.equal(isLocationLink(value),true);
  }
  assert.equal(isLocationLink('10 rue de Paris'),false);
});
test('default region uses local hints and preserves manual choice', async () => {
  const { initialRegion } = await import('../src/geocode.js');
  assert.equal(initialRegion(null,'fr-FR','Europe/Paris'),'fr');
  assert.equal(initialRegion(null,'en-US','Europe/Paris'),'world');
  assert.equal(initialRegion(null,'fr-CA','America/Toronto'),'world');
  assert.equal(initialRegion('world','fr-FR','Europe/Paris'),'world');
  assert.equal(initialRegion('fr','en-US','America/New_York'),'fr');
});
