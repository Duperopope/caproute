// Coordinates are [latitude, longitude]. Distances are metres.
const R = 6371008.8;
const rad = Math.PI / 180;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
function valid(p) {
  return Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
}
function coordinate(p) {
  if (!valid(p)) throw new TypeError('Expected finite [latitude, longitude] coordinates.');
  return [p[0], p[1]];
}
const longitudeDelta = (a, b) => ((b - a + 540) % 360) - 180;
const wrap = n => ((n + 540) % 360) - 180;
export function distance(a, b) {
  coordinate(a); coordinate(b);
  const lat = (b[0] - a[0]) * rad, lon = longitudeDelta(a[1], b[1]) * rad;
  const h = Math.sin(lat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(lon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(clamp(h, 0, 1)));
}
function bearing(a, b) {
  const d = longitudeDelta(a[1], b[1]) * rad;
  return (Math.atan2(Math.sin(d) * Math.cos(b[0] * rad), Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos(d)) / rad + 360) % 360;
}
export function prepareRoute(points) {
  if (!Array.isArray(points) || points.length < 2) throw new TypeError('A route requires at least two coordinates.');
  const copy = points.map(coordinate);
  const segments = [];
  let length = 0;
  for (let i = 0; i < copy.length - 1; i++) {
    const size = distance(copy[i], copy[i + 1]);
    if (size > .001) segments.push({ a: copy[i], b: copy[i + 1], index: i, start: length, length: size, bearing: bearing(copy[i], copy[i + 1]) });
    length += size > .001 ? size : 0;
  }
  if (!segments.length) throw new RangeError('A route requires two distinct coordinates.');
  const route = { points: copy, segments, length, total: length };
  indexes.set(route, buildIndex(segments));
  return route;
}
function interpolate(segment, fraction) {
  return [segment.a[0] + (segment.b[0] - segment.a[0]) * fraction,
    wrap(segment.a[1] + longitudeDelta(segment.a[1], segment.b[1]) * fraction)];
}
export function segmentAt(route, metres) {
  if (!Number.isFinite(metres)) throw new TypeError('Distance must be finite.');
  let low=0, high=route.segments.length-1;
  while (low<high) {
    const mid=Math.floor((low+high)/2);
    const segment=route.segments[mid];
    if(segment.start+segment.length<metres) low=mid+1;
    else high=mid;
  }
  return route.segments[low];
}
export function pointAt(route, metres) {
  if (!Number.isFinite(metres)) throw new TypeError('Distance must be finite.');
  const d = clamp(metres, 0, route.length);
  const segment = segmentAt(route,d);
  return interpolate(segment, clamp((d - segment.start) / segment.length, 0, 1));
}
function project(segment, point) {
  // Local tangent-plane projection. Route geometry should use short segments.
  const scale = Math.max(1e-8, Math.cos((segment.a[0] + segment.b[0]) / 2 * rad));
  const dx = longitudeDelta(segment.a[1], segment.b[1]) * scale;
  const dy = segment.b[0] - segment.a[0];
  const px = longitudeDelta(segment.a[1], point[1]) * scale;
  const py = point[0] - segment.a[0];
  const fraction = clamp((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
  const snapped = interpolate(segment, fraction);
  return { distance: segment.start + fraction * segment.length, offset: distance(point, snapped), index: segment.index, snapped, bearing: segment.bearing };
}
// Grid bounds cover the actual linear latitude/longitude interpolation, including
// the date line. Oversized segments stay in every query; broad searches fall back.
const indexes = new WeakMap();
const cellSize = .02, longitudeCells = 18000;
const cellKey = (y,x) => `${y}:${((x % longitudeCells) + longitudeCells) % longitudeCells}`;
function buildIndex(segments) {
  const cells = new Map(), overflow = [];
  for (const segment of segments) {
    const a=segment.a, b=[segment.b[0], a[1]+longitudeDelta(a[1],segment.b[1])];
    const y0=Math.floor(Math.min(a[0],b[0])/cellSize), y1=Math.floor(Math.max(a[0],b[0])/cellSize);
    const x0=Math.floor(Math.min(a[1],b[1])/cellSize), x1=Math.floor(Math.max(a[1],b[1])/cellSize);
    if ((y1-y0+1)*(x1-x0+1)>256) { overflow.push(segment); continue; }
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
      const key=cellKey(y,x);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(segment);
    }
  }
  return {cells,overflow};
}
function query(index, point, metres) {
  const angle=(metres+.001)/R, latitude=point[0]*rad;
  if(angle>=Math.PI/2 || Math.abs(latitude)+angle>=Math.PI/2)return null;
  const dy=angle/rad, dx=Math.asin(Math.sin(angle)/Math.cos(latitude))/rad;
  const y0=Math.floor((point[0]-dy)/cellSize),y1=Math.floor((point[0]+dy)/cellSize);
  const x0=Math.floor((point[1]-dx)/cellSize),x1=Math.floor((point[1]+dx)/cellSize);
  if((y1-y0+1)*(x1-x0+1)>10000)return null;
  const found=new Set(index.overflow);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)for(const s of index.cells.get(cellKey(y,x))||[])found.add(s);
  return [...found];
}
function candidatesFor(route,raw,tolerance) {
  const index=indexes.get(route);
  const full=()=>route.segments.map(s=>project(s,raw));
  if(!index || route.segments.length<64)return full();
  for(let radius=100;radius<20000000;radius*=4) {
    const nearby=query(index,raw,radius);
    if(!nearby)return full();
    const projected=nearby.map(s=>project(s,raw));
    let best=Infinity;
    for(const p of projected)best=Math.min(best,p.offset);
    if(best<=radius) {
      // Query again for every geometrically plausible branch, not just continuity.
      const complete=query(index,raw,best+tolerance);
      return complete ? complete.map(s=>project(s,raw)) : full();
    }
  }
  return full();
}
export function locate(route, point, previous = null, accuracy = 10) {
  const raw = coordinate(point);
  if (!Number.isFinite(accuracy) || accuracy < 0) throw new TypeError('Accuracy must be a nonnegative finite distance.');
  const tolerance = Math.max(8, accuracy);
  const usablePrevious = previous && previous.route === route && Number.isFinite(previous.distance) && valid(previous.raw);
  const movement = usablePrevious ? distance(previous.raw, raw) : 0;
  const candidates = candidatesFor(route,raw,tolerance).sort((a, b) => a.offset - b.offset || a.index - b.index);
  const nearest = candidates[0];
  const plausible = candidates.filter(c => c.offset <= nearest.offset + tolerance);
  let selected = nearest;
  if (usablePrevious) {
    // Permit backwards progress. Penalize implausible jumps around loops, without locking permanently to a wrong segment.
    const allowance = movement + Math.max(30, accuracy + previous.accuracy);
    selected = plausible.reduce((best, c) => {
      const score = x => x.offset + Math.max(0, Math.abs(x.distance - previous.distance) - allowance);
      return score(c) < score(best) ? c : best;
    }, plausible[0]);
  }
  const ambiguous = plausible.some(c => Math.abs(c.distance - selected.distance) > Math.max(40, tolerance * 2));
  const poorAccuracy = accuracy > 50;
  const offRoute = selected.offset > Math.max(30, accuracy * 2);
  const remaining = Math.max(0, route.length - selected.distance);
  const reverse = usablePrevious && selected.distance < previous.distance - Math.max(5, accuracy);
  return { ...selected, remaining, offRoute, ambiguous, poorAccuracy,
    uncertain: ambiguous || poorAccuracy || offRoute,
    atEnd: !ambiguous && !poorAccuracy && !offRoute && remaining <= 10 && distance(raw, route.points.at(-1)) <= 10,
    reverse, direction: usablePrevious ? (reverse ? 'backward' : Math.abs(selected.distance - previous.distance) <= Math.max(5, accuracy) ? 'stationary' : 'forward') : 'unknown',
    accuracy, raw, route };
}
