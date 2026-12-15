import React, { useId, useState } from 'react';
import { Check, Ruler, Weight, Gauge, Info, ShieldAlert } from 'lucide-react';
import { vehicleError } from './routing.js';
import { VehicleArt } from './VehicleArt.jsx';
import { vehicles } from './vehicles.js';
import './VehicleEditor.css';
import { displayValue, siValue, unitLabel } from './units.js';
const garageKey = 'caproute-vehicle-garage-v1';
function readGarage() {
  const raw = localStorage.getItem(garageKey);
  if (!raw) return [];
  const entries = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.some(e => !e || typeof e.id !== 'string' || !['road','transit'].includes(e.mode) || !e.vehicle || typeof e.vehicle.name !== 'string' || vehicleError(e.vehicle))) throw new Error('Garage illisible. Les données existantes sont conservées.');
  return entries;
}

export function VehicleEditor({ vehicle, onSave, transit = false }) {
  const uid = useId();
  const allowed = transit ? ['bus','articulated','coach'] : Object.keys(vehicles);
  const initial = vehicle && allowed.includes(vehicle.type) ? { ...vehicles[vehicle.type], ...vehicle } : { ...vehicles[allowed[0]] };
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [system, setSystem] = useState('metric');
  const [editing, setEditing] = useState({});
  const [notice, setNotice] = useState('');
  const [garage, setGarage] = useState(() => { try { return readGarage(); } catch { return []; } });
  const [garageId, setGarageId] = useState('');
  const mode = transit ? 'transit' : 'road';
  const reset = value => { setDraft(value); setEditing({}); setError(''); };
  const cleanVehicle = () => ({ ...draft, name:draft.name.trim(), hazmat:['truck','rigid'].includes(draft.type) ? draft.hazmat : false });
  const validation = value => !value.name ? 'Donnez un nom au véhicule.' : vehicleError(value);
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
      setNotice('Profil ajouté au garage de cet appareil.');
    } catch (e) { setError(e.message || 'Impossible d’enregistrer le garage sur cet appareil.'); }
  };
  const removeGarage = () => {
    try {
      const current = readGarage();
      const entries = current.filter(e => !(e.id === garageId && e.mode === mode));
      localStorage.setItem(garageKey, JSON.stringify(entries));
      setGarage(entries); setGarageId(''); setNotice('Profil retiré du garage. Le véhicule en cours reste affiché.');
    } catch (e) { setError(e.message || 'Impossible de modifier le garage.'); }
  };
  const [selectedExample, setSelectedExample] = useState(!vehicle || !allowed.includes(vehicle.type));
  const isTruck = ['truck','rigid'].includes(draft.type);
  const isBus = ['bus','articulated'].includes(draft.type);
  const usesAxles = isTruck || draft.type === 'coach';
  const update = (key, value) => { setDraft(v => ({ ...v, [key]:value })); setError(''); };
  const field = (key, label, unit, step = '.01') => <label className="ve-field" key={key} htmlFor={uid + key}>
    <span>{label}</span><div className="ve-input"><input id={uid + key} name={key} type="number" step={key === 'axles' || (key === 'speed' && system === 'metric') ? '1' : 'any'} inputMode={step === '1' ? 'numeric' : 'decimal'} required value={editing[key] ?? (draft[key] === '' ? '' : displayValue(draft[key],key,system))} onChange={event => { setEditing(v=>({...v,[key]:event.target.value})); update(key,siValue(event.target.value,key,system)); }} aria-describedby={error ? uid+'error' : undefined}/><span aria-hidden="true">{unitLabel(key,system,unit)}</span></div>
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
    <section className="ve-garage" aria-label="Garage local">
      <label className="ve-field" htmlFor={uid+'garage'}><span>Mon garage · {transit ? 'TCL' : 'Routier'}</span>
      <select id={uid+'garage'} value={garageId} onChange={event=>{
        const entry=garage.find(e=>e.id===event.target.value && e.mode===mode);
        setGarageId(event.target.value);
        if(entry){reset({...entry.vehicle});setSelectedExample(false);setNotice('Profil chargé depuis cet appareil.');}
      }}><option value="">Choisir un profil enregistré</option>{garage.filter(e=>e.mode===mode && allowed.includes(e.vehicle.type)).map(e=><option key={e.id} value={e.id}>{e.vehicle.name}</option>)}</select></label>
      <div className="ve-garage-actions"><button type="button" onClick={saveGarage}>Ajouter au garage</button><button type="button" disabled={!garageId} onClick={removeGarage}>Retirer ce profil</button></div>
      <p className="ve-caption">Profils personnels sur ce navigateur. Aucun catalogue homologué, aucune synchronisation cloud. Ajouter crée une nouvelle entrée et conserve les autres.</p>
    </section>
    <label className="ve-field" htmlFor={uid+'units'}><span>Unités de saisie</span><select id={uid+'units'} value={system} onChange={event=>{setSystem(event.target.value);setEditing({});}}><option value="metric">Métrique · m, t, km/h</option><option value="imperial">Impérial · ft, lb, mph</option></select></label>
    <fieldset className="ve-types"><legend>Type de véhicule</legend><div className="ve-options">
      {allowed.map(type => <button key={type} type="button" className={'ve-option'+(draft.type === type ? ' ve-selected' : '')} aria-pressed={draft.type === type} onClick={() => {reset({...vehicles[type]});setGarageId('');setSelectedExample(true);}}>
        <VehicleArt type={type}/><span>{vehicles[type].name}</span>{draft.type === type && <Check size={16} className="ve-check" aria-hidden="true"/>}
      </button>)}
    </div></fieldset>
    <label className="ve-field" htmlFor={uid+'name'}><span>Nom de votre véhicule</span><div className="ve-input"><input id={uid+'name'} type="text" required value={draft.name} onChange={event=>update('name',event.target.value)}/></div></label>
    <p className="ve-note"><Info size={17} aria-hidden="true"/><span>{selectedExample ? 'Gabarit d’exemple. Vérifiez chaque valeur sur les documents de votre véhicule et selon son chargement.' : 'Vérifiez le gabarit et la masse réelle en charge avant le calcul.'}</span></p>
    {transit && <p className="ve-transit">Ces valeurs décrivent votre véhicule. Elles ne modifient ni les lignes, ni les horaires, ni les véhicules du réseau.</p>}
    <fieldset className="ve-section"><legend><Ruler size={17} aria-hidden="true"/>Dimensions</legend><div className="ve-fields">
      {field('height','Hauteur','m')}{field('width','Largeur','m')}{field('length','Longueur','m')}
    </div></fieldset>
    <fieldset className="ve-section"><legend><Weight size={17} aria-hidden="true"/>Masse en charge</legend><div className="ve-fields">
      {field('weight','Masse totale','t')}
      {usesAxles && field('axle','Charge maximale d’un essieu','t')}
      {usesAxles && field('axles','Nombre d’essieux','essieux','1')}
    </div></fieldset>
    <fieldset className="ve-section"><legend><Gauge size={17} aria-hidden="true"/>Vitesse</legend><div className="ve-fields">{field('speed','Vitesse maximale du véhicule','km/h','1')}</div></fieldset>
    {isTruck && <label className="ve-hazmat"><input type="checkbox" checked={draft.hazmat} onChange={event=>update('hazmat',event.target.checked)}/><ShieldAlert size={20} aria-hidden="true"/><span>Matières dangereuses</span></label>}
    {!transit && <p className="ve-caption">{isBus ? 'Le profil bus utilise les dimensions et la masse totale. La charge par essieu et le nombre d’essieux ne sont pas pris en compte.' : draft.type === 'coach' ? 'Le calcul autocar utilise le profil poids lourd, sans accès privilégié aux voies bus.' : 'Les valeurs sont conservées en mètres, tonnes et kilomètres par heure pour le calcul.'}</p>}
    {system === 'imperial' && <p className="ve-caption">Pieds décimaux et livres. Les conversions de dimensions et de masses ne sont pas arrondies. Vitesse retenue pour le calcul, arrondie vers le bas après saisie en mph, {draft.speed === '' ? '—' : draft.speed} km/h.</p>}
    {notice && <p className="ve-caption" role="status">{notice}</p>}
    {error && <p id={uid+'error'} className="ve-error" role="alert">{error}</p>}
    <button className="ve-save" type="submit"><Check size={18} aria-hidden="true"/>Enregistrer le véhicule</button>
  </form>;
}
