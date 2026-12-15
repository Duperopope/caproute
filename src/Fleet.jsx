import React, { useId, useRef, useState } from 'react';
import './Fleet.css';
import { english, t } from './i18n.js';

const needs = [t('Adapter CapRoute à nos usages', 'Adapt CapRoute to our needs'), t('Préparer un déploiement pour notre équipe', 'Plan a rollout for our team'), t('Étudier une intégration avec nos outils', 'Explore integration with our tools'), t('Être accompagné dans la prise en main', 'Get help getting started')];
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
      setError(t('Indiquez un nombre entier de véhicules supérieur à zéro.', 'Enter a whole number of vehicles greater than zero.'));
      countInput.current?.focus();
      return;
    }
    if (!selected.length) {
      setError(t('Choisissez au moins un besoin pour préparer votre demande.', 'Select at least one need to prepare your request.'));
      firstNeed.current?.focus();
      return;
    }
    setError('');
    setBrief(english ? `Hello,\n\nI would like to discuss tailored support for a fleet of ${number} vehicle${number > 1 ? 's' : ''}.\n\nMy needs for CapRoute\n${needs.filter(need => selected.includes(need)).map(need => '• ' + need).join('\n')}\n\nCould we discuss the scope and an appropriate quote?` : `Bonjour,\n\nJe souhaite étudier un accompagnement personnalisé pour une flotte de ${number} véhicule${number > 1 ? 's' : ''}.\n\nMes besoins pour CapRoute\n${needs.filter(need => selected.includes(need)).map(need => '• ' + need).join('\n')}\n\nPourrions-nous préciser le périmètre et établir un devis adapté ?`);
    setStatus(t('Votre résumé est prêt. Copiez-le puis ouvrez le formulaire de contact.', 'Your summary is ready. Copy it, then open the contact form.'));
  }
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(brief);
      setStatus(t('Résumé copié. Vous pouvez le coller dans le formulaire de contact.', 'Summary copied. You can paste it into the contact form.'));
    } catch {
      output.current?.focus();
      output.current?.select();
      setStatus(t('Le navigateur ne permet pas la copie automatique. Le texte est sélectionné pour une copie manuelle.', 'Your browser cannot copy automatically. The text is selected so you can copy it manually.'));
    }
  }
  function reset() {
    setCount(''); setSelected([]); clearResult(); countInput.current?.focus();
  }
  return <div className="fleet">
    <div className="fleet-intro">
      <span className="fleet-eyebrow">{t('Accompagnement sur devis', 'Tailored support, quoted individually')}</span>
      <p className="fleet-lead">{t('Un projet adapté à votre équipe.', 'A project tailored to your team.')}</p>
      <p>{t('Personnalisation, intégration ou prise en main. Décrivez vos besoins pour échanger sur un périmètre et sa faisabilité.', 'Customisation, integration or getting started. Describe your needs so we can discuss the scope and feasibility.')}</p>
      <p className="fleet-note">{t('CapRoute reste accessible gratuitement. Le devis concerne uniquement une prestation personnalisée.', 'CapRoute remains free to use. Quotes cover tailored services only.')}</p>
    </div>
    <form className="fleet-form" onSubmit={prepare} onReset={reset}>
      <label className="fleet-field" htmlFor={id+'count'}>
        <span>{t('Nombre de véhicules', 'Number of vehicles')}</span>
        <input ref={countInput} id={id+'count'} name="vehicleCount" type="number" min="1" step="1" inputMode="numeric" required value={count} placeholder={t('Ex. 12', 'e.g. 12')} onChange={event => {setCount(event.target.value); clearResult();}} />
      </label>
      <fieldset aria-describedby={error ? id+'error' : undefined}>
        <legend>{t('Vos besoins ', 'Your needs ')}<span>{t('Au moins un choix', 'Select at least one')}</span></legend>
        <div className="fleet-options">{needs.map((need, index) => <label key={need}>
          <input ref={index === 0 ? firstNeed : undefined} type="checkbox" checked={selected.includes(need)} onChange={event => {
            setSelected(previous => event.target.checked ? [...previous,need] : previous.filter(item => item !== need));
            clearResult();
          }}/><span>{need}</span>
        </label>)}</div>
      </fieldset>
      {error && <p id={id+'error'} className="fleet-error" role="alert">{error}</p>}
      <p className="fleet-local">{t('Ce résumé se prépare sur votre appareil, sans nom ni coordonnées. Rien n’est envoyé depuis cette fenêtre.', 'This summary is prepared on your device, without names or contact details. Nothing is sent from this window.')}</p>
      <div className="fleet-actions">
        <button type="submit" className="fleet-button fleet-primary">{t('Préparer ma demande', 'Prepare my request')}</button>
        <button type="reset" className="fleet-button">{t('Réinitialiser', 'Reset')}</button>
      </div>
    </form>
    {brief && <section className="fleet-result" aria-labelledby={id+'result'}>
      <h3 id={id+'result'}>{t('Votre demande en quelques lignes', 'Your request at a glance')}</h3>
      <label className="fleet-sr" htmlFor={id+'brief'}>{t('Résumé à copier dans le formulaire de contact', 'Summary to copy into the contact form')}</label>
      <textarea id={id+'brief'} ref={output} readOnly value={brief} rows="9" spellCheck={false}/>
      <div className="fleet-actions">
        <button type="button" className="fleet-button fleet-primary" onClick={copy}>{t('Copier le résumé', 'Copy summary')}</button>
        <a className="fleet-button" href={contactUrl} target="_blank" rel="noopener noreferrer">{t('Ouvrir le formulaire ', 'Open contact form ')}<span className="fleet-sr">{t('dans un nouvel onglet', 'in a new tab')}</span><span aria-hidden="true">↗</span></a>
      </div>
      <p className="fleet-local">{t('Le formulaire s’ouvre dans un nouvel onglet. Vous pourrez y ajouter vos coordonnées et envoyer votre demande.', 'The contact form is in French and opens in a new tab. You can add your contact details and send your request there.')}</p>
    </section>}
    <p className="fleet-status" role="status">{status}</p>
  </div>;
}
