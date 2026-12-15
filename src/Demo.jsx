import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Check,Copy,HelpCircle,Play,Share2,X} from 'lucide-react';
import {english as defaultEnglish} from './i18n.js';
import './Demo.css';

// Keep an already-open planner mounted so trying an example never loses its draft.
// A direct #demo visit does not mount the planner or request its services.
export function DemoGate({children,Demo,transit=false}) {
  const [active,setActive]=useState(()=>location.hash==='#demo');
  const [visited,setVisited]=useState(()=>location.hash!=='#demo');
  const priorFocus=useRef(null);
  useEffect(()=>{
    const changed=()=>{
      const next=location.hash==='#demo';
      if(next)priorFocus.current=document.activeElement;
      else setVisited(true);
      setActive(next);
    };
    window.addEventListener('hashchange',changed);
    return ()=>window.removeEventListener('hashchange',changed);
  },[]);
  function leave(continuePlanning=false) {
    history.replaceState(null,'',location.pathname+location.search);
    setVisited(true);setActive(false);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const target=continuePlanning?document.querySelector(transit?'.tp-line':'.waypoint-list button'):priorFocus.current;
      if(target?.isConnected)target.focus({preventScroll:!continuePlanning});
      else document.querySelector('.demo-entry')?.focus();
    }));
  }
  return <>
    {visited&&<div hidden={active} inert={active?true:undefined}>{children}</div>}
    {active&&<DemoExperience Demo={Demo} transit={transit} onExit={leave}/>}
  </>;
}
function DemoExperience({Demo,transit,onExit}) {
  const [english,setEnglish]=useState(()=>defaultEnglish || /^en\b/i.test(navigator.language));
  const [message,setMessage]=useState(''),[copied,setCopied]=useState(false);
  const title=useRef(null),link=useRef(null);
  const t=(fr,en)=>english?en:fr;
  const root=import.meta.env.BASE_URL+(transit?'tcl/':'');
  const url=new URL(root+'#demo',location.origin).href;
  useEffect(()=>{title.current?.focus();},[]);
  useEffect(()=>{
    const key=e=>{if(e.key==='Escape'){e.preventDefault();onExit();}};
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
  },[onExit]);
  async function copy(){
    try{await navigator.clipboard.writeText(url);setCopied(true);setMessage(t('Lien de l’essai copié.','Trial link copied.'));}
    catch{link.current?.focus();link.current?.select();setMessage(t('Sélectionnez et copiez le lien ci-dessous.','Select and copy the link below.'));}
  }
  async function share(){
    try{await navigator.share({title:transit?'LignePilote':'CapRoute',url});}
    catch(error){if(error.name!=='AbortError')setMessage(t('Le partage est indisponible. Vous pouvez copier le lien.','Sharing is unavailable. You can copy the link.'));}
  }
  return <main className={'guided-demo'+(transit?' guided-transit':'')} lang={english?'en':'fr'}>
    <header className="demo-top"><a className="demo-brand" href={root} onClick={e=>{e.preventDefault();onExit();}}><img src={root+'logo.svg'} width="38" height="38" alt=""/>{transit?'LignePilote':'CapRoute'}</a>
      <div className="demo-top-actions"><button type="button" className="demo-language" onClick={()=>{setEnglish(!english);setMessage('');}} lang={english?'fr':'en'}>{english?'Français':'English'}</button><button type="button" className="demo-close" onClick={()=>onExit()}><X size={18}/>{t('Quitter','Exit')}</button></div>
    </header>
    <div className="demo-content">
      <div className="demo-heading"><span><Play size={14}/>{t('Essai guidé','Guided trial')}</span><h1 ref={title} tabIndex="-1">{transit?t('Votre ligne, en pratique.','Your line, in practice.'):t('Un trajet. À vous de choisir.','One route. Your choices.')}</h1><p>{t('Essayez avec un exemple, vos réglages restent intacts.','Try an example. Your settings stay unchanged.')}</p></div>
      <Demo english={english}/>
      <div className="demo-next"><div><strong>{t('Prêt pour votre propre parcours ?','Ready for your own journey?')}</strong><p>{transit?t('Choisissez votre ligne et vérifiez le service avant de partir.','Choose your line and check the service before departure.'):t('Choisissez vos étapes et confirmez le gabarit de votre véhicule.','Choose your stops and confirm your vehicle dimensions.')}</p></div><button type="button" className="demo-primary" onClick={()=>onExit(true)}>{transit?t('Choisir ma ligne','Choose my line'):t('Préparer mon trajet','Plan my route')}<ArrowRight size={18}/></button></div>
      <footer className="demo-footer">
        <details><summary><HelpCircle size={16}/>{t('Aide et limites de l’essai','Help and trial limitations')}</summary><p>{t('Les données de cet exemple sont intégrées à l’application. Aucun calcul en ligne, suivi GPS ou enregistrement de vos choix n’est lancé. L’essai explique les commandes et ne valide pas les conditions actuelles de circulation. Échap permet de quitter à tout moment.','This example uses data included with the app. It does not start online routing, GPS tracking or save your choices. The trial explains the controls and does not verify current traffic conditions. Press Escape to leave at any time.')}</p></details>
        <div className="demo-share"><button type="button" onClick={copy}>{copied?<Check size={16}/>:<Copy size={16}/>} {t('Copier le lien de l’essai','Copy trial link')}</button>{typeof navigator.share==='function'&&<button type="button" onClick={share}><Share2 size={16}/>{t('Partager','Share')}</button>}</div>
        <label className="demo-link-label">{t('Lien de cet essai','Trial link')}<input ref={link} readOnly value={url} onFocus={e=>e.target.select()}/></label>
        <p className="demo-status" role="status">{message}</p>
      </footer>
    </div>
  </main>;
}
