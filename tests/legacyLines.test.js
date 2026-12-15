import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {legacyLines} from '../src/legacyLines.js';
const data=JSON.parse(await readFile(new URL('../public/data/tcl.json',import.meta.url),'utf8'));
test('every historical alias points to a line in the current local TCL extract',()=>{
 const codes=new Set(data.lines.map(line=>line.code));
 assert(Object.keys(legacyLines).length>0);
 for(const [code,aliases] of Object.entries(legacyLines)){
  assert(codes.has(code),`Unknown current code: ${code}`);
  assert(Array.isArray(aliases)&&aliases.length>0);
  assert.equal(new Set(aliases).size,aliases.length);
  for(const old of aliases){assert.match(old,/^[A-Z0-9]+$/);assert.notEqual(old,code);}
 }
});
test('C3 retains both documented successors without falsely mapping C11 to a trambus',()=>{
 assert(legacyLines.TB11.includes('C3'));
 assert.deepEqual(legacyLines.C27,['C3','C11']);
 assert(!legacyLines.TB11.includes('C11'));
 assert(!legacyLines.TB12);
});
test('historical network collisions and Junior Direct splits remain multiple results',()=>{
 assert(legacyLines['102'].includes('2'));
 assert(legacyLines['152'].includes('2'));
 assert(legacyLines.JD781.includes('JD2'));
 for(const code of ['JD900','JD902','JD903'])assert(legacyLines[code].includes('JD3'));
 for(const code of ['JD983','JD984','JD985','JD986','JD987'])assert(legacyLines[code].includes('JD25'));
});
test('explicit two-stage Cars du Rhône renumbering reaches the current code',()=>{
 assert.deepEqual(legacyLines.C204,['204','118']);
 assert.deepEqual(legacyLines.C203,['203','142']);
 assert.deepEqual(legacyLines.C202,['2EX']);
 assert.deepEqual(legacyLines['231'],['117']);
});
