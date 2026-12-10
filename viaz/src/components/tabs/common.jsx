import { fmtDate } from '../../lib/format.js';

export function FeaturesStatus({ ins, onRetry }) {
  if (ins.status === 'loading') {
    return (
      <div className="loading-line">
        <span>Buscando postos, radares, pedágios e trechos ruins no caminho…</span>
        <div className="bar"><i style={{ width: `${Math.round((ins.progress || 0) * 100)}%` }} /></div>
      </div>
    );
  }
  if (ins.status === 'error') {
    return <div className="note error">{ins.error} <button className="link" onClick={onRetry}>Tentar de novo</button></div>;
  }
  if (ins.features?.partial) return <div className="note warn">Alguns trechos não carregaram (servidor ocupado). <button className="link" onClick={onRetry}>Recarregar</button></div>;
  return null;
}

export function AnpWeek({ anp }) {
  if (!anp?.semana) return null;
  return <span>ANP, pesquisa de {fmtDate(anp.semana.inicio + 'T12:00')} a {fmtDate(anp.semana.fim + 'T12:00')}</span>;
}
