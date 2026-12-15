import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { resolve, relative, join, sep } from 'node:path';
import { createHash } from 'node:crypto';

// Run after Vite. An optional output directory supports isolated verification.
const out = resolve(process.argv[2] || 'dist');
const base = '/caproute/';
async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}
const assets = (await walk(join(out, 'assets')))
  .filter(path => /\.(?:js|css|woff2?|ttf|otf)$/.test(path))
  .map(path => relative(out, path).split(sep).join('/')).sort();

for (const app of [
  { key: 'caproute', dir: '', data: ['gabarits.json', 'rest.json'] },
  { key: 'lignepilote', dir: 'tcl/', data: ['tcl.json', 'catalog.json', 'depots.json', 'gabarits.json'] },
]) {
  const datasets = app.data.map(name => base + 'data/' + name);
  for (const name of app.data) JSON.parse(await readFile(join(out, 'data', name), 'utf8'));
  const files = [app.dir + 'index.html', app.dir + 'manifest.webmanifest',
    app.dir + 'logo.svg', app.dir + 'icon-192.png', app.dir + 'icon-512.png',
    'manrope.woff2', ...assets];
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(await readFile(join(out, file)));
  const version = hash.digest('hex').slice(0, 20);
  const prefix = 'samir-' + app.key + '-shell-';
  const urls = files.map(file => base + file);
  const source = `// Generated from the built application. No live events or third-party resources are cached.
const SHELL_PREFIX = ${JSON.stringify(prefix)};
const SHELL = SHELL_PREFIX + ${JSON.stringify(version)};
const DATA = ${JSON.stringify('samir-' + app.key + '-static-data-v2')};
const URLS = ${JSON.stringify(urls)};
const ENTRY = ${JSON.stringify(base + app.dir + 'index.html')};
const HOME = ${JSON.stringify(base + app.dir)};
const DATA_URLS = ${JSON.stringify(datasets)};
const SERVICES = ${app.key === 'lignepilote'};
function serviceURL(path) {
  return SERVICES && path.startsWith('/caproute/data/services/') && /^(?:index|[A-Za-z0-9_-]{1,32})\\.json$/.test(path.slice('/caproute/data/services/'.length));
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(URLS.map(url => new Request(url, {cache: 'reload'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => (key.startsWith(SHELL_PREFIX) && key !== SHELL) || key === DATA.replace('-static-data-v2', '-lyon-data-v1')).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
async function dataset(request) {
  const cache = await caches.open(DATA);
  try {
    const response = await fetch(request);
    if (response.ok && /application\\/(?:[\\w.+-]*\\+)?json/i.test(response.headers.get('content-type') || '')) {
      const headers = new Headers(response.headers);
      headers.set('X-Caproute-Cache-Saved-At', new Date().toISOString());
      // Cache failure must not prevent use of a successful network response.
      try { await cache.put(request, new Response(await response.clone().arrayBuffer(), {status: response.status, statusText: response.statusText, headers})); } catch {}
    }
    return response;
  } catch (error) {
    const stored = await cache.match(request);
    if (!stored) throw error;
    const headers = new Headers(stored.headers);
    headers.set('X-Caproute-Offline', 'true');
    return new Response(stored.body, {status: stored.status, statusText: stored.statusText, headers});
  }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return;
  if (DATA_URLS.includes(url.pathname) || serviceURL(url.pathname)) {
    event.respondWith(dataset(request));
    return;
  }
  if (request.mode === 'navigate' && (url.pathname === HOME || url.pathname === ENTRY)) {
    event.respondWith(caches.open(SHELL).then(cache => cache.match(ENTRY)).then(saved => saved || fetch(request)));
    return;
  }
  if (URLS.includes(url.pathname)) {
    // Match the exact public asset URL used by addAll. A module fetch can
    // have an Origin header that differs from installation (Vary: Origin).
    event.respondWith(caches.open(SHELL).then(cache => cache.match(url.pathname)).then(saved => saved || fetch(request)));
  }
});
`;
  await mkdir(join(out, app.dir), { recursive: true });
  await writeFile(join(out, app.dir, 'sw.js'), source);
  console.log(app.key + ': ' + files.length + ' shell files, ' + version);
}
