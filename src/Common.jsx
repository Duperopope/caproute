import {english,t as tr,locale} from './i18n.js';
import {useEffect,useRef,useState,useMemo} from 'react';
import {CornerUpLeft,CornerUpRight,ArrowUp,ChevronRight,X,Settings2,Bookmark,Route,TrafficCone,BusFront,Warehouse,BriefcaseBusiness,ChevronDown,ChevronUp,Sun,Moon,Play,Pause,Volume2,VolumeX,RotateCcw,Navigation,Info,Square,Download,ExternalLink} from 'lucide-react';
import {MapCanvas,MapCredits} from './MapCanvas';
import {VehicleArt} from './VehicleArt';
import {VehicleEditor} from './VehicleEditor';
import {findTclModel} from './tclFleet';
import {useGuidance} from './useGuidance';
import {lineBends} from './lineGuide';
import {prepareRoute,pointAt} from './navigation';
import {trafficMap} from './sharing';
import {TrafficPanel,useTraffic} from './TrafficPanel';
import './style.css';
import {InstallPanel,useInstallation} from './Install';
import './Demo.css';

const EMPTY=[];
const base=import.meta.env.BASE_URL;
export function register(transit=false) {
  if(location.hash==='#demo'){
    const later=()=>{if(location.hash!=='#demo'){window.removeEventListener('hashchange',later);register(transit);}};
    window.addEventListener('hashchange',later);return;
  }
  const root=base+(transit?'tcl/':'');
  if(import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register(root+'sw.js',{scope:root}).catch(()=>{console.warn('Installation hors ligne indisponible.');});
  }
}
export function local(key,fallback){
  try{return JSON.parse(localStorage.getItem('caproute:'+key))??fallback;}catch{return fallback;}
}
export function useLocal(key,initial){
  const [value,setValue]=useState(()=>local(key,initial));
  const save=next=>{
    try{localStorage.setItem('caproute:'+key,JSON.stringify(next));}
    catch{window.dispatchEvent(new Event('storage-failed'));}
    setValue(next);
  };
  return [value,save];
}
export const fmt=(n,d=1)=>Number(n).toLocaleString(locale,{maximumFractionDigits:d});
export const lengthLabel=n=>n<1000?Math.round(n)+' m':fmt(n/1000)+' km';
export const duration=s=>{
  const min=Math.max(1,Math.round(s/60));
  return min>=60?Math.floor(min/60)+' h '+String(min%60).padStart(2,'0'):min+' min';
};
export function Icon({label,children,...rest}){
  return <button className="icon" aria-label={label} title={label} {...rest}>{children}</button>;
}
function Dialog({title,close,children}){
  const ref=useRef();
  useEffect(()=>{
    const dialog=ref.current;
    const prev=document.activeElement;
    dialog.showModal();
    dialog.scrollTop=0;
    return ()=>{dialog.close();prev?.focus?.({preventScroll:true});};
  },[]);
  return <dialog ref={ref} aria-labelledby="modal-heading" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===ref.current){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}}}>
    <div className="modal-head"><h2 id="modal-heading">{title}</h2><Icon label={tr("Fermer","Close")} onClick={close}><X size={21}/></Icon></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}
