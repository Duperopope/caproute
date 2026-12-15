import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url);
const base=new URL(process.env.BASE_URL||'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const shots=process.env.SCREENSHOT_DIR&&resolve(process.env.SCREENSHOT_DIR);
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch();
try{
 for(const width of [320,390,1440])for(const app of ['', 'tcl/']){
  const context=await browser.newContext({locale:'fr-FR',viewport:{width,height:900},serviceWorkers:'block'});
  const remote=[],writes=[],errors=[];
  await context.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url());
   if(!['GET','HEAD'].includes(request.method())){writes.push(request.url());return route.abort();}
   if(url.origin===base.origin)return route.continue();
   remote.push(url.href);return route.abort();
  });
  await context.addInitScript(()=>{
   localStorage.setItem('test-demo-preserved','local');sessionStorage.setItem('test-demo-preserved','session');
   window.demoCalls=[];window.demoCopied=[];window.demoShared=[];
   for(const name of ['setItem','removeItem','clear']){
    const original=Storage.prototype[name];Storage.prototype[name]=function(...args){window.demoCalls.push('storage:'+name);return original.apply(this,args);};
   }
   for(const name of ['getCurrentPosition','watchPosition'])Object.defineProperty(navigator.geolocation,name,{value:()=>{window.demoCalls.push('geolocation:'+name);throw Error('No location in demo');}});
   const original=indexedDB.open.bind(indexedDB);indexedDB.open=(...args)=>{window.demoCalls.push('indexedDB');return original(...args);};
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{if(window.copyRefused)throw Error('denied');window.demoCopied.push(text);}}});
   Object.defineProperty(navigator,'share',{value:async data=>{window.demoShared.push(data);}});
  });
  const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
  const url=new URL(app+'#demo',base).href;
  await page.goto(url);await page.locator('.guided-demo').waitFor();
  assert.equal(await page.locator('.app').count(),0,'Le GPS ne doit pas être monté sur une arrivée directe');
  for(const english of [false,true]){
   if(english)await page.getByRole('button',{name:'English',exact:true}).click();
   assert.equal(await page.locator('.guided-demo').getAttribute('lang'),english?'en':'fr');
   if(!app){
    await page.getByRole('button',{name:english?/Locate the turn|Turn located/:/Repérer le virage|Virage repéré/}).click();
    await page.getByRole('slider').focus();await page.keyboard.press('ArrowLeft');
    await page.locator('.road-demo-done').waitFor();
   }else{
    const select=page.locator('.td-demo select').first();
    if(await select.count()){const options=await select.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));await select.selectOption(options.at(-1));}
    await page.locator('.td-locate').click();
    assert.match(await page.locator('.td-current').innerText(),/Interpol/);
    assert.match(await page.locator('.td-next').innerText(),/Musée d’Art|Musée d'Art/);
   }
   await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
   const issues=await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
   assert.deepEqual(issues,[]);assert(await page.locator('.guided-demo').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await page.locator('.guided-demo').evaluate(el=>el.scrollTo(0,0));
   if(shots)await page.screenshot({path:join(shots,`${app?'tcl':'road'}-${width}-${english?'en':'fr'}.png`),fullPage:true});
  }
  await page.getByRole('button',{name:'Copy trial link',exact:true}).click();
  await page.getByRole('button',{name:'Share',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>window.demoCopied),[url]);
  assert.equal(await page.evaluate(()=>window.demoShared[0].url),url);
  await page.evaluate(()=>{window.copyRefused=true;});
  await page.getByRole('button',{name:'Copy trial link',exact:true}).click();
  const input=page.getByLabel('Trial link',{exact:true});assert.equal(await input.evaluate(el=>el.selectionEnd-el.selectionStart),url.length);
  assert.deepEqual(await page.evaluate(()=>window.demoCalls),[],'Aucune permission ou écriture de stockage pendant l’essai');
  assert.deepEqual(remote,[],'Aucune requête externe pendant l’essai direct');assert.deepEqual(writes,[]);
  assert.equal(await page.evaluate(()=>localStorage.getItem('test-demo-preserved')),'local');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('test-demo-preserved')),'session');
  await page.getByRole('button',{name:app?'Choose my line':'Plan my route',exact:true}).click();
  await page.locator('.app').waitFor();assert.equal(new URL(page.url()).hash,'');
  await page.locator('.demo-entry').click();await page.locator('.guided-demo').waitFor();
  await page.keyboard.press('Escape');await page.locator('.guided-demo').waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.querySelector('.demo-entry')===document.activeElement);
  assert(await page.locator('.demo-entry').evaluate(el=>el===document.activeElement));
  await page.locator('.end-tools').getByRole('button',{name:'Réglages',exact:true}).click();
  await page.getByRole('dialog').getByRole('link',{name:'Essai guidé',exact:true}).click();
  await page.locator('.guided-demo').waitFor();assert.equal(await page.locator('dialog[open]').count(),0);
  await page.keyboard.press('Escape');
  await page.goto(new URL(app+'#installer',base).href);await page.getByRole('dialog',{name:'Installer l’application',exact:true}).waitFor();
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS '+(app||'CapRoute')+' '+width+'px FR/EN, interactions, axe, aucune permission/écriture/réseau externe en essai direct, partage, sortie et installation');
 }
}finally{await browser.close()}
