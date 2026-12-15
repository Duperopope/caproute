import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { calculateRoute, vehicleError } from '../src/routing.js';
import { prepareRoute } from '../src/navigation.js';
const originalFetch=globalThis.fetch, originalStorage=globalThis.localStorage, originalNow=Date.now;
let now=100000000, saved, requests;
const v={type:'truck',height:4,width:2.55,length:16.5,weight:40,axle:11.5,axles:5,speed:90,hazmat:false};
const prefs={tolls:true,highways:true,ferries:false,shorter:false,alternatives:false};
const places=[{lat:0,lon:0},{lat:0,lon:.001}];
function encode(points){let lat=0,lon=0,s='';const number=n=>{let v=n<0?-n*2-1:n*2,o='';while(v>=32){o+=String.fromCharCode((v%32|32)+63);v=Math.floor(v/32);}return o+String.fromCharCode(v+63);};for(const p of points){const a=Math.round(p[0]*1e6),b=Math.round(p[1]*1e6);s+=number(a-lat)+number(b-lon);lat=a;lon=b;}return s;}
function leg(points){return {shape:encode(points),maneuvers:[{instruction:'Continuer',type:1,begin_shape_index:0,length:.1,time:10},{instruction:'Arrivée',type:4,begin_shape_index:points.length-1,length:0,time:0}]};}
function reply(legs=[leg([[0,0],[0,.001]])]){return {trip:{status:0,units:'kilometers',summary:{length:.111,time:10},legs}};}
beforeEach(()=>{saved=new Map();requests=[];now+=4000000;Date.now=()=>now;globalThis.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};globalThis.fetch=async(url,options)=>{requests.push({url,...options});return {ok:true,json:async()=>reply()};};});
after(()=>{globalThis.fetch=originalFetch;globalThis.localStorage=originalStorage;Date.now=originalNow;});
test('validates vehicle without rounding or defaulting',()=>{assert.equal(vehicleError(v),'');for(const patch of [{height:10.1},{speed:253},{axles:2.5},{weight:0},{height:'4'},{axle:41},{type:'auto'},{hazmat:undefined},{type:'bus',hazmat:true}])assert(vehicleError({...v,...patch}));});
test('sends explicit truck dimensions and parses exact geometry distance',async()=>{const routes=await calculateRoute(places,v,prefs);assert.equal(requests.length,1);const body=JSON.parse(requests[0].body);assert.equal(body.costing,'truck');assert.equal(body.costing_options.truck.axle_load,11.5);assert.equal(body.costing_options.truck.ignore_restrictions,false);assert.equal(body.locations[0].search_filter.exclude_restricted,true);assert.equal(requests[0].headers['X-Client-Id'],'duperopope.github.io/caproute');assert.equal(routes[0].steps[1].at,prepareRoute(routes[0].points).length);assert.equal(routes[0].steps[1].index,1);assert(![...saved.values()].join('').includes('lat'));});
test('bus limitations and coach conservative profile are explicit',async()=>{const bus=await calculateRoute(places,{...v,type:'bus'},prefs);let body=JSON.parse(requests[0].body);assert.equal(body.costing,'bus');assert(!('axle_load' in body.costing_options.bus));assert(bus[0].warnings.some(w=>w.includes('essieux')));now+=3000;const coach=await calculateRoute(places,{...v,type:'coach'},prefs);body=JSON.parse(requests[1].body);assert.equal(body.costing,'truck');assert(coach[0].warnings.some(w=>w.includes('conservateur')));});
test('intermediate breaks retain global indices',async()=>{globalThis.fetch=async()=>({ok:true,json:async()=>reply([leg([[0,0],[0,.001]]),leg([[0,.001],[0,.002]])])});const routes=await calculateRoute([...places,{lat:0,lon:.002}],v,{...prefs,alternatives:true});assert.equal(routes[0].points.length,3);assert.equal(routes[0].steps[2].index,1);assert.equal(routes[0].steps.at(-1).index,2);assert.equal(routes[0].steps.at(-1).at,prepareRoute(routes[0].points).length);assert(routes[0].warnings.length);});
test('rejects all engine warnings rather than concealing clamped parameters',async()=>{globalThis.fetch=async()=>({ok:true,json:async()=>({...reply(),warnings:[{description:'clamped height'}]})});await assert.rejects(calculateRoute(places,v,prefs),/paramètres/);});
test('rejects malformed, displaced and restriction-ignoring routes',async()=>{for(const modify of [r=>r.trip.summary.has_restrictions=true,r=>r.trip.legs[0].shape='?',r=>r.trip.legs[0].maneuvers[0].begin_shape_index=99,r=>r.trip.legs[0]=leg([[1,1],[1,1.001]])]){const data=reply();modify(data);globalThis.fetch=async()=>({ok:true,json:async()=>data});await assert.rejects(calculateRoute(places,v,prefs));now+=3000;}});
test('3 second and hourly quotas include failed requests',async()=>{await calculateRoute(places,v,prefs);await assert.rejects(calculateRoute(places,v,prefs),/trois secondes/);assert.equal(requests.length,1);for(let i=1;i<20;i++){now+=3000;await calculateRoute(places,v,prefs);}now+=3000;await assert.rejects(calculateRoute(places,v,prefs),/vingt/);assert.equal(requests.length,20);now+=3600000;await calculateRoute(places,v,prefs);});
test('storage denial, invalid input and cancellation make no request',async()=>{await assert.rejects(calculateRoute([],v,prefs));const c=new AbortController();c.abort();await assert.rejects(calculateRoute(places,v,prefs,c.signal),{name:'AbortError'});globalThis.localStorage={getItem(){throw Error();}};await assert.rejects(calculateRoute(places,v,prefs),/stockage/);assert.equal(requests.length,0);});
test('network and HTTP failures do not trigger alternative services',async()=>{globalThis.fetch=async()=>{requests.push(1);throw Error('offline');};await assert.rejects(calculateRoute(places,v,prefs),/inaccessible/);assert.equal(requests.length,1);now+=3000;globalThis.fetch=async()=>({ok:false,status:429});await assert.rejects(calculateRoute(places,v,prefs),/saturé/);});

