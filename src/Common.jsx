import {useEffect,useRef,useState,useMemo} from 'react';
import {ChevronRight,X,Settings2,Bookmark,Route,TrafficCone,BusFront,Warehouse,BriefcaseBusiness,ChevronDown,ChevronUp,Share2,Sun,Moon,Play,Pause,Volume2,VolumeX,RotateCcw,Navigation,Info,Square,Download,ExternalLink} from 'lucide-react';
import {MapCanvas} from './MapCanvas';
import {VehicleArt} from './VehicleArt';
import {VehicleEditor} from './VehicleEditor';
import {useGuidance} from './useGuidance';
import {prepareRoute} from './navigation';
import {TrafficPanel,useTraffic} from './TrafficPanel';
import './style.css';

const EMPTY=[];
const base=import.meta.env.BASE_URL;
export function register(transit=false) {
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
export const fmt=(n,d=1)=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:d});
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
    <div className="modal-head"><h2 id="modal-heading">{title}</h2><Icon label="Fermer" onClick={close}><X size={21}/></Icon></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}
export function Toggle({label,checked,onChange}){
  return <label className="toggle"><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>;
}
function Profile({vehicle:v,open}){
  return <button className="profile" onClick={()=>open('vehicle')}><span className="sr-only">Modifier le véhicule </span>
    <span className="profile-art"><VehicleArt type={v.type}/></span>
    <span className="profile-spec"><small>Mon véhicule</small><strong>{v.name}</strong>
      <span>{fmt(v.weight,2)} t · H {fmt(v.height,2)} m · L {fmt(v.length,2)} m</span></span>
    <ChevronRight size={18}/></button>;
}
function Guide({g,route,transit,voice,setVoice,resetOrigin,seconds}){
  const preview=g.mode==='preview';
  const next=g.next, step=g.progress;
  const heading=!step&&!preview?'Recherche de position…':g.finished?'Arrivée':step?.uncertain?'Position à vérifier':next?.instruction||'Suivez le parcours';
  return <div className="guidance">
    <div className="between"><strong className="eyebrow">{preview?'Aperçu simulé':transit?'Suivi de ligne':'Guidage GPS'}</strong>
      <Icon label={voice?'Couper le son':'Activer le son'} onClick={()=>setVoice(!voice)}>{voice?<Volume2/>:<VolumeX/>}</Icon></div>
    <div className="next-card">
      <div><Navigation size={27}/>{step&&!step.uncertain && g.metres!=null?lengthLabel(g.metres):'GPS'}</div>
      <h1 aria-live="polite">{heading}</h1>
    </div>
    {g.message&&<p role="status" className="notice">{g.message}</p>}
    {step&&<div className="between odometer"><span><strong>{lengthLabel(step.remaining)}</strong>restants</span>
      {!preview&&seconds>0&&!step.uncertain&&<span><strong>{new Date(Date.now()+seconds*1000*step.remaining/route.length).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</strong>arrivée estimée</span>}
      {!preview&&<span><strong>{g.speed==null?'–':Math.round(g.speed)}</strong>km/h</span>}
      {!preview&&!step.uncertain&&<Icon label="Répéter l’annonce" onClick={g.repeat}><Volume2/></Icon>}</div>}
    {preview&&<div className="row seek">
      <Icon label={g.finished?'Rejouer':g.paused?'Reprendre':'Pause'} onClick={()=>g.finished?g.start('preview'):g.pause()}>{g.finished?<RotateCcw/>:g.paused?<Play/>:<Pause/>}</Icon>
      <input type="range" min="0" max="1" step=".001" value={(step?.distance||0)/route.length} aria-label="Avancement de l’aperçu" onChange={e=>g.seek(+e.target.value)}/>
    </div>}
    {resetOrigin&&step?.offRoute&&!preview&&<button className="secondary full" onClick={()=>{g.stop();resetOrigin(step.raw);}}>Repartir de ma position</button>}
    <button className="secondary full" onClick={g.stop}><Square size={16}/>Quitter</button>
  </div>;
}
function Settings({transit,dark,setDark,voice,setVoice,open,install,setInstall}){
  const [message,setMessage]=useState('');
  async function share(){
    const url=new URL(base+(transit?'tcl/':''),location.origin).href;
    try{
      if(navigator.share) await navigator.share({url,title:document.title});
      else {await navigator.clipboard.writeText(url);setMessage('Lien copié.');}
    }catch(e){if(e.name!=='AbortError')setMessage(url);}
  }
  return <div className="stack">
    <Toggle label="Mode nuit" checked={dark} onChange={setDark}/>
    <Toggle label="Annonces vocales" checked={voice} onChange={setVoice}/>
    <p className="hint">Les annonces utilisent une voix installée sur cet appareil, si disponible. Gardez cette fenêtre au premier plan.</p>
    <button className="secondary" onClick={share}><Share2 size={18}/>Partager l’application</button>
    {message&&<p role="status">{message}</p>}
    {install?<button className="secondary" onClick={async()=>{await install.prompt();setInstall(null);}}><Download size={18}/>Installer</button>:<p className="hint">Pour l’installer, cherchez « Ajouter à l’écran d’accueil » ou « Installer » dans le menu ou les options de partage du navigateur.</p>}
    {!transit&&<button className="secondary" onClick={()=>open('fleet')}><BriefcaseBusiness size={19}/>Services aux flottes</button>}
    <a className="secondary" href={transit?base:base+'tcl/'}><ExternalLink size={17}/>{transit?'Ouvrir CapRoute':'Découvrir LignePilote pour Lyon'}</a>
    <button className="secondary" onClick={()=>open('about')}><Info size={18}/>Données et confidentialité</button>
  </div>;
}
function About({transit}){
  return <div className="stack copy">
    <h3>{transit?'LignePilote':'CapRoute'} · Version 1.0</h3>
    <p>Application gratuite et indépendante. Les profils et favoris restent dans ce navigateur. Aucun compte, publicité ou outil de suivi d’audience. Effacez les données du site pour supprimer vos réglages.</p>
    <p>La localisation est facultative. Le suivi GPS se fait sur cet appareil. Le fond de carte en ligne communique les zones affichées à OpenFreeMap ou OpenStreetMap.</p>
    {!transit&&<p>L’autocomplétion France utilise la Géoplateforme IGN. La recherche Monde envoie le texte demandé à Photon. Le calcul envoie coordonnées et caractéristiques à Valhalla (FOSSGIS). Les quotas sont locaux, le service est partagé et sans garantie de disponibilité.</p>}
    {transit&&<p>Tracés de bus, cars et arrêts publiés par SYTRAL Mobilités via Data Grand Lyon, Licence Ouverte 2.0. Position des arrêts estimée sur le tracé. Références des dépôts issues des avis publics du BOAMP et de la BAN. Aucun lien officiel avec TCL.</p>}
    <p>Bulletins Bison Futé sur le réseau couvert, travaux de la Métropole de Lyon, repères de gabarit et stationnements lyonnais issus d’OpenStreetMap via BBBike. Pas de mesure mondiale des bouchons. Les données peuvent manquer ou être anciennes.</p>
    <p>Seule l’interface et certaines données déjà consultées restent disponibles hors connexion. Le calcul et les fonds de carte exigent un accès Internet.</p>
    <p><a href="https://www.openstreetmap.org/copyright">© contributeurs OpenStreetMap · ODbL</a> · <a href="https://github.com/Duperopope/caproute">Sources et documentation</a></p>
  </div>;
}
const coreTitles={vehicle:'Mon véhicule',settings:'Réglages',about:'Données et confidentialité',layers:'Affichage de la carte',start:'Avant le départ',fleet:'Services aux flottes'};
export function Frame({transit=false,points=EMPTY,segments=EMPTY,places=EMPTY,stops=EMPTY,steps=EMPTY,language='fr-FR',warnings=EMPTY,
  badge,seconds,vehicle,saveVehicle,dialog,open,titles,modal,children,alerts,depots=EMPTY,mapPick,cancelPick,resetOrigin,error,busy=false}){
  const [dark,setDark]=useLocal('dark',false),[voice,setVoice]=useLocal('voice',true);
  const [tiles,setTiles]=useLocal('tiles','plan');
  const [layers,setLayers]=useLocal(transit?'transit-layers':'layers',{incidents:true,parking:false,limit:false,depot:false});
  const [focus,setFocus]=useState(null),[collapsed,setCollapsed]=useState(false),[fitId,setFitId]=useState(0);
  const [notice,setNotice]=useState(''),[install,setInstall]=useState(null),[offline,setOffline]=useState(!navigator.onLine);
  const route=useMemo(()=>{try{return points.length>1?prepareRoute(points):null;}catch{return null;}},[points]);
  const g=useGuidance({route,steps,voice,transit,language});
  const guiding=g.mode!=='idle';
  const traffic=useTraffic(points,vehicle);
  const events=useMemo(()=>[
    ...(layers.incidents?traffic.near.filter(e=>['roadworks','national'].includes(e.category)&&e.phase!=='planned'&&!e.stale&&!(e.start&&Date.parse(e.start)>Date.now())):[]),
    ...(layers.depot?depots:[]),
    ...(layers.parking?traffic.all.filter(e=>e.category==='parking'):[]),
    ...(layers.limit?traffic.all.filter(e=>e.category==='limit'):[])
  ],[layers,traffic.near,traffic.all,depots]);
  const close=()=>open(null);
  const onFocus=item=>{close();setFocus({...item});};
  useEffect(()=>{setFocus(null);},[points,segments,places,guiding]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'night':'light';},[dark]);
  useEffect(()=>{
    const failed=()=>setNotice('Enregistrement local indisponible. Les réglages seront perdus à la fermeture.');
    const offer=e=>{e.preventDefault();setInstall(e);};
    const network=()=>setOffline(!navigator.onLine);
    window.addEventListener('beforeinstallprompt',offer);
    window.addEventListener('storage-failed',failed);
    window.addEventListener('online',network);window.addEventListener('offline',network);
    return ()=>{window.removeEventListener('beforeinstallprompt',offer);window.removeEventListener('storage-failed',failed);window.removeEventListener('online',network);window.removeEventListener('offline',network);};
  },[]);
  useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(''),6500);return ()=>clearTimeout(id);},[notice]);
  useEffect(()=>{if(!mapPick)return;const esc=e=>{if(e.key==='Escape')cancelPick();};document.addEventListener('keydown',esc);return ()=>document.removeEventListener('keydown',esc);},[mapPick,cancelPick]);
  function locate(){
    if(!navigator.geolocation){setNotice('Localisation indisponible.');return;}
    setNotice('Recherche de position…');
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      setNotice('');onFocus({lat:c.latitude,lon:c.longitude,title:'Ma position',detail:'Précision estimée à '+Math.round(c.accuracy)+' m'});
    },()=>setNotice('Position inaccessible. Vérifiez les autorisations du navigateur.'),{timeout:12000,enableHighAccuracy:true});
  }
  const go=mode=>{close();setCollapsed(false);if(route)g.start(mode);else setNotice('Ce tracé ne permet pas le guidage.');};
  const profile=<Profile vehicle={vehicle} open={open}/>;
  const ctx={open,close,onFocus,profile,traffic,route,preview:()=>go('preview'),start:()=>open('start'),notify:setNotice};
  const traffName=transit?'Perturbations':'Info trafic';
  const home=()=>{setFocus(null);setCollapsed(false);setFitId(n=>n+1);};
  const tabs=transit?[[BusFront,'Lignes',()=>open('lines')],[Warehouse,'Dépôts',()=>open('depots')]]:[[Route,'Itinéraire',home],[Bookmark,'Mes trajets',()=>open('saved')]];
  const title={...coreTitles,...titles,limits:'Gabarits proches du trajet',traffic:traffName}[dialog];
  const content=()=>{
    switch(dialog){
      case 'vehicle':return <VehicleEditor vehicle={vehicle} transit={transit} onSave={v=>{saveVehicle(v);close();}}/>;
      case 'settings':return <Settings {...{transit,dark,setDark,voice,setVoice,open,install,setInstall}}/>;
      case 'about':return <About transit={transit}/>;
      case 'layers':return <div className="stack"><div className="switcher">{[['plan','Plan clair'],['osm','Plan classique']].map(([key,label])=><button key={key} aria-pressed={key===tiles} onClick={()=>setTiles(key)}>{label}</button>)}</div>
        <p className="hint">Le plan classique est utilisé automatiquement quand le rendu vectoriel est indisponible.</p>
        {Object.entries({incidents:'Événements proches du trajet',limit:'Gabarits · Lyon',parking:'Parkings poids lourds · Lyon',...(transit?{depot:'Dépôts lyonnais'}:{})}).map(([key,label])=><Toggle key={key} label={label} checked={!!layers[key]} onChange={v=>setLayers({...layers,[key]:v})}/>)}
        <p className="hint">Les repères rapprochés sont espacés à l’écran. Zoomez ou ouvrez le panneau de trafic pour les consulter.</p>
      </div>;
      case 'limits':return <TrafficPanel traffic={traffic} onFocus={onFocus} restrictions/>;
      case 'traffic':return <>{alerts}<TrafficPanel traffic={traffic} transit={transit} onFocus={onFocus}/></>;
      case 'start':return <div className="stack copy">{profile}
        <p><strong>Confirmez votre véhicule et votre parcours à l’arrêt.</strong> Le suivi est indicatif. Respectez la signalisation, les restrictions locales et les consignes de votre exploitation.</p>
        {transit&&<p>Le tracé publié ne s’adapte pas au véhicule. Les arrêts sont estimés. Vérifiez le service, les déviations et le sens sur les outils officiels.</p>}
        {warnings.map((w,i)=><p key={i} className="notice">{w}</p>)}
        <p className="hint">Votre position est suivie sur cet appareil. Le fond de carte est chargé en ligne. Aucun recalcul automatique.</p>
        <button className="primary" onClick={()=>go('gps')}><Navigation size={19}/>Activer le GPS</button>
      </div>;
      default:return modal?.(ctx);
    }
  };
  return <div className={'app '+(transit?'transit':'road')+(guiding?' active-guide':'')+(collapsed?' reduced':'')+(mapPick?' picking':'')}>
    <header className="top">
      <button className="brand" onClick={home}><img src={base+(transit?'tcl/':'')+'logo.svg'} width="42" height="42" alt=""/>{transit?'LignePilote':'CapRoute'}</button>
      {!guiding&&!mapPick&&<nav aria-label="Navigation principale">
        {[...tabs,[TrafficCone,traffName,()=>open('traffic')]].map(([Icon,name,fn],i)=><button onClick={fn} key={name} disabled={busy} className={!i?'selected':''}><Icon size={19}/>{name}</button>)}
      </nav>}
      <div className="end-tools">
        {offline&&<span className="badge">Hors ligne</span>}
        {!transit&&!guiding&&<button className="fleet-link" onClick={()=>open('fleet')}><BriefcaseBusiness size={18}/> Flottes</button>}
        <Icon label={dark?'Mode jour':'Mode nuit'} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</Icon>
        {!guiding&&<Icon label="Réglages" onClick={()=>open('settings')}><Settings2/></Icon>}
      </div>
    </header>
    <main>
      <MapCanvas {...{points,segments,stops,places,transit,events,badge,focus,locate,tiles,fitId}} onPick={mapPick} openLayers={()=>open('layers')} progress={g.progress}/>
      {mapPick?<div className="pick-banner">Choisissez un point sur la carte <Icon label="Annuler" onClick={cancelPick}><X/></Icon></div>:
        <section className="sheet" aria-label={guiding?'Navigation':transit?'Ma ligne':'Mon itinéraire'}>
          <button className="handle" aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}>{collapsed?<ChevronUp/>:<ChevronDown/>}{collapsed?'Afficher les détails':'Agrandir la carte'}</button>
          <div className="sheet-in" key={guiding?'guide':'plan'}>
            {guiding?<Guide {...{g,route,transit,voice,setVoice,resetOrigin,seconds}}/>:<>
              {(error||g.message)&&<p role="alert" className="notice">{error||g.message}</p>}
              {children(ctx)}
            </>}
          </div>
        </section>}
      {notice&&<div className="toast" role="status">{notice}</div>}
    </main>
    {dialog&&<Dialog key={dialog} title={title} close={close}>{content()}</Dialog>}
  </div>;
}
