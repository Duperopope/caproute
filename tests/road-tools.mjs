import {mkdtemp,cp,symlink,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=await mkdtemp(join(tmpdir(),'caproute-road-tools-'));
let server,browser;
try {
 for(const name of ['src','index.html','tcl'])await cp(join(root,name),join(temp,name),{recursive:true});
 for(const name of ['node_modules','public'])await symlink(join(root,name),join(temp,name));
 server=await createServer({configFile:false,root:temp,base:'/caproute/',plugins:[react()],cacheDir:join(temp,'.vite'),server:{host:'127.0.0.1',port:0}});
 await server.listen();const base=server.resolvedUrls.local[0],origin=new URL(base).origin;
 browser=await chromium.launch();
 const sample=JSON.parse(await readFile(join(root,'src/example.json')));
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:1000},locale:'fr-FR',serviceWorkers:'block'});
  let calculations=0;const errors=[];
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin)return route.continue();
   if(url.hostname.includes('valhalla')){calculations++;return route.fulfill({status:503,contentType:'application/json',body:'{}'});}
   return route.abort('blockedbyclient');
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.getByRole('button',{name:'Budget',exact:true}).click();
  await page.getByRole('dialog',{name:'Budget du trajet'}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.keyboard.press('Escape');
  const points=await page.locator('.waypoint strong').allTextContents();
  await page.getByRole('button',{name:'Calculer ce trajet',exact:true}).click();
  await page.getByRole('alert').waitFor();assert.equal(calculations,1);
  assert.equal(await page.locator('.summary').count(),1);
  assert.deepEqual(await page.locator('.waypoint strong').allTextContents(),points);
  await page.evaluate(async sample=>{
   const {saveOfflineTrip}=await import('/caproute/src/offlineTrips.js');
   await saveOfflineTrip({...sample,calculatedAt:'2026-01-01T10:00:00Z'});
  },sample);
  await page.getByRole('button',{name:'Mes trajets',exact:true}).click();
  await page.getByRole('button',{name:'Relire le calcul',exact:true}).click();
  assert.match(await page.locator('.calculation-date').innerText(),/2026/);
  assert.match(await page.locator('.summary .notice').first().innerText(),/Conditions non actualisées/);
  await page.getByRole('button',{name:'Démarrer',exact:true}).click();
  assert.match(await page.getByRole('dialog').innerText(),/Conditions non actualisées/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>Date.now()-Math.max(...JSON.parse(localStorage.getItem('caproute-routing-requests-v1')||'[]'))>=3000);
  await page.getByRole('button',{name:'Recalculer',exact:true}).click();
  await page.getByRole('alert').waitFor();assert.equal(calculations,2);
  assert.equal(await page.locator('.summary').count(),1);
  assert.match(await page.locator('.calculation-date').innerText(),/2026/);
  assert.deepEqual(await page.locator('.waypoint strong').allTextContents(),points);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.screenshot({path:join(tmpdir(),'caproute-road-tools-'+width+'.png'),fullPage:true});
  console.log('PASS '+width+' budget, calcul échoué conservé, sauvegarde relue, date et avertissement avant départ');
  await context.close();
 }
}finally{await browser?.close();await server?.close();await rm(temp,{recursive:true,force:true});}
