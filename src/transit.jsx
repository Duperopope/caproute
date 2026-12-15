import {useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ExternalLink,MapPin,Star} from 'lucide-react';
import {Frame,Icon,useLocal,register} from './Common';
import {vehicles} from './vehicles';
import {TransitPanel,StopList} from './TransitPanel';
import {LinePicker} from './LinePicker';
import {lineUrl,TRAFFIC_URL,loadAlerts} from './alerts';

const EMPTY=[];
const titles={lines:'Choisir une ligne',depots:'Dépôts du réseau',stops:'Arrêts du parcours'};
function useData(name){
  const [data,setData]=useState(null),[error,setError]=useState(false),[revision,retry]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    setError(false);
    (async()=>{
      try{
        const r=await fetch(import.meta.env.BASE_URL+'data/'+name+'.json',{signal:c.signal});
        if(!r.ok)throw Error();
        const json=await r.json();
        if(!(name==='tcl'?json.lines?.length:json.depots?.length))throw Error();
        if(!c.signal.aborted)setData({...json,offline:r.headers.get('X-Caproute-Offline')==='true'});
      }catch{if(!c.signal.aborted)setError(true);}
    })();
    return ()=>c.abort();
  },[name,revision]);
  return [data,error?<div className="stack"><p role="alert">Données indisponibles. Vérifiez votre connexion.</p><button className="secondary" onClick={()=>retry(revision+1)}>Réessayer</button></div>:<p role="status">Chargement du réseau…</p>];
}
function Alerts({code}){
  const [feed,setFeed]=useState(null);
  useEffect(()=>{
    const c=new AbortController();
    loadAlerts(c.signal,{endpoint:import.meta.env.VITE_TCL_ALERTS_URL}).then(setFeed).catch(()=>{});
    return ()=>c.abort();
  },[]);
  const url=lineUrl(code);
  const items=feed?.alerts.filter(item=>item.lines.includes(code))||[];
  return <section className="stack alert-links">
    <h3>Réseau TCL {code&&'· '+code}</h3>
    <p>{feed?.message||'Consultation des informations TCL…'}</p>
    {items.map(item=><div key={item.id}><strong>{item.title}</strong><p>{item.detail}</p></div>)}
    {url!==TRAFFIC_URL&&<a href={url} className="primary" rel="noreferrer" target="_blank">Voir la ligne {code} sur TCL <ExternalLink size={17}/></a>}
    <a className="secondary" href={TRAFFIC_URL} target="_blank" rel="noreferrer">Trafic officiel du réseau <ExternalLink size={17}/></a>
  </section>;
}
function Transit(){
  const [network,status]=useData('tcl'),[depData,depStatus]=useData('depots');
  const [dialog,open]=useState(null);
  const [selected,select]=useLocal('line',{id:'C1',variant:'256'});
  const [favorites,saveFavorites]=useLocal('lines',[]);
  const [assigned,assign]=useLocal('buses',{});
  const [preferred,prefer]=useLocal('depots',{});
  const line=network?.lines.find(l=>l.id===selected.id)??network?.lines[0];
  const variant=line?.variants.find(v=>v.id===selected.variant)??line?.variants[0];
  const vehicle=assigned[line?.id]??vehicles.bus;
  const toggle=id=>saveFavorites(favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id]);
  const points=variant?.continuous?variant.points:EMPTY;
  const stops=variant?.stops??EMPTY;
  const depots=useMemo(()=>depData?.depots.map(d=>({...d,category:'depot',title:'Dépôt de '+d.name,detail:d.address+' · '+d.note}))??EMPTY,[depData]);
  const steps=useMemo(()=>stops.filter(s=>Number.isFinite(s.position)).map(s=>({at:s.position,instruction:s.name,verbal:'Arrêt '+s.name})),[stops]);
  const places=useMemo(()=>points.length?[{name:variant.from,lat:points[0][0],lon:points[0][1]},{name:variant.to,lat:points.at(-1)[0],lon:points.at(-1)[1]}]:EMPTY,[points,variant]);
  function modal({close,onFocus}){
    if(dialog==='lines')return network?<LinePicker lines={network.lines} selectedId={line.id} saved={favorites} onToggle={toggle}
      onPick={l=>{select({id:l.id,variant:l.variants[0].id});close();}}/>:status;
    if(dialog==='stops')return <StopList variant={variant} onFocus={onFocus}/>;
    if(dialog==='depots')return depData?<div className="stack">
      <p className="hint">Adresses approximatives, sans accès d’exploitation. L’étoile associe un dépôt à la ligne {line?.code} sur cet appareil, sans affectation officielle.</p>
      {[...depots].sort((a,b)=>Number(preferred[line?.id]===b.id)-Number(preferred[line?.id]===a.id)).map(d=>{
        const active=preferred[line?.id]===d.id;
        return <div key={d.id} className="list-row">
          <button onClick={()=>onFocus(d)}><strong>{d.name}</strong><small>{d.address}</small></button>
          {line&&<Icon label={(active?'Retirer ':'Associer ')+d.name} aria-pressed={active} onClick={()=>prefer({...preferred,[line.id]:active?null:d.id})}><Star size={19} fill={active?'currentColor':'none'}/></Icon>}
        </div>;
      })}
      <p className="hint">{depData.coverage}</p>
    </div>:depStatus;
  }
  return <Frame transit {...{points,places,steps,stops,depots,vehicle,dialog,open,titles,modal}} segments={variant?.segments??EMPTY}
    saveVehicle={v=>assign({...assigned,[line.id]:v})} badge={line?.code} alerts={<Alerts code={line?.code}/>}>
    {({profile,preview,start,onFocus,route})=>line&&variant?<div>
      <TransitPanel {...{line,variant,onFocus}} variants={line.variants} selectVariant={v=>select({id:line.id,variant:v.id})}
        onLines={()=>open('lines')} favourite={favorites.includes(line.id)} toggleFavourite={()=>toggle(line.id)}
        vehicleCard={profile} km={route?route.length/1000:null} onPreview={preview} onStart={start} onAlerts={()=>open('traffic')} openStops={()=>open('stops')}/>
      {depots.filter(d=>d.id===preferred[line.id]).map(d=><button key={d.id} className="depot-link" onClick={()=>onFocus(d)}><MapPin size={16}/>Mon dépôt · {d.name}</button>)}
      <p className="legal">Application indépendante · SYTRAL Mobilités, {new Date(network.sourceUpdatedAt||network.updatedAt).toLocaleDateString('fr-FR')}{network.offline?' · Copie hors ligne':''}. Arrêts estimés.</p>
    </div>:status}
  </Frame>;
}
createRoot(document.getElementById('root')).render(<Transit/>);
register(true);
