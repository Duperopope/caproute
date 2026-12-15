import {useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DemoGate} from './Demo';
import {TransitDemo} from './TransitDemo';
import {MapPin,Star} from 'lucide-react';
import {Frame,Icon,useLocal,register} from './Common';
import {vehicles} from './vehicles';
import {missingChecks} from './tclFleet';
import {TransitPanel,StopList} from './TransitPanel';
import {legacyLines} from './legacyLines';
import {LinePicker} from './LinePicker';
import {loadAlerts,bulletinFor,isFreshBulletin} from './alerts';

import {LineAlerts} from './LineAlerts';
import {displayVariant,selectVariant,endpointNames,segmentChoices} from './lineGuide.js';
import {Credits,ServicePicker,useServices} from './ServicePicker';
import {dayLabel,parisDate} from './serviceTimes.js';
import {serviceView} from './serviceShape.js';
const EMPTY=[];
const titles={services:'Choisir une course',lines:'Choisir une ligne',depots:'Dépôts du réseau',stops:'Arrêts du parcours'};
function useData(name,revision=0){
  const [data,setData]=useState(null),[error,setError]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    setError(false);
    (async()=>{
      try{
        const r=await fetch(import.meta.env.BASE_URL+'data/'+name+'.json',{signal:c.signal,cache:name==='tcl-alerts'?'no-store':'default'});
        if(!r.ok)throw Error();
        const json=await r.json();
        if(!Array.isArray(name==='services/index'?json.codes:name==='depots'?json.depots:json.lines))throw Error();
        if(!c.signal.aborted)setData({...json,offline:r.headers.get('X-Caproute-Offline')==='true'});
      }catch{if(!c.signal.aborted){setError(true);if(name==='services/index')setData({codes:[]});}}
    })();
    return ()=>c.abort();
  },[name,revision,attempt]);
  return [data,error?<div className="stack"><p role="alert">Données indisponibles. Vérifiez votre connexion.</p><button className="secondary" onClick={()=>retry(attempt+1)}>Réessayer</button></div>:<p role="status">Chargement du réseau…</p>];
}
function Transit(){
  const [revision,setRevision]=useState(0),[feed,setFeed]=useState(null),[now,setNow]=useState(Date.now);
  const [network,status]=useData('tcl'),[depData,depStatus]=useData('depots'),[catalog]=useData('catalog'),[summary]=useData('tcl-alerts',revision);
  function refresh(){setRevision(n=>n+1);setNow(Date.now());}
  useEffect(()=>{
    const tick=setInterval(()=>setNow(Date.now()),30000);
    const timer=setInterval(()=>{if(!document.hidden)refresh();},600000);
    const resume=()=>{if(!document.hidden)refresh();};
    window.addEventListener('online',refresh);document.addEventListener('visibilitychange',resume);
    return ()=>{clearInterval(tick);clearInterval(timer);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',resume);};
  },[]);
  useEffect(()=>{
    const c=new AbortController();
    loadAlerts(c.signal,{endpoint:import.meta.env.VITE_TCL_ALERTS_URL}).then(data=>{if(!c.signal.aborted)setFeed(data);}).catch(()=>{});
    return ()=>c.abort();
  },[revision]);
  const [dialog,open]=useState(null);
  const [selected,select]=useLocal('line',{id:'C1',variant:'256'});
  const [favorites,saveFavorites]=useLocal('lines',[]);
  const [assigned,assign]=useLocal('buses',{});
  const [preferred,prefer]=useLocal('depots',{});
  const line=network?.lines.find(l=>l.id===selected.id)??network?.lines[0];
  const [serviceIndex]=useData('services/index');
  const services=useServices(serviceIndex,line?.code);
  const [ride,setRide]=useState(null);
  const raw=selectVariant(line,selected.variant);
  const [view,setView]=useState({});
  const active=view.code===line?.code&&view.id===raw?.id;
  const part=active?view.part:null,reverse=active&&view.reverse;
  const chooseView=(part,reverse)=>setView({part,reverse,code:line.code,id:raw.id});
  const variant=useMemo(()=>ride?serviceView(ride.pattern):displayVariant(raw,part,reverse),[raw,part,reverse,ride]);
  const endpoints=useMemo(()=>endpointNames(variant),[variant]);
  const parts=useMemo(()=>segmentChoices(raw),[raw]);
  const official=catalog?.lines.find(l=>l.code===line?.code);
  const card=bulletinFor(summary,line),current=isFreshBulletin(summary,now);
  const items=feed?.status==='live'&&now-Date.parse(feed.updatedAt)<300000?
    feed.alerts.filter(item=>item.lines.includes(line?.code)&&(!item.end||Date.parse(item.end)>now)):EMPTY;
  const trafficLabel=items.length?items.length+' info(s) TCL':current&&card?card.severity:null;
  const guidanceWarnings=[];
  if(ride)guidanceWarnings.push('Course théorique du '+dayLabel(ride.day)+' à '+ride.label+' · Vérifiez le service prévu.');
  if(ride&&ride.day!==parisDate(now))guidanceWarnings.push('La date choisie diffère de la date du jour à Lyon.');
  if(variant?.partial)guidanceWarnings.push('Suivi limité au tronçon choisi. Aucun raccordement aux autres tronçons.');
  if(!variant?.orientation?.verified&&variant?.continuous)guidanceWarnings.push('Sens à vérifier. Le marqueur A est le départ du tracé affiché.');
  if(variant&&!variant.stops.length)guidanceWarnings.push('Aucun arrêt confirmé sur ce tracé.');
  if(!ride&&services.data)guidanceWarnings.push('Tracé général. Choisissez une course pour suivre les arrêts prévus à votre heure de départ.');
  const vehicle=assigned[line?.id]??vehicles.bus;
  if(vehicle.modelId){
    const missing=missingChecks(vehicle);
    if(missing.length)guidanceWarnings.push('Comparaison indisponible pour les valeurs manquantes ('+missing.join(', ')+'). Vérifiez-les sur le véhicule avant le départ.');
  }
  const toggle=id=>saveFavorites(favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id]);
  const points=variant?.continuous?variant.points:EMPTY;
  const stops=variant?.stops??EMPTY;
  const depots=useMemo(()=>depData?.depots.map(d=>({...d,category:'depot',title:'Dépôt de '+d.name,detail:d.address+' · '+d.note}))??EMPTY,[depData]);
  const steps=useMemo(()=>stops.filter(s=>Number.isFinite(s.position)).map(s=>({at:s.position,instruction:s.name,verbal:(ride?'Prochain arrêt. ':'Repère à proximité. ')+s.name})),[stops,ride]);
  const places=useMemo(()=>points.length?[{name:endpoints[0],lat:points[0][0],lon:points[0][1]},{name:endpoints[1],lat:points.at(-1)[0],lon:points.at(-1)[1]}]:EMPTY,[points,endpoints]);
  function modal({close,onFocus}){
    if(dialog==='services')return <ServicePicker {...{services,now,ride,official}} code={line.code} onPick={entry=>{setView({});setRide(entry);close();}}/>;
    if(dialog==='lines')return network?<LinePicker serviceStops={serviceIndex?.stopNames} legacyLines={legacyLines} catalog={catalog} lines={network.lines} selectedId={line.id} saved={favorites} onToggle={toggle}
      onPick={l=>{setRide(null);setView({});select({id:l.id,variant:selectVariant(l).id});close();}}/>:status;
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
  return <Frame transit scheduled={!!ride} chooseService={!ride&&services.data?()=>open('services'):null} {...{points,places,steps,stops,depots,vehicle,dialog,open,titles,modal}} segments={variant?.segments??EMPTY}
    saveVehicle={v=>assign({...assigned,[line.id]:v})} badge={line?.code} trafficLabel={trafficLabel} warnings={guidanceWarnings} alerts={<LineAlerts {...{line,card,summary,current,items,official,refresh,feed}}/>}>
    {({profile,preview,start,onFocus,route})=>line&&variant?<div>
      <TransitPanel {...{line,variant,onFocus,parts,part,chooseView,reverse,endpoints,trafficLabel,official,ride}} onServices={()=>open('services')} variants={line.variants} selectVariant={v=>{setView({});select({id:line.id,variant:v.id});}}
        onLines={()=>open('lines')} favourite={favorites.includes(line.id)} toggleFavourite={()=>toggle(line.id)}
        vehicleCard={profile} km={route?route.length/1000:null} onPreview={preview} onStart={start} onAlerts={()=>open('traffic')} openStops={()=>open('stops')}/>
      {depots.filter(d=>d.id===preferred[line.id]).map(d=><button key={d.id} className="depot-link" onClick={()=>onFocus(d)}><MapPin size={16}/>Mon dépôt · {d.name}</button>)}
      <p className="legal">{ride?<Credits/>:<>Application indépendante · SYTRAL Mobilités, {new Date(network.sourceUpdatedAt||network.updatedAt).toLocaleDateString('fr-FR')}{network.offline?' · Copie hors ligne':''}. Arrêts estimés.</>}</p>
    </div>:status}
  </Frame>;
}
createRoot(document.getElementById('root')).render(<DemoGate Demo={TransitDemo} transit><Transit/></DemoGate>);
register(true);
