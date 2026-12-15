import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright';

// Run against the local production preview; never contact map providers.
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:35981/caproute/');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname));
assert(['http:', 'https:'].includes(base.protocol));
if (!base.pathname.endsWith('/')) base.pathname += '/';
const screenshots = process.env.SCREENSHOT_DIR && resolve(process.env.SCREENSHOT_DIR);
if (screenshots) await mkdir(screenshots, { recursive: true });
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const sources = ['https://openfreemap.org/', 'https://openmaptiles.org/', 'https://www.openstreetmap.org/copyright'];
const browser = await chromium.launch();
try {
  for (const width of [390, 1440]) for (const app of ['', 'tcl/']) {
    const context = await browser.newContext({ locale: 'fr-FR', viewport: { width, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const writes = [], errors = [];
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (!['GET', 'HEAD'].includes(request.method())) { writes.push(request.method() + ' ' + url.href); return route.abort(); }
      if (url.origin === base.origin) return route.continue();
      if (request.resourceType() === 'image' && /\.png(?:$|\?)/i.test(url.href)) return route.fulfill({ contentType: 'image/png', body: tile });
      return route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    const dialog = page.locator('dialog[open]');
    const name = app ? 'lignepilote' : 'caproute';
    async function capture(state) {
      if (screenshots) await page.screenshot({ path: join(screenshots, `${name}-${width}-${state}.png`), fullPage: true });
    }
    async function close() {
      await dialog.locator('.modal-head button').click();
      await dialog.waitFor({ state: 'hidden' });
    }
    async function credits(state) {
      const group = page.locator(width < 801 ? '.map-credits' : '.sheet-credits');
      await group.waitFor({ state: 'visible' });
      const osm = group.locator(`a[href="${sources[2]}"]`);
      assert(await osm.isVisible(), 'OSM visible: ' + state);
      const box = await osm.boundingBox();
      assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= 901, 'OSM dans la fenêtre');
      // Built-in bottom-right attribution banners must not duplicate the custom credits.
      assert.equal(await page.locator('.leaflet-control-attribution:visible, .maplibregl-ctrl-attrib:visible').count(), 0);
      if (width < 801) {
        const map = await page.locator('.map-area').boundingBox();
        const attribution = await group.boundingBox();
        assert(attribution.x < map.x + map.width / 2, 'Crédits mobiles ancrés à gauche');
        const expand = group.getByRole('button', { name: 'Sources de la carte' });
        // WebGL can be unavailable in CI: classic fallback has no expandable vector credits.
        if (await expand.count()) {
          await expand.focus(); await page.keyboard.press('Enter');
          assert.equal(await expand.getAttribute('aria-expanded'), 'true');
          for (const href of sources) assert(await group.locator(`a[href="${href}"]`).isVisible());
          await capture(state + '-expanded');
          await page.keyboard.press('Escape');
          assert.equal(await expand.getAttribute('aria-expanded'), 'false');
          assert(await expand.evaluate(node => node === document.activeElement));
        }
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');
      await capture(state);
    }
    try {
      const response = await page.goto(new URL(app, base).href, { waitUntil: 'load' });
      assert.equal(response.status(), 200);
      await page.locator('.end-tools').getByRole('button', { name: 'Réglages', exact: true }).waitFor();
      assert.match(await page.locator('html').getAttribute('lang'), /^fr/);
      await credits('home');
      await page.locator('.end-tools').getByRole('button', { name: 'Réglages', exact: true }).click();
      const author = dialog.getByRole('link', { name: /Samir Medjaher/ });
      await author.waitFor();
      assert.equal(await author.getAttribute('href'), 'https://duperopope.github.io/SamirMedjaher/');
      await capture('settings');
      await dialog.getByRole('button', { name: 'Données et confidentialité', exact: true }).click();
      await dialog.getByRole('heading', { name: 'Données et confidentialité', exact: true }).waitFor();
      for (const href of sources) {
        const link = dialog.locator(`a[href="${href}"]`);
        assert.equal(await link.count(), 1);
        await link.scrollIntoViewIfNeeded();
        assert(await link.isVisible(), 'Source complète: ' + href);
        assert((await link.innerText()).trim().length > 0);
      }
      await capture('privacy'); await close();
      await page.getByRole('button', { name: 'Fond et calques de carte', exact: true }).click();
      const classic = dialog.getByRole('button', { name: 'Plan classique', exact: true });
      await classic.click();
      assert.equal(await classic.getAttribute('aria-pressed'), 'true');
      await close(); await credits('classic');
      assert.deepEqual(writes, [], 'Aucune écriture réseau');
      assert.deepEqual(errors, [], 'Aucune erreur JavaScript');
      console.log(`PASS crédits ${name} ${width}px, réglages, sources, carte et plan classique`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
