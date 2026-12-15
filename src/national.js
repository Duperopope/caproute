export const NATIONAL_SOURCE='https://transport.data.gouv.fr/datasets/evenements-routiers-sur-le-reseau-routier-national-non-concede';
export function normalizeNational(data, now=Date.now()) {
 if(data?.schemaVersion!==1 || !Array.isArray(data.events) || !Number.isFinite(Date.parse(data.updatedAt))) throw new Error('Données nationales invalides');
 const age=now-Date.parse(data.updatedAt);
 const stale=age>2*60*60*1000 || age< -5*60*1000;
 return {...data,status:stale?'stale':'available',kind:'incidents',congestionAvailable:false,
  message:stale?'Bulletin ancien. Vérifiez les informations officielles avant le départ.':'Événements Bison Futé. Bulletin national actualisé environ chaque heure, hors réseau concédé.',
  events:data.events.filter(e=>Number.isFinite(e.lat)&&Number.isFinite(e.lon)&&Math.abs(e.lat)<=90&&Math.abs(e.lon)<=180&&(!e.end||!Number.isFinite(Date.parse(e.end))||Date.parse(e.end)>=now))};
}
export async function loadNational(signal) {
 const controller=new AbortController();const abort=()=>controller.abort(signal?.reason);if(signal?.aborted)abort();signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>controller.abort(),15000);
 try {
  const base=import.meta.env?.BASE_URL || '/';
  const response=await fetch(base+'data/national.json',{signal:controller.signal,cache:'no-cache',credentials:'omit'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  return normalizeNational(await response.json());
 } catch(error) {
  if(signal?.aborted)throw error;
  return {status:'unavailable',events:[],updatedAt:null,observedAt:new Date().toISOString(),source:NATIONAL_SOURCE,sourceLabel:'Bison Futé / DIR',kind:'incidents',congestionAvailable:false,message:'Le bulletin national est indisponible. Les conditions de circulation restent inconnues.'};
 } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
