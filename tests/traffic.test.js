import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTraffic,loadTraffic} from '../src/traffic.js';
const at = new Date('2026-12-15T13:00:00Z');
const feature = (properties={},geometry={type:'Polygon',coordinates:[[[4.8,45.7],[4.9,45.8],[4.8,45.7]]]}) => ({id:'test',geometry,properties:{debutchantier:'2026-12-14',finchantier:'2026-12-16',validite:'A vérifier',nomchantier:'Travaux',...properties}});
const parse=features=>parseTraffic({type:'FeatureCollection',features},at);
test('travaux en cours et futurs conservés, terminés retirés',()=>{
const r=parse([feature(),feature({finchantier:'2026-12-14'}),feature({debutchantier:'2026-12-16',finchantier:'2026-12-20'}),feature({finchantier:'2026-12-15'})]);
assert.equal(r.events.length,3);assert.equal(r.events[1].phase,'planned');assert.equal(r.events[0].verification,'A vérifier');assert.equal(r.sourceUpdatedAt,null);assert.equal(r.congestionAvailable,false);
assert(Math.abs(r.events[0].lat-45.75)<.00001);assert(Math.abs(r.events[0].lon-4.85)<.00001);
});
test('géométrie absente ignorée et texte nettoyé',()=>{
assert.equal(parse([feature({},null)]).events.length,0);assert.equal(parse([feature({nomchantier:'<b>Travaux</b>'})]).events[0].title,'Travaux');
assert.throws(()=>parseTraffic({features:[]},at));
});
test('jour calendaire français respecté à minuit',()=>{
const r=parseTraffic({type:'FeatureCollection',features:[feature({finchantier:'2026-12-15'})]},new Date('2026-12-15T23:05:00Z'));assert.equal(r.events.length,0);
});
test('échec réseau explicite, sans faux trafic libre',async()=>{
const old=globalThis.fetch;try {globalThis.fetch=async()=>({ok:false,status:401});const r=await loadTraffic();assert.equal(r.status,'unavailable');assert.equal(r.updatedAt,null);assert.match(r.message,/absence/);}finally{globalThis.fetch=old;}
});
