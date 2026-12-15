import {useEffect,useMemo,useRef,useState} from 'react';
import {ChevronRight,Map,BusFront} from 'lucide-react';
import {serviceView} from './serviceShape.js';
import {dayLabel,parisClock,parisDate,departuresFor,nearestDeparture} from './serviceTimes.js';
import './ServicePicker.css';
export function Credits(){
  return <>Horaires théoriques du <a href="https://transport.data.gouv.fr/datasets/horaires-theoriques-du-reseau-transports-en-commun-lyonnais" rel="noreferrer" target="_blank">réseau TCL</a> · Métropole de Lyon, SYTRAL Mobilités, GTFS modifié par Google Maps. <a href="https://data.grandlyon.com/portail/fr/assets/licences/Licence_mobilit%C3%A9s_V_02_2021.pdf" rel="noreferrer" target="_blank">Licence Mobilités</a> · <a href="https://github.com/Duperopope/caproute/blob/main/tools/build-services.py" rel="noreferrer" target="_blank">Méthode de calcul</a>.</>;
}
export function useServices(index,code){
  const [record,setRecord]=useState(null);
  const available=index?.codes?.includes(code);
  useEffect(()=>{
    if(!available||!(/^[a-zA-Z0-9_-]+$/).test(code))return;
    const c=new AbortController();
    (async()=>{
      try{
        const r=await fetch(import.meta.env.BASE_URL+'data/services/'+code+'.json',{signal:c.signal,cache:'no-cache'});
        if(!r.ok)throw Error();
        const data=await r.json();
        if(data.code!==code||!Array.isArray(data.patterns)||!Array.isArray(data.days))throw Error();
        if(!c.signal.aborted)setRecord({code,data,offline:r.headers.get('X-Caproute-Offline')==='true'});
      }catch{if(!c.signal.aborted)setRecord({code,error:true});}
    })();
    return ()=>c.abort();
  },[available,code,index]);
  if(!index)return {loading:true};
  if(!available)return {missing:true};
  return record?.code===code?record:{loading:true};
}
export function ServicePicker({services,code,now,ride,onPick,official}){
  const {data,loading,offline}=services;
  const today=parisDate(now);
  const [date,setDate]=useState(ride?.day||today),[clock,setClock]=useState(ride?.clock||parisClock(now)),[choice,setChoice]=useState('all');
  const list=useRef();
  const day=data?.days.includes(date)?date:data?.days.find(day=>day>=today);
  const runs=useMemo(()=>departuresFor(data,day),[data,day]);
  const options=useMemo(()=>[...new Set(runs.map(x=>x.pattern.to))].sort((a,b)=>a.localeCompare(b,'fr')),[runs]);
  const rows=useMemo(()=>runs.filter(x=>choice==='all'||x.pattern.to===choice),[runs,choice]);
  const limits=useMemo(()=>new Set((data?.patterns||[]).filter(p=>!serviceView(p).continuous).map(p=>p.id)),[data]);
  const next=nearestDeparture(rows,clock);
  useEffect(()=>{
    // The parent dialog first becomes measurable after showModal().
    const center=()=>{
      const target=list.current?.children[next];
      if(target)list.current.scrollTop=target.offsetTop;
    };
    const observer=new ResizeObserver(center);
    if(list.current)observer.observe(list.current);
    const frame=requestAnimationFrame(center);
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();};
  },[rows,next]);
  return <section className="stack services">
    <div className="between"><strong><BusFront size={20}/>Ligne {code}</strong><small>Heure de Lyon</small></div>
    {loading?<p role="status">Recherche des départs…</p>:!day?<p role="status">Horaires indisponibles pour cette période. Les tracés du réseau restent consultables.</p>:<>
      <div className="service-fields">
        <label>Jour de service<select value={day} onChange={e=>{setDate(e.target.value);setChoice('all');}}>
          {data.days.filter(d=>d>=today||d===ride?.day).map(d=><option key={d} value={d}>{d===today?'Aujourd’hui':dayLabel(d)}</option>)}
        </select></label>
        <div className="service-time"><span>Vers</span><div>
          <select aria-label="Heure de départ" value={clock.slice(0,2)} onChange={e=>setClock(e.target.value+clock.slice(2))}>
            {Array.from({length:24},(_,i)=><option key={i}>{String(i).padStart(2,'0')}</option>)}
          </select><span aria-hidden="true">h</span>
          <select aria-label="Minutes de départ" value={clock.slice(3,5)} onChange={e=>setClock(clock.slice(0,3)+e.target.value)}>
            {Array.from({length:60},(_,i)=><option key={i}>{String(i).padStart(2,'0')}</option>)}
          </select></div>
        </div>
      </div>
      {options.length>1&&<label>Destination<select value={choice} onChange={e=>setChoice(e.target.value)}>
        <option value="all">Toutes les directions</option>
        {options.map(name=><option key={name}>{name}</option>)}
      </select></label>}
      <p className="hint" role="status">{rows.length?rows.length+' départ'+(rows.length>1?'s':'')+' théorique'+(rows.length>1?'s':'')+' · Vérifiez votre feuille de service.':'Aucun départ publié ce jour dans cet extrait.'}</p>
      {!!rows.length&&<div className="service-list" ref={list} role="group" aria-label="Départs théoriques">
        {rows.map((entry,i)=><button type="button" className={i===next?'nearest':''} key={i} onClick={()=>onPick(entry)}>
          <b>{entry.label}</b><span><strong>{entry.pattern.to}</strong><small>De {entry.pattern.from} · {entry.pattern.stops.length} arrêts{limits.has(entry.pattern.id)?' · Consultation seule':''}</small></span><ChevronRight size={17}/>
        </button>)}
      </div>}
      <small>Relevé du {new Date(data.updatedAt).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'})}{offline?' · Copie hors connexion':''}. J+1 indique le lendemain du jour de service.</small>
    </>}
    {ride&&<button className="secondary" onClick={()=>onPick(null)}><Map size={19}/>Revenir aux tracés du réseau</button>}
    {official&&<a href={official.url} rel="noreferrer" target="_blank">Consulter la fiche TCL de la ligne {code}</a>}
    <p className="hint"><Credits/></p>
  </section>;
}
