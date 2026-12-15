import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Plus,ArrowDownUp,SlidersHorizontal,MapPin,Play,Navigation,ListOrdered,Trash2,X,Bookmark,Share2,ArrowRight,ChevronRight,RotateCcw,Route,TriangleAlert,Download,RefreshCw} from 'lucide-react';
import {Frame,Icon,Toggle,local,useLocal,duration,fmt,lengthLabel,register} from './Common';
import {Fleet} from './Fleet';
import {calculateRoute} from './routing';
import {PlacePicker} from './PlacePicker';
import {routeFragment,readFragment} from './sharing';
import {downloadGPX} from './gpx';
import sample from './example.json';
import './road.css';

const shared=readFragment(location.hash);
const defaultVehicle=local('vehicle',sample.vehicle);
const defaultPrefs=local('preferences',sample.prefs);
const startSample=!shared&&JSON.stringify(defaultPrefs)===JSON.stringify(sample.prefs)&&JSON.stringify(defaultVehicle)===JSON.stringify(sample.vehicle);
const titles={saved:'Mes trajets',options:'Options du trajet',directions:'Feuille de route',share:'Partager les étapes'};
const optionLabels={tolls:'Autoriser les péages',highways:'Autoriser les autoroutes',ferries:'Autoriser les ferries',shorter:'Privilégier la distance courte',alternatives:'Demander des alternatives'};
function Options({prefs,onApply}){
  const [values,set]=useState(prefs);
  return <div className="stack">
    {Object.entries(optionLabels).map(([k,label])=><Toggle key={k} label={label} checked={values[k]} onChange={b=>set({...values,[k]:b})}/>)}
    <label className="select-field">Langue des instructions<select value={values.language} onChange={e=>set({...values,language:e.target.value})}>
      {Object.entries({'fr-FR':'Français','en-US':'English','es-ES':'Español','de-DE':'Deutsch','it-IT':'Italiano','pt-PT':'Português'}).map(([key,l])=><option key={key} value={key}>{l}</option>)}
    </select></label>
    <p className="hint">Le moteur peut déroger à une préférence d’évitement. Les alternatives dépendent du réseau et nécessitent un trajet sans étape.</p>
    <button className="primary" onClick={()=>onApply(values)}>Appliquer</button>
  </div>;
}
function Share({places}){
  const [message,set]=useState('');
  const url=location.origin+location.pathname+routeFragment(places);
  async function share(){
    try{
      if(navigator.share)await navigator.share({title:'Étapes CapRoute',url});
      else {await navigator.clipboard.writeText(url);set('Lien copié.');}
    }catch(e){if(e.name!=='AbortError')set('Sélectionnez le lien pour le copier manuellement.');}
  }
  return <div className="stack copy"><p>Ce lien contient les coordonnées précises des {places.length} points. Transmettez-le uniquement à une personne de confiance. Votre véhicule et vos favoris restent privés.</p>
    <p>Le destinataire devra calculer son trajet avec son propre gabarit.</p>
    <input className="share-field" aria-label="Lien avec les coordonnées" readOnly value={url} onFocus={e=>e.target.select()}/>
    <button className="primary" onClick={share}><Share2 size={18}/>{navigator.share?'Partager ce lien':'Copier le lien'}</button>
    <span role="status">{message}</span></div>;
}
function Road(){
  const [vehicle,setVehicle]=useLocal('vehicle',sample.vehicle),[prefs,setPrefs]=useLocal('preferences',sample.prefs);
  const [favorites,saveFavorites]=useLocal('places',[]),[saved,setSaved]=useLocal('trips',[]);
  const [places,setPlaces]=useState(shared||(startSample?sample.places:[null,null]));
  const [routes,setRoutes]=useState(startSample?[sample.route]:[]);
  const [example,setExample]=useState(startSample),[index,setIndex]=useState(0);
  const [dialog,open]=useState(null),[picker,setPicker]=useState(0),[picking,setPicking]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const request=useRef(),geo=useRef(0);
  const route=routes[index],ready=places.every(Boolean),last=places.length-1;
  useEffect(()=>()=>{request.current?.abort();geo.current++;},[]);
  const reset=()=>{
    request.current?.abort();request.current=null;geo.current++;
    setBusy(false);setError('');setIndex(0);setExample(false);setRoutes([]);
    if(location.hash)history.replaceState(null,'',location.pathname);
  };
  const change=list=>{reset();setPlaces(list);};
  const choose=i=>{setPicker(i);open('place');};
  const select=p=>{
    const next=[...places];
    if(picker==='add')next.splice(last,0,p);else next[picker]=p;
    change(next);setPicking(false);open(null);
  };
  const locate=()=>{
    open(null);
    if(!navigator.geolocation){setError('Géolocalisation indisponible.');return;}
    const id=++geo.current;
    setBusy(true);setError('Recherche de position…');
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      if(geo.current!==id)return;
      if(c.accuracy>100){setError('Position trop imprécise. Sélectionnez votre emplacement sur la carte.');setBusy(false);return;}
      select({name:'Ma position',lat:c.latitude,lon:c.longitude});
    },()=>{if(geo.current===id){setBusy(false);setError('Localisation inaccessible. Vérifiez les autorisations ou choisissez un point sur la carte.');}},{timeout:13000,enableHighAccuracy:true});
  };
  const compute=async()=>{
    if(!ready||busy)return;
    reset();setBusy(true);
    const c=new AbortController();request.current=c;
    const timer=setTimeout(()=>c.abort(),30000);
    try{
      const data=await calculateRoute(places,vehicle,prefs,c.signal);
      if(request.current===c)setRoutes(data);
    }catch(e){
      if(request.current===c)setError(c.signal.aborted?'Le calcul a pris trop de temps. Réessayez.':e.message);
    }finally{
      clearTimeout(timer);
      if(request.current===c){setBusy(false);request.current=null;}
    }
  };
  const togglePlace=p=>{
    const other=favorites.filter(item=>item.lat!==p.lat||item.lon!==p.lon);
    saveFavorites(other.length===favorites.length?[p,...other]:other);
  };
  const key=ready?routeFragment(places)+JSON.stringify([vehicle,prefs]):null;
  const marked=saved.some(t=>t.key===key);
  const save=()=>setSaved(marked?saved.filter(t=>t.key!==key):[{key,places,vehicle,prefs},...saved]);
  const pickTitle=picker==='add'?'Ajouter une étape':picker===0?'Point de départ':picker===last?'Destination':'Étape '+picker;
  function modal({close,onFocus}){
    if(dialog==='place')return <PlacePicker onPick={select} onLocate={locate} onMap={()=>{close();setPicking(true);}} saved={favorites} onSave={togglePlace}/>;
    if(dialog==='options')return <Options prefs={prefs} onApply={v=>{if(JSON.stringify(v)!==JSON.stringify(prefs)){reset();setPrefs(v);}close();}}/>;
    if(dialog==='fleet')return <Fleet/>;
    if(dialog==='share')return <Share places={places}/>;
    if(dialog==='saved')return <div className="stack">
      <p className="hint">Étapes, véhicule et options enregistrés sur cet appareil. Recalculez le trajet avant de partir.</p>
      {ready&&<button className="secondary" onClick={save}><Bookmark size={18} fill={marked?'currentColor':'none'}/>{marked?'Retirer le trajet actuel':'Enregistrer le trajet actuel'}</button>}
      {saved.map(t=><div className="list-row" key={t.key}>
        <button onClick={()=>{change(t.places);setPrefs(t.prefs);setVehicle(t.vehicle);close();}}><strong>{t.places[0].name} → {t.places.at(-1).name}</strong><small>{t.vehicle.name} · {t.places.length} points</small></button>
        <Icon label={'Supprimer le trajet vers '+t.places.at(-1).name} onClick={()=>setSaved(saved.filter(item=>item.key!==t.key))}><Trash2 size={18}/></Icon>
      </div>)}
      {!saved.length&&<p>Aucun trajet enregistré.</p>}
      <button className="secondary" onClick={()=>{reset();setPrefs(sample.prefs);setVehicle(sample.vehicle);setRoutes([sample.route]);setExample(true);setPlaces(sample.places);close();}}>Charger le trajet d’exemple</button>
    </div>;
    if(dialog==='directions'&&route)return <div className="stack">
      <strong>{duration(route.seconds)} · {fmt(route.km)} km {example&&'· Exemple du '+new Date(sample.date).toLocaleDateString('fr-FR')}</strong>
      <p className="hint">Temps estimé hors bouchons et pauses. {route.hasToll?'Péages signalés. ':''}{route.hasFerry?'Traversée en ferry. ':''}Vérifiez les restrictions sur place.</p>
      {route.warnings.map((w,i)=><p key={i} className="notice">{w}</p>)}
      <button className="secondary" onClick={()=>downloadGPX(route,places)}><Download size={18}/>Exporter la trace GPX</button>
      <ol className="instructions" lang={prefs.language}>{route.steps.map((s,i)=><li key={i}><button onClick={()=>{
        const [lat,lon]=route.points[s.index];onFocus({lat,lon,title:s.instruction});
      }}><span>{i+1}</span><span>{s.instruction}<small>{s.km>0?lengthLabel(s.km*1000):'Arrivée'}</small></span><ChevronRight size={17}/></button></li>)}</ol>
    </div>;
  }
  return <Frame {...{vehicle,places,open,dialog,modal,busy,error}} titles={{...titles,place:pickTitle}}
    mapPick={picking?select:null} cancelPick={()=>setPicking(false)} resetOrigin={p=>change([{name:'Ma position',lat:p[0],lon:p[1]},...places.slice(1)])}
    saveVehicle={v=>{reset();setVehicle(v);}} language={prefs.language} points={route?.points} steps={route?.steps} seconds={route?.seconds} warnings={route?.warnings}
    badge={route?duration(route.seconds):null}>
    {({profile,preview,start,traffic})=><div className="planner">
      <div className="between heading"><h1>Mon itinéraire</h1>
        <Icon label="Nouveau trajet" onClick={()=>change([null,null])}><RotateCcw size={19}/></Icon></div>
      <div className="waypoints">
        <div className="waypoint-list">{places.map((p,i)=><div className="waypoint" key={i}>
          <button onClick={()=>choose(i)} disabled={busy}>
            {i===0?<span className="dot"/>:i===last?<MapPin size={20} fill="currentColor" className="destination"/>:<span className="way-number">{i}</span>}
            <span><small>{i===0?'Départ':i===last?'Destination':'Étape '+i}</small><strong>{p?.name||(i?'Où allez-vous ?':'Choisir le départ')}</strong></span>
          </button>
          {i!==0&&i!==last&&<Icon label={'Supprimer l’étape '+i} onClick={()=>change(places.filter((_,idx)=>i!==idx))}><X size={17}/></Icon>}
        </div>)}</div>
        <Icon label="Inverser le trajet" disabled={busy} onClick={()=>change([...places].reverse())}><ArrowDownUp size={19}/></Icon>
      </div>
      <div className="road-actions between">
        <button onClick={()=>choose('add')} disabled={busy||places.length>=5}><Plus size={19}/>Ajouter une étape</button>
        <button onClick={()=>open('options')} disabled={busy}><SlidersHorizontal size={17}/>Options</button>
      </div>
      {profile}
      {routes.length>1&&<div className="switcher">{routes.map((r,i)=><button key={i} onClick={()=>setIndex(i)} aria-pressed={i===index}>{duration(r.seconds)}<small>{fmt(r.km)} km</small></button>)}</div>}
      {route&&<div className="summary">
        <div className="between"><div className="trip-metric"><strong>{duration(route.seconds)}</strong><span>{fmt(route.km)} km</span></div>
          <div className="row"><Icon label={marked?'Retirer de mes trajets':'Enregistrer ce trajet'} aria-pressed={marked} onClick={save}><Bookmark size={19} fill={marked?'currentColor':'none'}/></Icon>
            <Icon label="Partager les étapes" onClick={()=>open('share')}><Share2 size={18}/></Icon></div>
        </div>
        <div className="summary-status">{example&&<span className="example-tag">Exemple</span>}<span>{!example&&'Arrivée vers '+new Date(Date.now()+route.seconds*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})+' · '}{example?'Estimation hors bouchons':'Hors bouchons'}</span></div>
        {!!route.warnings.length&&<p className="notice"><TriangleAlert size={16}/> {route.warnings.join(' ')}</p>}
        {traffic.near.some(e=>e.exceeded?.length>0)&&<button className="notice full" onClick={()=>open('limits')}>Restrictions à vérifier à proximité <ChevronRight size={16}/></button>}
        <div className="summary-links"><button onClick={()=>open('directions')}><ListOrdered size={18}/>Feuille de route</button>
          <button onClick={preview} aria-label="Aperçu"><Play size={16}/>Aperçu</button></div>
      </div>}
      <div className="cta-row">
        {busy?<button className="secondary full" onClick={reset}>Annuler</button>:route&&!example?<><button className="primary full" onClick={start}><Navigation size={19} fill="currentColor"/>Démarrer</button><Icon label="Recalculer" onClick={compute}><RefreshCw size={19}/></Icon></>:
          <button className="primary full" disabled={!ready} onClick={compute}><Route size={21}/>{example?'Calculer ce trajet':'Calculer l’itinéraire'}<ArrowRight size={19}/></button>}
      </div>
      <p className="legal">{route&&!example?'Valhalla · La signalisation reste prioritaire.':'Calcul via Valhalla avec vos étapes et votre gabarit.'}</p>
    </div>}
  </Frame>;
}
createRoot(document.getElementById('root')).render(<Road/>);
register();
