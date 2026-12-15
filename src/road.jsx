import {english,t as tr,locale} from './i18n.js';
import {useEffect,useRef,useState,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Plus,ArrowDownUp,SlidersHorizontal,MapPin,Play,Navigation,ListOrdered,Trash2,X,Bookmark,Share2,ArrowRight,ChevronRight,RotateCcw,Route,TriangleAlert,Download,RefreshCw,Calculator} from 'lucide-react';
import {Frame,Icon,Toggle,local,useLocal,duration,fmt,lengthLabel,register} from './Common';
import {Fleet} from './Fleet';
import {DemoGate} from './Demo';
import {RoadDemo} from './RoadDemo';
import {OfflineTrips} from './OfflineTrips';
import {CostPlanner} from './CostPlanner';
import {calculateRoute} from './routing';
import {PlacePicker} from './PlacePicker';
import {routeFragment,readFragment} from './sharing';
import {downloadGPX} from './gpx';
import original from './example.json';
import './road.css';

const examplesEN=[
  'Head southwest.',
  "Turn right onto Boulevard du Parc d’Artillerie.",
  'Turn right onto Rue Challemel-Lacour.',
  'Turn right onto Rue Saint-Jean de Dieu.',
  'Turn left onto Boulevard Chambaud de la Bruyère.',
  'Take the exit towards Paris / Genève.',
  'Keep left on D 383, Boulevard Laurent Bonnevay, towards Paris / Genève.',
  'Take exit 6.',
  'Turn left onto Avenue Roger Salengro.',
  'Turn right towards Domaine scientifique de la Doua / Théâtre Astrée Toï Toï.',
  'Your destination is on the left.'
];
const sample=!english?original:{...original,vehicle:{...original.vehicle,name:'Articulated truck'},prefs:{...original.prefs,language:'en-US'},
  route:{...original.route,steps:original.route.steps.map((s,i)=>({...s,instruction:examplesEN[i],verbal:examplesEN[i]}))}};
