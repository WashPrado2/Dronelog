import { useState } from 'react';
import PlaceInput from './PlaceInput.jsx';
import { UiIcon } from './UiIcons.jsx';
import { TIPOS_SALVO, findSaved, savedOfType, upsertSaved, removeSaved, renameSaved, savedAsPlace } from '../lib/savedPlaces.js';

/** Atalhos da tela inicial: Casa, Trabalho e os outros lugares salvos (um toque = rota). */
export function SavedChips({ saved, onGo, onDefine, onManage }) {
  const casa = savedOfType(saved, 'casa');
  const trab = savedOfType(saved, 'trabalho');
  const outros = (saved || []).filter((s) => s.tipo === 'outro');
  const chip = (tipo, s) => (
    <button key={tipo} className={'recent saved' + (s ? '' : ' empty')} onClick={() => (s ? onGo(savedAsPlace(s)) : onDefine(tipo))}
      title={s ? `${s.nome}: ${s.title}` : `Definir ${TIPOS_SALVO[tipo].nome}`}>
      <i>{TIPOS_SALVO[tipo].icon}</i><span>{TIPOS_SALVO[tipo].nome}</span>{s ? null : <small>definir</small>}
    </button>
  );
  return (
    <div className="recents saved-row" aria-label="Lugares salvos">
      {chip('casa', casa)}
      {chip('trabalho', trab)}
      {outros.map((s) => (
        <button key={s.id} className="recent saved" onClick={() => onGo(savedAsPlace(s))} title={s.title}>
          <i>⭐</i><span>{s.nome}</span>
        </button>
      ))}
      <button className="recent saved ghost" onClick={onManage} aria-label="Editar lugares salvos"><span>{saved?.length ? 'Editar' : 'Salvar lugar'}</span></button>
    </div>
  );
}

/** Folha "Salvar lugar": Casa, Trabalho ou com um nome. Se já estiver salvo, dá para mudar ou tirar. */
export function SaveSheet({ place, saved, setSaved, onClose, onDone }) {
  const atual = findSaved(saved, place.coord) || (place.salvoId ? saved.find((s) => s.id === place.salvoId) : null);
  const [tipo, setTipo] = useState(atual?.tipo || 'outro');
  const [nome, setNome] = useState(atual?.tipo === 'outro' ? atual.nome : place.title || '');
  const trocar = tipo !== 'outro' && savedOfType(saved, tipo) && savedOfType(saved, tipo).id !== atual?.id ? savedOfType(saved, tipo) : null;
  const salvar = () => {
    const base = { ...place, title: atual?.title || place.title, subtitle: atual?.subtitle ?? place.subtitle, salvoId: atual?.id };
    setSaved((l) => upsertSaved(l, base, tipo, nome));
    onDone?.(tipo === 'outro' ? (nome.trim() || place.title) : TIPOS_SALVO[tipo].nome);
  };
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card save-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>{atual ? 'Lugar salvo' : 'Salvar lugar'}</h3><button className="x" onClick={onClose} aria-label="Fechar">✕</button></div>
        <p className="muted small">{atual?.title || place.title}{(atual?.subtitle ?? place.subtitle) ? ` · ${atual?.subtitle ?? place.subtitle}` : ''}</p>
        <div className="seg wide" role="radiogroup" aria-label="Salvar como">
          {Object.entries(TIPOS_SALVO).map(([k, t]) => (
            <button key={k} role="radio" aria-checked={tipo === k} className={tipo === k ? 'on' : ''} onClick={() => setTipo(k)}>{t.icon} {t.nome || 'Outro'}</button>
          ))}
        </div>
        {tipo === 'outro' ? (
          <label className="field">Nome do lugar
            <input value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Arena, Casa da mãe, Academia" />
          </label>
        ) : trocar ? <p className="muted small">Vai trocar a {TIPOS_SALVO[tipo].nome.toLowerCase()} salva antes ({trocar.title}).</p> : null}
        <div className="col gap">
          <button className="btn primary" onClick={salvar}>Salvar</button>
          {atual ? <button className="btn ghost remove" onClick={() => { setSaved((l) => removeSaved(l, atual.id)); onDone?.(null); }}>Tirar dos salvos</button> : null}
        </div>
        <p className="muted tiny">Os lugares salvos ficam só neste aparelho.</p>
      </div>
    </div>
  );
}

/** Folha "Lugares salvos": ver, ir, renomear, tirar e definir Casa e Trabalho procurando o endereço. */
export function SavedSheet({ saved, setSaved, onGo, onClose, near, startDefine = null }) {
  const [definir, setDefinir] = useState(startDefine); // 'casa' | 'trabalho' | 'outro' | null
  const [editando, setEditando] = useState(null);
  const [nome, setNome] = useState('');
  const lista = saved || [];
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card tall saved-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>{definir ? `Definir ${TIPOS_SALVO[definir].nome || 'lugar salvo'}` : 'Lugares salvos'}</h3><button className="x" onClick={onClose} aria-label="Fechar">✕</button></div>
        {definir ? (
          <>
            <p className="muted small">Procure o endereço ou o nome do lugar.</p>
            <PlaceInput placeholder={definir === 'casa' ? 'Endereço de casa (rua e número)' : definir === 'trabalho' ? 'Endereço do trabalho' : 'Nome ou endereço do lugar'}
              icon={TIPOS_SALVO[definir].icon} near={near} autoFocus
              onSelect={(p) => { setSaved((l) => upsertSaved(l, p, definir, p.title)); setDefinir(null); }} />
            <button className="btn ghost" onClick={() => setDefinir(null)}>Voltar</button>
          </>
        ) : (
          <>
            <ul className="saved-list">
              {['casa', 'trabalho'].map((t) => (savedOfType(lista, t) ? null : (
                <li key={t} className="empty">
                  <button className="saved-go" onClick={() => setDefinir(t)}><i>{TIPOS_SALVO[t].icon}</i><span><b>{TIPOS_SALVO[t].nome}</b><small>Toque para definir</small></span></button>
                </li>
              )))}
              {lista.map((s) => (
                <li key={s.id}>
                  {editando === s.id ? (
                    <form className="saved-edit" onSubmit={(e) => { e.preventDefault(); setSaved((l) => renameSaved(l, s.id, nome)); setEditando(null); }}>
                      <input className="input" value={nome} maxLength={40} autoFocus onChange={(e) => setNome(e.target.value)} aria-label="Novo nome" />
                      <button className="btn primary" type="submit">OK</button>
                    </form>
                  ) : (
                    <>
                      <button className="saved-go" onClick={() => onGo(savedAsPlace(s))}>
                        <i>{TIPOS_SALVO[s.tipo]?.icon || '⭐'}</i>
                        <span><b>{s.nome}</b><small>{s.nome !== s.title ? s.title : s.subtitle || 'Lugar salvo'}</small></span>
                      </button>
                      {s.tipo === 'outro' ? <button className="saved-btn" onClick={() => { setEditando(s.id); setNome(s.nome); }} aria-label={`Renomear ${s.nome}`}>✏️</button> : null}
                      <button className="saved-btn" onClick={() => setSaved((l) => removeSaved(l, s.id))} aria-label={`Tirar ${s.nome} dos salvos`}><UiIcon name="close" size={18} /></button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <button className="btn" onClick={() => setDefinir('outro')}><UiIcon name="plus" size={16} /> Salvar outro lugar</button>
            <p className="muted tiny">Dica: na tela da rota, toque na ☆ para salvar o destino. Os lugares salvos ficam só neste aparelho.</p>
          </>
        )}
      </div>
    </div>
  );
}
