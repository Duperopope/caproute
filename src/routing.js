import { distance } from './navigation.js';
// Parameters verified against Valhalla route API and dynamiccost/truckcost source.
// https://valhalla.github.io/valhalla/api/route/api-reference/
const endpoint = 'https://valhalla1.openstreetmap.de/route';
const quotaKey = 'caproute-routing-requests-v1';
const types = ['truck', 'rigid', 'bus', 'articulated', 'coach', 'car', 'van', 'camper', 'motorcycle'];
const languages = ['fr-FR', 'en-US', 'es-ES', 'de-DE', 'it-IT', 'pt-PT'];
export function vehicleError(v) {
  if (!v || !types.includes(v.type)) return 'Choisissez un type de véhicule valide.';
  for (const [key, label, min, max] of [['height','hauteur',0,10], ['width','largeur',0,10], ['length','longueur',0,50], ['weight','poids',0,100], ['axle','charge par essieu',0,40], ['axles','nombre d’essieux',1,20], ['speed','vitesse maximale',9,252]]) {
    if (typeof v[key] !== 'number' || !Number.isFinite(v[key]) || v[key] <= min || v[key] > max || (['axles','speed'].includes(key) && !Number.isInteger(v[key]))) return 'Valeur de ' + label + ' invalide ou hors des limites du moteur.';
  }
  if (typeof v.hazmat !== 'boolean') return 'Précisez le transport de matières dangereuses.';
  if (v.axle > v.weight) return 'La charge par essieu dépasse le poids total.';
  if (!['truck','rigid'].includes(v.type) && v.hazmat) return 'Les matières dangereuses sont réservées aux profils camion.';
  return '';
}
function takeQuota() {
  const now = Date.now();
  try {
    const stored = JSON.parse(localStorage.getItem(quotaKey) || '[]');
    if (!Array.isArray(stored) || stored.some(t => !Number.isFinite(t) || t > now)) throw new Error();
    const recent = stored.filter(t => now - t < 3600000);
    if (recent.length && now - Math.max(...recent) < 3000) throw new RangeError('Patientez trois secondes entre deux calculs.');
    if (recent.length >= 20) throw new RangeError('La limite de vingt calculs par heure est atteinte. Réessayez plus tard.');
    localStorage.setItem(quotaKey, JSON.stringify([...recent, now]));
  } catch (e) {
    if (e instanceof RangeError) throw e;
    throw new Error('Le stockage local est indisponible. Le quota de calcul ne peut pas être vérifié.');
  }
}
function decode(shape) {
  if (typeof shape !== 'string' || shape.length > 2000000) throw new Error('Tracé reçu invalide.');
  let i = 0, lat = 0, lon = 0;
  const points = [];
  function value() {
    let n = 0, shift = 0, b;
    do {
      if (i >= shape.length || shift > 30) throw new Error('Tracé reçu incomplet.');
      b = shape.charCodeAt(i++) - 63;
      if (b < 0 || b > 63) throw new Error('Tracé reçu invalide.');
      n += (b & 31) * 2 ** shift; shift += 5;
    } while (b >= 32);
    return n % 2 ? -(n + 1) / 2 : n / 2;
  }
  while (i < shape.length) {
    lat += value(); lon += value();
    const p = [lat / 1e6, lon / 1e6];
    if (Math.abs(p[0]) > 90 || Math.abs(p[1]) > 180) throw new Error('Coordonnées du tracé invalides.');
    points.push(p);
  }
  if (points.length < 2) throw new Error('Le trajet ne contient pas de tracé exploitable.');
  return points;
}
const nonnegative = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
function parseTrip(trip, places, warnings) {
  if (!trip || trip.status !== 0 || trip.units !== 'kilometers' || !trip.summary || !nonnegative(trip.summary.length) || !nonnegative(trip.summary.time) || !Array.isArray(trip.legs) || trip.legs.length !== places.length - 1) throw new Error('Aucun trajet complet exploitable n’a été reçu.');
  if (trip.warnings?.length || trip.summary.has_restrictions || trip.summary.restrictions_ignored) throw new Error('Le moteur signale une modification des paramètres ou une restriction non garantie. Trajet refusé.');
  const points = [], steps = [], cumulative = [];
  for (const leg of trip.legs) {
    if (leg.warnings?.length || leg.summary?.has_restrictions || leg.summary?.restrictions_ignored) throw new Error('Le moteur signale des restrictions non garanties. Trajet refusé.');
    const shape = decode(leg.shape);
    if (points.length && distance(points.at(-1),shape[0]) > 1) throw new Error('Les étapes du tracé ne se raccordent pas.');
    const base = points.length ? points.length - 1 : 0;
    const add = points.length ? shape.slice(1) : shape;
    for (const p of add) {
      cumulative.push(points.length ? cumulative.at(-1) + distance(points.at(-1),p) : 0);
      points.push(p);
    }
    if (!Array.isArray(leg.maneuvers) || !leg.maneuvers.length) throw new Error('Les instructions du trajet sont absentes.');
    for (const step of leg.maneuvers) {
      const idx = step.begin_shape_index;
      if (!Number.isInteger(idx) || idx < 0 || idx >= shape.length || typeof step.instruction !== 'string' || !Number.isInteger(step.type) || !nonnegative(step.length) || !nonnegative(step.time)) throw new Error('Une instruction du trajet est invalide.');
      steps.push({ instruction:step.instruction, verbal:step.verbal_pre_transition_instruction || step.verbal_succinct_transition_instruction || step.instruction, type:step.type, index:base+idx, at:cumulative[base+idx], km:step.length, seconds:step.time });
    }
  }
  let boundary = 0;
  for (let i=0;i<places.length;i++) {
    if (i) boundary += decode(trip.legs[i-1].shape).length - 1;
    if (distance(points[boundary],[places[i].lat,places[i].lon]) > 100) throw new Error('Un point est raccordé à plus de 100 mètres de la position demandée. Précisez le lieu.');
  }
  return { points, km:trip.summary.length, seconds:trip.summary.time, steps, warnings:[...warnings, ...(trip.summary.has_time_restrictions ? ['Le trajet comporte des restrictions horaires. Vérifiez les horaires et la signalisation applicables.'] : [])], hasToll:Boolean(trip.summary.has_toll), hasHighway:Boolean(trip.summary.has_highway), hasFerry:Boolean(trip.summary.has_ferry) };
}
export async function calculateRoute(places, vehicle, prefs, signal) {
  const error = vehicleError(vehicle);
  if (error) throw new Error(error);
  if (!Array.isArray(places) || places.length < 2 || places.length > 5 || places.some(p => !p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat)>90 || Math.abs(p.lon)>180)) throw new Error('Choisissez deux à cinq lieux aux coordonnées valides.');
  if (!prefs || ['tolls','highways','ferries','shorter','alternatives'].some(k => typeof prefs[k] !== 'boolean')) throw new Error('Les préférences de trajet sont invalides.');
  if (signal?.aborted) throw new DOMException('Calcul annulé.', 'AbortError');
  const language = prefs.language === undefined ? 'fr-FR' : prefs.language;
  if (!languages.includes(language)) throw new Error('La langue des instructions est invalide.');
  const costing = ['bus','articulated'].includes(vehicle.type) ? 'bus' : ['car','van','camper'].includes(vehicle.type) ? 'auto' : vehicle.type === 'motorcycle' ? 'motorcycle' : 'truck';
  const options = { height:vehicle.height, width:vehicle.width, length:vehicle.length, weight:vehicle.weight, top_speed:vehicle.speed,
    use_tolls:prefs.tolls ? 1 : 0, use_highways:prefs.highways ? 1 : 0, use_ferry:prefs.ferries ? 1 : 0, use_distance:prefs.shorter ? 1 : 0,
    ignore_restrictions:false, ignore_access:false, ignore_oneways:false };
  // MotorcycleCost does not implement dimensional or weight access restrictions.
  if (costing === 'motorcycle') for (const key of ['height','width','length','weight']) delete options[key];
  if (costing === 'truck') Object.assign(options,{axle_load:vehicle.axle, axle_count:vehicle.axles, hazmat:vehicle.hazmat, hgv_no_access_penalty:43200});
  const body = {locations:places.map(p => ({lat:p.lat,lon:p.lon,type:'break',search_filter:{exclude_restricted:true}})), costing, costing_options:{[costing]:options}, units:'kilometers', language, alternates:prefs.alternatives && places.length === 2 ? 2 : 0};
  const warnings = [];
  if (costing === 'auto') warnings.push('Profil automobile : dimensions et poids transmis au moteur, sans prise en charge des restrictions de charge ou de nombre d’essieux.');
  if (vehicle.type === 'van') warnings.push('Le profil automobile ne distingue pas les autorisations propres aux véhicules de livraison ou au transport de marchandises.');
  if (vehicle.type === 'camper') warnings.push('Le profil automobile ne distingue pas les restrictions propres aux camping-cars.');
  if (costing === 'motorcycle') warnings.push('Profil moto expérimental : dimensions, poids et restrictions d’essieux ne sont pas pris en charge.');
  if (vehicle.type === 'coach') warnings.push('Autocar calculé avec le profil poids lourd conservateur, sans accès privilégié aux voies bus.');
  if (costing === 'bus') warnings.push('Le profil bus prend en compte dimensions et poids. Les restrictions de charge et de nombre d’essieux ne sont pas prises en charge par ce profil.');
  if (prefs.alternatives && places.length > 2) warnings.push('Les alternatives ne sont pas disponibles avec des étapes intermédiaires.');
  const perform = async () => {
    if (signal?.aborted) throw new DOMException('Calcul annulé.', 'AbortError');
    takeQuota();
    let response;
    try { response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Client-Id':'duperopope.github.io/caproute'},body:JSON.stringify(body),signal}); }
    catch (e) { if (e.name === 'AbortError') throw e; throw new Error('Le service de calcul est inaccessible. Vérifiez votre connexion.'); }
    if (!response.ok) throw new Error(response.status === 429 ? 'Le service est temporairement saturé. Réessayez plus tard.' : 'Le service n’a pas pu calculer ce trajet ('+response.status+').');
    let data;
    try { data = await response.json(); } catch { throw new Error('La réponse du service est illisible.'); }
    if (data.error || data.warnings?.length) throw new Error('Le moteur refuse ce trajet ou signale des paramètres non respectés.');
    const routes = [parseTrip(data.trip,places,warnings)];
    if (Array.isArray(data.alternates)) for (const alt of data.alternates) routes.push(parseTrip(alt.trip,places,warnings));
    for (const route of routes) {
      if (!prefs.tolls && route.hasToll) route.warnings.push('Ce trajet comporte un péage malgré la préférence d’évitement.');
      if (!prefs.highways && route.hasHighway) route.warnings.push('Ce trajet comporte une autoroute malgré la préférence d’évitement.');
      if (!prefs.ferries && route.hasFerry) route.warnings.push('Ce trajet comporte une traversée en ferry malgré la préférence d’évitement.');
    }
    return routes;
  };
  if (globalThis.navigator?.locks) return navigator.locks.request('caproute-routing-quota', {signal}, perform);
  return perform();
}
