import React, {useEffect,useRef,useState} from 'react';
import {english,t} from './i18n.js';
import {listOfflineTrips,saveOfflineTrip,deleteOfflineTrip,validateOfflineTrip} from './offlineTrips.js';
import './OfflineTrips.css';

export function OfflineTrips({trip,onRestore}) {
  const [records,setRecords]=useState([]),[busy,setBusy]=useState(true),[error,setError]=useState(''),[status,setStatus]=useState('');
  const mounted=useRef(false), lock=useRef(false);
  const date=value=>new Date(value).toLocaleString(english?'en-GB':'fr-FR',{dateStyle:'medium',timeStyle:'short'});
  const refresh=async()=>{const rows=await listOfflineTrips();if(mounted.current)setRecords(rows);};
  useEffect(()=>{
    mounted.current=true;
    refresh().catch(e=>{if(mounted.current)setError(e.message);}).finally(()=>{if(mounted.current)setBusy(false);});
    return ()=>{mounted.current=false;};
  },[]);
  async function action(run,message) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');setStatus('');
    try {await run();await refresh();if(mounted.current)setStatus(message);}
    catch(e){if(mounted.current)setError(e.message || t('Impossible de terminer cette action.','This action could not be completed.'));}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  }
  function restore(record) {
    try {const value=validateOfflineTrip(record.trip);onRestore(value);}
    catch(e){setError(e.message || t('Impossible de relire ce trajet.','This route could not be opened.'));}
  }
  return <section className="offline-trips" aria-label={t('Calculs hors connexion','Offline route calculations')} aria-busy={busy}>
    <header><h3>{t('Garder un calcul hors connexion','Keep a route offline')}</h3>
      <p>{t('Conservez le tracé, les étapes, le véhicule, les options et les instructions sur cet appareil.','Keep the route, waypoints, vehicle, options and instructions on this device.')}</p></header>
    <p className="offline-warning">{t('Les cartes, le trafic et les restrictions actualisées ne sont pas sauvegardés. Un ancien calcul peut être dépassé. Vérifiez les conditions et recalculez en ligne avant le départ.','Map tiles, traffic and current restrictions are not saved. An old calculation may be out of date. Check conditions and recalculate online before departure.')}</p>
    <p className="offline-small">{t('Ces données contiennent les lieux précis du trajet. Elles restent dans ce navigateur et peuvent être effacées par celui-ci. Aucune sauvegarde distante. Jusqu’à 20 trajets.','These records contain precise route locations. They stay in this browser and may be cleared by it. There is no remote backup. Up to 20 routes.')}</p>
    {trip && <p className="offline-small">{t('Calcul proposé du ','Current calculation from ')}{Number.isFinite(Date.parse(trip.calculatedAt))?date(trip.calculatedAt):t('date inconnue','unknown date')}</p>}
    <button className="offline-button offline-primary" type="button" disabled={busy || !trip} onClick={()=>action(()=>saveOfflineTrip(trip),t('Calcul sauvegardé sur cet appareil.','Calculation saved on this device.'))}>{t('Sauvegarder ce calcul','Save this calculation')}</button>
    {!trip && <p className="offline-small">{t('Calculez un itinéraire pour pouvoir le sauvegarder.','Calculate a route before saving it.')}</p>}
    {error && <div className="offline-error" role="alert"><p>{error}</p><button className="offline-button" type="button" disabled={busy} onClick={()=>action(async()=>{},t('Liste actualisée.','List refreshed.'))}>{t('Réessayer','Retry')}</button></div>}
    <p role="status" className="offline-small">{busy?t('Chargement…','Loading…'):status}</p>
    {!busy && !error && !records.length && <p>{t('Aucun calcul conservé.','No saved calculations.')}</p>}
    <ul className="offline-list">{records.map(record=><li key={String(record.id)}>
      {record.corrupt?<p className="offline-error">{t('Sauvegarde illisible. Vous pouvez la supprimer.','Unreadable record. You can delete it.')}</p>:<>
        <strong>{record.trip.places[0].name} → {record.trip.places.at(-1).name}</strong>
        <span>{record.trip.vehicle.name} · {record.trip.places.length} {t('points','waypoints')}</span>
        <span>{t('Calcul du ','Calculated ')}<time dateTime={record.trip.calculatedAt}>{date(record.trip.calculatedAt)}</time></span>
        <span>{t('Sauvegardé le ','Saved ')}<time dateTime={record.savedAt}>{date(record.savedAt)}</time></span>
        <p className="offline-small">{t('Lecture du calcul conservé, sans actualisation.','Opens the saved calculation without updating it.')}</p>
      </>}
      <div className="offline-actions">
        {!record.corrupt && <button className="offline-button" type="button" disabled={busy} onClick={()=>restore(record)}>{t('Relire le calcul','Open saved calculation')}</button>}
        <button className="offline-button offline-delete" type="button" disabled={busy} onClick={()=>action(()=>deleteOfflineTrip(record.id),t('Sauvegarde supprimée.','Saved calculation deleted.'))}>{t('Supprimer','Delete')}</button>
      </div>
    </li>)}</ul>
  </section>;
}
