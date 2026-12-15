import React, { useId, useRef, useState } from 'react';
import './Fleet.css';
import { english, t } from './i18n.js';

const needs = [t('Configuration des profils et gabarits', 'Profile and vehicle dimension configuration'), t('Accompagnement au déploiement', 'Deployment support'), t('Intégration des outils métier', 'Business tool integration'), t('Formation conducteurs', 'Driver training')];
const contactUrl = 'https://duperopope.github.io/SamirMedjaher/contact.html';

export function Fleet() {
  const id = useId();
  const countInput = useRef(null);
  const firstNeed = useRef(null);
  const output = useRef(null);
  const [count, setCount] = useState('');
  const [selected, setSelected] = useState([]);
  const [brief, setBrief] = useState('');
  const [requestUrl, setRequestUrl] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  function clearResult() { setRequestUrl(''); setBrief(''); setError(''); setStatus(''); }
  function prepare(event) {
    event.preventDefault();
    const number = Number(count);
    if (!/^[1-9][0-9]{0,5}$/.test(count) || !Number.isSafeInteger(number) || number < 1 || number > 999999) {
      setError(t('Indiquez un nombre entier de conducteurs entre 1 et 999999.', 'Enter a whole number of drivers from 1 to 999999.'));
      countInput.current?.focus();
      return;
    }
    if (!selected.length) {
      setError(t('Choisissez au moins un besoin pour préparer votre demande.', 'Select at least one need to prepare your request.'));
      firstNeed.current?.focus();
      return;
    }
    setError('');
    const mask = needs.reduce((value, need, index) => value | (selected.includes(need) ? 1 << index : 0), 0);
    setRequestUrl(contactUrl + (english ? '?lang=en' : '') + '#caproute=' + number + '.' + mask);
    setBrief(english ? `Hello,\n\nI would like to discuss tailored support for a team of ${number} driver${number > 1 ? 's' : ''}.\n\nMy needs for CapRoute\n${needs.filter(need => selected.includes(need)).map(need => '• ' + need).join('\n')}\n\nCould we discuss the scope and an appropriate quote?` : `Bonjour,\n\nJe souhaite étudier un accompagnement personnalisé pour une équipe de ${number} conducteur${number > 1 ? 's' : ''}.\n\nMes besoins pour CapRoute\n${needs.filter(need => selected.includes(need)).map(need => '• ' + need).join('\n')}\n\nPourrions-nous préciser le périmètre et établir un devis adapté ?`);
    setStatus(t('Votre demande est prête. Ouvrez le formulaire prérempli pour la compléter.', 'Your request is ready. Open the prefilled form to complete it.'));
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
        <span>{t('Nombre de conducteurs', 'Number of drivers')}</span>
        <input ref={countInput} id={id+'count'} name="driverCount" type="number" min="1" max="999999" step="1" inputMode="numeric" required value={count} placeholder={t('Ex. 12', 'e.g. 12')} onChange={event => {setCount(event.target.value); clearResult();}} />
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
        <button type="button" className="fleet-button" onClick={copy}>{t('Copier le résumé', 'Copy summary')}</button>
        <a className="fleet-button fleet-primary" href={requestUrl} target="_blank" rel="noopener noreferrer">{t('Compléter ma demande ', 'Complete my request ')}<span className="fleet-sr">{t('dans un nouvel onglet', 'in a new tab')}</span><span aria-hidden="true">↗</span></a>
      </div>
      <p className="fleet-local">{t('Le formulaire prérempli s’ouvre dans un nouvel onglet. Vérifiez le message, ajoutez vos coordonnées puis choisissez de l’envoyer. Un brouillon existant sera conservé.', 'The prefilled form opens in a new tab. Check the message, add your contact details and choose whether to send it. An existing draft will be preserved.')}</p>
    </section>}
    <p className="fleet-status" role="status">{status}</p>
  </div>;
}
