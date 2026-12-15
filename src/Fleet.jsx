import React, { useId, useRef, useState } from 'react';
import './Fleet.css';

const needs = ['Adapter CapRoute à nos usages', 'Préparer un déploiement pour notre équipe', 'Étudier une intégration avec nos outils', 'Être accompagné dans la prise en main'];
const contactUrl = 'https://duperopope.github.io/SamirMedjaher/contact.html';

export function Fleet() {
  const id = useId();
  const countInput = useRef(null);
  const firstNeed = useRef(null);
  const output = useRef(null);
  const [count, setCount] = useState('');
  const [selected, setSelected] = useState([]);
  const [brief, setBrief] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  function clearResult() { setBrief(''); setError(''); setStatus(''); }
  function prepare(event) {
    event.preventDefault();
    const number = Number(count);
    if (!Number.isSafeInteger(number) || number < 1) {
      setError('Indiquez un nombre entier de véhicules supérieur à zéro.');
      countInput.current?.focus();
      return;
    }
    if (!selected.length) {
      setError('Choisissez au moins un besoin pour préparer votre demande.');
      firstNeed.current?.focus();
      return;
    }
    setError('');
    setBrief(`Bonjour,\n\nJe souhaite étudier un accompagnement personnalisé pour une flotte de ${number} véhicule${number > 1 ? 's' : ''}.\n\nMes besoins pour CapRoute\n${needs.filter(need => selected.includes(need)).map(need => '• ' + need).join('\n')}\n\nPourrions-nous préciser le périmètre et établir un devis adapté ?`);
    setStatus('Votre résumé est prêt. Copiez-le puis ouvrez le formulaire de contact.');
  }
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(brief);
      setStatus('Résumé copié. Vous pouvez le coller dans le formulaire de contact.');
    } catch {
      output.current?.focus();
      output.current?.select();
      setStatus('Le navigateur ne permet pas la copie automatique. Le texte est sélectionné pour une copie manuelle.');
    }
  }
  function reset() {
    setCount(''); setSelected([]); clearResult(); countInput.current?.focus();
  }
  return <div className="fleet">
    <div className="fleet-intro">
      <span className="fleet-eyebrow">Accompagnement sur devis</span>
      <p className="fleet-lead">Un projet adapté à votre équipe.</p>
      <p>Personnalisation, intégration ou prise en main. Décrivez vos besoins pour échanger sur un périmètre et sa faisabilité.</p>
      <p className="fleet-note">CapRoute reste accessible gratuitement. Le devis concerne uniquement une prestation personnalisée.</p>
    </div>
    <form className="fleet-form" onSubmit={prepare} onReset={reset}>
      <label className="fleet-field" htmlFor={id+'count'}>
        <span>Nombre de véhicules</span>
        <input ref={countInput} id={id+'count'} name="vehicleCount" type="number" min="1" step="1" inputMode="numeric" required value={count} placeholder="Ex. 12" onChange={event => {setCount(event.target.value); clearResult();}} />
      </label>
      <fieldset aria-describedby={error ? id+'error' : undefined}>
        <legend>Vos besoins <span>Au moins un choix</span></legend>
        <div className="fleet-options">{needs.map((need, index) => <label key={need}>
          <input ref={index === 0 ? firstNeed : undefined} type="checkbox" checked={selected.includes(need)} onChange={event => {
            setSelected(previous => event.target.checked ? [...previous,need] : previous.filter(item => item !== need));
            clearResult();
          }}/><span>{need}</span>
        </label>)}</div>
      </fieldset>
      {error && <p id={id+'error'} className="fleet-error" role="alert">{error}</p>}
      <p className="fleet-local">Ce résumé se prépare sur votre appareil, sans nom ni coordonnées. Rien n’est envoyé depuis cette fenêtre.</p>
      <div className="fleet-actions">
        <button type="submit" className="fleet-button fleet-primary">Préparer ma demande</button>
        <button type="reset" className="fleet-button">Réinitialiser</button>
      </div>
    </form>
    {brief && <section className="fleet-result" aria-labelledby={id+'result'}>
      <h3 id={id+'result'}>Votre demande en quelques lignes</h3>
      <label className="fleet-sr" htmlFor={id+'brief'}>Résumé à copier dans le formulaire de contact</label>
      <textarea id={id+'brief'} ref={output} readOnly value={brief} rows="9" spellCheck={false}/>
      <div className="fleet-actions">
        <button type="button" className="fleet-button fleet-primary" onClick={copy}>Copier le résumé</button>
        <a className="fleet-button" href={contactUrl} target="_blank" rel="noopener noreferrer">Ouvrir le formulaire <span className="fleet-sr">dans un nouvel onglet</span><span aria-hidden="true">↗</span></a>
      </div>
      <p className="fleet-local">Le formulaire s’ouvre dans un nouvel onglet. Vous pourrez y ajouter vos coordonnées et envoyer votre demande.</p>
    </section>}
    <p className="fleet-status" role="status">{status}</p>
  </div>;
}
