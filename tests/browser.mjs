import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, realpath, stat, mkdir } from 'node:fs/promises';
import { resolve, dirname, extname, sep, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const prefix = '/caproute';
const screenshots = process.env.SCREENSHOT_DIR && resolve(process.env.SCREENSHOT_DIR);
if (screenshots) await mkdir(screenshots, {recursive:true});
let server, browser;
let base;
if (process.env.TEST_URL) {
  const url = new URL(process.env.TEST_URL);
  assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname), 'TEST_URL doit utiliser un serveur local.');
  assert(['http:','https:'].includes(url.protocol));
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  base = url.href;
} else {
  const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), '../dist'));
  const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
  server = createServer(async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff');
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405).end();return;}
    try {
      const url = new URL(req.url,'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (!pathname.startsWith(prefix+'/')) {res.writeHead(404).end();return;}
      let file = resolve(root,'.'+pathname.slice(prefix.length));
      if(file !== root && !file.startsWith(root+sep)){res.writeHead(403).end();return;}
      if((await stat(file)).isDirectory()) file=join(file,'index.html');
      file=await realpath(file);
      if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
      const body=await readFile(file);
      res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream','Content-Length':body.length});
      res.end(req.method==='HEAD'?undefined:body);
    } catch {res.writeHead(404).end('Fichier introuvable');}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  base='http://127.0.0.1:'+server.address().port+prefix+'/';
}
const origin = new URL(base).origin;
// Transparent PNG fixture. No map tiles are requested from an external service.
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');

const findings = [];
async function audit(page,label) {
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const violations=await page.evaluate(async ()=>(await window.axe.run(document,{
    runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
  })).violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)})));
  if (violations.length) { findings.push({label,violations}); console.error('AXE',label,JSON.stringify(violations)); }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),'Débordement '+label);
}
async function capture(page,name) {
  if(screenshots) await page.screenshot({path:join(screenshots,name+'.png'),fullPage:true});
}
try {
  browser=await chromium.launch();
  for(const width of [390,1440]) for(const app of ['','tcl/']) {
    const context=await browser.newContext({viewport:{width,height:1000},locale:'fr-FR',reducedMotion:'reduce',serviceWorkers:'block'});
    const blocked=[],writes=[],errors=[],missing=[];
    await context.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+url.href);return route.abort();}
      if(url.origin===origin) return route.continue();
      if(req.resourceType()==='image' && /\.png(?:$|\?)/i.test(url.href)) {
        return route.fulfill({status:200,contentType:'image/png',body:tile});
      }
      blocked.push(url.hostname+url.pathname);
      return route.abort('blockedbyclient');
    });
    const page=await context.newPage();page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(new URL(response.url()).origin===origin && response.status()>=400) missing.push(response.status()+' '+response.url());});
    const label=(app?'tcl':'route')+'-'+width;
    try {
      const response=await page.goto(new URL(app,base).href,{waitUntil:'load'});
      assert.equal(response.status(),200);
      await page.evaluate(()=>document.fonts.ready);
      assert.match(await page.locator('html').getAttribute('lang'),/^fr(?:-|$)/);
      await audit(page,label+' accueil');
      await capture(page,label+'-accueil');

      const profile = page.getByRole('button',{name:/^Modifier le véhicule/});
      await profile.focus();
      await page.keyboard.press('Enter');
      await page.getByLabel('Nom de votre véhicule',{exact:true}).waitFor();
      assert(await page.getByLabel('Hauteur',{exact:false}).count() > 0);
      await audit(page,label+' profil');
      await capture(page,label+'-profil');
      // Inspection only. No submit action, position permission or live guidance.
      await page.getByRole('button',{name:'Fermer',exact:true}).click();
      await page.getByRole('button',{name:'Aperçu',exact:true}).click();
      const quit = page.getByRole('button',{name:'Quitter',exact:true});
      await quit.waitFor();
      await audit(page,label+' aperçu');
      await capture(page,label+'-apercu');
      await quit.focus(); await page.keyboard.press('Enter');
      const traffic = page.getByRole('button',{name:app ? /^Perturbations(?: et travaux)?$/ : 'Info trafic',exact:!app}).first();
      await traffic.click();
      await page.getByRole('button',{name:'Fermer',exact:true}).waitFor();
      await audit(page,label+' trafic');
      await capture(page,label+'-trafic');
      await page.getByRole('button',{name:'Fermer',exact:true}).focus();
      await page.keyboard.press('Enter');
      await profile.waitFor();

      assert.deepEqual(errors,[],'Erreurs JavaScript '+label);
      assert.deepEqual(missing,[],'Fichiers locaux '+label);
      assert.deepEqual(writes,[],'Écritures réseau interdites '+label);
      console.log('Parcours terminé '+label+'; '+blocked.length+' requêtes externes bloquées');
    } finally {await context.close();}
  }
  assert.deepEqual(findings, [], 'Anomalies accessibilité');
} finally {
  await browser?.close();
  if(server) await new Promise(resolveClose=>server.close(resolveClose));
}
