import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname), 'BASE_URL doit utiliser un serveur local.');
assert(['http:','https:'].includes(base.protocol));
if (!base.pathname.endsWith('/')) base.pathname += '/';
const screenshotDir = process.env.SCREENSHOT_DIR && resolve(process.env.SCREENSHOT_DIR);
if(screenshotDir) await mkdir(screenshotDir,{recursive:true});
const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const browser=await chromium.launch();
const findings=[];
try {
  for(const width of [390,1440]) {
    const context=await browser.newContext({locale:'en-US',viewport:{width,height:1000},reducedMotion:'reduce',serviceWorkers:'block'});
    const writes=[],errors=[],missing=[],blocked=[];
    await context.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+url.href);return route.abort();}
      if(url.origin===base.origin) return route.continue();
      if(req.resourceType()==='image' && /\.png(?:$|\?)/i.test(url.href))return route.fulfill({status:200,contentType:'image/png',body:tile});
      blocked.push(url.hostname+url.pathname);return route.abort('blockedbyclient');
    });
    const page=await context.newPage();page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(new URL(response.url()).origin===base.origin && response.status()>=400) missing.push(response.status()+' '+response.url());});
    const dialog=page.locator('dialog[open]');
    async function audit(state) {
      await page.evaluate(()=>document.fonts.ready);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),'Overflow '+state+' '+width);
      await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const violations=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)})));
      if(violations.length){findings.push({width,state,violations});console.error('AXE',width,state,JSON.stringify(violations));}
      if(screenshotDir)await page.screenshot({path:join(screenshotDir,'english-'+width+'-'+state+'.png'),fullPage:true});
    }
    async function closeDialog() {
      await dialog.locator('.modal-head button').click();
      await dialog.waitFor({state:'hidden'});
    }
    async function settings() {
      await page.locator('.end-tools').getByRole('button',{name:/settings/i}).click();
      await dialog.waitFor();
    }
    async function languageSelect() {
      const selects=dialog.locator('select');
      for(let index=0;index<await selects.count();index++){
        const select=selects.nth(index);
        const options=await select.locator('option').evaluateAll(nodes=>nodes.map(node=>({value:node.value,text:node.textContent})));
        const en=options.find(option=>/^en(?:-|$)/.test(option.value) || /english/i.test(option.text));
        const fr=options.find(option=>/^fr(?:-|$)/.test(option.value) || /français/i.test(option.text));
        if(en&&fr)return {select,en:en.value,fr:fr.value};
      }
      throw Error('Language select with French and English options missing');
    }
    try {
      const response=await page.goto(base.href,{waitUntil:'load'});assert.equal(response.status(),200);
      await page.waitForFunction(()=>/^en(?:-|$)/.test(document.documentElement.lang));
      assert.match(await page.locator('.sheet h1').innerText(),/route|journey|trip/i);
      await audit('home');

      await page.getByRole('button',{name:'Options',exact:true}).focus();
      await page.keyboard.press('Enter');await dialog.waitFor();
      assert.match(await dialog.locator('h2').innerText(),/options|route|journey/i);
      await audit('options');await closeDialog();

      await page.locator('.profile').focus();await page.keyboard.press('Enter');
      await dialog.waitFor();assert.match(await dialog.locator('h2').innerText(),/vehicle/i);
      assert(await dialog.getByLabel(/height/i).count()>0);
      assert(await dialog.getByLabel(/width/i).count()>0);
      assert(await dialog.getByRole('button',{name:/save.*vehicle/i}).count()>0);
      await audit('vehicle');await closeDialog();

      await page.locator('.waypoint button').first().click();await dialog.waitFor();
      assert.match(await dialog.locator('h2').innerText(),/departure|start|origin|from/i);
      assert(await dialog.getByLabel(/address|coordinates|city/i).count()>0);
      await audit('place');await closeDialog();

      await settings();
      const languages=await languageSelect();
      assert.match(await languages.select.locator('option:checked').innerText(),/english/i);
      await audit('settings');
      await languages.select.selectOption(languages.fr);
      await page.waitForFunction(()=>/^fr(?:-|$)/.test(document.documentElement.lang));
      await page.waitForLoadState('load');
      await audit('french');
      if(await dialog.count()) await closeDialog();
      assert.match(await page.locator('.sheet h1').innerText(),/itinéraire/i);
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(()=>/^fr(?:-|$)/.test(document.documentElement.lang));
      assert.match(await page.locator('.sheet h1').innerText(),/itinéraire/i);

      // LignePilote keeps its French interface even in an English browser.
      await page.goto(new URL('tcl/',base).href,{waitUntil:'load'});
      await page.waitForFunction(()=>document.querySelector('.tp-panel h1')?.textContent.trim());
      assert.match(await page.locator('html').getAttribute('lang'),/^fr(?:-|$)/);
      assert.match(await page.locator('.tp-panel h1').innerText(),/ma ligne/i);
      assert.deepEqual(errors,[],'JavaScript errors');
      assert.deepEqual(missing,[],'Missing local files');
      assert.deepEqual(writes,[],'Network writes');
      console.log('PASS English/French interactions '+width+' px; '+blocked.length+' external requests blocked');
    } finally {await context.close();}
  }
  assert.deepEqual(findings,[],'Accessibility findings');
} finally {await browser.close();}
