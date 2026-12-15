/** Métropole de Lyon · Licence Ouverte 2.0. Daily roadworks, not congestion. */
export const TRAFFIC_SOURCE = 'https://www.data.gouv.fr/datasets/chantiers-perturbants-de-la-metropole-de-lyon';
export const TRAFFIC_URL = 'https://data.grandlyon.com/geoserver/wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&typeNames=metropole-de-lyon:pvo_patrimoine_voirie.pvochantierperturbant&count=5000';
const text = value => typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : '';
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && Number.isFinite(Date.parse(value)) ? value : null;
function coordinates(geometry) {
  if (!geometry || !['Polygon','MultiPolygon','Point','LineString','MultiLineString'].includes(geometry.type)) return [];
  const points=[];
  function visit(v) {
    if (!Array.isArray(v)) return;
    if (v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
      if (Number.isFinite(v[0]) && Number.isFinite(v[1]) && Math.abs(v[0])<=180 && Math.abs(v[1])<=90) points.push(v);
    } else v.forEach(visit);
  }
  visit(geometry.coordinates);
  return points;
}
export function parseTraffic(data, now = new Date()) {
  if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) throw new Error('Données de travaux invalides.');
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(now);
  const events = data.features.flatMap(feature => {
    const p = feature.properties || {}, points = coordinates(feature.geometry);
    if (!points.length) return [];
    const start=date(p.debutchantier), end=date(p.finchantier);
    if (end && end < today) return [];
    const xs=points.map(v=>v[0]), ys=points.map(v=>v[1]);
    const phase=start && start>today ? 'planned' : start ? 'current' : 'unknown';
    return [{id:String(feature.id || p.gid),lat:(Math.min(...ys)+Math.max(...ys))/2,lon:(Math.min(...xs)+Math.max(...xs))/2,
      title:text(p.nomchantier)||'Travaux de voirie',detail:[p.typeperturbation,p.descripchantierinternet,p.precisionlocalisation].map(text).filter(Boolean).join(' · '),
      road:text(p.nom),city:text(p.commune1),category:'roadworks',start,end,phase,verification:text(p.validite)||'Non précisée',
      impact:text(p.typeperturbation),progress:text(p.avancement),importance:text(p.importance),geometry:feature.geometry}];
  });
  return {status:'available',updatedAt:now.toISOString(),observedAt:now.toISOString(),sourceUpdatedAt:null,
    source:TRAFFIC_SOURCE,sourceLabel:'Métropole de Lyon',license:'Licence Ouverte 2.0',frequency:'daily',
    coverage:'Métropole de Lyon',kind:'roadworks',congestionAvailable:false,
    message:'Chantiers publiés par la Métropole, actualisation quotidienne. La consultation ne garantit pas la validation de chaque chantier.',
    truncated:Number(data.numberMatched)>data.features.length,events};
}
/** Caller controls refresh. No GPS coordinates, credentials or user data are sent. */
export async function loadTraffic(signal) {
  const controller=new AbortController();
  const abort=()=>controller.abort(signal?.reason);
  if(signal?.aborted) abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>controller.abort(new Error('Délai dépassé')),15000);
  try {
    const response=await fetch(TRAFFIC_URL,{signal:controller.signal,credentials:'omit',headers:{Accept:'application/geo+json, application/json'}});
    if (!response.ok) throw new Error('HTTP '+response.status);
    return parseTraffic(await response.json());
  } catch(error) {
    if(signal?.aborted) throw error;
    return {status:'unavailable',updatedAt:null,observedAt:new Date().toISOString(),sourceUpdatedAt:null,source:TRAFFIC_SOURCE,
      sourceLabel:'Métropole de Lyon',license:'Licence Ouverte 2.0',frequency:'daily',kind:'roadworks',coverage:'Métropole de Lyon',
      congestionAvailable:false,events:[],message:'Les travaux sont indisponibles. L’absence de données ne signifie pas que les routes sont libres.'};
  } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
