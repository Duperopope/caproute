import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({configFile:false,optimizeDeps:{entries:[],include:['react','react-dom/client']},server:{host:'127.0.0.1',port:0},plugins:[{
  name:'fleet-test-page',
  configureServer(dev) {dev.middlewares.use('/fleet-test', async (req,res)=>{
    const html=await dev.transformIndexHtml('/fleet-test','<html><body><div id="root"></div><script type="module">import React from "react";import {createRoot} from "react-dom/client";import {Fleet} from "/src/Fleet.jsx";createRoot(document.getElementById("root")).render(React.createElement(Fleet));</script></body></html>');
    res.setHeader('Content-Type','text/html');res.end(html);
  });}
}]});
await server.listen();
const base='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
try {
 for(const lang of ['fr','en']){
  const context=await browser.newContext({locale:lang,viewport:{width:390,height:900}});
  await context.addInitScript(lang=>localStorage.setItem('caproute-ui',lang),lang);
  const writes=[];
  await context.route('**/*',route=>{
    if(route.request().method()!=='GET'||!route.request().url().startsWith(base)){writes.push(route.request().url());return route.abort();}
    return route.continue();
  });
  const page=await context.newPage();
  await page.goto(base+'/fleet-test');
  const count=page.locator('[name=driverCount]');
  await count.fill('25');
  await page.locator('[type=checkbox]').nth(0).check();
  await page.locator('[type=checkbox]').nth(2).check();
  await page.locator('[type=submit]').click();
  assert.equal(await page.locator('.fleet-result a').getAttribute('href'),
    'https://duperopope.github.io/SamirMedjaher/contact.html'+(lang==='en'?'?lang=en':'')+'#caproute=25.5');
  for(const invalid of ['0','1000000','1.5','1e2']){
    await count.fill(invalid);await page.locator('[type=submit]').click();
    assert.equal(await page.locator('.fleet-result a').count(),0);
  }
  await count.fill('999999');
  for(const box of await page.locator('[type=checkbox]').all())await box.check();
  await page.locator('[type=submit]').click();
  assert((await page.locator('.fleet-result a').getAttribute('href')).endsWith('#caproute=999999.15'));
  assert.deepEqual(writes,[]);
  await context.close();
  console.log('PASS Fleet '+lang+' count, selection, URL, invalid input and no transmission');
 }
} finally {await browser.close();await server.close();}
