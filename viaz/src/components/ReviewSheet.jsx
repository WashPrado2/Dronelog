import { fmtDist } from '../lib/format.js';

/** No fim da viagem: confirmar (ou descartar) os buracos que o celular sentiu. */
export default function ReviewSheet({ items, rough, onAnswer, onClose, cityOf }) {
  const roughKm = (rough || []).reduce((a, r) => a + r.length, 0);
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card tall" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>🕳️ Buracos detectados</h3><button className="x" onClick={onClose}>✕</button></div>
        <p className="muted small">O celular sentiu estes impactos fortes durante a viagem. Confirme só os que eram mesmo buracos — eles viram alerta para você{' '}(e para todos, se o compartilhamento estiver ligado).</p>
        {roughKm > 300 ? <p className="note warn">〰️ Também sentimos {fmtDist(roughKm)} de pista ruim (muita trepidação).</p> : null}
        <ul className="review-list">
          {items.map((d) => (
            <li key={d.id}>
              <div>
                <b>{cityOf(d.coord)}</b>
                <small>{new Date(d.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · impacto {d.peakG.toFixed(1).replace('.', ',')} g{d.pair ? ' · as duas rodas' : ''} · confiança {Math.round(d.confidence * 100)}%</small>
              </div>
              <div className="row gap">
                <button className="btn small primary" onClick={() => onAnswer(d, true)}>Era buraco</button>
                <button className="btn small ghost" onClick={() => onAnswer(d, false)}>Não era</button>
              </div>
            </li>
          ))}
        </ul>
        {!items.length ? <p className="ok-line">✓ Tudo revisado. Obrigado!</p> : null}
        <button className="btn ghost" onClick={onClose}>{items.length ? 'Revisar depois' : 'Fechar'}</button>
      </div>
    </div>
  );
}
