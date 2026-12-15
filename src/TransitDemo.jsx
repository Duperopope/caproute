import {useId,useState} from 'react';
import {ArrowDown,LocateFixed,Route,Check} from 'lucide-react';
import './TransitDemo.css';

// Separate illustrative extract of the TCL GTFS modified by Google, Licence Mobilités.
// Exact stop_sequence from public/data/services/C1.json, snapshot 2026-12-15.
// No timetable, coordinates, live data or navigation action is simulated.
const PATTERNS=[{"id":"06f15af3033c62702eb3","from_":"Gare Part-Dieu V.Merle","to":"Cuire","stops":["Gare Part-Dieu V.Merle","Part-Dieu Jules Favre","Brotteaux","Vitton - Belges","Parc Tête d'Or Duquesne","Muséum","Parc Tête d'Or Churchill","Interpol","Musée d'Art Contemporain","Cité Internationale","St-Clair Square Brosset","Montée des Soldats","Caluire Place Foch","Montessuy Fleming","Montessuy Calmette","Impasse Mathieu","Square Elie Vignal","Cuire"]},{"id":"92e12457f70b62481fba","from_":"Cuire","to":"Gare Part-Dieu V.Merle","stops":["Cuire","Square Elie Vignal","Impasse Mathieu","Montessuy Calmette","Montessuy Fleming","Caluire Place Foch","Montée des Soldats","St-Clair Square Brosset","Cité Internationale","Musée d'Art Contemporain","Interpol","Parc Tête d'Or Churchill","Muséum","Parc Tête d'Or Duquesne","Vitton - Belges","Brotteaux","Part-Dieu Jules Favre","Gare Part-Dieu V.Merle"]},{"id":"499933259663126c0c28","from_":"Vitton - Belges","to":"Cuire","stops":["Vitton - Belges","Parc Tête d'Or Duquesne","Muséum","Parc Tête d'Or Churchill","Interpol","Musée d'Art Contemporain","Cité Internationale","St-Clair Square Brosset","Montée des Soldats","Caluire Place Foch","Montessuy Fleming","Montessuy Calmette","Impasse Mathieu","Square Elie Vignal","Cuire"]}];
const SOURCE='https://transport.data.gouv.fr/datasets/horaires-theoriques-du-reseau-transports-en-commun-lyonnais';
const LICENSE='https://data.grandlyon.com/portail/fr/assets/licences/Licence_mobilit%C3%A9s_V_02_2021.pdf';
export function TransitDemo({english=false}){
 const id=useId(),[patternId,setPatternId]=useState(PATTERNS[0].id),[stopName,setStopName]=useState(PATTERNS[0].stops[0]),[acted,setActed]=useState(false);
 const pattern=PATTERNS.find(p=>p.id===patternId)||PATTERNS[0];
 const index=Math.max(0,pattern.stops.indexOf(stopName)),current=pattern.stops[index],previous=pattern.stops[index-1],next=pattern.stops[index+1];
 const t=(fr,en)=>english?en:fr;
 function choosePattern(value){const chosen=PATTERNS.find(p=>p.id===value);setPatternId(value);if(!chosen.stops.includes(stopName))setStopName(chosen.stops[0]);setActed(true)}
 const outcome=next?t(`Après ${current} : ${next}.`,`After ${current}: ${next}.`):t(`${current} est le terminus.`,`${current} is the last stop.`);
 return <section className="td-demo" lang={english?'en':'fr'} aria-labelledby={`${id}-title`}>
  <header className="td-heading"><span className="td-line" aria-label={t('Ligne C1','Line C1')}>C1</span><div><p className="td-eyebrow">{t('Un parcours, deux sens','One line, two directions')}</p><h2 id={`${id}-title`}>{t('Repérez votre prochain arrêt','Find your next stop')}</h2></div></header>
  <p className="td-task">{t('Repérez Interpol, puis changez de sens : quel arrêt vient ensuite ?','Find Interpol, then change direction: which stop comes next?')}</p>
  <div className="td-workspace">
   <div className="td-controls">
    <label className="td-field" htmlFor={`${id}-pattern`}><span><Route size={17} aria-hidden="true"/>{t('Parcours','Route variant')}</span>
     <select id={`${id}-pattern`} aria-label={t('Parcours','Route variant')} value={patternId} onChange={event=>choosePattern(event.target.value)}>
      {PATTERNS.map(p=><option key={p.id} value={p.id}>{p.from_} → {p.to}{p.stops.length<18?t(' · partiel',' · short working'):''}</option>)}
     </select>
    </label>
    <label className="td-field" htmlFor={`${id}-stop`}><span>{t('Arrêt à repérer','Stop to explore')}</span>
     <select id={`${id}-stop`} aria-label={t('Arrêt à repérer','Stop to explore')} value={current} onChange={event=>{setStopName(event.target.value);setActed(true)}}>
      {pattern.stops.map((name,i)=><option value={name} key={name}>{i+1}. {name}</option>)}
     </select>
    </label>
    <button className="td-locate" type="button" onClick={()=>{setStopName('Interpol');setActed(true)}}><LocateFixed size={19} aria-hidden="true"/>{t('Repérer Interpol','Find Interpol')}<ArrowDown size={17} aria-hidden="true"/></button>
    <p className="td-caption">{pattern.stops.length} {t('arrêts dans cet ordre de parcours.','stops in this route sequence.')}</p>
   </div>
   <div className="td-result">
    <div className="td-result-head"><span>{t('Direction','Towards')} <strong>{pattern.to}</strong></span><span className="td-count">{index+1} / {pattern.stops.length}</span></div>
    <ol className="td-stops" aria-label={t('Repères autour de l’arrêt choisi','Stops around the selected stop')}>
     <li className="td-before"><span className="td-dot" aria-hidden="true"/><div><small>{previous?t('Juste avant','Just before'):t('Début du parcours','Start of the route')}</small><span>{previous||t('Aucun arrêt précédent','No previous stop')}</span></div></li>
     <li className="td-current"><span className="td-dot" aria-hidden="true"/><div><small>{t('Votre repère','Your selected stop')}</small><strong>{current}</strong></div></li>
     <li className="td-next"><span className="td-dot" aria-hidden="true"/><div><small>{next?t('Arrêt suivant','Next stop'):t('Fin du parcours','End of the route')}</small><strong>{next||t('Vous avez repéré le terminus','You have found the last stop')}</strong></div></li>
    </ol>
    <div className="td-feedback"><Check size={18} aria-hidden="true"/><p>{acted?outcome:t('Choisissez un arrêt pour lire ses repères dans le bon sens.','Choose a stop to see the sequence in this direction.')}</p></div>
   </div>
  </div>
  <p className="td-sr" role="status" aria-live="polite" aria-atomic="true">{acted?`${t('Direction','Towards')} ${pattern.to}. ${outcome}`:''}</p>
  <footer className="td-source"><p>{t('Extrait théorique du 15 décembre 2026 · ordre GTFS. Aucun horaire ni position en direct.','Theoretical snapshot from 15 December 2026 · GTFS sequence. No live times or location.')}</p><p><a href={SOURCE} target="_blank" rel="noopener noreferrer">TCL / SYTRAL Mobilités · Google<span className="td-sr">{t(' — source, nouvel onglet',' — source, new tab')}</span></a><span aria-hidden="true"> · </span><a href={LICENSE} target="_blank" rel="noopener noreferrer">{t('Licence Mobilités','Mobilités licence')}<span className="td-sr">{t(' — nouvel onglet',' — new tab')}</span></a></p></footer>
 </section>;
}
