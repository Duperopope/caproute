import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const base=new URL(process.env.BASE_URL||'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
const browser=await chromium.launch();
const get=async name=>JSON.parse(await readFile('dist/data/'+name+'.json'));
const index=await get('services/index'),bulletin=await get('tcl-alerts');
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width,height:width===320?660:900},serviceWorkers:'block'});
  const errors=[],writes=[];
  await context.route('**/*',r=>{
    const req=r.request();
    if(req.method()!=='GET')writes.push(req.method());
    if(new URL(req.url()).origin!==base.origin)return r.abort();
    return r.continue();
  });
  const page=await context.newPage();page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  const btn=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
  const pick=async (query,code)=>{
    await btn('Lignes').click();await page.locator('.lp-search input').fill(query);
    const row=page.locator('.lp-row').filter({has:page.locator('.lp-badge',{hasText:new RegExp('^'+code+'$')})});
    await row.locator('.lp-choice').click();
    assert.equal(await page.locator('.tp-badge').textContent(),code);
  };
  await page.clock.setFixedTime(new Date(index.days[0]+'T10:00:00+01:00'));
  await page.goto(new URL('tcl/',base).href);
  await page.locator('.tp-service').click();
  await page.locator('.service-list').waitFor();
  await page.waitForFunction(()=>document.querySelector('.service-list')?.scrollTop>0);
  await page.getByLabel('Heure de départ').selectOption('06');
  await page.getByLabel('Minutes de départ').selectOption('20');
  await page.waitForFunction(()=>{const list=document.querySelector('.service-list');return Math.abs(list.scrollTop-list.querySelector('.nearest').offsetTop)<2;});
  const limited=page.locator('.service-list button').filter({hasText:'Vitton'});
  if(await limited.count())await limited.first().click();else await page.locator('.service-list button').first().click();
  await page.locator('.tp-summary button').click();
  assert.match(await page.locator('.tp-stop-note').innerText(),/course théorique/);
  await btn('Fermer').click();
  await btn('Aperçu').click();await btn('Pause').click();
  await page.locator('input[type=range]').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('.guide-label').innerText(),/Prochain arrêt/);
  await page.locator('input[type=range]').focus();await page.keyboard.press('End');
  await btn('Quitter').click();
  await page.locator('.tp-service').click();await btn('Revenir aux tracés du réseau').click();
  await pick('bus 66','66');
  await page.locator('.tp-notice').waitFor();
  assert.equal(await btn('Démarrer').count(),0);
  await pick('Malataverne','JD501');
  assert.match(await page.locator('.tp-notice').innerText(),/ne correspond pas/);
  assert.equal(await btn('Démarrer').count(),0);
  assert.equal(await page.locator('.endpoint').count(),0);
  await page.locator('.tp-service').click();await page.locator('.service-list button').first().click();
  assert.match(await page.locator('.tp-endpoints').innerText(),/Malataverne/);
  await btn('Démarrer').waitFor();
  await pick('JD 661','JD661');
  await page.locator('.tp-service').click();await page.locator('.service-list button').first().click();
  const service=await get('services/JD661');
  assert.match(await page.locator('.tp-summary button').innerText(),new RegExp(service.patterns[0].stops.length+' arrêts'));
  await pick('C3','C27');
  await pick('JD 767','JD767');
  if(await page.locator('.tp-part select').count()){
    await page.locator('.tp-part select').selectOption({index:1});
    await btn('Inverser le tracé').click();assert.equal(await btn('Inverser le tracé').getAttribute('aria-pressed'),'true');
  }
  await pick('C2','C2');
  await page.clock.setFixedTime(new Date(bulletin.observedAt));
  await page.reload();await page.locator('.tp-line').waitFor();
  await btn('Perturbations').click();
  if(bulletin.lines.some(l=>l.code==='C2'))assert.match(await page.locator('.tp-bulletin').innerText(),/TCL.fr/);
  await page.locator('.tp-all summary').click();assert.equal(await page.locator('.tp-all a').count(),bulletin.lines.length);
  await btn('Fermer').click();
  await page.goto(base.href);await btn('Budget').click();await btn('Fermer').click();
  await btn('Info trafic').click();
  const nearby=page.locator('.traffic-near input');if(await nearby.count())await nearby.uncheck();
  await btn('Stationnement PL').click();await btn('Ajouter en étape').click();
  assert.equal(await page.locator('.waypoint').count(),3);
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  console.log('PASS',width,'horaires, services partiels, guidage, lignes scolaires, anciens codes, trafic, budget et parking');
  await context.close();
 }
}finally{await browser.close();}
