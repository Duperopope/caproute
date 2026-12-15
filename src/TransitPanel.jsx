import { ArrowDownUp, CalendarClock, ChevronDown, ChevronRight, Flag, MapPin, Play, Route, Star, TrafficCone } from 'lucide-react';
import {dayLabel} from './serviceTimes';
import './TransitPanel.css';

function badgeStyle(color) {
  const match=/^#([a-f\d]{6})$/i.exec(color || '');
  if (!match) return {background:'#1655cf',color:'#fff'};
  const c=match[1].match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return {background:color,color:.2126*c[0]+.7152*c[1]+.0722*c[2]>.179?'#000':'#fff'};
}
export function TransitPanel({line,variant,parts,part,chooseView,reverse,endpoints,trafficLabel,official,onServices,ride,variants=[],selectVariant,onLines,favourite,toggleFavourite,onFocus,vehicleCard,km,onPreview,onStart,onAlerts,openStops}) {
  const available=variants.length ? variants : line?.variants || [];
  const opposite=available.find(v=>v.id!==variant?.id && v.direction && variant?.direction && v.direction!==variant.direction && v.from===variant.to && v.to===variant.from)
    || available.find(v=>v.id!==variant?.id && v.direction && variant?.direction && v.direction!==variant.direction);
  const count=variant?.stops?.length || 0;
  function focusEndpoint(last) {
    const stop=last ? variant?.stops?.at(-1) : variant?.stops?.[0];
    const point=last ? variant?.points?.at(-1) : variant?.points?.[0];
    if(point)onFocus({lat:point[0],lon:point[1],title:endpoints[last?1:0]});
    else if(stop)onFocus({lat:stop.lat,lon:stop.lon,title:stop.name});
  }
  return <section className="tp-panel" aria-label="Préparer ma ligne">
    <h1 className="sr-only">Ma ligne</h1>
    <div className="tp-row">
    <button type="button" className="tp-line" onClick={onLines}><span className="sr-only">Changer de ligne </span>
      <span className="tp-badge" style={badgeStyle(line?.color)}>{line?.code || 'TCL'}</span>
      <span className="tp-line-copy"><strong>{line ? 'Ligne '+line.code : 'Choisir une ligne'}</strong>
        <span>{count} arrêt{count!==1?'s':''}{km!=null?' · '+Number(km).toLocaleString('fr-FR',{maximumFractionDigits:1})+' km':''}{trafficLabel?' · '+trafficLabel:''}</span></span>
      <ChevronDown size={18} aria-hidden="true"/>
    </button>
      <button type="button" className="icon tp-favorite" aria-pressed={Boolean(favourite)} disabled={!line}
        aria-label={favourite?'Retirer cette ligne des favoris':'Ajouter cette ligne aux favoris'} onClick={toggleFavourite}>
        <Star size={21} fill={favourite?'currentColor':'none'} aria-hidden="true"/>
      </button>
    </div>
    <button className="tp-service" type="button" onClick={onServices}><CalendarClock size={19}/><span>{ride?'Départ '+dayLabel(ride.day)+' · '+ride.label:'Choisir ma course'}</span><ChevronRight size={17}/></button>
    {variant?.conflict&&<p role="status" className="tp-notice">Le tracé général ne correspond pas aux arrêts de cette ligne. Sélectionnez une course ou consultez {official?<a href={official.url} rel="noreferrer" target="_blank">la fiche TCL</a>:'TCL'}.</p>}
    {variant && !variant.conflict && <>
      <div className="tp-endpoints">
        <div className="tp-endpoint-column">
          <button type="button" onClick={()=>focusEndpoint(false)} className="tp-endpoint">
            <MapPin size={19} aria-hidden="true"/><span><small>Départ</small><strong>{endpoints[0] || 'Origine non renseignée'}</strong></span>
          </button>
          <button type="button" onClick={()=>focusEndpoint(true)} className="tp-endpoint">
            <Flag size={19} aria-hidden="true"/><span><small>Arrivée</small><strong>{endpoints[1] || 'Destination non renseignée'}</strong></span>
          </button>
        </div>
        {!ride && opposite && <button className="icon tp-reverse" type="button" aria-label="Changer de sens" onClick={()=>selectVariant(opposite)}>
          <ArrowDownUp size={19} aria-hidden="true"/>
        </button>}
      </div>
      {!ride && available.length>1 && <label className="tp-variant"><span>Parcours et sens</span>
        <select value={variant.id} onChange={event=>{const next=available.find(v=>String(v.id)===event.target.value);if(next)selectVariant(next);}}>
          {available.map(v=><option key={v.id} value={v.id}>{v.direction || 'Parcours '+(available.indexOf(v)+1)} · {v.to || v.name || v.traceCode || v.id}{v.type && v.type!=='NOM'?' · '+v.type:''}</option>)}
        </select>
      </label>}
      {!ride&&parts.length>0&&<label className="tp-variant tp-part"><span>Tronçon à suivre</span>
        <select value={part??''} onChange={event=>chooseView(event.target.value===''?null:Number(event.target.value),false)}>
          <option value="">Tous les tronçons · vue d’ensemble</option>
          {parts.map(p=><option key={p.index} value={p.index}>Tronçon {p.index+1} · {Math.round(p.length).toLocaleString('fr-FR')} m</option>)}
        </select>
      </label>}
      {variant.continuous&&!variant.orientation?.verified&&<div className="tp-check">
        <span>{variant.partial?'Tronçon seul. ':''}Sens à vérifier sur la carte.</span>
        <button type="button" onClick={()=>chooseView(part,!reverse)} aria-pressed={!!reverse}><ArrowDownUp size={16}/>Inverser le tracé</button>
      </div>}
      {variant.outsideValidity&&<p className="tp-notice">Tracé hors période, en aperçu uniquement. Choisissez une course ou vérifiez le plan {official&&<a href={official.url} rel="noreferrer" target="_blank">sur TCL</a>} avant le départ.</p>}
    </>}
    {ride&&variant.guidanceIssue&&<p role="status" className="tp-notice">{variant.guidanceIssue}</p>}
    {vehicleCard}
    <div className="tp-summary">
      <div><Route size={18} aria-hidden="true"/><span><strong>{Number.isFinite(Number(km)) && km!=null ? Number(km).toLocaleString('fr-FR',{maximumFractionDigits:1}) : '—'}</strong> km</span></div>
      <button type="button" onClick={openStops} disabled={!variant}>
        <span><strong>{count}</strong> arrêt{count!==1?'s':''}</span><ChevronRight size={17} aria-hidden="true"/>
      </button>
    </div>
    <button type="button" className="tp-alerts" onClick={onAlerts}><TrafficCone size={19} aria-hidden="true"/>
      <span>{trafficLabel?<strong>{trafficLabel} · {line.code}</strong>:"Perturbations et travaux"}</span><ChevronRight size={17} aria-hidden="true"/>
    </button>
    {!ride && variant && !variant.conflict && !variant.continuous && <p className="tp-notice">Sélectionnez un tronçon pour le suivre. Les tronçons séparés ne sont jamais reliés automatiquement.</p>}
    {!variant?.conflict&&<div className="tp-actions">
      <button type="button" className="secondary tp-preview" onClick={onPreview} disabled={!variant?.continuous}><Play size={17} aria-hidden="true"/>Aperçu</button>
      {variant?.continuous && !variant.outsideValidity && <button type="button" className="primary" onClick={onStart}>Démarrer<ChevronRight size={19} aria-hidden="true"/></button>}
    </div>}
    <p className="tp-note">Vérifiez votre feuille de service et les déviations TCL.</p>
  </section>;
}
export function StopList({variant,onFocus}) {
  const stops=variant?.stops || [];
  return <div className="tp-stops">
    <p className="tp-stop-note">{variant?.stopOrder==='gtfs-stop_sequence'?'Ordre de la course théorique, issu des horaires TCL. Vérifiez la desserte avec votre feuille de service.':variant?.stopOrder==='alphabetical'
      ? 'Arrêts présentés par nom, le tracé comporte des segments séparés.'
      : 'Ordre estimé par proximité avec le tracé. Vérifiez la desserte avec votre feuille de service.'}</p>
    {stops.length ? <ol>{stops.map((stop,index)=><li key={stop.id+'-'+index}>
      <button type="button" onClick={()=>onFocus({lat:stop.lat,lon:stop.lon,title:stop.name})}>
        <span className="tp-stop-number" aria-hidden="true">{index+1}</span><span>{stop.name || 'Arrêt sans nom'}</span>
        <MapPin size={17} aria-hidden="true"/>
      </button>
    </li>)}</ol> : <p className="tp-empty">Aucun arrêt associé disponible pour ce parcours.</p>}
  </div>;
}
