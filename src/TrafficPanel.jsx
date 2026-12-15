import React,{useEffect,useMemo,useState,useCallback} from 'react';
import {loadTraffic} from './traffic.js';
import {loadNational} from './national.js';
import './TrafficPanel.css';
import {english,t} from './i18n.js';
const labels={roadworks:t('Travaux','Roadworks'),national:t('France · événements','France · events'),europe:t('Allemagne · fermetures','Germany · closures'),limit:t('Gabarits','Clearance limits'),parking:t('Stationnement PL','Truck parking')};
const fields={height:t('Hauteur','Height'),width:t('Largeur','Width'),length:t('Longueur','Length'),weight:t('Poids','Weight'),axle:t('Essieu','Axle load')};
function routeIndex(points){
 const cell=.004,index=new Map();
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];if(![...a,...b].every(Number.isFinite))continue;
  // Bound the spatial index to the coverage of France and Germany.
  if(Math.max(a[0],b[0])<40 || Math.min(a[0],b[0])>56 || Math.max(a[1],b[1])< -6 || Math.min(a[1],b[1])>16 || Math.abs(a[1]-b[1])>180)continue;
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))/cell));
  for(let n=0;n<=steps;n++){
   const x=Math.floor((a[1]+(b[1]-a[1])*n/steps)/cell),y=Math.floor((a[0]+(b[0]-a[0])*n/steps)/cell);
   for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){const k=(x+dx)+','+(y+dy);if(!index.has(k))index.set(k,new Set());index.get(k).add(i);}
  }
 }
 return point=>{
  const ids=index.get(Math.floor(point[1]/cell)+','+Math.floor(point[0]/cell));let best=Infinity;
  for(const i of ids||[]){const a=points[i-1],b=points[i],scale=111195*Math.cos(point[0]*Math.PI/180),dx=(b[1]-a[1])*scale,dy=(b[0]-a[0])*111195,x=(point[1]-a[1])*scale,y=(point[0]-a[0])*111195,t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy)||0));best=Math.min(best,Math.hypot(x-t*dx,y-t*dy));}
  return best;
 };
}
const dated=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString(english?'en-GB':'fr-FR',{dateStyle:'short',timeStyle:'short'}):t('Non disponible','Unavailable');
export function useTraffic(points=[],vehicle={},transit=false){
 const [revision,setRevision]=useState(0),[state,setState]=useState({loading:true,works:null,national:null,gabarits:null,europe:null,rest:null,error:null});
 const refresh=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{
  const c=new AbortController();setState(s=>({...s,loading:true}));
  const base=import.meta.env?.BASE_URL||'/';
  const g=fetch(base+'data/gabarits.json',{signal:c.signal,credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Gabarits indisponibles');return r.json();}).then(d=>{if(!Array.isArray(d.limits)||!Array.isArray(d.parking))throw Error('Données de gabarit invalides');return d;});
  const snapshot=(name,key)=>fetch(base+'data/'+name+'.json',{signal:c.signal,credentials:'omit',cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Snapshot unavailable');return r.json();}).then(d=>{if(!Array.isArray(d[key])||!Number.isFinite(Date.parse(d.updatedAt)))throw Error('Invalid snapshot');return {...d,status:name==='europe'&&Date.now()-Date.parse(d.observedAt||d.updatedAt)>2*3600000?'stale':'available'};});
  Promise.allSettled([loadTraffic(c.signal),loadNational(c.signal),g,transit?null:snapshot('europe','events'),transit?null:snapshot('rest','parking')]).then(r=>{if(!c.signal.aborted)setState({loading:false,works:r[0].value||null,national:r[1].value||null,gabarits:r[2].value||null,europe:r[3].value||{status:'unavailable'},rest:r[4].value||{status:'unavailable'},error:r.some(x=>x.status==='rejected')?t('Une source est indisponible.','A source is unavailable.'):null});});
  return()=>c.abort();
 },[revision,transit]);
 const all=useMemo(()=>[
 ...(state.works?.events||[]).map(e=>({...e,id:'works:'+e.id,category:'roadworks'})),
 ...(state.national?.events||[]).map(e=>({...e,id:'national:'+e.id,category:'national',stale:state.national.status==='stale'})),
 ...(state.europe?.events||[]).map(e=>({...e,id:'europe:'+e.id,category:'europe',url:e.sourceUrl,stale:state.europe.status==='stale'})),
 ...(state.rest?.parking||[]).map(e=>({...e,id:'rest:'+e.id,title:e.name||t('Aire poids lourds','Truck rest area'),detail:[Number.isFinite(e.capacity)?e.capacity+t(' places PL déclarées',' declared truck spaces'):t('Capacité non renseignée','Capacity not specified'),t('Occupation inconnue · accès et compatibilité à vérifier','Occupancy unknown · check access and suitability')].join(' · '),category:'parking',inventory:true})),
 ...(state.gabarits?.limits||[]).map(e=>{
 const exceeded=Object.keys(fields).filter(k=>Number.isFinite(e[k])&&Number.isFinite(vehicle[k])&&vehicle[k]>=e[k]);
 const detail=(e.restrictions||[]).map(r=>(fields[r.field]||r.key)+' '+r.raw+(r.conditional?t(' (conditionnel)',' (conditional)'):'')).join(' · ');
 return {...e,id:'limit:'+e.id,title:e.name||t('Restriction cartographiée','Mapped restriction'),detail,category:'limit',exceeded,checkRequired:true};
 }),
 ...(state.gabarits?.parking||[]).map(e=>({...e,id:'parking:'+e.id,title:e.name||t('Stationnement poids lourds','Truck parking'),detail:[t('Accès ','Access ')+(e.raw?.access||t('non renseigné','not specified')),e.raw?.['capacity:hgv']?e.raw['capacity:hgv']+t(' place(s) PL',' truck space(s)'):null,t('Disponibilité et compatibilité à vérifier','Check availability and suitability')].filter(Boolean).join(' · '),category:'parking'}))
 ].filter(e=>Number.isFinite(e.lat)&&Number.isFinite(e.lon)&&(!transit||e.category!=='parking')),[transit,state.works,state.national,state.gabarits,state.europe,state.rest,vehicle.height,vehicle.width,vehicle.length,vehicle.weight,vehicle.axle]);
 const proximity=useMemo(()=>routeIndex(points),[points]);
 const near=useMemo(()=>points.length<2?[]:all.flatMap(e=>{
  const samples=e.category==='limit'?(e.points||[[e.lat,e.lon]]):[[e.lat,e.lon]];
  let distance=Infinity;for(const p of samples)distance=Math.min(distance,proximity(p));
  return distance<=(e.category==='limit'?20:200)?[{...e,distance:Math.round(distance)}]:[];
 }).sort((a,b)=>a.distance-b.distance),[all,proximity,points]);
 return {...state,all,near,parking:all.filter(e=>e.category==='parking'),limits:all.filter(e=>e.category==='limit'),refresh,hasRoute:points.length>1};
}
export function TrafficPanel({traffic,onFocus,onAddStop,transit=false,restrictions=false}){
 const [filter,setFilter]=useState(restrictions?'limit':'all'),[query,setQuery]=useState(''),[nearOnly,setNearOnly]=useState(restrictions || traffic.hasRoute),[count,setCount]=useState(30);
 const nationalMessage = english ? (traffic.national?.status==='stale'?'This bulletin is old. Check official information before departure.':traffic.national?.status==='unavailable'?'The national bulletin is unavailable. Road conditions remain unknown.':'Bison Futé events, updated approximately hourly on the national non-concession network.') : traffic.national?.message;
 const q=query.toLocaleLowerCase('fr-FR');
 const matches=(nearOnly&&traffic.hasRoute?traffic.near:traffic.all).filter(e=>(filter==='all'||filter===e.category)&&[e.title,e.detail,e.road,e.city].join(' ').toLocaleLowerCase('fr-FR').includes(q));
 const rows=restrictions?[...matches].sort((a,b)=>Number(!!b.exceeded?.length)-Number(!!a.exceeded?.length)):matches;
 function reset(){setFilter('all');setQuery('');setNearOnly(false);setCount(30);}
 return <div className="traffic-panel">
  <div className="traffic-tools"><p>{transit?t('Voirie autour des lignes','Roads around the lines'):t('Préparer le passage','Plan your passage')}<small>{t('Travaux, événements et points à contrôler','Roadworks, events and points to check')}</small></p><button type="button" disabled={traffic.loading} onClick={traffic.refresh}>{traffic.loading?t('Actualisation…','Refreshing…'):t('Actualiser','Refresh')}</button></div>
  <p className="traffic-notice">{transit?'Chantiers, gabarits lyonnais et événements routiers.':t('Travaux et gabarits lyonnais, événements nationaux français, fermetures de six axes allemands et aires PL françaises. Couverture partielle, sans congestion en direct.','Lyon roadworks and clearance limits, French national events, closures on six German motorways and French truck rest areas. Partial coverage, without live congestion.')}</p>
  {(traffic.works?.status==='unavailable'||traffic.national?.status==='unavailable'||traffic.national?.status==='stale')&&<p role="status" className="notice">{traffic.works?.status==='unavailable'?t('Travaux lyonnais indisponibles. ','Lyon roadworks unavailable. '):''}{traffic.national?.status!=='available'?nationalMessage:''}</p>}
  {!transit&&(traffic.europe?.status==='stale'||traffic.europe?.status==='unavailable')&&<p role="status" className="traffic-notice">{traffic.europe.status==='stale'?t('Bulletin allemand collecté il y a plus de deux heures. Consultez la source avant de partir.','The German bulletin was collected over two hours ago. Check the source before departure.'):t('Bulletin allemand indisponible.','German bulletin unavailable.')}</p>}
  {!transit&&traffic.rest?.status==='unavailable'&&<p role="status" className="traffic-notice">{t('Inventaire des aires PL indisponible.','Truck rest area inventory unavailable.')}</p>}
  <label className="traffic-search">{t('Rechercher une route ou une commune','Search for a road or town')}<input value={query} onChange={e=>{setQuery(e.target.value);setCount(30);}} placeholder={t("A7, Lyon, travaux…","A7, Lyon, roadworks…")} type="search"/></label>
  <div className="traffic-filters" role="group" aria-label={t("Type d’information","Information type")}>{Object.entries({all:t('Tout','All'),...labels}).filter(([key])=>!transit||!['europe','parking'].includes(key)).map(([key,label])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>{setFilter(key);setCount(30);}}>{label}</button>)}</div>
  {traffic.hasRoute&&<label className="traffic-near"><input type="checkbox" checked={nearOnly} onChange={e=>{setNearOnly(e.target.checked);setCount(30);}}/>{t("À proximité du parcours","Near the route")} ({traffic.near.length})</label>}
  <div className="traffic-count"><span role="status">{rows.length} {t("point","point")}{rows.length>1?'s':''}</span><button type="button" onClick={reset}>{t('Réinitialiser','Reset')}</button></div>
  <p className="traffic-notice">{t('La proximité du tracé ne confirme ni le sens concerné, ni une fermeture. Gabarits repérés à moins de 20 m, autres points à moins de 200 m. Vérifiez la signalisation et les accès.','Proximity to the route does not confirm the affected direction or a closure. Clearance limits are within 20 m and other points within 200 m. Check road signs and access.')}</p>
  {traffic.error&&<p role="status">{traffic.error}</p>}
  {!rows.length&&<p className="traffic-empty">{traffic.loading?t('Chargement des informations…','Loading information…'):t('Aucun point ne correspond à cette sélection. Cela ne garantit pas une route libre.','No points match these filters. This does not guarantee a clear road.')}</p>}
  <ul className="traffic-list">{rows.slice(0,count).map(e=><li key={e.id}>
   <span className={'traffic-kind '+e.category}>{labels[e.category]}{e.stale?t(' · Bulletin ancien',' · Old bulletin'):''}</span>
   <h3>{e.title}</h3>{(e.road||e.city)&&<p className="traffic-address">{[e.road,e.city].filter(Boolean).join(' · ')}</p>}
   <p>{e.detail||t('Consultez la source pour les précisions.','Check the source for details.')}</p>
   {e.category==='europe'&&<p className="traffic-dates">{e.displayType==='CLOSURE_ENTRY_EXIT'?t('Bretelle ou échangeur concerné, pas nécessairement toute l’autoroute.','Ramp or interchange affected, not necessarily the entire motorway.'):t('Fermeture signalée : consultez le détail du périmètre.','Reported closure: check the affected section.')} {e.phase==='planned'?t('Prévue.','Planned.'):e.phase==='unknown'?t('Période à vérifier dans la description allemande.','Check the period in the German description.'):''}{e.direction?' · '+e.direction:''}</p>}
   {e.category==='limit'&&<p className="traffic-check">{e.exceeded?.length?t('Profil au seuil cartographié ou au-dessus · ','Profile at or above the mapped limit · ')+e.exceeded.map(k=>fields[k]).join(', ')+'. ':''}{e.conditional?t('Restriction conditionnelle. ','Conditional restriction. '):''}{t('Application au véhicule et au sens à contrôler.','Check whether this applies to your vehicle and direction.')}</p>}
   {(e.start||e.end)&&<p className="traffic-dates">{e.start?t('À partir du ','From ')+dated(e.start):''}{e.end?t(' · Jusqu’au ',' · Until ')+dated(e.end):''}</p>}
   {e.inventory&&<p className="traffic-dates">{t('Inventaire du ','Inventory dated ')+dated(e.sourceUpdatedAt||traffic.rest?.sourceUpdatedAt)} · {t('Capacité totale, jamais un nombre de places libres.','Total capacity, never the number of available spaces.')}</p>}
   {e.verification&&<p className="traffic-dates">Source · {e.verification}</p>}
   <div className="traffic-actions"><button type="button" onClick={()=>onFocus(e)}>{t('Voir sur la carte','Show on map')}</button>{e.category==='parking'&&onAddStop&&<button type="button" onClick={()=>onAddStop({name:e.title,lat:e.lat,lon:e.lon})}>{t('Ajouter en étape','Add as a stop')}</button>}{e.url&&<a href={e.url} target="_blank" rel="noreferrer">{t('Fiche source','Source record')}</a>}{Number.isFinite(e.distance)&&<span>{e.distance} {t("m du tracé","m from the route")}</span>}</div>
  </li>)}</ul>
  {rows.length>count&&<button type="button" className="traffic-more" onClick={()=>setCount(c=>c+30)}>{t('Afficher 30 points supplémentaires','Show 30 more points')}</button>}
  <details className="traffic-sources"><summary>{t('Sources et fraîcheur des données','Sources and data freshness')}</summary>
   <p><a href={traffic.works?.source||'https://data.grandlyon.com/'} target="_blank" rel="noreferrer">Métropole de Lyon</a> · {t("Travaux publiés quotidiennement. Consultation","Roadworks published daily. Retrieved")} {dated(traffic.works?.updatedAt)}. {traffic.works?.status==='unavailable'?t('Source indisponible.','Source unavailable.'):''}</p>
   <p><a href={traffic.national?.source||'https://www.bison-fute.gouv.fr/'} target="_blank" rel="noreferrer">Bison Futé / DIR</a> · {t("Réseau national non concédé. Bulletin","National non-concession road network. Bulletin")} {dated(traffic.national?.updatedAt)}. {nationalMessage}</p>
   {!transit&&<><p><a href={traffic.europe?.source||'https://www.autobahn.de/'} target="_blank" rel="noreferrer">Die Autobahn GmbH</a> · A5, A6, A8, A61, A81, A98. {t('Fermetures et bretelles. Collecte','Closures and ramps. Retrieved')} {dated(traffic.europe?.observedAt||traffic.europe?.updatedAt)}. {t('La collecte n’est pas une date de publication du fournisseur. Description originale en allemand.','Retrieval is not the provider’s publication time. Original description in German.')} {traffic.europe?.license||'GeoNutzV'}.</p>
   <p><a href={traffic.rest?.source||'https://www.bison-fute.gouv.fr/action-e.html'} target="_blank" rel="noreferrer">Bison Futé · {t('Aires PL','Truck rest areas')}</a> · {t('Autoroutes françaises concédées, inventaire non exhaustif du','French concession motorways, incomplete inventory dated')} {dated(traffic.rest?.sourceUpdatedAt)}. {t('Collecte','Retrieved')} {dated(traffic.rest?.updatedAt)}. {t('Aucune occupation en direct ; les capacités ne garantissent pas une place ni l’accès au véhicule.','No live occupancy; capacities do not guarantee a space or vehicle access.')} {traffic.rest?.license}</p></>}
   <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · {t("Gabarits et stationnements autour de Lyon. Extrait","Clearance limits and parking around Lyon. Snapshot")} {dated(traffic.gabarits?.sourceUpdatedAt)}. {t("Les données peuvent être incomplètes. Aucune occupation en temps réel.","Data may be incomplete. No real-time occupancy.")}</p>
   <p>{t('Les événements ne sont pas intégrés automatiquement au calcul du trajet ou de son temps. Le niveau de congestion n’est pas disponible.','Events are not automatically included in route or travel time calculations. Congestion levels are unavailable.')}</p>
  </details>
 </div>;
}