function restoreDraft(){
  try{
    const draft=sessionStorage.getItem('caproute-language-draft');
    sessionStorage.removeItem('caproute-language-draft');
    if(draft)return JSON.parse(draft);
  }catch{}
  return null;
}
const shared=location.hash==='#demo'?null:readFragment(location.hash)||restoreDraft();
const defaultVehicle=local('vehicle',sample.vehicle);
const defaultPrefs=local('preferences',sample.prefs);
const startSample=!shared&&JSON.stringify(defaultPrefs)===JSON.stringify(sample.prefs)&&JSON.stringify(defaultVehicle)===JSON.stringify(sample.vehicle);
const titles={budget:tr("Budget du trajet","Trip budget"),saved:tr("Mes trajets","My trips"),options:tr("Options du trajet","Route options"),directions:tr("Feuille de route","Directions"),share:tr("Partager les étapes","Share stops")};
const optionLabels={tolls:tr("Autoriser les péages","Allow tolls"),highways:tr("Autoriser les autoroutes","Allow motorways"),ferries:tr("Autoriser les ferries","Allow ferries"),shorter:tr("Privilégier la distance courte","Prefer shorter distance"),alternatives:tr("Demander des alternatives","Request alternatives")};
function Options({prefs,onApply}){
  const [values,set]=useState(prefs);
  return <div className="stack">
    {Object.entries(optionLabels).map(([k,label])=><Toggle key={k} label={label} checked={values[k]} onChange={b=>set({...values,[k]:b})}/>)}
    <label className="select-field">{tr("Langue des instructions","Directions language")}<select value={values.language} onChange={e=>set({...values,language:e.target.value})}>
      {Object.entries({'fr-FR':'Français','en-US':'English','es-ES':'Español','de-DE':'Deutsch','it-IT':'Italiano','pt-PT':'Português'}).map(([key,l])=><option key={key} value={key}>{l}</option>)}
    </select></label>
    <p className="hint">{tr("Le moteur peut déroger à une préférence d’évitement. Les alternatives dépendent du réseau et nécessitent un trajet sans étape.","Avoidance preferences may be overridden. Alternatives depend on the road network and require a route without intermediate stops.")}</p>
    <button className="primary" onClick={()=>onApply(values)}>{tr("Appliquer","Apply")}</button>
  </div>;
}
function Share({places}){
  const [message,set]=useState('');
  const url=location.origin+location.pathname+routeFragment(places);
  async function share(){
    try{
      if(navigator.share)await navigator.share({title:tr("Étapes CapRoute","CapRoute stops"),url});
      else {await navigator.clipboard.writeText(url);set(tr("Lien copié.","Link copied."));}
    }catch(e){if(e.name!=='AbortError')set(tr("Sélectionnez le lien pour le copier manuellement.","Select the link and copy it manually."));}
  }
  return <div className="stack copy"><p>{tr("Ce lien contient les coordonnées précises des ","This link contains the precise coordinates of all ")}{places.length}{tr(" points. Transmettez-le uniquement à une personne de confiance. Votre véhicule et vos favoris restent privés."," stops. Only share it with someone you trust. Your vehicle and favourites remain private.")}</p>
    <p>{tr("Le destinataire devra calculer son trajet avec son propre gabarit.","The recipient needs to calculate a new route using their own vehicle dimensions.")}</p>
    <input className="share-field" aria-label={tr("Lien avec les coordonnées","Link with coordinates")} readOnly value={url} onFocus={e=>e.target.select()}/>
    <button className="primary" onClick={share}><Share2 size={18}/>{navigator.share?tr("Partager ce lien","Share this link"):tr("Copier le lien","Copy link")}</button>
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
  const [calculatedAt,setCalculatedAt]=useState(null),[restored,setRestored]=useState(false);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!routes.length||example)return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),30000);
    return ()=>clearInterval(timer);
  },[routes,example]);
  const route=routes[index],ready=places.every(Boolean),last=places.length-1;
  const warnings=useMemo(()=>route?[...route.warnings,...(restored?[tr('Calcul conservé du ','Saved calculation from ')+new Date(calculatedAt).toLocaleString(locale)+tr('. Conditions non actualisées. Recalculez en ligne avant le départ.','. Conditions have not been updated. Recalculate online before departure.')]:[])]:[],[route,restored,calculatedAt]);
  useEffect(()=>()=>{request.current?.abort();geo.current++;},[]);
  const reset=()=>{
    request.current?.abort();request.current=null;geo.current++;
    setBusy(false);setError('');setIndex(0);setExample(false);setRoutes([]);setCalculatedAt(null);setRestored(false);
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
    if(!navigator.geolocation){setError(tr("Géolocalisation indisponible.","Location unavailable."));return;}
    const id=++geo.current;
    setBusy(true);setError(tr("Recherche de position…","Finding your location…"));
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      if(geo.current!==id)return;
      if(c.accuracy>100){setError(tr("Position trop imprécise. Sélectionnez votre emplacement sur la carte.","Low accuracy. Choose your position on the map."));setBusy(false);return;}
      select({name:tr("Ma position","My location"),lat:c.latitude,lon:c.longitude});
    },()=>{if(geo.current===id){setBusy(false);setError(tr("Localisation inaccessible. Vérifiez les autorisations ou choisissez un point sur la carte.","Location unavailable. Check your permissions or choose a point on the map."));}},{timeout:13000,enableHighAccuracy:true});
  };
  const compute=async()=>{
    if(!ready||busy)return;
    request.current?.abort();geo.current++;setError('');setBusy(true);
    const c=new AbortController();request.current=c;
    const timer=setTimeout(()=>c.abort(),30000);
    try{
      const data=await calculateRoute(places,vehicle,prefs,c.signal);
      if(request.current===c){setRoutes(data);setIndex(0);setExample(false);setCalculatedAt(new Date().toISOString());setRestored(false);}
    }catch(e){
      if(request.current===c)setError(c.signal.aborted?tr("Le calcul a pris trop de temps. Réessayez.","The request timed out. Try again."):e.message);
    }finally{
      clearTimeout(timer);
      if(request.current===c){setBusy(false);request.current=null;}
    }
  };
  const cancelCalculation=()=>{
    request.current?.abort();request.current=null;geo.current++;setBusy(false);
    setError(route?tr('Calcul annulé. Le trajet précédent est conservé.','Calculation cancelled. The previous route has been kept.'):tr('Calcul annulé.','Calculation cancelled.'));
  };
  const addParking=p=>{
    if(busy||places.length>=5||!p||typeof p.name!=='string'||!p.name.trim()||!Number.isFinite(p.lat)||Math.abs(p.lat)>90||!Number.isFinite(p.lon)||Math.abs(p.lon)>180)return;
    change([...places.slice(0,-1),{name:p.name,lat:p.lat,lon:p.lon},places.at(-1)]);open(null);
  };
  const restoreCalculation=trip=>{
    reset();setPlaces(trip.places);setVehicle(trip.vehicle);setPrefs(trip.prefs);
    setRoutes([trip.route]);setCalculatedAt(trip.calculatedAt);setRestored(true);open(null);
  };
  const togglePlace=p=>{
    const other=favorites.filter(item=>item.lat!==p.lat||item.lon!==p.lon);
    saveFavorites(other.length===favorites.length?[p,...other]:other);
  };
  const key=ready?routeFragment(places)+JSON.stringify([vehicle,prefs]):null;
  const marked=saved.some(t=>t.key===key);
  const save=()=>setSaved(marked?saved.filter(t=>t.key!==key):[{key,places,vehicle,prefs},...saved]);
  const pickTitle=picker==='add'?tr("Ajouter une étape","Add stop"):picker===0?tr("Point de départ","Starting point"):picker===last?'Destination':tr("Étape ","Stop ")+picker;
  function setLanguage(lang){
    try{
      if(!example)sessionStorage.setItem('caproute-language-draft',JSON.stringify(places));
      localStorage.setItem('caproute-ui',lang);
      location.reload();
    }catch{window.dispatchEvent(new Event('storage-failed'));}
  }
  function modal({close,onFocus}){
    if(dialog==='place')return <PlacePicker onPick={select} onLocate={locate} onMap={()=>{close();setPicking(true);}} saved={favorites} onSave={togglePlace}/>;
    if(dialog==='options')return <Options prefs={prefs} onApply={v=>{if(JSON.stringify(v)!==JSON.stringify(prefs)){reset();setPrefs(v);}close();}}/>;
    if(dialog==='fleet')return <Fleet/>;
    if(dialog==='budget'&&route)return <CostPlanner route={route} vehicle={vehicle} example={example}/>;
    if(dialog==='share')return <Share places={places}/>;
    if(dialog==='saved')return <div className="stack">
      <p className="hint">{tr("Étapes, véhicule et options enregistrés sur cet appareil. Recalculez le trajet avant de partir.","Stops, vehicle and options are saved on this device. Recalculate before you leave.")}</p>
      {ready&&<button className="secondary" onClick={save}><Bookmark size={18} fill={marked?'currentColor':'none'}/>{marked?tr("Retirer le trajet actuel","Remove current trip"):tr("Enregistrer le trajet actuel","Save current trip")}</button>}
      {saved.map(t=><div className="list-row" key={t.key}>
        <button onClick={()=>{change(t.places);setPrefs(t.prefs);setVehicle(t.vehicle);close();}}><strong>{t.places[0].name} → {t.places.at(-1).name}</strong><small>{t.vehicle.name} · {t.places.length} points</small></button>
        <Icon label={tr("Supprimer le trajet vers ","Delete trip to ")+t.places.at(-1).name} onClick={()=>setSaved(saved.filter(item=>item.key!==t.key))}><Trash2 size={18}/></Icon>
      </div>)}
      {!saved.length&&<p>{tr("Aucun trajet enregistré.","No saved trips.")}</p>}
      <OfflineTrips trip={route&&!example&&calculatedAt?{places,vehicle,prefs,route,calculatedAt}:null} onRestore={restoreCalculation}/>
      <button className="secondary" onClick={()=>{reset();setPrefs(sample.prefs);setVehicle(sample.vehicle);setRoutes([sample.route]);setExample(true);setPlaces(sample.places);close();}}>{tr("Charger le trajet d’exemple","Load example trip")}</button>
    </div>;
    if(dialog==='directions'&&route)return <div className="stack">
      <strong>{duration(route.seconds)} · {fmt(route.km)} km {example&&tr("· Exemple du ","· Example dated ")+new Date(sample.date).toLocaleDateString(locale)}</strong>
      <p className="hint">{tr("Temps estimé hors bouchons et pauses. ","Time excludes congestion and breaks. ")}{route.hasToll?tr("Péages signalés. ","Tolls on this route. "):''}{route.hasFerry?tr("Traversée en ferry. ","Ferry crossing. "):''}{tr("Vérifiez les restrictions sur place.","Check local restrictions.")}</p>
      {warnings.map((w,i)=><p key={i} className="notice">{w}</p>)}
      <button className="secondary" onClick={()=>downloadGPX(route,places)}><Download size={18}/>{tr("Exporter la trace GPX","Export GPX track")}</button>
      <ol className="instructions" lang={prefs.language}>{route.steps.map((s,i)=><li key={i}><button onClick={()=>{
        const [lat,lon]=route.points[s.index];onFocus({lat,lon,title:s.instruction});
      }}><span>{i+1}</span><span>{s.instruction}<small>{s.km>0?lengthLabel(s.km*1000):tr("Arrivée","Arrival")}</small></span><ChevronRight size={17}/></button></li>)}</ol>
    </div>;
  }
  return <Frame {...{vehicle,places,open,dialog,modal,busy,error,setLanguage}} titles={{...titles,place:pickTitle}}
    mapPick={picking?select:null} cancelPick={()=>setPicking(false)} resetOrigin={p=>change([{name:tr("Ma position","My location"),lat:p[0],lon:p[1]},...places.slice(1)])}
    saveVehicle={v=>{reset();setVehicle(v);}} language={prefs.language} points={route?.points} steps={route?.steps} seconds={route?.seconds} warnings={warnings}
    onAddStop={!busy&&places.length<5?addParking:undefined}
    badge={route?duration(route.seconds):null}>
    {({profile,preview,start,traffic})=><div className="planner">
      <div className="between heading"><div className="row"><h1>{tr("Mon itinéraire","My route")}</h1>{example&&<span className="example-tag">{tr("Exemple","Example")}</span>}</div>
        <Icon label={tr("Nouveau trajet","New trip")} onClick={()=>change([null,null])}><RotateCcw size={19}/></Icon></div>
      <div className="waypoints">
        <div className="waypoint-list">{places.map((p,i)=><div className="waypoint" key={i}>
          <button onClick={()=>choose(i)} disabled={busy}>
            {i===0?<span className="dot"/>:i===last?<MapPin size={20} fill="currentColor" className="destination"/>:<span className="way-number">{i}</span>}
            <span><small>{i===0?tr("Départ","From"):i===last?'Destination':tr("Étape ","Stop ")+i}</small><strong>{p?.name||(i?tr("Où allez-vous ?","Where to?"):tr("Choisir le départ","Set starting point"))}</strong></span>
          </button>
          {i!==0&&i!==last&&<Icon label={tr("Supprimer l’étape ","Remove stop ")+i} onClick={()=>change(places.filter((_,idx)=>i!==idx))}><X size={17}/></Icon>}
        </div>)}</div>
        <Icon label={tr("Inverser le trajet","Reverse route")} disabled={busy} onClick={()=>change([...places].reverse())}><ArrowDownUp size={19}/></Icon>
      </div>
      <div className="road-actions between">
        <button onClick={()=>choose('add')} disabled={busy||places.length>=5}><Plus size={19}/>{tr("Ajouter une étape","Add stop")}</button>
        <button onClick={()=>open('options')} disabled={busy}><SlidersHorizontal size={17}/>Options</button>
      </div>
      {profile}
      {routes.length>1&&<div className="switcher">{routes.map((r,i)=><button key={i} disabled={busy} onClick={()=>setIndex(i)} aria-pressed={i===index}>{duration(r.seconds)}<small>{fmt(r.km)} km</small></button>)}</div>}
      {route&&<div className="summary">
        <div className="between"><div className="trip-metric"><strong>{duration(route.seconds)}</strong><span>{fmt(route.km)} km</span></div>
          <div className="row"><Icon label={marked?tr("Retirer de mes trajets","Remove from my trips"):tr("Enregistrer ce trajet","Save trip")} aria-pressed={marked} onClick={save}><Bookmark size={19} fill={marked?'currentColor':'none'}/></Icon>
            <Icon label={tr("Partager les étapes","Share stops")} onClick={()=>open('share')}><Share2 size={18}/></Icon></div>
        </div>
        {calculatedAt&&<p className="calculation-date">{restored?tr('Calcul conservé du ','Saved calculation from '):tr('Calculé le ','Calculated ')}<time dateTime={calculatedAt}>{new Date(calculatedAt).toLocaleString(locale)}</time></p>}
        <div className="summary-status"><span>{!example&&tr("Arrivée vers ","Arrival at ")+new Date(now+route.seconds*1000).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})+' · '}{example?tr("Estimation hors bouchons","Estimate excludes traffic"):tr("Hors bouchons","Excludes traffic")}</span></div>
        {!!warnings.length&&<p className="notice"><TriangleAlert size={16}/> {warnings.join(' ')}</p>}
        {traffic.near.some(e=>e.exceeded?.length>0)&&<button className="notice full" onClick={()=>open('limits')}>{tr("Restrictions à vérifier à proximité ","Check nearby restrictions ")}<ChevronRight size={16}/></button>}
        <div className="summary-links"><button onClick={()=>open('directions')}><ListOrdered size={18}/>{tr("Feuille de route","Directions")}</button>
          <button onClick={()=>open('budget')}><Calculator size={18}/>{tr("Budget","Budget")}</button>
          <button onClick={preview} aria-label={tr("Aperçu","Preview")}><Play size={16}/>{tr("Aperçu","Preview")}</button></div>
      </div>}
      <div className="cta-row">
        {busy?<button className="secondary full" onClick={cancelCalculation}>{tr("Annuler","Cancel")}</button>:route&&!example?<><button className="primary full" onClick={start}><Navigation size={19} fill="currentColor"/>{tr("Démarrer","Start")}</button><Icon label={tr("Recalculer","Recalculate")} onClick={compute}><RefreshCw size={19}/></Icon></>:
          <button className="primary full" disabled={!ready} onClick={compute}><Route size={21}/>{example?tr("Calculer ce trajet","Calculate route"):tr("Calculer l’itinéraire","Get directions")}<ArrowRight size={19}/></button>}
      </div>
      <p className="legal">{route&&!example?tr("Valhalla · La signalisation reste prioritaire.","Valhalla · Follow local road signs."):tr("Calcul via Valhalla avec vos étapes et votre gabarit.","Valhalla receives your stops and vehicle dimensions.")}</p>
    </div>}
  </Frame>;
}
createRoot(document.getElementById('root')).render(<DemoGate Demo={RoadDemo}><Road/></DemoGate>);
register();
