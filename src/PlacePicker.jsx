import { useEffect, useRef, useState, useId } from 'react';
import { Globe2, Search, LocateFixed, MapPin, Star, ArrowUpRight, LoaderCircle } from 'lucide-react';
import { coordinates, isLocationLink, initialRegion, normalizeResults, normalizePhoton, reserveWorldRequest } from './geocode.js';
import './PlacePicker.css';
import { english, t } from './i18n.js';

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
          url.searchParams.set('lang', english ? 'en' : 'fr');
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
    ? t('Ce lien ne contient pas de coordonnées reconnues. Copiez une latitude et une longitude, ou choisissez sur la carte. Les liens courts ne sont pas ouverts.', 'This link contains no recognized coordinates. Paste a latitude and longitude, or choose a point on the map. Short links are not opened.')
    : state === 'limited'
    ? t('Six recherches mondiales ont été effectuées en une heure. Réutilisez un résultat, vos favoris ou choisissez sur la carte.', 'Six worldwide searches have been made in one hour. Reuse a result, choose a favorite or select a point on the map.')
    : state === 'error'
    ? t('La recherche est indisponible. Réessayez en modifiant l’adresse, ou choisissez un point sur la carte.', 'Search is unavailable. Try changing the address, or choose a point on the map.')
    : state === 'empty' ? t('Aucun lieu trouvé. Précisez la ville ou le code postal.', 'No places found. Add a city or postal code.')
    : state === 'loading' || state === 'waiting' ? t('Recherche en cours…', 'Searching…')
    : local ? t('Coordonnées reconnues. Appuyez sur Entrée pour les choisir.', 'Coordinates recognized. Press Enter to select them.')
    : term.length < 3 ? t('Saisissez au moins 3 caractères, ou une latitude et une longitude.', 'Enter at least 3 characters, or a latitude and longitude.')
    : region === 'world' && submitted !== term ? t('Lancez la recherche pour trouver une adresse dans le monde.', 'Start a search to find an address anywhere in the world.')
    : results.length + t(' lieux proposés. Utilisez les flèches puis Entrée.', ' places suggested. Use the arrow keys, then Enter.');

  return <div className="pp-root">
    <div className="pp-region" role="group" aria-label={t('Zone de recherche', 'Search area')}>
      <button type="button" aria-pressed={region === 'fr'} onClick={() => chooseRegion('fr')}>France</button>
      <button type="button" aria-pressed={region === 'world'} onClick={() => chooseRegion('world')}><Globe2 size={17} aria-hidden="true" />{t('Monde', 'Worldwide')}</button>
    </div>
    <label className="pp-label" htmlFor={id}>{t('Adresse, ville, coordonnées ou lien', 'Address, city, coordinates or link')}</label>
    <div className="pp-input-wrap">
      <Search size={20} aria-hidden="true" />
      <input ref={input} id={id} type="text" value={query} onChange={event => { setQuery(event.target.value); setSubmitted(''); setActive(-1); setResults([]); }} onKeyDown={keyboard}
        placeholder={t('Ex. 10 rue de la République, Lyon', 'E.g. Berlin, Germany')} maxLength={2000} autoComplete="off" spellCheck={false}
        role="combobox" aria-autocomplete="list" aria-expanded={options.length > 0}
        aria-controls={id + '-list'} aria-activedescendant={active >= 0 ? id + '-option-' + active : undefined}
        aria-describedby={id + '-status'} />
      {(state === 'loading' || state === 'waiting') && <LoaderCircle className="pp-loading" size={18} aria-hidden="true" />}
    </div>
    {region === 'world' && !local && !isLocationLink(query) && <button className="pp-search" type="button" disabled={term.length < 3 || state === 'loading' || state === 'waiting'} onClick={() => { setSubmitted(term); setAttempt(value => value + 1); }}><Search size={18} aria-hidden="true" />{t('Rechercher dans le monde', 'Search worldwide')}</button>}
    <p id={id + '-status'} role="status" className={'pp-status' + (state === 'error' ? ' pp-error' : '')}>{message}</p>
    <ul className="pp-results" id={id + '-list'} role="listbox" aria-label={t('Lieux proposés', 'Suggested places')}>
      {options.map((place, index) => <li key={place.lat + ',' + place.lon} id={id + '-option-' + index}
        role="option" aria-selected={active === index} className={active === index ? 'pp-option pp-active' : 'pp-option'}
        onMouseDown={event => event.preventDefault()} onClick={() => onPick(place)}>
        <MapPin size={19} aria-hidden="true" /><span>{place.name}</span><ArrowUpRight size={17} aria-hidden="true" />
      </li>)}
    </ul>
    <div className="pp-shortcuts">
      <button type="button" onClick={onLocate}><LocateFixed size={20} aria-hidden="true" /><span>{t('Ma position', 'My location')}</span></button>
      <button type="button" onClick={onMap}><MapPin size={20} aria-hidden="true" /><span>{t('Choisir sur la carte', 'Choose on map')}</span></button>
    </div>
    {options.length > 0 && onSave && <div className="pp-save">
      <span>{t('Garder un lieu pour plus tard', 'Save a place for later')}</span>
      {options.map(place => {
        const exists = saved.some(item => same(item, place));
        return <button type="button" key={place.lat + ',' + place.lon} onClick={() => onSave(place)} aria-pressed={exists}>
          <Star size={18} fill={exists ? 'currentColor' : 'none'} aria-hidden="true" /><span>{place.name}</span>
          <span className="pp-sr">{exists ? t('Retirer des favoris', 'Remove from favorites') : t('Ajouter aux favoris', 'Add to favorites')}</span>
        </button>;
      })}
    </div>}
    {saved.length > 0 && <section className="pp-saved" aria-labelledby={id + '-saved'}>
      <h3 id={id + '-saved'}>{t('Vos favoris', 'Your favorites')}</h3>
      {saved.map(place => <div className="pp-saved-row" key={place.lat + ',' + place.lon}>
        <button type="button" onClick={() => onPick(place)}><MapPin size={18} aria-hidden="true" /><span>{place.name}</span></button>
        {onSave && <button type="button" className="pp-star" onClick={() => onSave(place)} aria-label={t('Retirer ' + place.name + ' des favoris', 'Remove ' + place.name + ' from favorites')}><Star size={19} fill="currentColor" aria-hidden="true" /></button>}
      </div>)}
    </section>}
    <p className="pp-privacy">{t('Les recherches en France sont transmises à l’IGN. Les recherches mondiales sont transmises à Photon, sur demande, dans la limite de six par heure. Les favoris restent sur cet appareil. La géolocalisation est demandée uniquement avec « Ma position ». Les coordonnées des liens cartographiques sont lues sur votre appareil, sans ouvrir ces liens.', 'Searches in France are sent to IGN. Worldwide searches are sent to Photon on request, up to six per hour. Favorites stay on this device. Your location is requested only when you choose “My location”. Coordinates in map links are read on your device without opening those links.')}</p>
    <p className="pp-credit">{t('Recherche en France', 'Search in France')} · <a href="https://geoservices.ign.fr/services-geoplateforme-diffusion" target="_blank" rel="noreferrer">IGN Géoplateforme</a> · {t('Recherche mondiale', 'Worldwide search')} · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap, ODbL</a></p>
  </div>;
}
