import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,server:{host:'127.0.0.1',port:0},plugins:[{name:'transit-demo-test-page',configureServer(server){server.middlewares.use('/__transit_demo_test__',async(req,res)=>{res.setHeader('content-type','text/html');res.end(await server.transformIndexHtml('/__transit_demo_test__',`<!doctype html><html lang="fr"><head><title>Essai LignePilote</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:Arial,sans-serif;margin:0;padding:16px}</style></head><body><main id="root"></main><script type="module">import React from 'react';import {createRoot} from 'react-dom/client';import {TransitDemo} from '/src/TransitDemo.jsx';createRoot(document.getElementById('root')).render(React.createElement(TransitDemo,{english:new URLSearchParams(location.search).has('en')}));</script></body></html>`));});}}]});
let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true});const port=server.httpServer.address().port;
 for(const width of [320,390,1100])for(const english of [false,true]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{window.demoSideEffects=[];Storage.prototype.setItem=()=>window.demoSideEffects.push('storage');navigator.geolocation.getCurrentPosition=()=>window.demoSideEffects.push('position');navigator.geolocation.watchPosition=()=>window.demoSideEffects.push('watch');});
  await page.goto(`http://127.0.0.1:${port}/__transit_demo_test__${english?'?en':''}`);
  await page.getByRole('button',{name:english?'Find Interpol':'Repérer Interpol'}).click();
  assert.equal(await page.locator('.td-current strong').innerText(),'Interpol');
  assert.equal(await page.locator('.td-next strong').innerText(),"Musée d'Art Contemporain");
  const select=page.getByLabel(english?'Route variant':'Parcours',{exact:true});
  await select.selectOption({label:'Cuire → Gare Part-Dieu V.Merle'});
  assert.equal(await page.locator('.td-next strong').innerText(),"Parc Tête d'Or Churchill");
  await select.selectOption({label:english?'Vitton - Belges → Cuire · short working':'Vitton - Belges → Cuire · partiel'});
  assert.equal(await page.locator('.td-next strong').innerText(),"Musée d'Art Contemporain");
  const stop=page.getByLabel(english?'Stop to explore':'Arrêt à repérer',{exact:true});
  await stop.focus();await page.keyboard.press('End');await page.keyboard.press('Enter');
  assert.equal(await page.locator('.td-current strong').innerText(),'Cuire');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`overflow ${width}`);
  assert.deepEqual(await page.evaluate(()=>window.demoSideEffects),[]);assert.deepEqual(errors,[]);
  await page.addScriptTag({path:fileURLToPath(new URL('../node_modules/axe-core/axe.min.js',import.meta.url))});
  const violations=await page.evaluate(async()=>(await axe.run(document.querySelector('.td-demo'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id));
  assert.deepEqual(violations,[],`accessibility ${width} ${english}`);
  if(width===390&&!english){await page.getByRole('button',{name:'Repérer Interpol'}).click();await page.screenshot({path:'/tmp/caproute-transit-demo.png',fullPage:true});}
  await page.close();
 }
 console.log('TransitDemo: 6 viewport/language interactions passed; correct real stop sequences, keyboard, zero storage/geolocation calls and axe verified.');
}finally{await browser?.close();await server.close();}
