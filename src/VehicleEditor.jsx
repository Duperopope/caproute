import React, { useId, useState } from 'react';
import { Check, Ruler, Weight, Gauge, Info, ShieldAlert } from 'lucide-react';
import { vehicleError } from './routing.js';
import { VehicleArt } from './VehicleArt.jsx';
import { vehicles } from './vehicles.js';
import './VehicleEditor.css';
import {TclModels} from './TclModels.jsx';
import {createTclProfile,findTclModel,tclProfileError} from './tclFleet.js';
import { english, t } from './i18n.js';
import { displayValue, siValue, unitLabel } from './units.js';
const englishNames = {"car": "Car", "van": "Van", "camper": "Motorhome", "motorcycle": "Motorcycle", "truck": "Articulated truck", "rigid": "Rigid truck", "bus": "City bus", "articulated": "Articulated bus", "coach": "Coach"};
const preset = type => ({...vehicles[type], name:english ? englishNames[type] : vehicles[type].name});
function profileError(value,mode){
  return mode==='transit'&&value.modelId ? tclProfileError(value) : vehicleError(value);
}
const garageKey = 'caproute-vehicle-garage-v1';
function readGarage() {
  const raw = localStorage.getItem(garageKey);
  if (!raw) return [];
  const entries = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.some(e => !e || typeof e.id !== 'string' || !['road','transit'].includes(e.mode) || !e.vehicle || typeof e.vehicle.name !== 'string' || profileError(e.vehicle,e.mode))) throw new Error(t("Garage illisible. Les données existantes sont conservées.","The garage could not be read. Existing data has been preserved."));
  return entries;
}