test('car, van and camper use auto with explicit limits and no truck options',async()=>{
  for(const type of ['car','van','camper']){
    const routes=await calculateRoute(places,{...v,type},prefs);
    const body=JSON.parse(requests.at(-1).body),options=body.costing_options.auto;
    assert.equal(body.costing,'auto');
    for(const key of ['height','width','length','weight'])assert.equal(options[key],v[key]);
    for(const key of ['axle_load','axle_count','hazmat','hgv_no_access_penalty'])assert(!(key in options));
    assert.equal(options.ignore_restrictions,false);
    assert(routes[0].warnings.some(w=>w.includes('essieux')));
    if(type==='van')assert(routes[0].warnings.some(w=>w.includes('marchandises')));
    if(type==='camper')assert(routes[0].warnings.some(w=>w.includes('camping-cars')));
    now+=3000;
  }
});
test('motorcycle never implies dimensional restrictions and discloses beta profile',async()=>{
  const routes=await calculateRoute(places,{...v,type:'motorcycle'},prefs);
  const body=JSON.parse(requests[0].body),options=body.costing_options.motorcycle;
  assert.equal(body.costing,'motorcycle');
  for(const key of ['height','width','length','weight','axle_load','axle_count','hazmat'])assert(!(key in options));
  assert.equal(options.top_speed,v.speed);
  assert.equal(options.ignore_restrictions,false);
  assert(routes[0].warnings.some(w=>w.includes('expérimental')&&w.includes('ne sont pas pris en charge')));
});
test('hazmat is rejected before fetching for every non-truck vehicle',async()=>{
  for(const type of ['car','van','camper','motorcycle','bus','articulated','coach']){
    assert(vehicleError({...v,type,hazmat:true}));
    await assert.rejects(calculateRoute(places,{...v,type,hazmat:true},prefs),/matières dangereuses/);
  }
  assert.equal(vehicleError({...v,type:'rigid',hazmat:true}),'');
  assert.equal(vehicleError({...v,hazmat:true}),'');
  assert.equal(requests.length,0);
});
test('all six documented languages are sent exactly and French is the default',async()=>{
  await calculateRoute(places,v,prefs);
  assert.equal(JSON.parse(requests.at(-1).body).language,'fr-FR');
  for(const language of ['fr-FR','en-US','es-ES','de-DE','it-IT','pt-PT']){
    now+=3000;
    await calculateRoute(places,v,{...prefs,language});
    assert.equal(JSON.parse(requests.at(-1).body).language,language);
  }
  for(const language of ['fr',null,'',42,'xx-XX'])await assert.rejects(calculateRoute(places,v,{...prefs,language}),/langue/);
  assert.equal(requests.length,7);
});
