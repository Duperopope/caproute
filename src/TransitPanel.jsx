import { ArrowDownUp, ChevronDown, ChevronRight, Flag, MapPin, Play, Route, Star, TrafficCone } from 'lucide-react';
import './TransitPanel.css';

function badgeStyle(color) {
  const match=/^#([a-f\d]{6})$/i.exec(color || '');
  if (!match) return {background:'#1655cf',color:'#fff'};
  const c=match[1].match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return {background:color,color:.2126*c[0]+.7152*c[1]+.0722*c[2]>.179?'#000':'#fff'};
}
export function TransitPanel({line,variant,variants=[],selectVariant,onLines,favourite,toggleFavourite,onFocus,vehicleCard,km,onPreview,onStart,onAlerts,openStops}) {
  const available=variants.length ? variants : line?.variants || [];
  const opposite=available.find(v=>v.id!==variant?.id && v.direction && variant?.direction && v.direction!==variant.direction && v.from===variant.to && v.to===variant.from)
    || available.find(v=>v.id!==variant?.id && v.direction && variant?.direction && v.direction!==variant.direction);
  const count=variant?.stops?.length || 0;
  function focusEndpoint(last) {
    const stop=last ? variant?.stops?.at(-1) : variant?.stops?.[0];
    const point=last ? variant?.points?.at(-1) : variant?.points?.[0];
    if(point)onFocus({lat:point[0],lon:point[1],title:last ? variant.to : variant.from});
    else if(stop)onFocus({lat:stop.lat,lon:stop.lon,title:stop.name});
  }
  return <section className="tp-panel" aria-label="Préparer ma ligne">
    <div className="tp-heading">
      <div><p className="tp-kicker">LignePilote</p><h1>Ma ligne</h1></div>
      <button type="button" className="icon tp-favorite" aria-pressed={Boolean(favourite)} disabled={!line}
        aria-label={favourite?'Retirer cette ligne des favoris':'Ajouter cette ligne aux favoris'} onClick={toggleFavourite}>
        <Star size={21} fill={favourite?'currentColor':'none'} aria-hidden="true"/>
      </button>
    </div>
    <button type="button" className="tp-line" onClick={onLines}><span className="sr-only">Changer de ligne </span>
      <span className="tp-badge" style={badgeStyle(line?.color)}>{line?.code || 'TCL'}</span>
      <span className="tp-line-copy"><strong>{line ? 'Ligne '+line.code : 'Choisir une ligne'}</strong>
        <span>{line?.name || 'Bus et cars du réseau lyonnais'}</span></span>
      <ChevronDown size={18} aria-hidden="true"/>
    </button>
    {variant && <>
      <div className="tp-endpoints">
        <div className="tp-endpoint-column">
          <button type="button" onClick={()=>focusEndpoint(false)} className="tp-endpoint">
            <MapPin size={19} aria-hidden="true"/><span><small>Départ</small><strong>{variant.from || 'Origine non renseignée'}</strong></span>
          </button>
          <button type="button" onClick={()=>focusEndpoint(true)} className="tp-endpoint">
            <Flag size={19} aria-hidden="true"/><span><small>Arrivée</small><strong>{variant.to || 'Destination non renseignée'}</strong></span>
          </button>
        </div>
        {opposite && <button className="icon tp-reverse" type="button" aria-label="Changer de sens" onClick={()=>selectVariant(opposite)}>
          <ArrowDownUp size={19} aria-hidden="true"/>
        </button>}
      </div>
      {available.length>1 && <label className="tp-variant"><span>Parcours et sens</span>
        <select value={variant.id} onChange={event=>{const next=available.find(v=>String(v.id)===event.target.value);if(next)selectVariant(next);}}>
          {available.map(v=><option key={v.id} value={v.id}>{v.direction || 'Parcours'} · {v.to || v.name || v.traceCode || v.id}{v.type && v.type!=='NOM'?' · '+v.type:''}</option>)}
        </select>
      </label>}
    </>}
    {vehicleCard}
    <div className="tp-summary">
      <div><Route size={18} aria-hidden="true"/><span><strong>{Number.isFinite(Number(km)) && km!=null ? Number(km).toLocaleString('fr-FR',{maximumFractionDigits:1}) : '—'}</strong> km</span></div>
      <button type="button" onClick={openStops} disabled={!variant}>
        <span><strong>{count}</strong> arrêt{count!==1?'s':''}</span><ChevronRight size={17} aria-hidden="true"/>
      </button>
    </div>
    <button type="button" className="tp-alerts" onClick={onAlerts}><TrafficCone size={19} aria-hidden="true"/>
      <span>Perturbations et travaux</span><ChevronRight size={17} aria-hidden="true"/>
    </button>
    {variant && !variant.continuous && <p className="tp-notice">Ce tracé comporte plusieurs segments séparés. Consultez le parcours et les arrêts avant votre prise de service.</p>}
    <div className="tp-actions">
      <button type="button" className="secondary tp-preview" onClick={onPreview} disabled={!variant?.continuous}><Play size={17} aria-hidden="true"/>Aperçu</button>
      {variant?.continuous && <button type="button" className="primary" onClick={onStart}>Démarrer<ChevronRight size={19} aria-hidden="true"/></button>}
    </div>
    <p className="tp-note">Tracé publié du réseau. Les consignes d’exploitation et les déviations de votre service restent à vérifier.</p>
  </section>;
}
export function StopList({variant,onFocus}) {
  const stops=variant?.stops || [];
  return <div className="tp-stops">
    <p className="tp-stop-note">{variant?.stopOrder==='alphabetical'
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
