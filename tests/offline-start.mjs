import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=new URL(process.env.BASE_URL||'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
// Use a new browser and block external providers at DNS level. Request
// interception would bypass parts of the real service-worker cache path.
const browser=await chromium.launch({args:['--disable-webgl','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
try {
  for(const scope of ['tcl/','']){
    const context=await browser.newContext({locale:'fr-FR'});
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    const home=new URL(scope,base);
    await page.goto(home.href);
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),new URL('sw.js',home).href);
    await page.reload();
    await page.locator('.profile').waitFor();
    await page.waitForFunction(async path=>!!(await caches.match(path)),new URL(scope?'data/tcl.json':'data/gabarits.json',base).href);
    const session=await context.newCDPSession(page);
    await session.send('Network.clearBrowserCache');
    await session.detach();
    await context.setOffline(true);
    await page.reload();
    await page.getByText('Hors ligne',{exact:true}).waitFor();
    await page.locator('.profile').waitFor();
    assert(await page.locator('.sheet').evaluate(el=>getComputedStyle(el).display==='flex'));
    await page.getByRole('button',{name:'Réglages'}).click();
    await page.locator('.author-credit').waitFor();
    if(scope){
      await page.getByRole('button',{name:'Véhicules du parc TCL'}).click();
      await page.locator('.tc-choices').waitFor();
      assert.equal(await page.locator('.tc-choices button').count(),16);
    }
    await context.close();
    console.log('PASS démarrage hors ligne',home.pathname);
  }
}finally{await browser.close();}
