import {useEffect,useState} from 'react';
import {Download,Share2,Copy,CheckCircle2} from 'lucide-react';
import {t as tr} from './i18n.js';
import './Install.css';

export function useInstallation(){
  const [prompt,setPrompt]=useState(null);
  const [installed,setInstalled]=useState(()=>navigator.standalone===true || window.matchMedia('(display-mode: standalone)').matches);
  useEffect(()=>{
    const mode=window.matchMedia('(display-mode: standalone)');
    const offer=e=>{e.preventDefault();setPrompt(e);};
    const complete=()=>{setInstalled(true);setPrompt(null);};
    const changed=()=>setInstalled(mode.matches || navigator.standalone===true);
    window.addEventListener('beforeinstallprompt',offer);
    window.addEventListener('appinstalled',complete);
    mode.addEventListener('change',changed);
    return ()=>{window.removeEventListener('beforeinstallprompt',offer);window.removeEventListener('appinstalled',complete);mode.removeEventListener('change',changed);};
  },[]);
  return {prompt,setPrompt,installed};
}
function browserGuide(){
  const ua=navigator.userAgent;
  if(/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))return 'ios';
  if(/Android/.test(ua))return /Firefox/.test(ua)?'android-firefox':'android';
  if(/Firefox/.test(ua))return 'firefox';
  if(/Safari/.test(ua)&&!/Chrome|Chromium|Edg/.test(ua))return 'safari';
  return 'desktop';
}
export function InstallPanel({transit,installation}){
  const {prompt,setPrompt,installed}=installation;
  const [guide,setGuide]=useState(browserGuide);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{if(installed)setMessage('');},[installed]);
  const name=transit?'LignePilote':'CapRoute';
  const root=import.meta.env.BASE_URL+(transit?'tcl/':'');
  const url=new URL(root+'#installer',location.origin).href;
  const guides={
    ios:[tr('iPhone ou iPad','iPhone or iPad'),tr('Ouvrez le menu de partage du navigateur, puis « Sur l’écran d’accueil ». Activez « Ouvrir comme app web » si cette option est proposée, puis confirmez « Ajouter ». Si cette commande manque, ouvrez ce lien dans Safari.','Open the browser’s Share menu, then “Add to Home Screen”. Enable “Open as Web App” if offered, then confirm “Add”. If the command is missing, open this link in Safari.')],
    android:[tr('Android · Chrome ou Edge','Android · Chrome or Edge'),tr('Dans le menu ⋮ du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis confirmez. Le libellé et la disponibilité dépendent du navigateur.','In the browser’s ⋮ menu, choose “Install app” or “Add to Home screen”, then confirm. Wording and availability depend on the browser.')],
    'android-firefox':['Android · Firefox',tr('Ouvrez le menu ⋮ de Firefox, puis « Installer » ou « Ajouter à l’écran d’accueil », si proposé, et confirmez.','Open Firefox’s ⋮ menu, choose “Install” or “Add to Home screen” if offered, then confirm.')],
    desktop:[tr('Ordinateur · Chrome ou Edge','Computer · Chrome or Edge'),tr('Cherchez l’icône d’installation dans la barre d’adresse, ou la commande d’installation dans le menu du navigateur. Confirmez pour retrouver l’application parmi vos applications.','Look for the install icon in the address bar, or the install command in the browser menu. Confirm to find the app among your applications.')],
    safari:['Mac · Safari',tr('Sur une version compatible de macOS, ouvrez Fichier ou le menu de partage, puis « Ajouter au Dock ». Confirmez le nom de l’application. Sinon, conservez un signet.','On a supported macOS version, open File or the Share menu, then “Add to Dock”. Confirm the app name. Otherwise, save a bookmark.')],
    firefox:[tr('Ordinateur · Firefox','Computer · Firefox'),tr('Sur Windows, utilisez « Ajouter à la barre des tâches » dans la barre d’adresse si cette fonction est disponible. Sur les autres systèmes ou versions, conservez un marque-page, ou ouvrez le lien dans Chrome ou Edge pour l’installer.','On Windows, use “Add to taskbar” in the address bar if available. On other systems or versions, save a bookmark, or open the link in Chrome or Edge to install it.')],
  };
  async function install(){
    if(!prompt||busy)return;
    setBusy(true);setMessage('');
    try{
      await prompt.prompt();
      const choice=await prompt.userChoice;
      setMessage(choice?.outcome==='accepted'?tr('Demande acceptée. Le navigateur termine l’installation.','Request accepted. Your browser is completing installation.'):tr('Installation annulée. Vous pouvez continuer dans le navigateur.','Installation cancelled. You can continue in the browser.'));
    }catch{setMessage(tr('Installation non disponible ici. Suivez les étapes ci-dessous.','Installation is unavailable here. Follow the steps below.'));}
    finally{setPrompt(null);setBusy(false);}
  }
  async function copy(){
    try{await navigator.clipboard.writeText(url);setMessage(tr('Lien d’installation copié.','Installation link copied.'));}
    catch{setMessage(tr('Copie automatique indisponible. Sélectionnez et copiez le lien ci-dessous.','Automatic copying is unavailable. Select and copy the link below.'));}
  }
  async function share(){
    try{await navigator.share({title:name,url});}
    catch(error){if(error.name!=='AbortError')setMessage(tr('Partage indisponible. Vous pouvez copier le lien ci-dessous.','Sharing is unavailable. You can copy the link below.'));}
  }
  return <div className="install-panel stack">
    <div className="install-identity"><img src={root+'logo.svg'} width="60" height="60" alt=""/><div><strong>{name}</strong><p>{tr('Votre raccourci, sur cet appareil.','Your shortcut, on this device.')}</p></div></div>
    {installed?<p className="install-state"><CheckCircle2 size={20}/>{tr('Application installée ou ouverte en mode application.','App installed or running in app mode.')}</p>:<>
      <p>{tr('Retrouvez l’application depuis l’écran d’accueil ou votre ordinateur, sans compte. Vous pouvez aussi continuer dans le navigateur.','Open the app from your home screen or computer, without an account. You can also keep using it in your browser.')}</p>
      {prompt&&<button className="primary" disabled={busy} onClick={install}><Download size={19}/>{busy?tr('Installation…','Installing…'):tr('Installer maintenant','Install now')}</button>}
      <label className="select-field">{tr('Votre appareil et navigateur','Your device and browser')}<select value={guide} onChange={event=>setGuide(event.target.value)}>{Object.entries(guides).map(([key,[label]])=><option key={key} value={key}>{label}</option>)}</select></label>
      <p className="install-instructions">{guides[guide][1]}</p>
    </>}
    <p className="hint">{transit?'L’installation ne fournit pas de cartes hors ligne. Les fonds de carte et les informations actualisées nécessitent Internet. Gardez l’application au premier plan pour le suivi GPS ; le fonctionnement en arrière-plan n’est pas garanti.':tr('L’installation ne fournit pas de cartes hors ligne. Les fonds de carte et les nouveaux calculs nécessitent Internet. Gardez l’application au premier plan pour le suivi GPS ; le fonctionnement en arrière-plan n’est pas garanti.','Installing does not provide offline maps. Map tiles and new route calculations need internet. Keep the app in the foreground for GPS tracking; background operation is not guaranteed.')}</p>
    <div className="install-share"><button className="secondary" onClick={copy}><Copy size={18}/>{tr('Copier le lien','Copy link')}</button>{typeof navigator.share==='function'&&<button className="secondary" onClick={share}><Share2 size={18}/>{tr('Partager','Share')}</button>}</div>
    <label className="select-field">{tr('Lien d’installation','Installation link')}<input className="install-url" readOnly value={url} onFocus={event=>event.target.select()}/></label>
    <p className="hint">{tr('Ce lien ne contient ni votre position ni votre parcours. Chaque application s’installe séparément.','This link includes neither your location nor your route. Each app installs separately.')}</p>
    <p role="status" className="install-message">{message}</p>
  </div>;
}
