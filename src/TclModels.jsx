import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Check,ChevronRight,Search} from 'lucide-react';
import {VehicleArt} from './VehicleArt.jsx';
import {modelType,tclModels} from './tclFleet.js';
import './TclModels.css';

const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const families=['Tous','Standard','Articulé','Trolleybus','Midibus','Autocar'];
const metres=value=>value.toLocaleString('fr-FR',{maximumFractionDigits:3})+' m';
const summary=model=>[model.family,model.energy,model.length&&metres(model.length)].filter(Boolean).join(' · ');
export function TclModels({model,onChange,show,onToggle}){
  const [query,search]=useState(''),[family,filter]=useState('Tous');
  const searchField=useRef(),trigger=useRef(),wasOpen=useRef(false);
  useEffect(()=>{
    if(show)searchField.current?.focus();
    else if(wasOpen.current)trigger.current?.focus();
    wasOpen.current=show;
  },[show]);
  const matches=tclModels.filter(m=>(family==='Tous'||family===m.family)&&
    query.trim().split(/\s+/).every(token=>normalize(m.name+' '+m.family+' '+m.energy).includes(normalize(token))));
  if(show)return <section className="tc-picker" aria-label="Parc TCL" onKeyDown={event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onToggle(false);}
  }}>
    <button className="tc-back" type="button" onClick={()=>onToggle(false)}><ArrowLeft size={18}/>Retour au profil</button>
    <div className="tc-search"><Search size={18}/><input ref={searchField} type="search" aria-label="Rechercher un modèle" value={query} placeholder="HESS, GX 337, Urbanway…"
      onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(matches.length===1)onChange(matches[0]);}}}/></div>
    <div className="tc-filters" role="group" aria-label="Famille de véhicules">
      {families.map(f=><button type="button" key={f} onClick={()=>filter(f)} aria-pressed={f===family}>{f}</button>)}
    </div>
    <p className="ve-caption" role="status">{matches.length?matches.length+' référence'+(matches.length===1?'':'s')+' · Sélection indépendante':'Aucun modèle trouvé. Essayez un autre nom ou une autre famille.'}</p>
    <div className="tc-choices">{matches.map(item=><button type="button" key={item.id} className="tc-item" aria-pressed={model?.id===item.id} onClick={()=>onChange(item)}>
      <VehicleArt type={modelType(item)} equipment={item.equipment}/>
      <span><strong>{item.name}</strong><small>{summary(item)}</small></span>
      {model?.id===item.id?<Check size={18}/>:<ChevronRight size={17}/>}
    </button>)}</div>
    <p className="ve-caption">Sélection du 15 décembre 2026. Vérifiez le modèle et la série sur le véhicule. Les affectations du jour sont fournies par votre exploitation.</p>
  </section>;
  return <section className="tc-entry">
    <button className="tc-item tc-trigger" type="button" ref={trigger} onClick={()=>{search('');filter('Tous');onToggle(true);}}>
      <VehicleArt type={model?modelType(model):'articulated'} equipment={model?.equipment||'trolley'}/>
      <span><small>Parc TCL · {model?'Changer de modèle':tclModels.length+' références'}</small><strong>{model?.name||'Choisir mon modèle'}</strong>
      {model&&<small>{summary(model)}</small>}</span><ChevronRight size={19}/>
    </button>
    {model&&<div className="tc-docs">
      <p className="ve-caption">{model.note}</p>
      <div><a target="_blank" rel="noreferrer" href={model.source}>Fiche technique</a><a target="_blank" rel="noreferrer" href={model.network}>Parc lyonnais</a>
      <button type="button" onClick={()=>onChange(null)}>Saisie libre</button></div>
    </div>}
  </section>;
}