export function VehicleEditor({ vehicle, onSave, lineCode, openModels=false, transit = false }) {
  const uid = useId();
  const allowed = transit ? ['bus','articulated','coach'] : Object.keys(vehicles);
  const initial = vehicle && allowed.includes(vehicle.type) ? { ...vehicles[vehicle.type], ...vehicle } : preset(allowed[0]);
  const [draft, setDraft] = useState(initial);
  const [choosing,setChoosing]=useState(transit&&openModels);
  const model=transit?findTclModel(draft.modelId):null;
  const [error, setError] = useState('');
  const [system, setSystem] = useState('metric');
  const [editing, setEditing] = useState({});
  const [notice, setNotice] = useState('');
  const [garage, setGarage] = useState(() => { try { return readGarage(); } catch { return []; } });
  const [garageId, setGarageId] = useState('');
  const mode = transit ? 'transit' : 'road';
  const reset = value => { setDraft(value); setEditing({}); setError(''); setNotice(''); };
  const cleanVehicle = () => ({ ...draft, name:draft.name.trim(), ...(model?{fleetNumber:draft.fleetNumber.trim()}:{}), hazmat:['truck','rigid'].includes(draft.type) ? draft.hazmat : false });
  const validation = value => !value.name ? t("Donnez un nom au véhicule.","Enter a vehicle name.") : profileError(value,mode);
  const saveGarage = () => {
    const next = cleanVehicle();
    const message = validation(next);
    if (message) { setError(message); return; }
    try {
      const current = readGarage();
      const entry = { id:crypto.randomUUID(), mode, vehicle:next };
      const entries = [...current, entry];
      localStorage.setItem(garageKey, JSON.stringify(entries));
      setGarage(entries); setGarageId(entry.id); setSelectedExample(false);
      setNotice(t("Profil ajouté au garage de cet appareil.","Profile added to the garage on this device."));
    } catch (e) { setError(e.message || t("Impossible d’enregistrer le garage sur cet appareil.","The garage could not be saved on this device.")); }
  };
  const removeGarage = () => {
    try {
      const current = readGarage();
      const entries = current.filter(e => !(e.id === garageId && e.mode === mode));
      localStorage.setItem(garageKey, JSON.stringify(entries));
      setGarage(entries); setGarageId(''); setNotice(t("Profil retiré du garage. Le véhicule en cours reste affiché.","Profile removed from the garage. The current vehicle remains displayed."));
    } catch (e) { setError(e.message || t("Impossible de modifier le garage.","The garage could not be updated.")); }
  };
  const [selectedExample, setSelectedExample] = useState(!vehicle || !allowed.includes(vehicle.type));
  const isTruck = ['truck','rigid'].includes(draft.type);
  const isBus = ['bus','articulated'].includes(draft.type);
  const usesAxles = !model && (isTruck || draft.type === 'coach');
  const update = (key, value) => { setDraft(v => ({ ...v, [key]:value })); setError(''); };
  const field = (key, label, unit, step = '.01') => <label className="ve-field" key={key} htmlFor={uid + key}>
    <span>{label}</span><div className="ve-input"><input id={uid + key} name={key} type="number" step={key === 'axles' || (key === 'speed' && system === 'metric') ? '1' : 'any'} inputMode={step === '1' ? 'numeric' : 'decimal'} required={!model} placeholder={model?'À préciser':undefined} value={editing[key] ?? (draft[key] == null || draft[key] === '' ? '' : displayValue(draft[key],key,system))} onChange={event => { setEditing(v=>({...v,[key]:event.target.value})); update(key,model&&event.target.value===''?null:siValue(event.target.value,key,system)); }} aria-describedby={error ? uid+'error' : undefined}/><span aria-hidden="true">{unitLabel(key,system,unit)}</span></div>
    <span className="ve-sr">{unitLabel(key,system,unit)}</span>
  </label>;
  const submit = event => {
    event.preventDefault();
    const next = cleanVehicle();
    const message = validation(next);
    if (message) { setError(message); return; }
    onSave(next);
  };
  return <form className="ve-editor" onSubmit={submit}>
    {transit&&<TclModels model={model} show={choosing} onToggle={setChoosing} onChange={choice=>{
      if(choice&&choice.id===model?.id){setChoosing(false);return;}
      setSystem('metric');reset(choice?createTclProfile(choice):preset('bus'));setGarageId('');setSelectedExample(!choice);setChoosing(false);
    }}/>}
    {!choosing&&<>
    {(!transit||garage.some(e=>e.mode===mode))&&<section className="ve-garage" aria-label={t("Garage local","Local garage")}>
      <label className="ve-field" htmlFor={uid+'garage'}><span>{t("Mon garage · ","My garage \u00b7 ")}{transit ? 'TCL' : t("Routier","Road")}</span>
      <select id={uid+'garage'} value={garageId} onChange={event=>{
        const entry=garage.find(e=>e.id===event.target.value && e.mode===mode);
        setGarageId(event.target.value);
        if(entry){if(entry.vehicle.modelId)setSystem('metric');reset({...entry.vehicle});setSelectedExample(false);setNotice(t("Profil chargé depuis cet appareil.","Profile loaded from this device."));}
      }}><option value="">{t("Choisir un profil enregistré","Choose a saved profile")}</option>{garage.filter(e=>e.mode===mode && allowed.includes(e.vehicle.type)).map(e=><option key={e.id} value={e.id}>{e.vehicle.name}{e.vehicle.fleetNumber?' · n° '+e.vehicle.fleetNumber:''}</option>)}</select></label>
      {(!transit||garageId)&&<div className="ve-garage-actions">{!transit&&<button type="button" onClick={saveGarage}>{t("Ajouter au garage","Add to garage")}</button>}<button type="button" disabled={!garageId} onClick={removeGarage}>{t("Retirer ce profil","Remove this profile")}</button></div>}
      {!transit&&<p className="ve-caption">{t("Profils personnels sur ce navigateur. Aucun catalogue homologué, aucune synchronisation cloud. Ajouter crée une nouvelle entrée et conserve les autres.","Personal profiles in this browser. No certified model catalogue or cloud sync. Adding creates a new entry and preserves the others.")}</p>}
    </section>}
    {!model&&<><label className="ve-field" htmlFor={uid+'units'}><span>{t("Unités de saisie","Input units")}</span><select id={uid+'units'} value={system} onChange={event=>{setSystem(event.target.value);setEditing({});}}><option value="metric">{t("Métrique · m, t, km/h","Metric \u00b7 m, t, km/h")}</option><option value="imperial">{t("Impérial · ft, lb, mph","Imperial \u00b7 ft, lb, mph")}</option></select></label>
    <fieldset className="ve-types"><legend>{t("Type de véhicule","Vehicle type")}</legend><div className="ve-options">
      {allowed.map(type => <button key={type} type="button" className={'ve-option'+(draft.type === type ? ' ve-selected' : '')} aria-pressed={draft.type === type} onClick={() => {reset(preset(type));setGarageId('');setSelectedExample(true);}}>
        <VehicleArt type={type}/><span>{preset(type).name}</span>{draft.type === type && <Check size={16} className="ve-check" aria-hidden="true"/>}
      </button>)}
    </div></fieldset></>}
    <div className={model?'ve-identity':undefined}>
    <label className="ve-field" htmlFor={uid+'name'}><span>{t("Nom de votre véhicule","Your vehicle name")}</span><div className="ve-input"><input id={uid+'name'} type="text" maxLength={60} required value={draft.name} onChange={event=>update('name',event.target.value)}/></div></label>
    {model&&<label className="ve-field" htmlFor={uid+'fleet'}><span>N° de parc (facultatif)</span><div className="ve-input"><input id={uid+'fleet'} maxLength={16} type="text" value={draft.fleetNumber} onChange={e=>update('fleetNumber',e.target.value)}/></div></label>}
    </div>
    {model?<p className="ve-note"><Info size={17} aria-hidden="true"/><span>Cotes indicatives. Vérifiez les équipements, les rétroviseurs et le chargement. Les champs vides sont exclus des comparaisons de gabarit.</span></p>:<p className="ve-note"><Info size={17} aria-hidden="true"/><span>{transit?"Gabarit générique. Vérifiez les valeurs sur le véhicule avant de partir.":selectedExample ? t("Gabarit d’exemple. Vérifiez chaque valeur sur les documents de votre véhicule et selon son chargement.","Example dimensions. Check every value against your vehicle documents and actual load.") : t("Vérifiez le gabarit et la masse réelle en charge avant le calcul.","Check the dimensions and actual loaded weight before calculating a route.")}</span></p>}
    <fieldset className="ve-section"><legend><Ruler size={17} aria-hidden="true"/>{t("Dimensions","Dimensions")}</legend><div className="ve-fields">
      {field('height',t("Hauteur","Height"),'m')}{field('width',t("Largeur","Width"),'m')}{field('length',t("Longueur","Length"),'m')}
    </div></fieldset>
    <fieldset className="ve-section"><legend><Weight size={17} aria-hidden="true"/>{t("Masse en charge","Loaded weight")}</legend><div className="ve-fields">
      {field('weight',t("Masse totale","Total weight"),'t')}
      {(usesAxles||model) && field('axle',t("Charge maximale d’un essieu","Maximum axle load"),'t')}
      {usesAxles && field('axles',t("Nombre d’essieux","Number of axles"),t("essieux","axles"),'1')}
    </div></fieldset>
    {!model&&<fieldset className="ve-section"><legend><Gauge size={17} aria-hidden="true"/>{t("Vitesse","Speed")}</legend><div className="ve-fields">{field('speed',t("Vitesse maximale du véhicule","Maximum vehicle speed"),'km/h','1')}</div></fieldset>}
    {isTruck && <label className="ve-hazmat"><input type="checkbox" checked={draft.hazmat} onChange={event=>update('hazmat',event.target.checked)}/><ShieldAlert size={20} aria-hidden="true"/><span>{t("Matières dangereuses","Hazardous materials")}</span></label>}
    {!transit && <p className="ve-caption">{isBus ? t("Le profil bus utilise les dimensions et la masse totale. La charge par essieu et le nombre d’essieux ne sont pas pris en compte.","The bus profile uses dimensions and total weight. Axle load and axle count are not taken into account.") : draft.type === 'coach' ? t("Le calcul autocar utilise le profil poids lourd, sans accès privilégié aux voies bus.","Coach routing uses the truck profile, without privileged access to bus lanes.") : t("Les valeurs sont conservées en mètres, tonnes et kilomètres par heure pour le calcul.","Values are stored in metres, tonnes and kilometres per hour for route calculation.")}</p>}
    {system === 'imperial' && <p className="ve-caption">{t("Pieds décimaux et livres. Les conversions de dimensions et de masses ne sont pas arrondies. Vitesse retenue pour le calcul, arrondie vers le bas après saisie en mph, ","Decimal feet and pounds. Dimensions and weight conversions are not rounded. Routing speed, rounded down after input in mph, ")}{draft.speed === '' ? '—' : draft.speed} km/h.</p>}
    {transit&&<>
      <p className="ve-caption">Ce profil reste sur cet appareil. Il sert aux comparaisons de gabarit et ne change pas le tracé de la ligne.</p>
      <button className="secondary" type="button" onClick={saveGarage}>Ajouter au garage</button>
    </>}
    {notice && <p className="ve-caption" role="status">{notice}</p>}
    {error && <p id={uid+'error'} className="ve-error" role="alert">{error}</p>}
    <button className="ve-save" type="submit"><Check size={18} aria-hidden="true"/>{transit&&lineCode?"Utiliser sur la ligne "+lineCode:t("Enregistrer le véhicule","Save vehicle")}</button>
    </>}
  </form>;
}
