import { useEffect, useRef, useState } from 'react';
import { searchPlaces } from '../services/geocoding.js';
import { warmLocalSearch } from '../services/localSearch.js';
import { extractUrls } from '../lib/placeLinks.js';
import { matchSaved, savedAsPlace, findSaved } from '../lib/savedPlaces.js';
import { parseLatLon } from '../lib/geo.js';

const HINT_CIDADE = { id: 'hint-cidade', info: true, icon: '💡', title: 'Não é esse? Escreva a cidade junto', subtitle: 'Ex.: arena cachoeira, campo grande — ou ligue a localização' };

/**
 * Campo de endereço com sugestões (lugares, ruas com número, cidades, coordenadas, links de mapas colados).
 * Quando o lugar não aparece, oferece marcar o ponto no mapa.
 */
export default function PlaceInput({ value, placeholder, onSelect, near, recents = [], saved = [], autoFocus, icon = '📍', extraOptions = [], onClear, onPickMap }) {
  const [text, setText] = useState(value?.title || '');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const ctrl = useRef(null);
  const timer = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { setText(value?.title || ''); }, [value]);
  // near pode ser [lon, lat] ou uma função que devolve o ponto (ou uma promessa dele) na hora da busca
  const nearNow = () => (typeof near === 'function' ? near() : near) || null;

  const search = (q) => {
    clearTimeout(timer.current);
    ctrl.current?.abort();
    if (q.trim().length < 2) { setItems([]); setLoading(false); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      const c = new AbortController();
      ctrl.current = c;
      try {
        const at = await nearNow();
        if (c.signal.aborted) return;
        const r = await searchPlaces(q, { near: at, signal: c.signal });
        if (c.signal.aborted) return;
        // sem saber onde a pessoa está, a busca não sabe em que cidade procurar
        const semLocal = !at && !q.includes(',');
        setItems(semLocal && r.length ? [...r, HINT_CIDADE] : r);
        setErr(r.length ? '' : semLocal ? 'Não achei. Escreva a cidade junto (ex.: arena cachoeira, campo grande) ou ligue a localização.' : 'Não achei esse lugar. Confira o nome ou escreva a rua e o número.');
      } catch {
        if (!c.signal.aborted) setErr('Sem conexão com o serviço de busca');
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    }, 280);
  };

  const pick = (it) => {
    if (it.info) return;
    if (it.action === 'map') { setOpen(false); inputRef.current?.blur(); onPickMap?.(); return; }
    setText(it.title);
    setOpen(false);
    setItems([]);
    inputRef.current?.blur();
    onSelect(it);
  };

  const showRecents = open && text.trim().length < 2;
  const q = text.trim();
  // não achou o lugar? marcar o ponto no mapa
  const helpers = !showRecents && onPickMap && q.length >= 3 && !loading && !extractUrls(q).length && !parseLatLon(q)
    ? [{ id: 'act-map', action: 'map', icon: '📍', title: 'Marcar o lugar no mapa', subtitle: 'Arraste o mapa até o ponto certo' }] : [];
  const pickMapRow = showRecents && onPickMap ? [{ id: 'act-map', action: 'map', icon: '📍', title: 'Marcar o lugar no mapa', subtitle: 'Arraste o mapa até o ponto certo' }] : [];
  const savedRows = (saved || []).map(savedAsPlace);
  const savedHits = showRecents ? [] : matchSaved(saved, q);
  const recentRows = recents.filter((r) => !r.saved && !findSaved(saved, r.coord)).slice(0, 6).map((r) => ({ ...r, icon: '🕘' }));
  const list = showRecents
    ? [...extraOptions, ...savedRows, ...pickMapRow, ...recentRows]
    : [...savedHits, ...items.filter((it) => !savedHits.some((s) => s.coord && it.coord && Math.abs(s.coord[0] - it.coord[0]) + Math.abs(s.coord[1] - it.coord[1]) < 0.0004)), ...helpers];

  return (
    <div className="place-input">
      <span className="pi-icon">{icon}</span>
      <input
        ref={inputRef}
        value={text}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onFocus={(e) => { setOpen(true); e.target.select(); Promise.resolve(nearNow()).then(warmLocalSearch).catch(() => {}); }}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        onChange={(e) => { setText(e.target.value); setOpen(true); search(e.target.value); }}
        onPaste={(e) => {
          // links compartilhados vêm como "Nome\nEndereço\nlink": o campo de uma linha apagaria as quebras e grudaria o nome no link
          const t = e.clipboardData?.getData('text') || '';
          if (!/\n/.test(t)) return;
          e.preventDefault();
          setText(t.replace(/\s*\n+\s*/g, ' ').trim());
          setOpen(true);
          search(t);
        }}
        onKeyDown={(e) => { const first = savedHits[0] || items[0]; if (e.key === 'Enter' && first && !first.info) pick(first); }}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      {loading ? <span className="pi-spin" /> : text && onClear ? <button className="pi-clear" onMouseDown={(e) => e.preventDefault()} onClick={() => { setText(''); onClear(); inputRef.current?.focus(); }}>✕</button> : null}
      {open && (list.length > 0 || (err && !showRecents)) && (
        <ul className="pi-list">
          {!items.length && !savedHits.length && err && !showRecents ? <li className="pi-empty">{err}</li> : null}
          {list.map((it) => (
            <li key={it.id + (it.subtitle || '')} className={it.action ? 'pi-act' : it.info ? 'pi-info' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(it)}>
              <span className="pi-li-icon">{it.icon || '📍'}</span>
              <span className="pi-li-text"><b>{it.title}</b>{it.subtitle ? <small>{it.subtitle}</small> : null}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
