import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {serviceView} from '../src/serviceShape.js';
const stop=(lat,lon,id='s')=>({id,name:id,lat,lon});
function view(points,stops){return serviceView({id:'test',from:'A',to:'B',points,stops,departures:[['07:45',1]]});}
test('straight GTFS route exposes metric positions and preserves source metadata',()=>{
 const result=view([[0,0],[0,.001],[0,.002]],[stop(0,0,'a'),stop(.00001,.001,'b'),stop(0,.002,'c')]);
 assert(result.continuous&&result.orientation.verified&&result.announcementOrderUsable);
 assert.equal(result.stops[0].position,0);assert(result.stops[1].position>110&&result.stops[1].position<112);
 assert(result.stops[1].distanceFromTrace>1);assert.deepEqual(result.departures,[['07:45',1]]);
});
test('global alignment resolves a loop with matching first and last stops',()=>{
 const points=[[0,0],[0,.002],[.002,.002],[.002,0],[0,0]];
 const result=view(points,points.map((p,i)=>stop(...p,String(i))));
 assert(result.continuous);assert.equal(result.stops[0].position,0);
 assert(result.stops.at(-1).position>880);
});
test('global sequence distinguishes the two visits to a crossing',()=>{
 const points=[[-.002,-.002],[.002,.002],[.002,-.002],[-.002,.002]];
 const result=view(points,[stop(-.002,-.002),stop(0,0),stop(.002,.002),stop(.002,-.002),stop(0,0),stop(-.002,.002)]);
 assert(result.continuous);assert(result.stops[4].position-result.stops[1].position>1000);
});
test('closely spaced stops preserve GTFS order on nearby parallel sections',()=>{
 const points=[[0,0],[0,.003],[.0001,.003],[.0001,0]];
 const result=view(points,[stop(0,0),stop(0,.001),stop(0,.00101),stop(0,.003),stop(.0001,.003),stop(.0001,.001),stop(.0001,0)]);
 assert(result.continuous);
 for(let i=1;i<result.stops.length;i++)assert(result.stops[i].position>=result.stops[i-1].position);
});
test('indistinguishable repeated loops are rejected without inventing geometry',()=>{
 const points=[[0,0],[0,.002],[.002,.002],[.002,0],[0,0],[0,.002],[.002,.002],[.002,0],[0,0]];
 const result=view(points,[stop(0,0),stop(0,.002),stop(.002,.002)]);
 assert.equal(result.continuous,false);assert.match(result.guidanceIssue,/ambiguïté/);
 assert.deepEqual(result.points,[]);assert.deepEqual(result.segments,[points]);assert(result.stops.every(s=>s.position===null));
});
test('invalid, distant, reversed and missing data remain consultation only',()=>{
 const points=[[0,0],[0,.002]];
 for(const [shape,stops] of [[[],[stop(0,0)]],[points,[stop(0,0),stop(1,1)]],[points,[stop(0,.002),stop(0,0)]],[points,[stop(NaN,0),stop(0,.002)]],[points,[]]]){
  const result=view(shape,stops);assert.equal(result.continuous,false);assert.equal(result.announcementOrderUsable,false);assert.deepEqual(result.points,[]);assert(result.stops.every(s=>s.position===null));assert(result.guidanceIssue);
 }
});
test('date-line geometry uses the short crossing',()=>{
 const result=view([[0,179.998],[0,-179.998]],[stop(0,179.998),stop(0,180),stop(0,-179.998)]);
 assert(result.continuous);assert(result.stops.at(-1).position<450);
});
test('available generated TCL service files satisfy the guidance contract',async t=>{
 const folder=new URL('../public/data/services/',import.meta.url);
 let files;try{files=(await readdir(folder)).filter(f=>/^(C1|C3|C27|TB11)\.json$/.test(f));}catch{t.skip('Generated service files are not available yet.');return;}
 if(!files.length){t.skip('Target service files are not available yet.');return;}
 let checked=0;
 for(const file of files){
  const data=JSON.parse(await readFile(new URL(file,folder),'utf8'));
  const patterns=Array.isArray(data)?data:data.patterns||[];
  for(const pattern of patterns){
   const result=serviceView(pattern);checked++;
   if(result.continuous){assert(result.orientation.verified);assert(result.stops.every(s=>Number.isFinite(s.position)&&s.distanceFromTrace<=70));for(let i=1;i<result.stops.length;i++)assert(result.stops[i].position>=result.stops[i-1].position-.001);}
   else {assert(result.guidanceIssue);assert.deepEqual(result.points,[]);assert(result.stops.every(s=>s.position===null));}
  }
 }
 assert(checked>0,'Expected generated GTFS patterns');
});
test('GTFS shape distance references disambiguate repeated geometry',()=>{
 const points=[[0,0],[0,.002],[.002,.002],[.002,0],[0,0],[0,.002],[.002,.002],[.002,0],[0,0]];
 const stops=[{...stop(0,0),shapeIndex:4},{...stop(0,.001),shapeIndex:4.5},{...stop(.002,.002),shapeIndex:6}];
 const result=view(points,stops);
 assert(result.continuous);assert.equal(result.orientation.source,'GTFS shape_dist_traveled');
 assert(result.stops[0].position>880);assert(result.stops[1].position>990);
 assert(result.stops.every(s=>s.distanceFromTrace<.001));
});
test('invalid, unordered and distant supplied references fail closed',()=>{
 const points=[[0,0],[0,.002],[0,.004]];
 for(const indices of [[0,3],[0,-1],[0,NaN],[1,0],[0,'1'],[0,.1]]){
  const result=view(points,[{...stop(0,0),shapeIndex:indices[0]},{...stop(0,.004),shapeIndex:indices[1]}]);
  assert.equal(result.continuous,false);assert(result.guidanceIssue);assert(result.stops.every(s=>s.position===null));
 }
});
test('partial source references constrain the fallback on a repeated route',()=>{
 const points=[[0,0],[0,.002],[.002,.002],[.002,0],[0,0],[0,.002],[.002,.002],[.002,0],[0,0]];
 const result=view(points,[{...stop(0,0),shapeIndex:4},{...stop(0,.001)},{...stop(.002,.002),shapeIndex:6}]);
 assert(result.continuous);assert(result.stops[1].position>990);
});
test('source references handle final vertex, duplicate points and date line',()=>{
 const points=[[0,179.998],[0,179.998],[0,-179.998]];
 const result=view(points,[{...stop(0,179.998),shapeIndex:0},{...stop(0,180),shapeIndex:1.5},{...stop(0,-179.998),shapeIndex:2}]);
 assert(result.continuous);assert(result.stops[1].position>220&&result.stops[1].position<225);assert(result.stops[2].position<450);
});
