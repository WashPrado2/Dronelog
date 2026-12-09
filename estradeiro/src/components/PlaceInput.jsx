import { useEffect, useRef, useState } from 'react';
import { searchPlaces } from '../services/geocoding.js';

/** Campo de endereço com sugestões (cidades, endereços, coordenadas). */
export default function PlaceInput({ value, placeholder, onSelect, near, recents = [], autoFocus, icon = '📍', extraOptions = [], onClear }) {
  const [text, setText] = useState(value?.title || '');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const ctrl = useRef(null);
  const timer = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { setText(value?.title || ''); }, [value]);

  const search = (q) => {
    clearTimeout(timer.current);
    ctrl.current?.abort();
    if (q.trim().length < 2) { setItems([]); setLoading(false); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      const c = new AbortController();
      ctrl.current = c;
      try {
        const r = await searchPlaces(q, { near, signal: c.signal });
        if (!c.signal.aborted) { setItems(r); setErr(r.length ? '' : 'Nada encontrado'); }
      } catch {
        if (!c.signal.aborted) setErr('Sem conexão com o serviço de busca');
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    }, 280);
  };

  const pick = (it) => {
    setText(it.title);
    setOpen(false);
    setItems([]);
    inputRef.current?.blur();
    onSelect(it);
  };

  const showRecents = open && text.trim().length < 2;
  const list = showRecents ? [...extraOptions, ...recents.slice(0, 6).map((r) => ({ ...r, icon: '🕘' }))] : items;

  return (
    <div className="place-input">
      <span className="pi-icon">{icon}</span>
      <input
        ref={inputRef}
        value={text}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onFocus={(e) => { setOpen(true); e.target.select(); }}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        onChange={(e) => { setText(e.target.value); setOpen(true); search(e.target.value); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && items[0]) pick(items[0]); }}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      {loading ? <span className="pi-spin" /> : text && onClear ? <button className="pi-clear" onMouseDown={(e) => e.preventDefault()} onClick={() => { setText(''); onClear(); inputRef.current?.focus(); }}>✕</button> : null}
      {open && (list.length > 0 || (err && !showRecents)) && (
        <ul className="pi-list">
          {list.map((it) => (
            <li key={it.id + (it.subtitle || '')} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(it)}>
              <span className="pi-li-icon">{it.icon || '📍'}</span>
              <span className="pi-li-text"><b>{it.title}</b>{it.subtitle ? <small>{it.subtitle}</small> : null}</span>
            </li>
          ))}
          {!list.length && err && !showRecents ? <li className="pi-empty">{err}</li> : null}
        </ul>
      )}
    </div>
  );
}
