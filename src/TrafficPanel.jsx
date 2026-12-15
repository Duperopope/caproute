import React,{useEffect,useMemo,useState,useCallback} from 'react';
import {loadTraffic} from './traffic.js';
import {loadNational} from './national.js';
import './TrafficPanel.css';
const labels={roadworks:'Travaux',national:'Événements nationaux',limit:'Gabarits',parking:'Stationnement PL'};
const fields={height:'Hauteur',width:'Largeur',length:'Longueur',weight:'Poids',axle:'Essieu'};
function routeIndex(points){
 const cell=.004,index=new Map();
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];if(![...a,...b].every(Number.isFinite))continue;
  // All current proximity datasets cover mainland France. Avoid indexing the rest of the world.
  if(Math.max(a[0],b[0])<40 || Math.min(a[0],b[0])>52 || Math.max(a[1],b[1])< -6 || Math.min(a[1],b[1])>11 || Math.abs(a[1]-b[1])>180)continue;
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
const dated=v=>v?new Date(v).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'Non disponible';
export function useTraffic(points=[],vehicle={}){
 const [revision,setRevision]=useState(0),[state,setState]=useState({loading:true,works:null,national:null,gabarits:null,error:null});
 const refresh=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{
  const c=new AbortController();setState(s=>({...s,loading:true}));
  const base=import.meta.env?.BASE_URL||'/';
  const g=fetch(base+'data/gabarits.json',{signal:c.signal,credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Gabarits indisponibles');return r.json();}).then(d=>{if(!Array.isArray(d.limits)||!Array.isArray(d.parking))throw Error('Données de gabarit invalides');return d;});
  Promise.allSettled([loadTraffic(c.signal),loadNational(c.signal),g]).then(r=>{if(!c.signal.aborted)setState({loading:false,works:r[0].value||null,national:r[1].value||null,gabarits:r[2].value||null,error:r.some(x=>x.status==='rejected')?'Une source est indisponible.':null});});
  return()=>c.abort();
 },[revision]);
 const all=useMemo(()=>[
 ...(state.works?.events||[]).map(e=>({...e,id:'works:'+e.id,category:'roadworks'})),
 ...(state.national?.events||[]).map(e=>({...e,id:'national:'+e.id,category:'national',stale:state.national.status==='stale'})),
 ...(state.gabarits?.limits||[]).map(e=>{
 const exceeded=Object.keys(fields).filter(k=>Number.isFinite(e[k])&&Number.isFinite(vehicle[k])&&vehicle[k]>=e[k]);
 const detail=(e.restrictions||[]).map(r=>(fields[r.field]||r.key)+' '+r.raw+(r.conditional?' (conditionnel)':'')).join(' · ');
 return {...e,id:'limit:'+e.id,title:e.name||'Restriction cartographiée',detail,category:'limit',exceeded,checkRequired:true};
 }),
 ...(state.gabarits?.parking||[]).map(e=>({...e,id:'parking:'+e.id,title:e.name||'Stationnement poids lourds',detail:['Accès '+(e.raw?.access||'non renseigné'),e.raw?.['capacity:hgv']?e.raw['capacity:hgv']+' place(s) PL':null,'Disponibilité et compatibilité à vérifier'].filter(Boolean).join(' · '),category:'parking'}))
 ].filter(e=>Number.isFinite(e.lat)&&Number.isFinite(e.lon)),[state.works,state.national,state.gabarits,vehicle.height,vehicle.width,vehicle.length,vehicle.weight,vehicle.axle]);
 const proximity=useMemo(()=>routeIndex(points),[points]);
 const near=useMemo(()=>points.length<2?[]:all.flatMap(e=>{
  const samples=e.category==='limit'?(e.points||[[e.lat,e.lon]]):[[e.lat,e.lon]];
  let distance=Infinity;for(const p of samples)distance=Math.min(distance,proximity(p));
  return distance<=(e.category==='limit'?20:200)?[{...e,distance:Math.round(distance)}]:[];
 }).sort((a,b)=>a.distance-b.distance),[all,proximity,points]);
 return {...state,all,near,parking:all.filter(e=>e.category==='parking'),limits:all.filter(e=>e.category==='limit'),refresh,hasRoute:points.length>1};
}
export function TrafficPanel({traffic,onFocus,transit=false,restrictions=false}){
 const [filter,setFilter]=useState(restrictions?'limit':'all'),[query,setQuery]=useState(''),[nearOnly,setNearOnly]=useState(restrictions || traffic.hasRoute),[count,setCount]=useState(30);
 const q=query.toLocaleLowerCase('fr-FR');
 const rows=(nearOnly&&traffic.hasRoute?traffic.near:traffic.all).filter(e=>(filter==='all'||filter===e.category)&&[e.title,e.detail,e.road,e.city].join(' ').toLocaleLowerCase('fr-FR').includes(q));
 function reset(){setFilter('all');setQuery('');setNearOnly(false);setCount(30);}
 return <div className="traffic-panel">
  <div className="traffic-tools"><p>{transit?'Voirie autour des lignes':'Préparer le passage'}<small>Travaux, événements et points à contrôler</small></p><button type="button" disabled={traffic.loading} onClick={traffic.refresh}>{traffic.loading?'Actualisation…':'Actualiser'}</button></div>
  <p className="traffic-notice">Travaux et gabarits autour de Lyon, événements du réseau national français non concédé. La congestion en direct n’est pas incluse.</p>
  {(traffic.works?.status==='unavailable'||traffic.national?.status==='unavailable'||traffic.national?.status==='stale')&&<p role="status" className="notice">{traffic.works?.status==='unavailable'?'Travaux lyonnais indisponibles. ':''}{traffic.national?.status!=='available'?traffic.national?.message:''}</p>}
  <label className="traffic-search">Rechercher une route ou une commune<input value={query} onChange={e=>{setQuery(e.target.value);setCount(30);}} placeholder="A7, Lyon, travaux…" type="search"/></label>
  <div className="traffic-filters" role="group" aria-label="Type d’information">{Object.entries({all:'Tout',...labels}).map(([key,label])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>{setFilter(key);setCount(30);}}>{label}</button>)}</div>
  {traffic.hasRoute&&<label className="traffic-near"><input type="checkbox" checked={nearOnly} onChange={e=>{setNearOnly(e.target.checked);setCount(30);}}/>À proximité du parcours ({traffic.near.length})</label>}
  <div className="traffic-count"><span role="status">{rows.length} point{rows.length>1?'s':''}</span><button type="button" onClick={reset}>Réinitialiser</button></div>
  <p className="traffic-notice">La proximité du tracé ne confirme ni le sens concerné, ni une fermeture. Gabarits repérés à moins de 20 m, autres points à moins de 200 m. Vérifiez la signalisation et les accès.</p>
  {traffic.error&&<p role="status">{traffic.error}</p>}
  {!rows.length&&<p className="traffic-empty">{traffic.loading?'Chargement des informations…':'Aucun point ne correspond à cette sélection. Cela ne garantit pas une route libre.'}</p>}
  <ul className="traffic-list">{rows.slice(0,count).map(e=><li key={e.id}>
   <span className={'traffic-kind '+e.category}>{labels[e.category]}{e.stale?' · Bulletin ancien':''}</span>
   <h3>{e.title}</h3>{(e.road||e.city)&&<p className="traffic-address">{[e.road,e.city].filter(Boolean).join(' · ')}</p>}
   <p>{e.detail||'Consultez la source pour les précisions.'}</p>
   {e.category==='limit'&&<p className="traffic-check">{e.exceeded?.length?'Profil au seuil cartographié ou au-dessus · '+e.exceeded.map(k=>fields[k]).join(', ')+'. ':''}{e.conditional?'Restriction conditionnelle. ':''}Application au véhicule et au sens à contrôler.</p>}
   {(e.start||e.end)&&<p className="traffic-dates">{e.start?'À partir du '+dated(e.start):''}{e.end?' · Jusqu’au '+dated(e.end):''}</p>}
   {e.verification&&<p className="traffic-dates">Source · {e.verification}</p>}
   <div className="traffic-actions"><button type="button" onClick={()=>onFocus(e)}>Voir sur la carte</button>{e.url&&<a href={e.url} target="_blank" rel="noreferrer">Fiche source</a>}{Number.isFinite(e.distance)&&<span>À {e.distance} m du tracé</span>}</div>
  </li>)}</ul>
  {rows.length>count&&<button type="button" className="traffic-more" onClick={()=>setCount(c=>c+30)}>Afficher 30 points supplémentaires</button>}
  <details className="traffic-sources"><summary>Sources et fraîcheur des données</summary>
   <p><a href={traffic.works?.source||'https://data.grandlyon.com/'} target="_blank" rel="noreferrer">Métropole de Lyon</a> · Travaux publiés quotidiennement. Consultation {dated(traffic.works?.updatedAt)}. {traffic.works?.status==='unavailable'?'Source indisponible.':''}</p>
   <p><a href={traffic.national?.source||'https://www.bison-fute.gouv.fr/'} target="_blank" rel="noreferrer">Bison Futé / DIR</a> · Réseau national non concédé. Bulletin {dated(traffic.national?.updatedAt)}. {traffic.national?.message}</p>
   <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · Gabarits et stationnements autour de Lyon. Extrait {dated(traffic.gabarits?.sourceUpdatedAt)}. Les données peuvent être incomplètes. Aucune occupation en temps réel.</p>
   <p>Les événements ne sont pas intégrés automatiquement au calcul du trajet ou de son temps. Le niveau de congestion n’est pas disponible.</p>
  </details>
 </div>;
}
