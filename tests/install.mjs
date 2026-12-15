import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url);
const base=new URL(process.env.BASE_URL||'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const shots=process.env.SCREENSHOT_DIR&&resolve(process.env.SCREENSHOT_DIR);
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch();
const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
async function isolated(options={}){
 const context=await browser.newContext({locale:'fr-FR',serviceWorkers:'block',reducedMotion:'reduce',...options});
 await context.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  assert(['GET','HEAD'].includes(request.method()),'Aucun envoi réseau');
  if(url.origin===base.origin)return route.continue();
  if(request.resourceType()==='image'&&/\.png(?:\?|$)/.test(url.href))return route.fulfill({contentType:'image/png',body:tile});
  return route.abort();
 });
 return context;
}
try{
 for(const width of [320,1440])for(const app of ['', 'tcl/']){
  const context=await isolated({viewport:{width,height:900}});
  await context.addInitScript(()=>{
   window.testCopied=[];window.testShared=[];window.testPrompts=0;
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{if(window.testCopyFails)throw Error('denied');window.testCopied.push(text);}}});
   Object.defineProperty(navigator,'share',{value:async data=>{if(window.testShareAbort)throw new DOMException('cancelled','AbortError');window.testShared.push(data);}});
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const dialog=page.locator('dialog[open]');
  const url=new URL(app+'#installer',base).href;
  async function audit(state){
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Débordement '+state);
   assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Débordement dialogue '+state);
   await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
   const issues=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
   assert.deepEqual(issues,[],'Axe '+state);
   if(shots)await page.screenshot({path:join(shots,`${app?'lignepilote':'caproute'}-${width}-${state}.png`),fullPage:true});
  }
  async function offer(outcome){
   await page.evaluate(outcome=>{
    const event=new Event('beforeinstallprompt',{cancelable:true});
    event.prompt=async()=>{window.testPrompts++;};event.userChoice=Promise.resolve({outcome});
    window.dispatchEvent(event);
   },outcome);
  }
  try{
   assert.equal((await page.goto(url)).status(),200);
   await dialog.getByRole('heading',{name:'Installer l’application',exact:true}).waitFor();
   assert.equal(await dialog.getByLabel('Lien d’installation',{exact:true}).inputValue(),url);
   assert.equal(await dialog.getByRole('button',{name:'Installer maintenant',exact:true}).count(),0,'Pas de faux bouton natif');
   await audit('instructions');
   const select=dialog.getByLabel('Votre appareil et navigateur');
   for(const [value,text] of [['ios','Safari'],['android','écran d’accueil'],['android-firefox','Firefox'],['desktop','barre d’adresse'],['safari','Dock'],['firefox','Windows']]){
    await select.selectOption(value);assert((await dialog.locator('.install-instructions').innerText()).includes(text));
   }
   await dialog.getByRole('button',{name:'Copier le lien',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>window.testCopied),[url]);
   await dialog.getByRole('button',{name:'Partager',exact:true}).click();
   assert.equal(await page.evaluate(()=>window.testShared[0].url),url);
   await page.evaluate(()=>{window.testShareAbort=true;});
   await dialog.getByRole('button',{name:'Partager',exact:true}).click();
   assert.equal(await dialog.getByRole('status').innerText(),'Lien d’installation copié.','Annulation de partage sans fausse erreur');
   await page.evaluate(()=>{window.testCopyFails=true;});
   await dialog.getByRole('button',{name:'Copier le lien',exact:true}).click();
   await dialog.getByRole('status').filter({hasText:'Copie automatique indisponible'}).waitFor();
   await dialog.getByLabel('Lien d’installation',{exact:true}).focus();
   assert.equal(await dialog.getByLabel('Lien d’installation',{exact:true}).evaluate(el=>el.selectionEnd-el.selectionStart),url.length);
   await offer('dismissed');
   await dialog.getByRole('button',{name:'Installer maintenant',exact:true}).click();
   await dialog.getByRole('status').filter({hasText:'Installation annulée'}).waitFor();
   assert.equal(await page.locator('.install-state').count(),0);
   await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=async()=>{throw Error('not available');};window.dispatchEvent(event);});
   await dialog.getByRole('button',{name:'Installer maintenant',exact:true}).click();
   await dialog.getByRole('status').filter({hasText:'Installation non disponible ici'}).waitFor();
   await offer('accepted');
   await dialog.getByRole('button',{name:'Installer maintenant',exact:true}).focus();await page.keyboard.press('Enter');
   await dialog.getByRole('status').filter({hasText:'Demande acceptée'}).waitFor();
   assert.equal(await page.locator('.install-state').count(),0,'Acceptation distincte de l’installation terminée');
   await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
   await dialog.locator('.install-state').waitFor();assert.equal(await select.count(),0);
   await audit('installed');
   assert.equal(await page.evaluate(()=>window.testPrompts),2);
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.equal(new URL(page.url()).hash,'');
   await page.locator('.end-tools').getByRole('button',{name:'Réglages',exact:true}).click();
   await dialog.getByRole('button',{name:'Installation et partage',exact:true}).click();
   await dialog.locator('.install-state').waitFor();
   await page.keyboard.press('Escape');
   await page.locator('.install-entry').focus();await page.keyboard.press('Enter');await dialog.waitFor();
   await page.keyboard.press('Escape');
   assert(await page.locator('.install-entry').evaluate(el=>el===document.activeElement),'Focus rendu');
   const metadata=await page.locator('script[type="application/ld+json"]').textContent();
   const data=JSON.parse(metadata);assert.equal(data['@type'],'WebApplication');assert.equal(data.softwareVersion,'1.4.0');assert(!data.aggregateRating);
   const manifest=await page.evaluate(async()=>await (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
   assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,base.pathname+app);assert.equal(manifest.shortcuts[0].url,base.pathname+app+'#installer');
   assert.deepEqual(errors,[]);
   console.log(`PASS installation ${app||'CapRoute'} ${width}px: partage, copie/refus, prompt simulé, mode installé, clavier, axe, SEO`);
  }finally{await context.close();}
 }
 // Platform hints are deterministic, but these UA checks are not native OS installation tests.
 const agents=[
  ['ios','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'],
  ['android','Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'],
  ['android-firefox','Mozilla/5.0 (Android 15; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0'],
  ['safari','Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'],
  ['firefox','Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:143.0) Gecko/20100101 Firefox/143.0']
 ];
 for(const [expected,userAgent]of agents){
  const context=await isolated({userAgent});const page=await context.newPage();
  await page.goto(new URL('#installer',base).href);
  await page.getByLabel('Votre appareil et navigateur').waitFor();
  assert.equal(await page.getByLabel('Votre appareil et navigateur').inputValue(),expected);await context.close();
 }
 const context=await isolated();await context.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
 const page=await context.newPage();await page.goto(new URL('#installer',base).href);await page.locator('.install-state').waitFor();
 assert.equal(await page.getByLabel('Votre appareil et navigateur').count(),0);await context.close();
 const english=await isolated({locale:'en-US',viewport:{width:320,height:900}});
 const englishPage=await english.newPage();await englishPage.goto(new URL('#installer',base).href);
 await englishPage.getByRole('heading',{name:'Install the app',exact:true}).waitFor();
 assert.equal(await englishPage.getByLabel('Installation link',{exact:true}).inputValue(),new URL('#installer',base).href);await english.close();
 console.log('PASS détection iOS, Android Chromium/Firefox, Safari Mac, Firefox PC et lancement installé simulé');
}finally{await browser.close();}
