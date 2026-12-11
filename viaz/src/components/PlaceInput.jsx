import { useEffect, useRef, useState } from 'react';
import { searchPlaces } from '../services/geocoding.js';
import { googleMapsSearchUrl, extractUrls } from '../lib/placeLinks.js';
import { parseLatLon } from '../lib/geo.js';
import { openExternal } from '../lib/native.js';

/**
 * Campo de endereço com sugestões (cidades, endereços, coordenadas, links de mapas colados).
 * Quando o lugar não aparece, oferece procurar no Google Maps (e colar o link aqui) ou marcar no mapa.
 */
export default function PlaceInput({ value, placeholder, onSelect, near, recents = [], autoFocus, icon = '📍', extraOptions = [], onClear, onPickMap }) {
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
        if (!c.signal.aborted) { setItems(r); setErr(r.length ? '' : 'Não achei esse lugar no mapa aberto (OpenStreetMap).'); }
      } catch {
        if (!c.signal.aborted) setErr('Sem conexão com o serviço de busca');
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    }, 280);
  };

  const pick = (it) => {
    if (it.info) return;
    if (it.action === 'google') { openExternal(googleMapsSearchUrl(text, near)); return; }
    if (it.action === 'map') { setOpen(false); inputRef.current?.blur(); onPickMap?.(); return; }
    setText(it.title);
    setOpen(false);
    setItems([]);
    inputRef.current?.blur();
    onSelect(it);
  };

  const showRecents = open && text.trim().length < 2;
  const q = text.trim();
  // não achou o lugar? procurar no Google Maps (e colar o link aqui) ou marcar no mapa
  const helpers = !showRecents && q.length >= 3 && !loading && !extractUrls(q).length && !parseLatLon(q) ? [
    { id: 'act-google', action: 'google', icon: '🌐', title: `Procurar “${q.length > 28 ? q.slice(0, 26) + '…' : q}” no Google Maps`, subtitle: 'Achou lá? Toque em Compartilhar › Copiar link e cole aqui' },
    ...(onPickMap ? [{ id: 'act-map', action: 'map', icon: '📍', title: 'Marcar o lugar no mapa', subtitle: 'Arraste o mapa até o ponto certo' }] : []),
  ] : [];
  const pickMapRow = showRecents && onPickMap ? [{ id: 'act-map', action: 'map', icon: '📍', title: 'Marcar o lugar no mapa', subtitle: 'Ou cole aqui um link do Google Maps ou do WhatsApp' }] : [];
  const list = showRecents ? [...extraOptions, ...pickMapRow, ...recents.slice(0, 6).map((r) => ({ ...r, icon: '🕘' }))] : [...items, ...helpers];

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
        onPaste={(e) => {
          // o Google Maps manda "Nome\nEndereço\nlink": o campo de uma linha apagaria as quebras e grudaria o nome no link
          const t = e.clipboardData?.getData('text') || '';
          if (!/\n/.test(t)) return;
          e.preventDefault();
          setText(t.replace(/\s*\n+\s*/g, ' ').trim());
          setOpen(true);
          search(t);
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' && items[0] && !items[0].info) pick(items[0]); }}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      {loading ? <span className="pi-spin" /> : text && onClear ? <button className="pi-clear" onMouseDown={(e) => e.preventDefault()} onClick={() => { setText(''); onClear(); inputRef.current?.focus(); }}>✕</button> : null}
      {open && (list.length > 0 || (err && !showRecents)) && (
        <ul className="pi-list">
          {!items.length && err && !showRecents ? <li className="pi-empty">{err}</li> : null}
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
