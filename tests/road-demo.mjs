import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,server:{host:'127.0.0.1',port:0},plugins:[{name:'demo-test-page',configureServer(server){server.middlewares.use('/__road_demo_test__',async(req,res)=>{res.setHeader('content-type','text/html');res.end(await server.transformIndexHtml('/__road_demo_test__',`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--ink:#152b45;--blue:#174e94;--muted:#52647a;--soft:#eef3f8;--paper:#fff;--line:#d5dfeb}*{box-sizing:border-box}body{font-family:Arial,sans-serif;margin:0;padding:16px}</style><div id="root"></div><script type="module">import React from 'react';import {createRoot} from 'react-dom/client';import {RoadDemo} from '/src/RoadDemo.jsx';createRoot(document.getElementById('root')).render(React.createElement(RoadDemo,{english:new URLSearchParams(location.search).has('en')}));</script>`));});}}]});
let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true});const port=server.httpServer.address().port;
 for(const width of [320,390,1100])for(const english of [false,true]){
  const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/__road_demo_test__${english?'?en':''}`);
  await page.getByRole('button',{name:english?/Locate the turn/:/Repérer le virage/}).click();
  await page.getByRole('slider').focus();await page.keyboard.press('ArrowLeft');
  await page.getByText(english?'You have read a manoeuvre and compared a cost.':'Vous avez lu une manœuvre et comparé un coût.').waitFor();
  assert.match(await page.locator('.road-demo-result strong').innerText(),/8[.,]79/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`overflow ${width}`);
  assert.deepEqual(errors,[]);
  if(width===390&&!english)await page.screenshot({path:'/tmp/caproute-road-demo.png',fullPage:true});
  await page.close();
 }
 console.log('RoadDemo: 6 viewport/language interactions passed, keyboard slider and real cost 8.79 EUR verified.');
}finally{await browser?.close();await server.close();}
