import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('traffic panel preserves closure uncertainty, capacity meaning and optional stop action',async()=>{
 const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,server:{middlewareMode:true},appType:'custom',optimizeDeps:{noDiscovery:true}});
 try{
  const {TrafficPanel}=await server.ssrLoadModule('/src/TrafficPanel.jsx');
  const traffic={all:[{id:'europe:1',category:'europe',lat:48,lon:8,title:'A5',detail:'Sperrung',displayType:'CLOSURE_ENTRY_EXIT',phase:'unknown'},{id:'rest:1',category:'parking',title:'Aire',detail:'10 places PL déclarées',lat:48,lon:3,inventory:true}],near:[],hasRoute:false,refresh(){},europe:{status:'stale',updatedAt:'2026-01-01T00:00:00Z'},rest:{sourceUpdatedAt:'2025-03-01'}};
  const render=extra=>renderToStaticMarkup(React.createElement(TrafficPanel,{traffic,onFocus(){},...extra}));
  const html=render({onAddStop(){}});
  assert.match(html,/Bretelle ou échangeur/);
  assert.match(html,/Période à vérifier/);
  assert.match(html,/Capacité totale, jamais un nombre de places libres/);
  assert.match(html,/plus de deux heures/);
  assert.equal((html.match(/Ajouter en étape/g)||[]).length,1);
  assert.doesNotMatch(render({}),/Ajouter en étape/);
 }finally{await server.close();}
});


test('traffic panel offers English closure, parking and freshness guidance',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=> 'en'}});
 const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,server:{middlewareMode:true},appType:'custom',optimizeDeps:{noDiscovery:true}});
 try{
  const {TrafficPanel}=await server.ssrLoadModule('/src/TrafficPanel.jsx');
  const traffic={all:[{id:'p',category:'parking',title:'Aire',lat:48,lon:3,inventory:true},{id:'e',category:'europe',title:'A5',lat:48,lon:8,phase:'unknown',displayType:'CLOSURE_ENTRY_EXIT'}],near:[],hasRoute:false,refresh(){},europe:{status:'stale'},rest:{sourceUpdatedAt:'2025-03-01'}};
  const html=renderToStaticMarkup(React.createElement(TrafficPanel,{traffic,onFocus(){},onAddStop(){}}));
  assert.match(html,/Add as a stop/);assert.match(html,/Ramp or interchange affected/);assert.match(html,/over two hours ago/);assert.match(html,/Total capacity, never the number of available spaces/);
 }finally{await server.close();if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;}
});
