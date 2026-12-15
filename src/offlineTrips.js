import { t } from './i18n.js';
import { vehicleError } from './routing.js';
import { distance } from './navigation.js';

export const OFFLINE_DB = 'caproute-offline-trips';
export const OFFLINE_STORE = 'trips';
export const MAX_OFFLINE_TRIPS = 20;
const MAX_BYTES = 4 * 1024 * 1024;
const invalid = () => new Error(t('Le trajet sauvegardé est incomplet ou corrompu.', 'The saved route is incomplete or corrupted.'));
const unavailable = () => new Error(t('Le stockage hors connexion est indisponible. Vérifiez les autorisations ou libérez de l’espace.', 'Offline storage is unavailable. Check permissions or free up space.'));
const text = (value, max = 500) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\p{Cc}]/u.test(value)) throw invalid();
  return value;
};
const number = value => {
  if (!Number.isFinite(value) || value < 0) throw invalid();
  return value;
};
function date(value, now) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) throw invalid();
  const time = Date.parse(value);
  if (!Number.isFinite(time) || time > now + 5 * 60 * 1000 || new Date(time).toISOString().replace('.000Z','Z') !== value.replace('.000Z','Z')) throw invalid();
  return new Date(time).toISOString();
}
function coordinate(lat, lon) {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) throw invalid();
  return [lat, lon];
}
export function validateOfflineTrip(value, now = Date.now()) {
  try {
    if (!value || !Number.isFinite(now)) throw invalid();
    const calculatedAt = date(value.calculatedAt, now);
    if (!Array.isArray(value.places) || value.places.length < 2 || value.places.length > 5) throw invalid();
    const places = value.places.map(p => {const [lat,lon] = coordinate(p.lat,p.lon); return {name:text(p.name),lat,lon};});
    if (vehicleError(value.vehicle)) throw invalid();
    const vehicle = {name:text(value.vehicle.name,100)};
    for (const key of ['type','height','width','length','weight','axle','axles','speed','hazmat']) vehicle[key] = value.vehicle[key];
    const prefs = {};
    for (const key of ['tolls','highways','ferries','shorter','alternatives']) {
      if (typeof value.prefs?.[key] !== 'boolean') throw invalid();
      prefs[key] = value.prefs[key];
    }
    if (!['fr-FR','en-US','es-ES','de-DE','it-IT','pt-PT'].includes(value.prefs.language)) throw invalid();
    prefs.language = value.prefs.language;
    const source = value.route;
    if (!Array.isArray(source?.points) || source.points.length < 2 || source.points.length > 100000) throw invalid();
    const points = source.points.map(p => {if (!Array.isArray(p) || p.length !== 2) throw invalid(); return coordinate(...p);});
    if (!Array.isArray(source.steps) || !source.steps.length || source.steps.length > 10000) throw invalid();
    const cumulative = [0];
    for (let i=1;i<points.length;i++) cumulative.push(cumulative[i-1]+distance(points[i-1],points[i]));
    if (distance(points[0],[places[0].lat,places[0].lon])>100 || distance(points.at(-1),[places.at(-1).lat,places.at(-1).lon])>100) throw invalid();
    let lastIndex = -1, lastAt = -1;
    const steps = source.steps.map(s => {
      if (!Number.isInteger(s.index) || s.index < lastIndex || s.index < 0 || s.index >= points.length || !Number.isInteger(s.type) || s.type < 0 || number(s.at) < lastAt || Math.abs(s.at-cumulative[s.index])>1) throw invalid();
      lastIndex = s.index; lastAt = s.at;
      return {instruction:text(s.instruction,2000),verbal:text(s.verbal,2000),type:s.type,index:s.index,at:s.at,km:number(s.km),seconds:number(s.seconds)};
    });
    if (!Array.isArray(source.warnings) || source.warnings.length > 100) throw invalid();
    const route = {points,steps,km:number(source.km),seconds:number(source.seconds),warnings:source.warnings.map(w=>text(w,2000))};
    for (const key of ['hasToll','hasHighway','hasFerry']) {
      if (typeof source[key] !== 'boolean') throw invalid();
      route[key] = source[key];
    }
    const trip = {places,vehicle,prefs,route,calculatedAt};
    if (new TextEncoder().encode(JSON.stringify(trip)).length > MAX_BYTES) throw invalid();
    return trip;
  } catch { throw invalid(); }
}
function open(factory = globalThis.indexedDB) {
  return new Promise((resolve,reject) => {
    if (!factory) {reject(unavailable());return;}
    let request, settled = false;
    const fail = () => {if (!settled) {settled=true;reject(unavailable());}};
    try {request=factory.open(OFFLINE_DB,1);} catch {fail();return;}
    request.onupgradeneeded = () => {if (!request.result.objectStoreNames.contains(OFFLINE_STORE)) request.result.createObjectStore(OFFLINE_STORE,{keyPath:'id'});};
    request.onerror=fail; request.onblocked=fail;
    request.onsuccess=()=>{if (settled) request.result.close();else {settled=true;request.result.onversionchange=()=>request.result.close();resolve(request.result);}};
  });
}
async function transact(mode, operation, factory) {
  const db = await open(factory);
  try {
    return await new Promise((resolve,reject) => {
      let tx, result, failure;
      try {
        tx=db.transaction(OFFLINE_STORE,mode);
        tx.oncomplete=()=>resolve(result);
        tx.onerror=()=>{failure ||= unavailable();};
        tx.onabort=()=>reject(failure || unavailable());
        operation(tx.objectStore(OFFLINE_STORE),value=>{result=value;},error=>{failure=error;tx.abort();});
      } catch {if(tx)tx.abort();reject(unavailable());}
    });
  } finally {db.close();}
}
export async function listOfflineTrips(factory) {
  return transact('readonly',(store,done)=>{
    const request=store.getAll();
    request.onsuccess=()=>done(request.result.map(record=>{
      try {
        if(record.version!==1 || typeof record.id!=='string')throw invalid();
        const trip=validateOfflineTrip(record.trip);
        const savedAt=date(record.savedAt,Date.now());
        return {id:record.id,savedAt,trip,corrupt:false};
      } catch {return {id:record.id,corrupt:true};}
    }).sort((a,b)=>(b.savedAt || '').localeCompare(a.savedAt || '')));
  },factory);
}
export async function saveOfflineTrip(value, factory) {
  const trip=validateOfflineTrip(value);
  if(!globalThis.crypto?.randomUUID) throw unavailable();
  const record={id:crypto.randomUUID(),version:1,savedAt:new Date().toISOString(),trip};
  return transact('readwrite',(store,done,fail)=>{
    const count=store.count();
    count.onsuccess=()=>{
      if(count.result>=MAX_OFFLINE_TRIPS){fail(new Error(t('La limite de 20 trajets est atteinte. Supprimez un trajet avant de continuer.','The 20-route limit has been reached. Delete a route to continue.')));return;}
      store.add(record);done(record.id);
    };
  },factory);
}
export async function deleteOfflineTrip(id, factory) {
  if (!((typeof id==='string' && id) || (typeof id==='number' && Number.isFinite(id)))) throw invalid();
  return transact('readwrite',(store,done)=>{store.delete(id);done();},factory);
}
