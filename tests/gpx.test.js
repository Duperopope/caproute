import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGPX, downloadGPX } from '../src/gpx.js';
const route = {points:[[45.75,4.85],[45.76,4.86]]};
test('exports GPX 1.1 track in order with provenance and limitations', () => {
  const xml = toGPX(route, [{lat:45.75,lon:4.85,name:'Lyon'}]);
  assert.match(xml,/version="1.1" creator="CapRoute" xmlns="http:\/\/www.topografix.com\/GPX\/1\/1"/);
  assert.match(xml,/<wpt lat="45.75" lon="4.85"><name>Lyon<\/name><\/wpt>/);
  assert(xml.indexOf('<trkpt lat="45.75"') < xml.indexOf('<trkpt lat="45.76"'));
  for(const text of ['Valhalla','OpenStreetMap','ODbL','ne garantit ni le respect du gabarit'])assert(xml.includes(text));
});
test('escapes names and strips XML-invalid characters without dropping accents', () => {
  const xml = toGPX(route,[{lat:0,lon:0,name:'École & <gare> "A" \'B\'\u0000\uD800'}]);
  assert(xml.includes('École &amp; &lt;gare&gt; &quot;A&quot; &apos;B&apos;'));
  assert(!xml.includes('\u0000'));assert(!xml.includes('\uD800'));
});
test('serializes only planned coordinates and waypoint names', () => {
  const xml = toGPX({...route,vehicle:{model:'SECRET_MODEL'},progress:{raw:[80,90]},timestamp:123456,steps:[{instruction:'SECRET_INSTRUCTION'}]},[{lat:0,lon:0,name:'Étape',phone:'SECRET_PHONE'}]);
  for(const secret of ['SECRET_MODEL','SECRET_INSTRUCTION','SECRET_PHONE','123456','lat="80"','<time>'])assert(!xml.includes(secret));
});
test('rejects invalid tracks and waypoints before download', () => {
  for(const invalid of [null,{points:[]},{points:[[0,0],[91,0]]},{points:[[0,0],[0,Infinity]]},{points:[[0,0],null]}])assert.throws(()=>toGPX(invalid),TypeError);
  assert.throws(()=>toGPX(route,[{lat:'0',lon:0}]),TypeError);
  assert.throws(()=>toGPX(route,null),TypeError);
});
test('download uses a local GPX blob and cleans up its temporary link and URL', () => {
  const originalDocument=globalThis.document,originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL,originalTimer=globalThis.setTimeout;
  let blob,clicked=false,removed=false,revoked,appended;
  const link={click(){clicked=true;},remove(){removed=true;}};
  try {
    globalThis.document={createElement:()=>link,body:{appendChild(node){appended=node;}}};
    URL.createObjectURL=value=>{blob=value;return 'blob:local';};
    URL.revokeObjectURL=value=>{revoked=value;};
    globalThis.setTimeout=callback=>{callback();return 1;};
    downloadGPX(route,[]);
    assert.equal(blob.type,'application/gpx+xml;charset=utf-8');
    assert.equal(link.download,'caproute-trajet.gpx');assert.equal(link.href,'blob:local');
    assert.equal(appended,link);assert(clicked);assert(removed);assert.equal(revoked,'blob:local');
  } finally {
    globalThis.document=originalDocument;URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;globalThis.setTimeout=originalTimer;
  }
});
