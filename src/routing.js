import { english, t } from './i18n.js';
import { distance } from './navigation.js';
// Parameters verified against Valhalla route API and dynamiccost/truckcost source.
// https://valhalla.github.io/valhalla/api/route/api-reference/
const endpoint = 'https://valhalla1.openstreetmap.de/route';
const quotaKey = 'caproute-routing-requests-v1';
const types = ['truck', 'rigid', 'bus', 'articulated', 'coach', 'car', 'van', 'camper', 'motorcycle'];
const languages = ['fr-FR', 'en-US', 'es-ES', 'de-DE', 'it-IT', 'pt-PT'];
export function vehicleError(v) {
  if (!v || !types.includes(v.type)) return t('Choisissez un type de véhicule valide.', "Choose a valid vehicle type.");
  for (const [key, label, min, max] of [['height',t('hauteur', "height"),0,10], ['width',t('largeur', "width"),0,10], ['length',t('longueur', "length"),0,50], ['weight',t('poids', "weight"),0,100], ['axle',t('charge par essieu', "axle load"),0,40], ['axles',t('nombre d’essieux', "number of axles"),1,20], ['speed',t('vitesse maximale', "maximum speed"),9,252]]) {
    if (typeof v[key] !== 'number' || !Number.isFinite(v[key]) || v[key] <= min || v[key] > max || (['axles','speed'].includes(key) && !Number.isInteger(v[key]))) return t('Valeur de ', "Invalid value for ") + label + t(' invalide ou hors des limites du moteur.', " or outside the routing engine limits.");
  }
  if (typeof v.hazmat !== 'boolean') return t('Précisez le transport de matières dangereuses.', "Specify whether hazardous materials are carried.");
  if (v.axle > v.weight) return t('La charge par essieu dépasse le poids total.', "Axle load exceeds total weight.");
  if (!['truck','rigid'].includes(v.type) && v.hazmat) return t('Les matières dangereuses sont réservées aux profils camion.', "Hazardous materials are supported only for truck profiles.");
  return '';
}
function takeQuota() {
  const now = Date.now();
  try {
    const stored = JSON.parse(localStorage.getItem(quotaKey) || '[]');
    if (!Array.isArray(stored) || stored.some(t => !Number.isFinite(t) || t > now)) throw new Error();
    const recent = stored.filter(t => now - t < 3600000);
    if (recent.length && now - Math.max(...recent) < 3000) throw new RangeError(t('Patientez trois secondes entre deux calculs.', "Wait three seconds between route calculations."));
    if (recent.length >= 20) throw new RangeError(t('La limite de vingt calculs par heure est atteinte. Réessayez plus tard.', "The limit of twenty route calculations per hour has been reached. Try again later."));
    localStorage.setItem(quotaKey, JSON.stringify([...recent, now]));
  } catch (e) {
    if (e instanceof RangeError) throw e;
    throw new Error(t('Le stockage local est indisponible. Le quota de calcul ne peut pas être vérifié.', "Local storage is unavailable. The route calculation quota cannot be checked."));
  }
}
function decode(shape) {
  if (typeof shape !== 'string' || shape.length > 2000000) throw new Error(t('Tracé reçu invalide.', "The received route geometry is invalid."));
  let i = 0, lat = 0, lon = 0;
  const points = [];
  function value() {
    let n = 0, shift = 0, b;
    do {
      if (i >= shape.length || shift > 30) throw new Error(t('Tracé reçu incomplet.', "The received route geometry is incomplete."));
      b = shape.charCodeAt(i++) - 63;
      if (b < 0 || b > 63) throw new Error(t('Tracé reçu invalide.', "The received route geometry is invalid."));
      n += (b & 31) * 2 ** shift; shift += 5;
    } while (b >= 32);
    return n % 2 ? -(n + 1) / 2 : n / 2;
  }
  while (i < shape.length) {
    lat += value(); lon += value();
    const p = [lat / 1e6, lon / 1e6];
    if (Math.abs(p[0]) > 90 || Math.abs(p[1]) > 180) throw new Error(t('Coordonnées du tracé invalides.', "The route coordinates are invalid."));
    points.push(p);
  }
  if (points.length < 2) throw new Error(t('Le trajet ne contient pas de tracé exploitable.', "The route does not contain usable geometry."));
  return points;
}
const nonnegative = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
function parseTrip(trip, places, warnings) {
  if (!trip || trip.status !== 0 || trip.units !== 'kilometers' || !trip.summary || !nonnegative(trip.summary.length) || !nonnegative(trip.summary.time) || !Array.isArray(trip.legs) || trip.legs.length !== places.length - 1) throw new Error(t('Aucun trajet complet exploitable n’a été reçu.', "No complete usable route was received."));
  if (trip.warnings?.length || trip.summary.has_restrictions || trip.summary.restrictions_ignored) throw new Error(t('Le moteur signale une modification des paramètres ou une restriction non garantie. Trajet refusé.', "The engine reports modified parameters or unverified restrictions. Route rejected."));
  const points = [], steps = [], cumulative = [];
  for (const leg of trip.legs) {
    if (leg.warnings?.length || leg.summary?.has_restrictions || leg.summary?.restrictions_ignored) throw new Error(t('Le moteur signale des restrictions non garanties. Trajet refusé.', "The engine reports unverified restrictions. Route rejected."));
    const shape = decode(leg.shape);
    if (points.length && distance(points.at(-1),shape[0]) > 1) throw new Error(t('Les étapes du tracé ne se raccordent pas.', "The route sections do not connect."));
    const base = points.length ? points.length - 1 : 0;
    const add = points.length ? shape.slice(1) : shape;
    for (const p of add) {
      cumulative.push(points.length ? cumulative.at(-1) + distance(points.at(-1),p) : 0);
      points.push(p);
    }
    if (!Array.isArray(leg.maneuvers) || !leg.maneuvers.length) throw new Error(t('Les instructions du trajet sont absentes.', "Route instructions are missing."));
    for (const step of leg.maneuvers) {
      const idx = step.begin_shape_index;
      if (!Number.isInteger(idx) || idx < 0 || idx >= shape.length || typeof step.instruction !== 'string' || !Number.isInteger(step.type) || !nonnegative(step.length) || !nonnegative(step.time)) throw new Error(t('Une instruction du trajet est invalide.', "A route instruction is invalid."));
      steps.push({ instruction:step.instruction, verbal:step.verbal_pre_transition_instruction || step.verbal_succinct_transition_instruction || step.instruction, type:step.type, index:base+idx, at:cumulative[base+idx], km:step.length, seconds:step.time });
    }
  }
  let boundary = 0;
  for (let i=0;i<places.length;i++) {
    if (i) boundary += decode(trip.legs[i-1].shape).length - 1;
    if (distance(points[boundary],[places[i].lat,places[i].lon]) > 100) throw new Error(t('Un point est raccordé à plus de 100 mètres de la position demandée. Précisez le lieu.', "A waypoint is matched more than 100 metres from the requested position. Refine the location."));
  }
  return { points, km:trip.summary.length, seconds:trip.summary.time, steps, warnings:[...warnings, ...(trip.summary.has_time_restrictions ? [t('Le trajet comporte des restrictions horaires. Vérifiez les horaires et la signalisation applicables.', "The route includes time restrictions. Check the applicable times and signs.")] : [])], hasToll:Boolean(trip.summary.has_toll), hasHighway:Boolean(trip.summary.has_highway), hasFerry:Boolean(trip.summary.has_ferry) };
}
export async function calculateRoute(places, vehicle, prefs, signal) {
  const error = vehicleError(vehicle);
  if (error) throw new Error(error);
  if (!Array.isArray(places) || places.length < 2 || places.length > 5 || places.some(p => !p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat)>90 || Math.abs(p.lon)>180)) throw new Error(t('Choisissez deux à cinq lieux aux coordonnées valides.', "Choose two to five places with valid coordinates."));
  if (!prefs || ['tolls','highways','ferries','shorter','alternatives'].some(k => typeof prefs[k] !== 'boolean')) throw new Error(t('Les préférences de trajet sont invalides.', "The route preferences are invalid."));
  if (signal?.aborted) throw new DOMException(t('Calcul annulé.', "Calculation cancelled."), 'AbortError');
  const language = prefs.language === undefined ? 'fr-FR' : prefs.language;
  if (!languages.includes(language)) throw new Error(t('La langue des instructions est invalide.', "The instruction language is invalid."));
  const costing = ['bus','articulated'].includes(vehicle.type) ? 'bus' : ['car','van','camper'].includes(vehicle.type) ? 'auto' : vehicle.type === 'motorcycle' ? 'motorcycle' : 'truck';
  const options = { height:vehicle.height, width:vehicle.width, length:vehicle.length, weight:vehicle.weight, top_speed:vehicle.speed,
    use_tolls:prefs.tolls ? 1 : 0, use_highways:prefs.highways ? 1 : 0, use_ferry:prefs.ferries ? 1 : 0, use_distance:prefs.shorter ? 1 : 0,
    ignore_restrictions:false, ignore_access:false, ignore_oneways:false };
  // MotorcycleCost does not implement dimensional or weight access restrictions.
  if (costing === 'motorcycle') for (const key of ['height','width','length','weight']) delete options[key];
  if (costing === 'truck') Object.assign(options,{axle_load:vehicle.axle, axle_count:vehicle.axles, hazmat:vehicle.hazmat, hgv_no_access_penalty:43200});
  const body = {locations:places.map(p => ({lat:p.lat,lon:p.lon,type:'break',search_filter:{exclude_restricted:true}})), costing, costing_options:{[costing]:options}, units:'kilometers', language, alternates:prefs.alternatives && places.length === 2 ? 2 : 0};
  const warnings = [];
  if (costing === 'auto') warnings.push(t('Profil automobile : dimensions et poids transmis au moteur, sans prise en charge des restrictions de charge ou de nombre d’essieux.', "Car profile: dimensions and weight are sent to the engine; axle load and axle count restrictions are not supported."));
  if (vehicle.type === 'van') warnings.push(t('Le profil automobile ne distingue pas les autorisations propres aux véhicules de livraison ou au transport de marchandises.', "The car profile does not distinguish permissions specific to delivery or goods vehicles."));
  if (vehicle.type === 'camper') warnings.push(t('Le profil automobile ne distingue pas les restrictions propres aux camping-cars.', "The car profile does not distinguish restrictions specific to motorhomes."));
  if (costing === 'motorcycle') warnings.push(t('Profil moto expérimental : dimensions, poids et restrictions d’essieux ne sont pas pris en charge.', "Experimental motorcycle profile: dimensions, weight and axle restrictions are not supported."));
  if (vehicle.type === 'coach') warnings.push(t('Autocar calculé avec le profil poids lourd conservateur, sans accès privilégié aux voies bus.', "Coach route calculated using the conservative truck profile, without privileged access to bus lanes."));
  if (costing === 'bus') warnings.push(t('Le profil bus prend en compte dimensions et poids. Les restrictions de charge et de nombre d’essieux ne sont pas prises en charge par ce profil.', "The bus profile considers dimensions and weight. Axle load and axle count restrictions are not supported by this profile."));
  if (prefs.alternatives && places.length > 2) warnings.push(t('Les alternatives ne sont pas disponibles avec des étapes intermédiaires.', "Alternative routes are unavailable with intermediate stops."));
  const perform = async () => {
    if (signal?.aborted) throw new DOMException(t('Calcul annulé.', "Calculation cancelled."), 'AbortError');
    takeQuota();
    let response;
    try { response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Client-Id':'duperopope.github.io/caproute'},body:JSON.stringify(body),signal}); }
    catch (e) { if (e.name === 'AbortError') throw e; throw new Error(t('Le service de calcul est inaccessible. Vérifiez votre connexion.', "The routing service is unreachable. Check your connection.")); }
    if (!response.ok) throw new Error(response.status === 429 ? t('Le service est temporairement saturé. Réessayez plus tard.', "The service is temporarily overloaded. Try again later.") : t('Le service n’a pas pu calculer ce trajet (', "The service could not calculate this route (")+response.status+').');
    let data;
    try { data = await response.json(); } catch { throw new Error(t('La réponse du service est illisible.', "The service response cannot be read.")); }
    if (data.error || data.warnings?.length) throw new Error(t('Le moteur refuse ce trajet ou signale des paramètres non respectés.', "The engine rejected this route or reported parameters that were not respected."));
    const routes = [parseTrip(data.trip,places,warnings)];
    if (Array.isArray(data.alternates)) for (const alt of data.alternates) routes.push(parseTrip(alt.trip,places,warnings));
    for (const route of routes) {
      if (!prefs.tolls && route.hasToll) route.warnings.push(t('Ce trajet comporte un péage malgré la préférence d’évitement.', "This route includes a toll despite the avoidance preference."));
      if (!prefs.highways && route.hasHighway) route.warnings.push(t('Ce trajet comporte une autoroute malgré la préférence d’évitement.', "This route includes a motorway despite the avoidance preference."));
      if (!prefs.ferries && route.hasFerry) route.warnings.push(t('Ce trajet comporte une traversée en ferry malgré la préférence d’évitement.', "This route includes a ferry despite the avoidance preference."));
    }
    return routes;
  };
  if (globalThis.navigator?.locks) return navigator.locks.request('caproute-routing-quota', {signal}, perform);
  return perform();
}
