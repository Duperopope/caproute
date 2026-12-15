import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {prepareRoute,locate,pointAt,segmentAt} from '../src/navigation.js';
// Isolated browser/React hook harness: no network, GPS hardware or screen lock.
async function harness(){
 let cells=[],cursor=0,pending=[],fix,error,clock=100000,timer=0,voices=[],requests=0;
 const timers=new Map(),events=new Map(),speechEvents=new Map(),locks=[];
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
 const cell=()=>cursor++;
 const context=vm.createContext({locate,pointAt,segmentAt,t:(fr)=>fr,english:false,Date:{now:()=>clock},Math,Set,Number,
  useRef:value=>{const i=cell();return cells[i]??=( {current:value});},
  useState:value=>{const i=cell();if(!(i in cells))cells[i]=typeof value==='function'?value():value;return [cells[i],v=>{cells[i]=v;}];},
  useCallback:(f,deps)=>{const i=cell();if(!same(cells[i]?.deps,deps))cells[i]={f,deps};return cells[i].f;},
  useEffect:(f,deps)=>{const i=cell();if(!same(cells[i]?.deps,deps)){pending.push(()=>{cells[i]?.cleanup?.();cells[i]={deps,cleanup:f()};});}},
  setInterval:f=>{timers.set(++timer,f);return timer;},clearInterval:id=>timers.delete(id),
  document:{visibilityState:'visible',addEventListener:(n,f)=>events.set(n,f),removeEventListener:n=>events.delete(n)},
  navigator:{geolocation:{watchPosition:(f,e)=>{fix=f;error=e;return 1;},clearWatch(){}},wakeLock:{request:async()=>{requests++;const lock={released:false,release:async()=>{lock.released=true;lock.onrelease?.();},addEventListener:(n,f)=>lock.onrelease=f};locks.push(lock);return lock;}}},
  speechSynthesis:{getVoices:()=>voices,cancel(){},speak(){},addEventListener:(n,f)=>speechEvents.set(n,f),removeEventListener:n=>speechEvents.delete(n)},SpeechSynthesisUtterance:function(){}
 });
 let source=await readFile(new URL('../src/useGuidance.js',import.meta.url),'utf8');
 source=source.replace(/^import .*;\n/gm,'').replace('export function useGuidance','function useGuidance');
 vm.runInContext(source+'\nglobalThis.hook=useGuidance;',context);
 const route=prepareRoute([[0,0],[0,.01]]), props={route,steps:[{at:100,instruction:'Suite'}]};
 const render=()=>{cursor=0;const hook=context.hook(props);const effects=pending;pending=[];effects.forEach(f=>f());return hook;};
 render();
 return {render,context,events,locks,get requests(){return requests;},setVoices(v){voices=v;speechEvents.get('voiceschanged')?.();},fix(accuracy=5,longitude=0){fix({timestamp:clock,coords:{latitude:0,longitude,accuracy,speed:1}});},fail(){error({code:2});},tick(){clock+=16000;timers.forEach(f=>f());}};
}
test('visible guidance pauses on uncertainty and signal loss, then recovers',async()=>{
 const h=await harness();h.render().start('gps');assert.equal(h.render().next,null);
 h.fix();assert(h.render().next);h.fix(100);assert.equal(h.render().next,null);
 h.fix();assert(h.render().next);h.tick();assert.equal(h.render().signalLost,true);assert.equal(h.render().next,null);
 h.fix();assert.equal(h.render().signalLost,false);assert(h.render().next);
 h.fail();assert.equal(h.render().next,null);h.render().stop();
});
test('voice availability reflects installed local voices and reacts to voiceschanged',async()=>{
 const h=await harness();assert.equal(h.render().voiceAvailable,false);
 h.setVoices([{localService:false,lang:'fr-FR'}]);assert.equal(h.render().voiceAvailable,false);
 h.setVoices([{localService:true,lang:'en-US'}]);assert.equal(h.render().voiceAvailable,false);
 h.setVoices([{localService:true,lang:'fr-FR'}]);assert.equal(h.render().voiceAvailable,true);
});
test('screen lock is reacquired when GPS returns to foreground, never after stop',async()=>{
 const h=await harness();h.render().start('gps');await new Promise(r=>setImmediate(r));assert.equal(h.requests,1);
 await h.locks[0].release();h.events.get('visibilitychange')();await new Promise(r=>setImmediate(r));assert.equal(h.requests,2);
 h.render().stop();h.events.get('visibilitychange')();await new Promise(r=>setImmediate(r));assert.equal(h.requests,2);
});

test('backwards motion suspends instructions until forward movement is confirmed',async()=>{
 const h=await harness();h.render().start('gps');h.fix(4,.0008);
 assert(h.render().next);
 for(let i=1;i<=9;i++)h.fix(4,.0008-i*.00003);
 assert(h.render().progress.wrongWay);assert.equal(h.render().next,null);assert.match(h.render().message,/contresens/);
 h.fix(4,.0005);h.fix(4,.0006);assert(h.render().progress.wrongWay);
 h.fix(4,.0008);assert(!h.render().progress.wrongWay);assert(h.render().next);h.render().stop();
});
