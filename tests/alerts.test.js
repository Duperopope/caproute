import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAlerts, lineUrl, TRAFFIC_URL } from '../src/alerts.js';
test('no authenticated source is never represented as normal traffic', async () => {
 const result = await loadAlerts(); assert.equal(result.status, 'unavailable'); assert.equal(result.updatedAt, null); assert.equal(result.reason, 'authentication-required');
});
test('only observed line links are constructed', () => {
 assert.equal(lineUrl(' C2 '), 'https://www.tcl.fr/se-deplacer/infos-trafic-accessibilite/trafic/line%3ASYTNEX%3AC2');
 assert.equal(lineUrl('not-a-line'), TRAFFIC_URL); assert.equal(lineUrl('<script>'), TRAFFIC_URL);
});
test('old successful gateway results stay visibly stale', async () => {
 const result = await loadAlerts(undefined, { endpoint:'/api/alerts', fetchImpl:async()=>({ok:true,json:async()=>({updatedAt:'2020-01-01T10:00:00Z',alerts:[{id:'test',title:'Test fixture',lines:['C2']}]})}) });
 assert.equal(result.status,'stale'); assert.equal(result.alerts.length,1);
});
test('invalid and unauthorized gateway responses are unavailable', async () => {
 for (const response of [{ok:false,status:401},{ok:true,json:async()=>({alerts:[]})}]) {
  assert.equal((await loadAlerts(undefined,{endpoint:'/api/alerts',fetchImpl:async()=>response})).status,'unavailable');
 }
});
test('aborted requests propagate cancellation', async () => {
 const controller = new AbortController(); controller.abort(); await assert.rejects(loadAlerts(controller.signal),{name:'AbortError'});
});
