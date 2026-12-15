import { useEffect, useRef, useState, useId } from 'react';
import { Globe2, Search, LocateFixed, MapPin, Star, ArrowUpRight, LoaderCircle } from 'lucide-react';
import { coordinates, isLocationLink, initialRegion, normalizeResults, normalizePhoton, reserveWorldRequest } from './geocode.js';
import './PlacePicker.css';

const searchCache = new Map();
const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
export function PlacePicker({ onPick, onLocate, onMap, initial = '', saved = [], onSave }) {
  const [region, setRegion] = useState(() => {
    let savedRegion, zone;
    try { savedRegion = localStorage.getItem('caproute_search_region'); } catch {}
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
    return initialRegion(savedRegion, navigator.language, zone);
  });
  function chooseRegion(value) {
    setRegion(value); setSubmitted(''); setResults([]); setActive(-1);
    try { localStorage.setItem('caproute_search_region', value); } catch {}
  }
  const [submitted, setSubmitted] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState(initial);
  const [results, setResults] = useState([]);
  const [state, setState] = useState('idle');
  const [active, setActive] = useState(-1);
  const input = useRef(null);
  const id = useId();
  const local = coordinates(query);
  const term = query.trim();
  const worldCache = useRef(searchCache);
  const options = local ? [local] : results;

  useEffect(() => {
    const controller = new AbortController();
    setResults([]); setActive(-1);
    if (coordinates(query) || isLocationLink(query) || term.length < 3 || (region === 'world' && submitted !== term)) { setState('idle'); return () => controller.abort(); }
    setState('waiting');
    let timeout;
    const timer = setTimeout(async () => {
      setState('loading');
      try {
        const cacheKey = region + ':' + term.toLocaleLowerCase();
        if (worldCache.current.has(cacheKey)) {
          const places = worldCache.current.get(cacheKey);
          setResults(places); setState(places.length ? 'ready' : 'empty'); return;
        }
        const url = region === 'fr'
          ? new URL('https://data.geopf.fr/geocodage/completion')
          : new URL(import.meta.env.VITE_PHOTON_URL || 'https://photon.komoot.io/api/');
        url.searchParams.set(region === 'fr' ? 'text' : 'q', term);
        if (region === 'fr') url.searchParams.set('maximumResponses', '8');
        else {
          url.searchParams.set('limit', '8');
          url.searchParams.set('lang', 'fr');
          let storage;
          try { storage = window.localStorage; } catch {}
          const reserve = () => reserveWorldRequest(storage);
          const allowed = navigator.locks
            ? await navigator.locks.request('caproute-world-search', reserve)
            : reserve();
          if (!allowed) { setState('limited'); return; }
          if (controller.signal.aborted) return;
        }
        timeout = setTimeout(() => { setState('error'); controller.abort(); }, 12000);
        const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error('lookup');
        const places = (region === 'fr' ? normalizeResults : normalizePhoton)(await response.json());
        if (worldCache.current.size >= 30) worldCache.current.delete(worldCache.current.keys().next().value);
        worldCache.current.set(cacheKey, places);
        if (!controller.signal.aborted) { setResults(places); setState(places.length ? 'ready' : 'empty'); }
      } catch {
        if (!controller.signal.aborted) setState('error');
      } finally { clearTimeout(timeout); }
    }, 350);
    return () => { clearTimeout(timer); clearTimeout(timeout); controller.abort(); };
  }, [query, term, region, submitted, attempt]);

  function keyboard(event) {
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && options.length) {
      event.preventDefault();
      setActive(previous => event.key === 'ArrowDown' ? (previous + 1) % options.length : (previous <= 0 ? options.length - 1 : previous - 1));
    } else if (event.key === 'Enter' && region === 'world' && !local && !options.length) {
      event.preventDefault(); setSubmitted(term); setAttempt(value => value + 1);
    } else if (event.key === 'Enter' && options.length) {
      event.preventDefault();
      onPick(options[active >= 0 ? active : 0]);
    }
  }
  useEffect(() => {
    if (active >= 0) document.getElementById(id + '-option-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, id]);

  const message = isLocationLink(query) && !local
    ? 'Ce lien ne contient pas de coordonnées reconnues. Copiez une latitude et une longitude, ou choisissez sur la carte. Les liens courts ne sont pas ouverts.'
    : state === 'limited'
    ? 'Six recherches mondiales ont été effectuées en une heure. Réutilisez un résultat, vos favoris ou choisissez sur la carte.'
    : state === 'error'
    ? 'La recherche est indisponible. Réessayez en modifiant l’adresse, ou choisissez un point sur la carte.'
    : state === 'empty' ? 'Aucun lieu trouvé. Précisez la ville ou le code postal.'
    : state === 'loading' || state === 'waiting' ? 'Recherche en cours…'
    : local ? 'Coordonnées reconnues. Appuyez sur Entrée pour les choisir.'
    : term.length < 3 ? 'Saisissez au moins 3 caractères, ou une latitude et une longitude.'
    : region === 'world' && submitted !== term ? 'Lancez la recherche pour trouver une adresse dans le monde.'
    : results.length + ' lieux proposés. Utilisez les flèches puis Entrée.';

  return <div className="pp-root">
    <div className="pp-region" role="group" aria-label="Zone de recherche">
      <button type="button" aria-pressed={region === 'fr'} onClick={() => chooseRegion('fr')}>France</button>
      <button type="button" aria-pressed={region === 'world'} onClick={() => chooseRegion('world')}><Globe2 size={17} aria-hidden="true" />Monde</button>
    </div>
    <label className="pp-label" htmlFor={id}>Adresse, ville, coordonnées ou lien</label>
    <div className="pp-input-wrap">
      <Search size={20} aria-hidden="true" />
      <input ref={input} id={id} type="text" value={query} onChange={event => { setQuery(event.target.value); setSubmitted(''); setActive(-1); setResults([]); }} onKeyDown={keyboard}
        placeholder="Ex. 10 rue de la République, Lyon" maxLength={2000} autoComplete="off" spellCheck={false}
        role="combobox" aria-autocomplete="list" aria-expanded={options.length > 0}
        aria-controls={id + '-list'} aria-activedescendant={active >= 0 ? id + '-option-' + active : undefined}
        aria-describedby={id + '-status'} />
      {(state === 'loading' || state === 'waiting') && <LoaderCircle className="pp-loading" size={18} aria-hidden="true" />}
    </div>
    {region === 'world' && !local && !isLocationLink(query) && <button className="pp-search" type="button" disabled={term.length < 3 || state === 'loading' || state === 'waiting'} onClick={() => { setSubmitted(term); setAttempt(value => value + 1); }}><Search size={18} aria-hidden="true" />Rechercher dans le monde</button>}
    <p id={id + '-status'} role="status" className={'pp-status' + (state === 'error' ? ' pp-error' : '')}>{message}</p>
    <ul className="pp-results" id={id + '-list'} role="listbox" aria-label="Lieux proposés">
      {options.map((place, index) => <li key={place.lat + ',' + place.lon} id={id + '-option-' + index}
        role="option" aria-selected={active === index} className={active === index ? 'pp-option pp-active' : 'pp-option'}
        onMouseDown={event => event.preventDefault()} onClick={() => onPick(place)}>
        <MapPin size={19} aria-hidden="true" /><span>{place.name}</span><ArrowUpRight size={17} aria-hidden="true" />
      </li>)}
    </ul>
    <div className="pp-shortcuts">
      <button type="button" onClick={onLocate}><LocateFixed size={20} aria-hidden="true" /><span>Ma position</span></button>
      <button type="button" onClick={onMap}><MapPin size={20} aria-hidden="true" /><span>Choisir sur la carte</span></button>
    </div>
    {options.length > 0 && onSave && <div className="pp-save">
      <span>Garder un lieu pour plus tard</span>
      {options.map(place => {
        const exists = saved.some(item => same(item, place));
        return <button type="button" key={place.lat + ',' + place.lon} onClick={() => onSave(place)} aria-pressed={exists}>
          <Star size={18} fill={exists ? 'currentColor' : 'none'} aria-hidden="true" /><span>{place.name}</span>
          <span className="pp-sr">{exists ? 'Retirer des favoris' : 'Ajouter aux favoris'}</span>
        </button>;
      })}
    </div>}
    {saved.length > 0 && <section className="pp-saved" aria-labelledby={id + '-saved'}>
      <h3 id={id + '-saved'}>Vos favoris</h3>
      {saved.map(place => <div className="pp-saved-row" key={place.lat + ',' + place.lon}>
        <button type="button" onClick={() => onPick(place)}><MapPin size={18} aria-hidden="true" /><span>{place.name}</span></button>
        {onSave && <button type="button" className="pp-star" onClick={() => onSave(place)} aria-label={'Retirer ' + place.name + ' des favoris'}><Star size={19} fill="currentColor" aria-hidden="true" /></button>}
      </div>)}
    </section>}
    <p className="pp-privacy">Les recherches en France sont transmises à l’IGN. Les recherches mondiales sont transmises à Photon, sur demande, dans la limite de six par heure. Les favoris restent sur cet appareil. La géolocalisation est demandée uniquement avec « Ma position ». Les coordonnées des liens cartographiques sont lues sur votre appareil, sans ouvrir ces liens.</p>
    <p className="pp-credit">Recherche en France · <a href="https://geoservices.ign.fr/services-geoplateforme-diffusion" target="_blank" rel="noreferrer">IGN Géoplateforme</a> · Recherche mondiale · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap, ODbL</a></p>
  </div>;
}
