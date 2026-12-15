import { useId, useMemo, useState, useRef, useEffect } from 'react';
import { Search, Star, ArrowRight, X } from 'lucide-react';
import {mismatched} from './lineGuide';
import './LinePicker.css';

const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr').replace(/\s+/g, ' ').trim();
const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
function badgeColor(value) {
  const match = /^#([0-9a-f]{6})$/i.exec(value || '');
  if (!match) return { backgroundColor:'#1655cf', color:'#fff' };
  const rgb = match[1].match(/../g).map(s => parseInt(s,16)/255).map(v => v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  const luminance = .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  return { backgroundColor:value, color:luminance>.179 ? '#000' : '#fff' };
}
function endpoints(line) {
  const variant = line.variants?.find(v => v.type === 'NOM' && v.direction === 'Aller') || line.variants?.[0];
  if(mismatched(variant))return ['Sélectionnez une course pour voir les arrêts'];
  return variant?.from && variant?.to ? [variant.from, variant.to] : [line.name || 'Parcours disponible'];
}
export function LinePicker({ catalog, serviceStops, legacyLines = {}, lines = [], selectedId, onPick, saved = [], onToggle }) {
  const inputId = useId();
  const listRef = useRef(null);
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [family, setFamily] = useState('all');
  const favorites = useMemo(() => new Set(saved), [saved]);
  const currentCodes = useMemo(() => new Set(lines.map(line => normalize(line.code))), [lines]);
  const index = useMemo(() => lines.map(line => ({
    line, code:normalize(line.code),
    text:normalize([line.code,...(serviceStops?.[line.code]||[]),line.variants.every(mismatched)?'':line.name,...(legacyLines[line.code] || []).filter(code => !currentCodes.has(normalize(code))),...(line.variants || []).filter(v=>!mismatched(v)).flatMap(v => [
      v.from,v.to,v.name,...(v.stops || []).flatMap(s => [s.name,s.commune]),
    ])].join(' ')),
  })), [lines, legacyLines, currentCodes,serviceStops]);
  const familyOf = code => /^JD/i.test(code) ? 'school' : /^C\d/i.test(code) ? 'chrono' : /^TB/i.test(code) ? 'trambus' : /^BR/i.test(code) ? 'replacement' : /^(PL|N)/i.test(code) ? 'night' : 'bus';
  const search = normalize(query).replace(/\b(junior direct|scolaires?|lignes?|bus|cars?|autobus)\b/g, ' ').replace(/\b(jd|c|tb|pl|br)\s+(?=\d)/g,'$1').replace(/\s+/g,' ').trim();
  const inferredSchool = /scolaire|junior direct/.test(normalize(query));
  const roadCodes = useMemo(() => new Set(lines.map(l => l.code)), [lines]);
  const otherModes = (catalog?.lines || []).filter(l => !l.deprecated && !roadCodes.has(l.code) &&
    (!search || search.split(' ').every(t => normalize([l.code,l.name,l.category].join(' ')).includes(t))) && !favoritesOnly && family === 'all' && !inferredSchool);

  const results = useMemo(() => {
    const tokens = search.split(' ').filter(Boolean);
    const rank = item => search && item.code === search ? 0
      : search && item.code.startsWith(search) ? 1
      : favorites.has(item.line.id) ? 2 : 3;
    return index.filter(item => (!favoritesOnly || favorites.has(item.line.id)) && (family === 'all' || familyOf(item.line.code) === family) && (!inferredSchool || familyOf(item.line.code) === 'school') && tokens.every(t => item.text.includes(t)))
      .sort((a,b) => rank(a)-rank(b) || collator.compare(a.line.code,b.line.code)).map(item => item.line);
  }, [index, search, favoritesOnly, favorites, family, inferredSchool]);
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = 0; }, [query,family,favoritesOnly]);
  function updateSearch(value) { setQuery(value); }
  return <section className="lp-picker" aria-label="Rechercher une ligne">
    <label className="lp-label" htmlFor={inputId}>Ligne, terminus ou arrêt</label>
    <div className="lp-search">
      <Search size={20} aria-hidden="true"/>
      <input id={inputId} type="search" value={query} onChange={event => updateSearch(event.target.value)}
        placeholder="C1, Part-Dieu, Cuire…" autoComplete="off" spellCheck={false}
        aria-describedby={inputId+'-hint'} />
      {query && <button type="button" aria-label="Effacer la recherche" onClick={() => {
        updateSearch(''); document.getElementById(inputId)?.focus();
      }}><X size={18} aria-hidden="true"/></button>}
    </div>
    <p id={inputId+'-hint'} className="lp-hint">Retrouvez une ligne par ses destinations ou ses arrêts publiés.</p>
    <label className="lp-family" htmlFor={inputId+'-family'}><span>Type de ligne</span>
      <select id={inputId+'-family'} value={family} onChange={event => setFamily(event.target.value)}>
        <option value="all">Toutes les familles</option><option value="chrono">Bus Chrono</option>
        <option value="bus">Bus et cars</option><option value="school">Junior Direct · scolaires</option>
        <option value="trambus">Trambus</option><option value="replacement">Bus relais</option>
        <option value="night">Nuit et navettes</option>
      </select></label>
    <div className="lp-tools">
      <button type="button" className="lp-filter" aria-pressed={favoritesOnly}
        onClick={() => { setFavoritesOnly(value => !value); }}>
        <Star size={17} aria-hidden="true"/> Favoris <span>{saved.length}</span>
      </button>
      <p className="lp-count" role="status" aria-live="polite" aria-atomic="true">
        {results.length} ligne{results.length !== 1 ? 's' : ''}
      </p>
    </div>
    {results.length ? <ul className="lp-list" ref={listRef}>
      {results.map(line => {
        const ends = endpoints(line), favorite = favorites.has(line.id), selected = selectedId === line.id;
        return <li key={line.id} className={'lp-row'+(selected ? ' lp-selected':'')}>
          <button type="button" className="lp-choice" onClick={() => onPick(line)}
            aria-current={selected ? 'true' : undefined}>
            <span className="lp-badge" style={badgeColor(line.color)}>{line.code}</span>
            <span className="lp-description">
              {ends.map((end,i) => <span key={i}>{end}</span>)}
              {search && (legacyLines[line.code] || []).some(code => normalize(code) === search) && !lines.some(other => normalize(other.code) === search) && <small>Ancien code {query.trim()}</small>}
              <small>{line.variants?.length || 0} tracé{line.variants?.length === 1 ? '' : 's'} publié{line.variants?.length === 1 ? '' : 's'}{selected ? ' · Sélectionnée' : ''}</small>
            </span>
            <ArrowRight className="lp-arrow" size={18} aria-hidden="true"/>
          </button>
          <button type="button" className="lp-star" aria-pressed={favorite}
            aria-label={(favorite ? 'Retirer la ligne ' : 'Ajouter la ligne ')+line.code+(favorite ? ' des favoris' : ' aux favoris')}
            onClick={() => onToggle(line.id)}>
            <Star size={20} fill={favorite ? 'currentColor':'none'} aria-hidden="true"/>
          </button>
        </li>;
      })}
    </ul> : <div className="lp-empty">
      <p>{favoritesOnly ? 'Aucune ligne favorite ne correspond.' : 'Aucune ligne trouvée.'}</p>
      <span>{favoritesOnly && saved.length === 0 ? 'Ajoutez vos lignes avec le bouton étoile.' : 'Essayez un numéro de ligne ou un autre nom d’arrêt.'}</span>
      {favoritesOnly && <button type="button" onClick={() => { setFavoritesOnly(false); }}>Voir toutes les lignes</button>}
    </div>}
    {otherModes.length > 0 && <details className="lp-other" open={search ? true : undefined}>
      <summary>Autres services TCL <span>{otherModes.length}</span></summary>
      <p>Consultez les fiches officielles pour les horaires et les conditions du service.</p>
      <ul>{otherModes.map(service => <li key={service.url}>
        <a href={service.url} target="_blank" rel="noopener noreferrer">
          <span className="lp-service-code">{service.code || service.name}</span>
          <span>{service.category}</span><ArrowRight size={16} aria-hidden="true"/>
        </a></li>)}</ul>
    </details>}
  </section>;
}