export function Toggle({label,checked,onChange}){
  return <label className="toggle"><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>;
}
function Profile({vehicle:v,open}){
  return <button className="profile" onClick={()=>open('vehicle')}><span className="sr-only">{tr("Modifier le véhicule ","Edit vehicle ")}</span>
    <span className="profile-art"><VehicleArt type={v.type} equipment={findTclModel(v.modelId)?.equipment}/></span>
    <span className={'profile-spec'+(v.modelId?' fleet-model':'')}><small>{tr("Mon véhicule","My vehicle")}{v.fleetNumber?' · n° '+v.fleetNumber:''}</small><strong>{v.name}</strong>
      <span>{[Number.isFinite(v.weight)&&fmt(v.weight,2)+' t',Number.isFinite(v.height)?'H '+fmt(v.height,3)+' m':'H à préciser',Number.isFinite(v.length)?'L '+fmt(v.length,3)+' m':'L à préciser'].filter(Boolean).join(' · ')}</span></span>
    <ChevronRight size={18}/></button>;
}
function Guide({g,route,transit,voice,setVoice,resetOrigin,seconds,badge,trafficLabel,open,scheduled}){
  const preview=g.mode==='preview';
  const next=g.next, step=g.progress;
  const bends=useMemo(()=>transit?lineBends(route):[],[transit,route]);
  const reliable=step&&!g.signalLost&&!step.uncertain;
  const bend=transit&&reliable&&bends.find(b=>b.at>=step.distance&&b.at-step.distance<350);
  const Turn=bend?(bend.delta>0?CornerUpRight:CornerUpLeft):ArrowUp;
  const heading=g.finished?tr("Arrivée","Arrival"):g.signalLost&&g.message?tr("Signal GPS indisponible","No GPS signal"):!step?tr("Recherche de position…","Finding your location…"):step.uncertain?tr("Position à vérifier","Check your position"):next?.instruction||tr("Suivez le parcours","Follow the route");
  const standing=transit&&next&&reliable&&g.metres<10;
  const sound=voice&&g.voiceAvailable;
  const soundTitle=!g.voiceAvailable?tr("Voix locale indisponible","Local voice unavailable"):voice?tr("Couper le son","Mute"):tr("Activer le son","Unmute");
  return <div className="guidance">
    <div className="between guide-header">
      <strong className="eyebrow">{transit&&<b className="guide-badge">{badge}</b>}{preview?tr("Aperçu simulé","Route preview"):transit?'Suivi de ligne':tr("Guidage GPS","GPS guidance")}</strong>
      <div className="row">
        {transit&&<Icon label={trafficLabel||'Perturbations'} className={'icon '+(trafficLabel?'guide-alert':'')} onClick={()=>open('traffic')}><TrafficCone size={20}/></Icon>}
        <Icon label={soundTitle} disabled={!g.voiceAvailable} onClick={()=>setVoice(!voice)}>{sound?<Volume2/>:<VolumeX/>}</Icon>
      </div>
    </div>
    <div className="next-card">
      <div>{transit?<span className="guide-label">{g.finished?'Fin du tracé':standing?'À proximité de':next?scheduled?'Prochain arrêt':'Arrêt estimé':'Tracé'}</span>:<Navigation size={27}/>}{reliable&&!standing&&g.metres!=null?lengthLabel(g.metres):''}</div>
      <h1 aria-live="polite">{heading}</h1>
      {transit&&reliable&&!g.finished&&<p className="bend"><Turn size={22} aria-hidden="true"/>{bend?'Tracé vers la '+(bend.delta>0?'droite':'gauche')+' dans '+lengthLabel(bend.at-step.distance):'Suivre le tracé'}</p>}
    </div>
    {g.message&&<p role="status" className="notice">{g.message}</p>}
    {reliable&&<div className="between odometer"><span><strong>{lengthLabel(step.remaining)}</strong>{tr("restants","remaining")}</span>
      {!preview&&seconds>0&&<span><strong>{new Date(Date.now()+seconds*1000*step.remaining/route.length).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})}</strong>{tr("arrivée estimée","estimated arrival")}</span>}
      {!preview&&<span><strong>{g.speed==null?'–':Math.round(g.speed)}</strong>km/h</span>}
      {!preview&&sound&&next&&<Icon label={tr("Répéter l’annonce","Repeat instructions")} onClick={g.repeat}><Volume2/></Icon>}</div>}
    {preview&&<div className="row seek">
      <Icon label={g.finished?tr("Rejouer","Replay"):g.paused?tr("Reprendre","Resume"):'Pause'} onClick={()=>g.finished?g.start('preview'):g.pause()}>{g.finished?<RotateCcw/>:g.paused?<Play/>:<Pause/>}</Icon>
      <input type="range" min="0" max="1" step=".001" value={(step?.distance||0)/route.length} aria-label={tr("Avancement de l’aperçu","Preview progress")} onChange={e=>g.seek(+e.target.value)}/>
    </div>}
    {resetOrigin&&step?.offRoute&&!g.signalLost&&!step.poorAccuracy&&!preview&&<button className="secondary full" onClick={()=>{g.stop();resetOrigin(step.raw);}}>{tr("Repartir de ma position","Restart from my location")}</button>}
    <button className="secondary full" onClick={g.stop}><Square size={16}/>{tr("Quitter","Exit")}</button>
  </div>;
}
function Settings({setLanguage,transit,badge,dark,setDark,voice,setVoice,open,installed}){
  return <div className="stack">
    <a className="author-credit" href="https://duperopope.github.io/SamirMedjaher/" target="_blank" rel="noreferrer">
      <span className="author-monogram" aria-hidden="true">SM<span>.</span></span>
      <span><small>{tr("Conception et développement","Design and development")}</small><strong>Samir Medjaher</strong></span>
      <ExternalLink size={17} aria-hidden="true"/>
    </a>
    {!transit&&<label className="select-field">{tr("Langue de l’application","App language")}
      <select value={english?'en':'fr'} onChange={e=>setLanguage(e.target.value)}>
        <option value="fr">Français</option><option value="en">English</option>
      </select>
      <small>{tr("Le changement recharge la page. Les étapes sont conservées.","Changing language reloads the page. Your stops are kept.")}</small>
    </label>}
    {transit&&badge&&<button className="secondary" onClick={()=>open('models')}><BusFront size={19}/>Véhicules du parc TCL</button>}
    <a className="secondary" href={base+(transit?'tcl/':'')+'#demo'}><Play size={18}/>{tr('Essai guidé','Guided trial')}</a>
    <Toggle label={tr("Mode nuit","Night mode")} checked={dark} onChange={setDark}/>
    <Toggle label={tr("Annonces vocales","Voice guidance")} checked={voice} onChange={setVoice}/>
    <p className="hint">{tr("Les annonces utilisent une voix installée sur cet appareil, si disponible. Gardez cette fenêtre au premier plan.","Guidance uses a voice installed on your device if available. Keep this window in the foreground.")}</p>
    <button className="secondary" onClick={()=>open('install')}><Download size={18}/>{installed?tr("Installation et partage","Installation and sharing"):tr("Installer ou partager l’application","Install or share the app")}</button>
    {!transit&&<button className="secondary" onClick={()=>open('fleet')}><BriefcaseBusiness size={19}/>{tr("Services aux flottes","Fleet services")}</button>}
    {!transit&&<a className="secondary" href={base+'tcl/'}><ExternalLink size={17}/>{tr("Découvrir LignePilote pour Lyon","Explore LignePilote for Lyon")}</a>}
    <button className="secondary" onClick={()=>open('about')}><Info size={18}/>{tr("Données et confidentialité","Data and privacy")}</button>
  </div>;
}
function ExternalTraffic({route,places}){
  const [part,setPart]=useState(route?'middle':'start');
  const first=places.find(Boolean);
  if(!route&&!first)return null;
  const fraction={start:0,middle:.5,end:1}[part];
  const point=route?pointAt(route,route.length*fraction):[first.lat,first.lon];
  return <section className="alert-links stack">
    <h3>{tr('Circulation sur une carte externe','Traffic on an external map')}</h3>
    {route&&<div className="switcher">{[['start',tr('Départ','Start')],['middle',tr('Mi-parcours','Midpoint')],['end',tr('Arrivée','Arrival')]].map(([key,title])=>
      <button key={key} aria-pressed={part===key} onClick={()=>setPart(key)}>{title}</button>)}</div>}
    <a className="secondary" rel="noreferrer" target="_blank" href={trafficMap(point)}>
      {tr('Voir le trafic sur Google Maps','View traffic on Google Maps')}<ExternalLink size={16}/>
    </a>
    <p className="hint">{tr('En ouvrant ce lien, vous transmettez à Google le centre de la zone, arrondi à deux décimales. Couverture variable. La carte ne vérifie pas le gabarit.','Opening this link sends Google the centre of the area rounded to two decimal places. Coverage varies. The map does not check vehicle clearance.')}</p>
  </section>;
}
function About({transit}){
  return <div className="stack copy">
    <h3>{transit?'LignePilote':'CapRoute'} · Version 1.4.0</h3>
    <p>{tr('Conception et développement par ','Designed and developed by ')}<strong>Samir Medjaher</strong>.</p>
    <p>{tr("Application gratuite et indépendante. Les profils et favoris restent dans ce navigateur. Aucun compte, publicité ou outil de suivi d’audience. Effacez les données du site pour supprimer vos réglages.","Free independent app. Profiles and favourites stay in this browser. No account, ads or analytics. Clear website data to remove your settings.")}</p>
    <p>{tr("La localisation est facultative. Le suivi GPS se fait sur cet appareil. Le fond de carte en ligne communique les zones affichées à OpenFreeMap ou OpenStreetMap.","Sharing your location is optional. GPS tracking runs on this device. Online maps request the areas shown from OpenFreeMap or OpenStreetMap.")}</p>
    {!transit&&<p>{tr("L’autocomplétion France utilise la Géoplateforme IGN. La recherche Monde envoie le texte demandé à Photon. Le calcul envoie coordonnées et caractéristiques à Valhalla (FOSSGIS). Les quotas sont locaux, le service est partagé et sans garantie de disponibilité.","Suggestions in France use IGN. Worldwide search sends your query to Photon. Route calculation sends coordinates and vehicle parameters to Valhalla (FOSSGIS). This shared service has local quotas and no uptime guarantee.")}</p>}
    {transit&&<p>Tracés de bus, cars et arrêts publiés par SYTRAL Mobilités via Data Grand Lyon, Licence Ouverte 2.0. Position des arrêts estimée sur le tracé. Références des dépôts issues des avis publics du BOAMP et de la BAN. Aucun lien officiel avec TCL.</p>}
    <p>{tr("Bulletins Bison Futé sur le réseau couvert, travaux de la Métropole de Lyon, repères de gabarit et stationnements lyonnais issus d’OpenStreetMap via BBBike. Pas de mesure mondiale des bouchons. Les données peuvent manquer ou être anciennes.","Bison Futé bulletins on covered roads in France, roadworks in Greater Lyon, and Lyon area restrictions and truck parking from OpenStreetMap via BBBike. Global congestion data is unavailable. Coverage can be incomplete or out of date.")}</p>
    <p>{tr("L’interface, certaines données consultées et les calculs sauvegardés peuvent être relus hors connexion. Le calcul et les fonds de carte exigent un accès Internet.","The interface, some previously viewed data and saved routes can be opened offline. Maps and routing require internet access.")}</p>
    <h3>{tr('Sources de la carte','Map credits')}</h3>
    <p><a target="_blank" rel="noreferrer" href="https://openfreemap.org/">OpenFreeMap</a> · <a target="_blank" rel="noreferrer" href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{tr("© contributeurs OpenStreetMap · ODbL","© OpenStreetMap contributors · ODbL")}</a> · <a href="https://github.com/Duperopope/caproute">{tr("Sources et documentation","Sources and documentation")}</a></p>
  </div>;
}
const coreTitles={install:tr("Installer l’application","Install the app"),vehicle:tr("Mon véhicule","My vehicle"),settings:tr("Réglages","Settings"),about:tr("Données et confidentialité","Data and privacy"),layers:tr("Affichage de la carte","Map display"),start:tr("Avant le départ","Before departure"),fleet:tr("Services aux flottes","Fleet services")};
export function Frame({transit=false,points=EMPTY,segments=EMPTY,places=EMPTY,stops=EMPTY,steps=EMPTY,language='fr-FR',warnings=EMPTY,
  setLanguage,badge,seconds,onAddStop,trafficLabel,scheduled,chooseService,vehicle,saveVehicle,dialog,open,titles,modal,children,alerts,depots=EMPTY,mapPick,cancelPick,resetOrigin,error,busy=false}){
  const [dark,setDark]=useLocal('dark',false),[voice,setVoice]=useLocal('voice',true);
  const [tiles,setTiles]=useLocal('tiles','plan');
  const [classicMap,setClassicMap]=useState(tiles==='osm');
  const [layers,setLayers]=useLocal(transit?'transit-layers':'layers',{incidents:!transit,parking:false,limit:false,depot:false});
  const [focus,setFocus]=useState(null),[collapsed,setCollapsed]=useState(false),[fitId,setFitId]=useState(0);
  const [notice,setNotice]=useState(''),[offline,setOffline]=useState(!navigator.onLine);
  const route=useMemo(()=>{try{return points.length>1?prepareRoute(points):null;}catch{return null;}},[points]);
  const g=useGuidance({route,steps,voice,transit,language});
  const guiding=g.mode!=='idle';
  const traffic=useTraffic(points,vehicle,transit);
  const events=useMemo(()=>[
    ...(layers.incidents?traffic.near.filter(e=>['roadworks','national','europe'].includes(e.category)&&e.phase!=='planned'&&!e.stale&&!(e.end&&Date.parse(e.end)<Date.now())&&!(e.start&&Date.parse(e.start)>Date.now())):[]),
    ...(layers.depot?depots:[]),
    ...(layers.parking?traffic.all.filter(e=>e.category==='parking'):[]),
    ...(layers.limit?traffic.all.filter(e=>e.category==='limit'):[])
  ],[layers,traffic.near,traffic.all,depots]);
  const installation=useInstallation();
  useEffect(()=>{
    const linked=()=>{if(location.hash==='#installer')open('install');else if(location.hash==='#demo')open(null);};
    linked();window.addEventListener('hashchange',linked);
    return ()=>window.removeEventListener('hashchange',linked);
  },[]);
  const close=()=>{if(location.hash==='#installer')history.replaceState(null,'',location.pathname+location.search);open(null);};
  const onFocus=item=>{close();setFocus({...item});};
  useEffect(()=>{setFocus(null);},[points,segments,places,guiding]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'night':'light';},[dark]);
  useEffect(()=>{
    const failed=()=>setNotice(tr("Enregistrement local indisponible. Les réglages seront perdus à la fermeture.","Local storage unavailable. Settings will be lost on exit."));
    const network=()=>setOffline(!navigator.onLine);
    window.addEventListener('storage-failed',failed);
    window.addEventListener('online',network);window.addEventListener('offline',network);
    return ()=>{window.removeEventListener('storage-failed',failed);window.removeEventListener('online',network);window.removeEventListener('offline',network);};
  },[]);
  useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(''),6500);return ()=>clearTimeout(id);},[notice]);
  useEffect(()=>{if(!mapPick)return;const esc=e=>{if(e.key==='Escape')cancelPick();};document.addEventListener('keydown',esc);return ()=>document.removeEventListener('keydown',esc);},[mapPick,cancelPick]);
  function locate(){
    if(!navigator.geolocation){setNotice(tr("Localisation indisponible.","Location unavailable."));return;}
    setNotice(tr("Recherche de position…","Finding your location…"));
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      setNotice('');onFocus({lat:c.latitude,lon:c.longitude,title:tr("Ma position","My location"),detail:tr("Précision estimée à ","Estimated accuracy ")+Math.round(c.accuracy)+' m'});
    },()=>setNotice(tr("Position inaccessible. Vérifiez les autorisations du navigateur.","Location unavailable. Check browser permissions.")),{timeout:12000,enableHighAccuracy:true});
  }
  const go=mode=>{close();setCollapsed(false);if(route)g.start(mode);else setNotice(tr("Ce tracé ne permet pas le guidage.","Guidance is unavailable for this route."));};
  const profile=<Profile vehicle={vehicle} open={open}/>;
  const ctx={open,close,onFocus,profile,traffic,route,preview:()=>go('preview'),start:()=>open('start'),notify:setNotice};
  const traffName=transit?'Perturbations':tr("Info trafic","Traffic");
  const home=()=>{setFocus(null);setCollapsed(false);setFitId(n=>n+1);};
  const tabs=transit?[[BusFront,'Lignes',()=>open('lines')],[Warehouse,'Dépôts',()=>open('depots')]]:[[Route,tr("Itinéraire","Route"),home],[Bookmark,tr("Mes trajets","My trips"),()=>open('saved')]];
  const title={...coreTitles,...titles,models:'Véhicules du parc TCL',limits:tr("Gabarits proches du trajet","Restrictions near the route"),traffic:traffName}[dialog];
  const content=()=>{
    switch(dialog){
      case 'models':
      case 'vehicle':return <VehicleEditor openModels={dialog==='models'} vehicle={vehicle} lineCode={badge} transit={transit} onSave={v=>{saveVehicle(v);close();}}/>;
      case 'install':return <InstallPanel {...{transit,installation}}/>;
      case 'settings':return <Settings {...{setLanguage,transit,badge,dark,setDark,voice,setVoice,open}} installed={installation.installed}/>;
      case 'about':return <About transit={transit}/>;
      case 'layers':return <div className="stack"><div className="switcher">{[['plan',tr("Plan clair","Light map")],['osm',tr("Plan classique","Classic map")]].map(([key,label])=><button key={key} aria-pressed={key===tiles} onClick={()=>setTiles(key)}>{label}</button>)}</div>
        <p className="hint">{tr("Le plan classique est utilisé automatiquement quand le rendu vectoriel est indisponible.","Classic maps are used automatically if vector rendering is unavailable.")}</p>
        {Object.entries({incidents:tr("Événements proches du trajet","Events near the route"),limit:tr("Gabarits · Lyon","Restrictions · Lyon"),...(transit?{depot:'Dépôts lyonnais'}:{parking:tr('Parkings poids lourds · France','Truck parking · France')})}).map(([key,label])=><Toggle key={key} label={label} checked={!!layers[key]} onChange={v=>setLayers({...layers,[key]:v})}/>)}
        <p className="hint">{tr("Les repères rapprochés sont espacés à l’écran. Zoomez ou ouvrez le panneau de trafic pour les consulter.","Nearby markers are grouped. Zoom in or open Traffic to see more.")}</p>
      </div>;
      case 'limits':return <TrafficPanel traffic={traffic} transit={transit} onFocus={onFocus} restrictions/>;
      case 'traffic':return <>{alerts}{!transit&&<ExternalTraffic route={route} places={places}/>}{transit?<details><summary>Voirie et gabarits autour du tracé</summary><TrafficPanel traffic={traffic} transit onFocus={onFocus}/></details>:<TrafficPanel traffic={traffic} onAddStop={onAddStop} onFocus={onFocus}/>}</>;
      case 'start':return <div className="stack copy">{profile}
        {transit?<p><strong>À l’arrêt, vérifiez la ligne {badge}, le sens et les déviations.</strong> Le tracé reste fixe quel que soit le véhicule. {scheduled?'Les arrêts suivent la course théorique. Les courbes sont estimées.':'Les arrêts et courbes sont estimés.'} La signalisation et les consignes d’exploitation priment.</p>:
        <p><strong>{tr("Confirmez votre véhicule et votre parcours à l’arrêt.","Check your vehicle and route while stationary.")}</strong>{tr(" Le suivi est indicatif. Respectez la signalisation, les restrictions locales et les consignes de votre exploitation."," Guidance is approximate. Follow road signs, local restrictions and your operator’s instructions.")}</p>}
        {traffic.near.some(e=>e.exceeded?.length>0)&&<button className="notice" onClick={()=>open('limits')}>
          {tr('Des seuils de gabarit proches du tracé sont atteints ou dépassés. Vérifier les points et le sens concerné.','Nearby mapped limits match or fall below your vehicle dimensions or weight. Check the locations and direction.')} <ChevronRight size={17}/>
        </button>}
        {chooseService&&<button className="secondary" onClick={chooseService}>Choisir ma course<ChevronRight size={17}/></button>}
        {transit&&trafficLabel&&<button className="secondary" onClick={()=>open('traffic')}>{trafficLabel} · Consulter TCL<ChevronRight size={17}/></button>}
        {warnings.map((w,i)=><p key={i} className="notice">{w}</p>)}
        <p className="hint">{tr("Votre position est suivie sur cet appareil. Le fond de carte est chargé en ligne. Aucun recalcul automatique.","This device tracks your position. The map is loaded online. Routes are not recalculated automatically.")}</p>
        <button className="primary" onClick={()=>go('gps')}><Navigation size={19}/>{tr("Activer le GPS","Start GPS")}</button>
      </div>;
      default:return modal?.(ctx);
    }
  };
  return <div className={'app '+(transit?'transit':'road')+(guiding?' active-guide':'')+(collapsed?' reduced':'')+(mapPick?' picking':'')}>
    <header className="top">
      <button className="brand" onClick={home}><img src={base+(transit?'tcl/':'')+'logo.svg'} width="42" height="42" alt=""/>{transit?'LignePilote':'CapRoute'}</button>
      {!guiding&&!mapPick&&<nav aria-label={tr("Navigation principale","Main navigation")}>
        {[...tabs,[TrafficCone,traffName,()=>open('traffic')]].map(([Icon,name,fn],i)=><button onClick={fn} key={name} disabled={busy} className={!i?'selected':''}><Icon size={19}/>{name}</button>)}
      </nav>}
      <div className="end-tools">
        {offline&&<span className="badge">{tr("Hors ligne","Offline")}</span>}
        {!transit&&!guiding&&<button className="fleet-link" onClick={()=>open('fleet')}><BriefcaseBusiness size={18}/>{tr(" Flottes"," Fleets")}</button>}
        <Icon label={dark?tr("Mode jour","Day mode"):tr("Mode nuit","Night mode")} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</Icon>
        {!guiding&&<Icon label={tr("Réglages","Settings")} onClick={()=>open('settings')}><Settings2/></Icon>}
      </div>
    </header>
    <main>
      <MapCanvas onRasterChange={setClassicMap} preview={g.mode==='preview'} {...{points,segments,stops,places,transit,events,badge,focus,locate,tiles,fitId,route}} onPick={mapPick} openLayers={()=>open('layers')} progress={g.signalLost?null:g.progress}/>
      {mapPick?<div className="pick-banner">{tr("Choisissez un point sur la carte ","Pick a point on the map ")}<Icon label={tr("Annuler","Cancel")} onClick={cancelPick}><X/></Icon></div>:
        <section className="sheet" aria-label={guiding?'Navigation':transit?'Ma ligne':tr("Mon itinéraire","My route")}>
          <button className="handle" aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}>{collapsed?<ChevronUp/>:<ChevronDown/>}{collapsed?tr("Afficher les détails","Show details"):tr("Agrandir la carte","Expand map")}</button>
          <div className="sheet-in" key={guiding?'guide':'plan'}>
            {guiding?<Guide {...{g,route,transit,voice,setVoice,resetOrigin,seconds,badge,trafficLabel,open,scheduled}}/>:<>
              {(error||g.message)&&<p role="alert" className="notice">{error||g.message}</p>}
              <a className="demo-entry" href={base+(transit?'tcl/':'')+'#demo'} onClick={e=>{if(busy)e.preventDefault();}} aria-disabled={busy}><span><Play size={16}/>{tr('Essai guidé','Guided trial')}</span><ChevronRight size={17}/></a>
              {children(ctx)}
              <button className="install-entry" onClick={()=>open('install')}><Download size={15}/>{installation.installed?tr("Installation et partage","Installation and sharing"):tr("Installer l’application","Install the app")}</button>
            </>}
          </div>
          <MapCredits classic={classicMap}/>
        </section>}
      {notice&&<div className="toast" role="status">{notice}</div>}
    </main>
    {dialog&&<Dialog key={dialog} title={title} close={close}>{content()}</Dialog>}
  </div>;
}
