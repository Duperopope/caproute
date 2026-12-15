import React, { useId, useState } from 'react';
import { Copy, Save, Fuel, Zap, ArrowLeftRight, Info } from 'lucide-react';
import { t, locale } from './i18n.js';
import { calculateCost, recurringCostSettings, currencies, decimal } from './cost.js';
import './CostPlanner.css';

const storageKey = 'caproute-cost-settings-v1';
function initialSettings() {
  let stored;
  try { stored = recurringCostSettings(JSON.parse(localStorage.getItem(storageKey))); } catch {}
  return {...(stored || {energy:'fuel',currency:'EUR',consumption:'',price:''}),tolls:'',fees:'',returnTrip:false};
}
export function CostPlanner({ route, vehicle, example = false }) {
  const uid=useId();
  const [settings,setSettings]=useState(initialSettings);
  const [message,setMessage]=useState('');
  const [copyFallback,setCopyFallback]=useState('');
  const result=calculateCost(route,settings);
  const number=value=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(value);
  const money=value=>new Intl.NumberFormat(locale,{style:'currency',currency:settings.currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
  const unit=settings.energy==='fuel'?'L':'kWh';
  const update=(key,value)=>{setSettings(s=>({...s,[key]:value}));setMessage('');setCopyFallback('');};
  const input=(key,label,suffix,optional=false)=><label className="cp-field" htmlFor={uid+key}><span>{label}{optional && <small>{t('facultatif','optional')}</small>}</span><div className="cp-input"><input id={uid+key} type="text" inputMode="decimal" autoComplete="off" value={settings[key]} placeholder={optional?'0':'—'} onChange={e=>update(key,e.target.value)} aria-invalid={settings[key]!=='' && decimal(settings[key]) === null || undefined}/><span>{suffix}</span></div></label>;
  const summary=()=>[
    t('CapRoute · Budget estimatif','CapRoute · Estimated journey budget'),
    example ? t('TRAJET D’EXEMPLE','EXAMPLE ROUTE') : '',
    vehicle?.name || '',
    t('Distance','Distance')+' · '+number(result.km)+' km',
    settings.returnTrip ? t('Retour estimé identique à l’aller, distance et durée doublées.','Return assumed identical to outbound journey, distance and duration doubled.') : t('Aller simple.','One-way journey.'),
    t('Consommation','Consumption')+' · '+settings.consumption+' '+unit+'/100 km',
    t('Prix saisi','Entered unit price')+' · '+settings.price+' '+settings.currency+'/'+unit,
    t('Énergie','Energy')+' · '+number(result.quantity)+' '+unit+' · '+money(result.energyCost),
    t('Péages saisis pour le trajet complet','Entered tolls for the entire journey')+' · '+money(result.tolls),
    t('Autres frais saisis pour le trajet complet','Entered other costs for the entire journey')+' · '+money(result.fees),
    t('Total estimé','Estimated total')+' · '+money(result.total),
    t('Coût au kilomètre','Cost per kilometre')+' · '+money(result.perKm)+'/km',
    t('Estimation à partir des valeurs saisies, sans tarifs récupérés ni calcul de péages.','Estimate based on entered values, without retrieved prices or toll calculation.')
  ].filter(Boolean).join('\n');
  const copy=async()=>{
    if(!result)return;
    const text=summary();
    try{await navigator.clipboard.writeText(text);setMessage(t('Résumé copié.','Summary copied.'));setCopyFallback('');}
    catch{setCopyFallback(text);setMessage(t('Sélectionnez le résumé ci-dessous pour le copier.','Select the summary below to copy it.'));}
  };
  const save=()=>{
    const recurring=recurringCostSettings(settings);
    if(!recurring){setMessage(t('Renseignez une consommation et un prix valides avant de mémoriser.','Enter valid consumption and price values before saving.'));return;}
    try{localStorage.setItem(storageKey,JSON.stringify(recurring));setMessage(t('Énergie, consommation, prix et devise mémorisés sur cet appareil.','Energy, consumption, price and currency saved on this device.'));}
    catch{setMessage(t('Le stockage local est indisponible. Vos calculs restent utilisables.','Local storage is unavailable. You can still calculate the budget.'));}
  };
  return <div className="cp-planner">
    {example && <p className="cp-example"><Info size={17} aria-hidden="true"/>{t('Budget d’un trajet d’exemple.','Budget for an example route.')}</p>}
    <div className="cp-route"><span>{t('Distance du trajet','Journey distance')}<strong>{Number.isFinite(route?.km)?number(route.km)+' km':'—'}</strong></span><span>{t('Durée routière estimée','Estimated driving time')}<strong>{Number.isFinite(route?.seconds)?number(route.seconds/3600)+' h':'—'}</strong></span></div>
    <div className="cp-row">
      <label className="cp-field" htmlFor={uid+'energy'}><span>{t('Énergie','Energy')}</span><select id={uid+'energy'} value={settings.energy} onChange={e=>{setSettings(s=>({...s,energy:e.target.value,consumption:'',price:''}));setMessage('');setCopyFallback('');}}><option value="fuel">{t('Carburant · litres','Fuel · litres')}</option><option value="electric">{t('Électricité · kWh','Electricity · kWh')}</option></select></label>
      <label className="cp-field" htmlFor={uid+'currency'}><span>{t('Devise des montants saisis','Currency of entered amounts')}</span><select id={uid+'currency'} value={settings.currency} onChange={e=>update('currency',e.target.value)}>{currencies.map(code=><option key={code} value={code}>{code}</option>)}</select></label>
    </div>
    <p className="cp-note">{t('Aucun prix prérempli. Changer de devise ne convertit pas les montants.','No preset prices. Changing currency does not convert the amounts.')}</p>
    <div className="cp-row">{input('consumption',t('Consommation réelle moyenne','Actual average consumption'),unit+'/100 km')}{input('price',t('Prix par unité','Unit price'),settings.currency+'/'+unit)}</div>
    <label className="cp-return"><input type="checkbox" checked={settings.returnTrip} onChange={e=>update('returnTrip',e.target.checked)}/><ArrowLeftRight size={18} aria-hidden="true"/><span>{t('Inclure un retour identique','Include an identical return journey')}</span></label>
    {settings.returnTrip && <p className="cp-note">{t('La distance, la durée et l’énergie sont doublées. Le retour n’est pas recalculé et peut suivre un autre trajet.','Distance, duration and energy are doubled. The return is not recalculated and may follow a different route.')}</p>}
    <div className="cp-row">{input('tolls',t('Péages du trajet complet','Tolls for the entire journey'),settings.currency,true)}{input('fees',t('Autres frais du trajet complet','Other costs for the entire journey'),settings.currency,true)}</div>
    <p className="cp-note">{t('Saisissez les frais aller et retour ensemble si nécessaire. Les frais non renseignés valent zéro et ne sont pas inclus dans l’estimation.','Enter outbound and return costs together when needed. Unspecified costs are treated as zero and are not included in the estimate.')}</p>
    {result ? <section className="cp-results" aria-label={t('Ventilation du budget','Budget breakdown')}>
      <div className="cp-total"><span>{t('Total estimé','Estimated total')}</span><strong>{money(result.total)}</strong><small>{number(result.km)} km · {number(result.seconds/3600)} h · {money(result.perKm)}/km</small></div>
      <dl><div><dt>{settings.energy==='fuel'?<Fuel size={16} aria-hidden="true"/>:<Zap size={16} aria-hidden="true"/>}{t('Énergie','Energy')} · {number(result.quantity)} {unit}</dt><dd>{money(result.energyCost)}</dd></div><div><dt>{t('Péages saisis','Entered tolls')}</dt><dd>{money(result.tolls)}</dd></div><div><dt>{t('Autres frais saisis','Entered other costs')}</dt><dd>{money(result.fees)}</dd></div></dl>
    </section>:<p className="cp-empty" role="status">{t('Renseignez la consommation et le prix pour estimer ce trajet. Utilisez des valeurs positives ou nulles, avec un point ou une virgule décimale.','Enter consumption and price to estimate this journey. Use non-negative values with a decimal point or comma.')}</p>}
    <div className="cp-actions"><button type="button" onClick={save}><Save size={17} aria-hidden="true"/>{t('Mémoriser les paramètres','Save settings')}</button><button type="button" className="cp-primary" disabled={!result} onClick={copy}><Copy size={17} aria-hidden="true"/>{t('Copier le budget','Copy budget')}</button></div>
    <p className="cp-note">{t('Seuls l’énergie, la consommation, le prix et la devise sont mémorisés. Vérifiez le prix à chaque trajet.','Only energy, consumption, price and currency are saved. Check the price for each journey.')}</p>
    {message && <p className="cp-message" role="status">{message}</p>}
    {copyFallback && <label className="cp-field"><span>{t('Résumé à copier','Summary to copy')}</span><textarea readOnly value={copyFallback} onFocus={e=>e.target.select()} rows={8}/></label>}
  </div>;
}
