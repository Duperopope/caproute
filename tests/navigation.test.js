import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, prepareRoute, locate, pointAt } from '../src/navigation.js';
const near = (a, b, delta = 1) => assert(Math.abs(a - b) <= delta, `${a} vs ${b}`);
const route = prepareRoute([[0, 0], [0, .001], [0, .002]]);
test('metres, clamp endpoints, input validation', () => {
 near(distance([0, 0], [0, .001]), 111.195, .01);
 assert.deepEqual(pointAt(route, -1), [0, 0]);
 near(pointAt(route, 1000)[1], .002, 1e-9);
 assert.throws(() => prepareRoute([[0, 0], [0, 0]]));
 assert.throws(() => locate(route, [NaN, 0]));
 assert.throws(() => locate(route, [0, 0], null, Infinity));
});
test('progress and genuine reverse movement', () => {
 const a = locate(route, pointAt(route, 100));
 const b = locate(route, pointAt(route, 150), a);
 const c = locate(route, pointAt(route, 80), b);
 near(a.distance, 100); near(b.remaining, route.length - 150);
 assert.equal(c.direction, 'backward'); near(c.distance, 80);
});
test('off route and inaccurate positions never certify arrival', () => {
 assert.equal(locate(route, [.001, .001]).offRoute, true);
 const uncertain = locate(route, [0, .002], null, 100);
 assert(uncertain.poorAccuracy && uncertain.uncertain && !uncertain.atEnd);
 assert(locate(route, [0, .002]).atEnd);
 assert(!locate(route, [.0003, .002]).atEnd);
});
test('crossing reports ambiguity and retains previous branch', () => {
 const crossing = prepareRoute([[-.001, -.001], [.001, .001], [.001, -.001], [-.001, .001]]);
 const first = locate(crossing, [-.0002, -.0002]);
 const junction = locate(crossing, [0, 0], first);
 assert(junction.ambiguous); assert.equal(junction.index, 0);
 const late = locate(crossing, [.0002, -.0002]);
 const lateJunction = locate(crossing, [0, 0], late);
 assert.equal(lateJunction.index, 2);
});
test('loop departure does not look like arrival, duplicate points accepted', () => {
 const loop = prepareRoute([[0,0],[0,0],[0,.001],[.001,.001],[.001,0],[0,0]]);
 const departure = locate(loop,[0,0]);
 assert(departure.ambiguous && !departure.atEnd);
 assert.equal(loop.segments[0].index,1);
});
test('antimeridian uses short longitude difference and does not mutate input', () => {
 const points = [[0,179.999],[0,-179.999]];
 const copy = JSON.stringify(points), r = prepareRoute(points);
 near(r.length,222.39,.02);
 assert.equal(JSON.stringify(points),copy);
 near(locate(r,[0,180]).distance,r.length/2,.01);
 near(Math.abs(pointAt(r,r.length/2)[1]),180,.000001);
});
test('return from an off-route sample can acquire the route again', () => {
 const lost = locate(route, [.001,.001]);
 const recovered = locate(route, [0,.0015], lost);
 assert(!recovered.offRoute); near(recovered.distance, route.length * .75);
});
test('a previous sample from another route does not bias the match', () => {
 const other = prepareRoute([[1,1],[1,1.001]]);
 const previous = locate(other,[1,1]);
 const result = locate(route,[0,.001],previous);
 near(result.distance, route.length / 2);
 assert.equal(result.direction,'unknown');
});
test('Positions on a long route match a linear scan including exact vertices',async()=>{
 const {segmentAt}=await import('../src/navigation.js');
 const r=prepareRoute(Array.from({length:10001},(_,i)=>[45,4+i/100000]));
 for(const d of [0,20,650,r.segments[51].start,r.segments[234].start,5000,r.length,r.length+1]){
  const expected=r.segments.find(s=>s.start+s.length>=d)||r.segments.at(-1);
  assert.equal(segmentAt(r,d),expected);
 }
});
test('indexed GPS matches complete projection across long loops, poles, date line and distant fixes',()=>{
 const paths=[
  Array.from({length:2001},(_,i)=>[45+.02*Math.sin(i/50),4+i/20000]),
  Array.from({length:501},(_,i)=>[.01*Math.sin(i/20),179.99+i/10000>180?179.99+i/10000-360:179.99+i/10000]),
  Array.from({length:101},(_,i)=>[89.99,i*2-100]),
  Array.from({length:201},(_,i)=>[.01*Math.sin(i*Math.PI/50),.01*Math.sin(i*Math.PI/25)]),
  [[0,0],[40,100],...Array.from({length:100},(_,i)=>[40,100+i/1000])],
 ];
 for(const points of paths){
  const indexed=prepareRoute(points), full={...indexed};
  let previous=null,oldPrevious=null;
  for(let i=0;i<70;i++){
   const fraction=i%3===0?1-i/70:i/70;
   const point=pointAt(indexed,indexed.length*fraction);
   if(i%5===0)point[0]=Math.max(-90,Math.min(90,point[0]+.5));
   const accuracy=[0,5,50,100,100000][i%5];
   const actual=locate(indexed,point,previous,accuracy),expected=locate(full,point,oldPrevious,accuracy);
   const {route:a,...result}=actual,{route:b,...reference}=expected;
   assert.deepEqual(result,reference);
   previous=actual;oldPrevious=expected;
  }
 }
});
