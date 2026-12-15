import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname), 'Utiliser un serveur local de recette.');
if (!base.pathname.endsWith('/')) base.pathname += '/';
const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const browser=await chromium.launch();
try {
 for (const width of [390,1440]) {
  const context=await browser.newContext({viewport:{width,height:1000},locale:'fr-FR',serviceWorkers:'block',reducedMotion:'reduce',permissions:['geolocation'],geolocation:{latitude:45.76,longitude:4.85,accuracy:3}});
  const external=[],writes=[],errors=[],missing=[];
  await context.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url());
   if(!['GET','HEAD'].includes(request.method())){writes.push(request.method()+' '+url.href);return route.abort();}
   if(url.origin===base.origin)return route.continue();
   external.push(url.hostname+url.pathname);
   if(request.resourceType()==='image'&&/\.png$/.test(url.pathname))return route.fulfill({contentType:'image/png',body:tile});
   return route.abort('blockedbyclient');
  });
  const page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(new URL(r.url()).origin===base.origin&&r.status()>=400)missing.push(r.status()+' '+r.url());});
  async function point(button,coord){await button.click();await page.getByRole('combobox').fill(coord);await page.getByRole('option').first().click();await page.getByRole('dialog').waitFor({state:'hidden'});}
  try {
   await page.goto(base.href);
   await page.getByRole('button',{name:'Nouveau trajet',exact:true}).click();
   await point(page.locator('.waypoint-list .waypoint').first().getByRole('button').first(),'45.75000, 4.85000');
   await point(page.locator('.waypoint-list .waypoint').last().getByRole('button').first(),'45.79000, 4.89000');
   await point(page.getByRole('button',{name:'Ajouter une étape',exact:true}),'45.77000, 4.87000');
   assert.equal(await page.locator('.waypoint').count(),3);
   assert.match(await page.locator('.waypoint').nth(1).innerText(),/45.77000, 4.87000/);
   await page.getByRole('button',{name:'Supprimer l’étape 1',exact:true}).click();
   assert.equal(await page.locator('.waypoint').count(),2);
   await point(page.getByRole('button',{name:'Ajouter une étape',exact:true}),'45.76000, 4.86000');
   const expected=await page.locator('.waypoint strong').allTextContents();
   await page.getByRole('button',{name:'Mes trajets',exact:true}).click();
   await page.getByRole('button',{name:'Enregistrer le trajet actuel',exact:true}).click();
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('caproute:trips')));
   assert.equal(saved.length,1);assert.equal(saved[0].places.length,3);
   assert.deepEqual(saved[0].places.map(p=>[p.lat,p.lon]),[[45.75,4.85],[45.76,4.86],[45.79,4.89]]);
   await page.getByRole('button',{name:'Charger le trajet d’exemple',exact:true}).click();
   await page.locator('.summary').waitFor();
   await page.getByRole('button',{name:'Mes trajets',exact:true}).click();
   await page.getByRole('dialog').locator('.list-row > button').first().click();
   assert.deepEqual(await page.locator('.waypoint strong').allTextContents(),expected);
   assert.equal(await page.locator('.summary').count(),0,'Le trajet chargé ne doit pas garder le calcul précédent');
   assert(await page.getByRole('button',{name:'Calculer l’itinéraire',exact:true}).isEnabled());
   await page.reload();
   await page.getByRole('button',{name:'Mes trajets',exact:true}).click();
   await page.getByRole('dialog').locator('.list-row > button').first().click();
   assert.deepEqual(await page.locator('.waypoint strong').allTextContents(),expected);
   await page.getByRole('button',{name:'Inverser le trajet',exact:true}).click();
   assert.deepEqual(await page.locator('.waypoint strong').allTextContents(),[...expected].reverse());
   console.log('PASS route '+width+' étapes, suppression, sauvegarde, restauration et invalidation ancien calcul');

   const network=await(await context.request.get(new URL('data/tcl.json',base).href)).json();
   const line=network.lines.find(l=>l.id!=='C1'&&l.variants.some(v=>v.continuous&&v.stops.length>2)&&l.variants.some(v=>v.direction!==l.variants[0].direction));
   assert(line,'Une ligne réelle avec deux sens doit être disponible pour cette recette');
   await page.goto(new URL('tcl/',base).href);
   await page.getByRole('button',{name:/^Changer de ligne/}).click();
   await page.getByLabel('Ligne, terminus ou arrêt',{exact:true}).fill(line.code);
   const row=page.locator('.lp-row').filter({has:page.locator('.lp-badge',{hasText:new RegExp('^'+line.code.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')})});
   await row.locator('.lp-choice').click();
   assert.match(await page.locator('.tp-line').innerText(),new RegExp('Ligne '+line.code));
   const before=await page.locator('.tp-variant select').inputValue();
   await page.getByRole('button',{name:'Changer de sens',exact:true}).click();
   assert.notEqual(await page.locator('.tp-variant select').inputValue(),before);
   const variant=line.variants.find(v=>v.continuous&&v.stops.length>2);
   await page.locator('.tp-variant select').selectOption(String(variant.id));
   assert.match(await page.locator('.tp-endpoints').innerText(),new RegExp(variant.from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   await page.locator('.tp-summary button').click();
   assert.equal(await page.locator('.tp-stops li').count(),variant.stops.length);
   await page.locator('.tp-stops li button').first().click();
   await page.locator('.leaflet-popup-content').waitFor();
   assert.match(await page.locator('.leaflet-popup-content').innerText(),new RegExp(variant.stops[0].name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   await page.getByRole('button',{name:'Dépôts',exact:true}).click();
   const depotName=await page.getByRole('dialog').locator('.list-row strong').first().textContent();
   await page.getByRole('dialog').getByRole('button',{name:'Associer '+depotName,exact:true}).click();
   await page.getByRole('dialog').locator('.list-row > button').first().click();
   assert((await page.locator('.leaflet-popup-content').innerText()).includes(depotName));
   await page.getByRole('button',{name:'Mon dépôt · '+depotName,exact:true}).waitFor();
   await context.setGeolocation({latitude:variant.points[1][0],longitude:variant.points[1][1],accuracy:3});
   await page.getByRole('button',{name:'Démarrer',exact:true}).click();
   await page.getByRole('button',{name:'Activer le GPS',exact:true}).click();
   await page.getByRole('region',{name:'Navigation',exact:true}).waitFor();
   await page.locator('.odometer').waitFor();
   assert.match(await page.locator('.guidance').innerText(),/Suivi de ligne/);
   await page.getByRole('button',{name:'Quitter',exact:true}).click();
   await page.getByRole('region',{name:'Ma ligne',exact:true}).waitFor();
   assert.equal(await page.locator('.guidance').count(),0);
   await page.reload();await page.locator('.tp-line').waitFor();
   assert((await page.locator('.tp-line').innerText()).includes('Ligne '+line.code));
   assert.equal(await page.locator('.tp-variant select').inputValue(),String(variant.id));
   await page.getByRole('button',{name:'Mon dépôt · '+depotName,exact:true}).waitFor();
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   assert(!external.some(url=>/valhalla|photon|geopf/.test(url)),'Aucun calcul ou géocodage externe attendu');
   console.log('PASS TCL '+width+' ligne, sens, arrêts, dépôt, persistance, GPS simulé et sortie');
   console.log('Ressources externes bloquées ou remplacées localement', [...new Set(external.map(url=>url.split('/')[0]))]);
  }finally{await context.close();}
 }
}finally{await browser.close();}
