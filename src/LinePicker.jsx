import { useId, useMemo, useState } from 'react';
import { Search, Star, ArrowRight, X } from 'lucide-react';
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
  return variant?.from && variant?.to ? [variant.from, variant.to] : [line.name || 'Parcours disponible'];
}
export function LinePicker({ lines = [], selectedId, onPick, saved = [], onToggle }) {
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [limit, setLimit] = useState(25);
  const favorites = useMemo(() => new Set(saved), [saved]);
  const index = useMemo(() => lines.map(line => ({
    line, code:normalize(line.code),
    text:normalize([line.code,line.name,...(line.variants || []).flatMap(v => [
      v.from,v.to,v.name,...(v.stops || []).flatMap(s => [s.name,s.commune]),
    ])].join(' ')),
  })), [lines]);
  const search = normalize(query);
  const results = useMemo(() => {
    const tokens = search.split(' ').filter(Boolean);
    const rank = item => search && item.code === search ? 0
      : search && item.code.startsWith(search) ? 1
      : favorites.has(item.line.id) ? 2 : 3;
    return index.filter(item => (!favoritesOnly || favorites.has(item.line.id)) && tokens.every(t => item.text.includes(t)))
      .sort((a,b) => rank(a)-rank(b) || collator.compare(a.line.code,b.line.code)).map(item => item.line);
  }, [index, search, favoritesOnly, favorites]);
  function updateSearch(value) { setQuery(value); setLimit(25); }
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
    <div className="lp-tools">
      <button type="button" className="lp-filter" aria-pressed={favoritesOnly}
        onClick={() => { setFavoritesOnly(value => !value); setLimit(25); }}>
        <Star size={17} aria-hidden="true"/> Favoris <span>{saved.length}</span>
      </button>
      <p className="lp-count" role="status" aria-live="polite" aria-atomic="true">
        {results.length} ligne{results.length !== 1 ? 's' : ''}
      </p>
    </div>
    {results.length ? <ul className="lp-list">
      {results.slice(0,limit).map(line => {
        const ends = endpoints(line), favorite = favorites.has(line.id), selected = selectedId === line.id;
        return <li key={line.id} className={'lp-row'+(selected ? ' lp-selected':'')}>
          <button type="button" className="lp-choice" onClick={() => onPick(line)}
            aria-current={selected ? 'true' : undefined}>
            <span className="lp-badge" style={badgeColor(line.color)}>{line.code}</span>
            <span className="lp-description">
              {ends.map((end,i) => <span key={i}>{end}</span>)}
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
      {favoritesOnly && <button type="button" onClick={() => { setFavoritesOnly(false); setLimit(25); }}>Voir toutes les lignes</button>}
    </div>}
    {results.length > limit && <button type="button" className="lp-more" onClick={() => setLimit(n => n+25)}>
      Afficher {Math.min(25,results.length-limit)} lignes de plus
    </button>}
  </section>;
}
