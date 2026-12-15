import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeNational,loadNational} from '../src/national.js';
const now=Date.parse('2026-12-15T13:00:00Z');
const data={schemaVersion:1,updatedAt:'2026-12-15T12:24:00Z',events:[{lat:45.7,lon:4.8,end:'2026-12-15T15:00:00Z'},{lat:45,lon:4,end:'2026-12-15T12:00:00Z'}]};
test('expiration des événements et âge du bulletin',()=>{assert.equal(normalizeNational(data,now).events.length,1);assert.equal(normalizeNational(data,now).status,'available');assert.equal(normalizeNational(data,now+3*3600000).status,'stale');assert.equal(normalizeNational(data,now-3600000).status,'stale');});
test('format incorrect rejeté et coordonnées invalides exclues',()=>{assert.throws(()=>normalizeNational({events:[]}));assert.equal(normalizeNational({...data,events:[{lat:100,lon:4}]},now).events.length,0);});
test('indisponibilité explicite',async()=>{const old=globalThis.fetch;try{globalThis.fetch=async()=>({ok:false,status:404});assert.equal((await loadNational()).status,'unavailable');}finally{globalThis.fetch=old;}});
