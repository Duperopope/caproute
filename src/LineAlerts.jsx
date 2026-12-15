import {ExternalLink,TrafficCone,Clock3} from 'lucide-react';
import {TRAFFIC_URL,isOfficialUrl} from './alerts';

const time=value=>new Date(value).toLocaleString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'});
function Official({url,children,primary=false}){
  if(!isOfficialUrl(url))return null;
  return <a className={primary?'primary':'secondary'} href={url} target="_blank" rel="noreferrer">{children}<ExternalLink size={17}/></a>;
}
export function LineAlerts({line,card,summary,current,items,official,refresh,feed}){
  const date=summary?.observedAt;
  return <section className="stack alert-links">
    <h3>Réseau TCL · {line?.code}</h3>
    {items.map(item=><div key={item.id}><strong>{item.title}</strong><p>{item.detail}</p></div>)}
    {items.length>0&&<p className="hint">Relevé Data Grand Lyon du {time(feed.updatedAt)}</p>}
    {card&&current?<div className="tp-bulletin">
      <strong><TrafficCone size={20}/>{card.severity} · {card.label}</strong>
      <p>Relevé du {time(date)} à Lyon. Vérifiez le sens, les arrêts déplacés et les déviations avant le départ.</p>
      <Official primary url={card.trafficUrl}>{card.statement}</Official>
      <small>{summary.attribution}</small>
    </div>:<>
      {!items.length&&<p role="status">{!date?'Relevé TCL indisponible.':!current?'Dernier relevé ancien, du '+time(date)+'.':'État de cette ligne inconnu au relevé du '+time(date)+'.'} Consultez TCL pour vérifier votre service.</p>}
      {card&&<Official primary url={card.trafficUrl}>Info trafic de la ligne {line.code}</Official>}
    </>}
    {official&&<Official url={official.url}>Horaires et plan de la ligne {line.code}</Official>}
    <Official url={TRAFFIC_URL}>Trafic officiel du réseau</Official>
    {!!summary?.lines?.length&&current&&<details className="tp-all">
      <summary>Infos du réseau · {summary.lines.length} fiches</summary>
      <p className="hint">{summary.attribution} · Relevé du {time(date)} à Lyon.</p>
      {summary.lines.filter(row=>isOfficialUrl(row.trafficUrl)).sort((a,b)=>a.label.localeCompare(b.label,'fr',{numeric:true})).map(row=>
        <a key={row.code} target="_blank" rel="noreferrer" href={row.trafficUrl}><span>{row.label}<small>{row.severity}</small></span>{row.statement}<ExternalLink size={15}/></a>)}
    </details>}
    <button className="secondary" onClick={refresh}><Clock3 size={18}/>Actualiser le relevé</button>
    <p className="hint">Mise à jour programmée chaque heure. Les fiches ne couvrent pas toutes les déviations. Le tracé reste celui publié par le réseau.</p>
  </section>;
}
