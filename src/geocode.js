function pair(text) {
  const match = text.trim().match(/^([+-]?\d+(?:\.\d+)?)\s*[,;]\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]), lon = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name: lat.toFixed(5) + ', ' + lon.toFixed(5), lat, lon };
}
// Link contents are parsed locally. No redirect, fetch or short-link expansion.
export function isLocationLink(text) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|www\.|maps\.|goo\.gl\/|g\.co\/|(?:openstreetmap|google)\.)/i.test(text.trim());
}
export function coordinates(text) {
  const value = text.trim();
  const direct = pair(value);
  if (direct) return direct;
  if (/^geo:/i.test(value)) {
    const location = value.slice(4).split(/[;?]/)[0];
    return pair(location);
  }
  let url;
  try { url = new URL(value); } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const osm = /^(?:www\.)?openstreetmap\.org$/.test(host);
  const apple = host === 'maps.apple.com';
  const google = /^(?:(?:www|maps)\.)?google\.(?:com|[a-z]{2}|com\.[a-z]{2}|co\.[a-z]{2})$/.test(host);
  if (!osm && !apple && !google) return null;
  if (osm) {
    const marker = pair((url.searchParams.get('mlat') || '') + ',' + (url.searchParams.get('mlon') || ''));
    if (marker) return marker;
    const map = url.hash.match(/^#map=\d+(?:\.\d+)?\/([^/]+)\/([^/&]+)/);
    return map ? pair(map[1] + ',' + map[2]) : null;
  }
  for (const key of apple ? ['ll', 'q'] : ['query', 'q']) {
    const point = pair(url.searchParams.get(key) || '');
    if (point) return point;
  }
  if (google) {
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { return null; }
    const place = path.match(/\/place\/([^/]+)/);
    if (place) { const point = pair(place[1]); if (point) return point; }
    const center = path.match(/\/@([+-]?\d+(?:\.\d+)?),([+-]?\d+(?:\.\d+)?)(?:,|\/|$)/);
    if (center) return pair(center[1] + ',' + center[2]);
  }
  return null;
}

export function initialRegion(saved, language, zone) {
  if (saved === 'fr' || saved === 'world') return saved;
  const frenchZones = new Set(['Europe/Paris', 'America/Martinique', 'America/Guadeloupe',
    'America/Cayenne', 'Indian/Reunion', 'Indian/Mayotte', 'Pacific/Noumea',
    'Pacific/Tahiti', 'Pacific/Marquesas', 'Pacific/Gambier', 'Pacific/Wallis',
    'America/Miquelon']);
  return /^fr(?:-|$)/i.test(language || '') && frenchZones.has(zone) ? 'fr' : 'world';
}
export function normalizeResults(data) {
  if (!Array.isArray(data?.results)) return [];
  const seen = new Set();
  return data.results.flatMap(item => {
    if (!item || typeof item.fulltext !== 'string' || !item.fulltext.trim() ||
        typeof item.x !== 'number' || typeof item.y !== 'number' ||
        !Number.isFinite(item.x) || !Number.isFinite(item.y) ||
        Math.abs(item.x) > 180 || Math.abs(item.y) > 90) return [];
    const key = item.x + ',' + item.y;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ name: item.fulltext.trim().slice(0, 300), lat: item.y, lon: item.x }];
  }).slice(0, 8);
}

export function normalizePhoton(data) {
  return normalizeResults({ results: (Array.isArray(data?.features) ? data.features : []).flatMap(feature => {
    const p = feature?.properties, c = feature?.geometry?.coordinates;
    if (!p || feature.geometry?.type !== 'Point' || !Array.isArray(c)) return [];
    const street = [p.housenumber, p.street].filter(v => typeof v === 'string').join(' ');
    const fields = [p.name, street, p.postcode, p.city, p.state, p.country].filter(v => typeof v === 'string' && v.trim());
    return [{ x: c[0], y: c[1], fulltext: [...new Set(fields)].join(', ') }];
  }) });
}

const QUOTA_KEY = 'caproute_photon_requests';
let memoryTimes = [];
export function reserveWorldRequest(storage, now = Date.now()) {
  let stored;
  try { stored = JSON.parse(storage.getItem(QUOTA_KEY) || '[]'); } catch { stored = []; }
  const times = [...new Set([...memoryTimes, ...(Array.isArray(stored) ? stored : [])])]
    .filter(time => Number.isFinite(time) && time > now - 3600000);
  if (times.length >= 6) return false;
  // Ensure requests within the same millisecond still count separately.
  times.push(Math.max(now, (times.at(-1) || 0) + 1));
  memoryTimes = times;
  try { storage.setItem(QUOTA_KEY, JSON.stringify(times)); } catch {}
  return true;
}
