import {useId,useState} from 'react';
import {ArrowRight,CornerUpRight,Fuel,Check,MapPin} from 'lucide-react';
import sample from './example.json';
import {calculateCost} from './cost.js';
import './RoadDemo.css';

const points=sample.route.points;
const lat=points.map(p=>p[0]),lon=points.map(p=>p[1]);
const bounds={south:Math.min(...lat),north:Math.max(...lat),west:Math.min(...lon),east:Math.max(...lon)};
function position(p){return [28+(p[1]-bounds.west)/(bounds.east-bounds.west)*284,172-(p[0]-bounds.south)/(bounds.north-bounds.south)*144];}
const line=points.map(p=>position(p).join(',')).join(' ');
const departure=position(points[0]),arrival=position(points.at(-1));
const turn=sample.route.steps[1],turnPosition=position(points[turn.index]);
const settings={energy:'fuel',currency:'EUR',price:1.8,tolls:0,fees:0,returnTrip:false};
const base=calculateCost(sample.route,{...settings,consumption:32});
export function RoadDemo({english=false}){
 const t=(fr,en)=>english?en:fr,locale=english?'en-GB':'fr-FR';
 const money=value=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR'}).format(value);
 const number=value=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(value);
 const [read,setRead]=useState(false),[consumption,setConsumption]=useState(32),[changed,setChanged]=useState(false);
 const id=useId(),cost=calculateCost(sample.route,{...settings,consumption});
 return <div className="road-demo">
  <div className="road-demo-intro"><span>{t('À essayer · 30 secondes','Try it · 30 seconds')}</span><h2>{t('Un virage. Un budget. À vous.','One turn. One budget. Your move.')}</h2><p>{t('Repérez le premier virage, puis testez une consommation.','Locate the first turn, then try a fuel consumption figure.')}</p></div>
  <div className="road-demo-map">
   <svg viewBox="0 0 340 200" role="img" aria-label={t('Tracé du trajet d’exemple entre Lyon et Villeurbanne','Example route between Lyon and Villeurbanne')}>
    <defs><pattern id={id+'grid'} width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth=".6"/></pattern></defs>
    <rect width="340" height="200" fill={'url(#'+id+'grid)'}/>
    <polyline points={line} fill="none" stroke="white" strokeWidth="10" strokeLinejoin="round"/>
    <polyline points={line} fill="none" stroke="var(--blue)" strokeWidth="5" strokeLinejoin="round"/>
    <circle cx={departure[0]} cy={departure[1]} r="7" fill="var(--paper)" stroke="var(--blue)" strokeWidth="3"/>
    <circle cx={arrival[0]} cy={arrival[1]} r="8" fill="var(--blue)" stroke="white" strokeWidth="3"/>
    {read&&<circle cx={turnPosition[0]} cy={turnPosition[1]} r="13" fill="none" stroke="var(--ink)" strokeWidth="3"/>}
   </svg>
   <span className="road-demo-map-label">{t('Exemple embarqué · tracé simplifié','Built-in example · simplified route')}</span>
   <div className="road-demo-distance"><strong>{number(sample.route.km)}</strong> km</div>
  </div>
  <div className="road-demo-endpoints"><span><MapPin size={14} aria-hidden="true"/>Lyon 7<sup>e</sup></span><ArrowRight size={16} aria-hidden="true"/><span>La Doua, Villeurbanne</span></div>
  <section className="road-demo-task" aria-labelledby={id+'turn'}>
   <div className="road-demo-task-title"><span aria-hidden="true">{read?<Check size={16}/>:1}</span><h3 id={id+'turn'}>{t('Lire le premier virage','Read the first turn')}</h3></div>
   <button type="button" className="road-demo-turn" aria-expanded={read} aria-controls={id+'instruction'} onClick={()=>setRead(true)}><CornerUpRight size={26} aria-hidden="true"/><span>{read?t('Virage repéré','Turn located'):t('Repérer le virage','Locate the turn')}<small>{t('À environ ','About ')}{Math.round(turn.at)} m {t('du départ','from the start')}</small></span><ArrowRight size={18} aria-hidden="true"/></button>
   <p id={id+'instruction'} className="road-demo-instruction" role="status">{read?t(turn.instruction,'Turn right onto Boulevard du Parc d’Artillerie.'):t('Touchez pour lire l’instruction et repérer le point sur le tracé.','Tap to read the instruction and locate it on the route.')}</p>
  </section>
  <section className="road-demo-task" aria-labelledby={id+'budget'}>
   <div className="road-demo-task-title"><span aria-hidden="true">{changed?<Check size={16}/>:2}</span><h3 id={id+'budget'}>{t('Tester le coût du carburant','Try the fuel cost')}</h3></div>
   <label className="road-demo-consumption" htmlFor={id+'slider'}><span>{t('Consommation d’exercice','Practice consumption')}</span><strong>{consumption} <small>L/100 km</small></strong></label>
   <input id={id+'slider'} className="road-demo-slider" type="range" min="20" max="40" step="1" value={consumption} onChange={e=>{setConsumption(Number(e.target.value));setChanged(true);}} aria-valuetext={consumption+t(' litres aux 100 kilomètres',' litres per 100 kilometres')}/>
   <div className="road-demo-range"><span>20 L/100 km</span><span>40 L/100 km</span></div>
   <div className="road-demo-result" aria-live="polite" aria-atomic="true"><Fuel size={27} aria-hidden="true"/><div><span>{t('Carburant estimé · aller simple','Estimated fuel · one way')}</span><strong>{money(cost.energyCost)}</strong><small>{number(cost.quantity)} L × {money(settings.price)}/L</small></div><p>{cost.energyCost===base.energyCost?t('Déplacez le curseur pour comparer.','Move the slider to compare.'):(cost.energyCost>base.energyCost?'+':'−')+money(Math.abs(cost.energyCost-base.energyCost))+t(' par rapport à 32 L/100 km',' compared with 32 L/100 km')}</p></div>
  </section>
  <p className="road-demo-note">Valhalla · {t('Exemple du ','Example dated ')}{new Date(sample.date).toLocaleDateString(locale)}</p>
  <p className="road-demo-note">{t('Exercice à l’arrêt. Prix illustratif, hors péages. Aucune préférence modifiée. Aucun guidage démarré.','Use while stationary. Illustrative fuel price, excludes tolls. No preferences changed. Navigation has not started.')}</p>
  {read&&changed&&<p className="road-demo-done" role="status"><Check size={18} aria-hidden="true"/>{t('Vous avez lu une manœuvre et comparé un coût.','You have read a manoeuvre and compared a cost.')}</p>}
 </div>;
}
