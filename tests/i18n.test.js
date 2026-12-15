import {uiLanguage} from '../src/i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
test('The driver app stays in French regardless of the road planner language',()=>{
  assert.equal(uiLanguage('/caproute/tcl/','en','en-US'),'fr');
  assert.equal(uiLanguage('/caproute/tcl/index.html',null,'en-US'),'fr');
});
test('Prefer the chosen language over browser language, with English for other locales',()=>{
  assert.equal(uiLanguage('/caproute/','fr','en-US'),'fr');
  assert.equal(uiLanguage('/caproute/','en','fr-FR'),'en');
  assert.equal(uiLanguage('/caproute/',null,'fr-CA'),'fr');
  assert.equal(uiLanguage('/caproute/',null,'de-DE'),'en');
});
