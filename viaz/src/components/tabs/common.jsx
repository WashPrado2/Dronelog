import { fmtDate } from '../../lib/format.js';

export function FeaturesStatus({ ins, onRetry }) {
  if (ins.status === 'loading') {
    return (
      <div className="loading-line">
        <span>Buscando postos, radares, pedágios e trechos ruins no caminho…{ins.features?.local ? ' Enquanto isso, os postos vêm da base do VIAZ.' : ''}</span>
        <div className="bar"><i style={{ width: `${Math.round((ins.progress || 0) * 100)}%` }} /></div>
      </div>
    );
  }
  if (ins.status === 'error') {
    return <div className="note error">{ins.error}{ins.refilling ? ' Vou tentar de novo sozinho.' : ''} <button className="link" onClick={onRetry}>{ins.refilling ? 'Tentar agora' : 'Tentar de novo'}</button></div>;
  }
  if (ins.features?.local) {
    return (
      <div className="note warn">
        O servidor do mapa não respondeu. Os postos, restaurantes e hotéis do caminho vieram da base do VIAZ (sem lombadas e trechos de terra).
        {' '}Os radares e pedágios da lista oficial (ANTT) já estão no mapa.
        {' '}{ins.refilling ? 'Tentando o mapa de novo sozinho… ' : ''}<button className="link" onClick={onRetry}>{ins.refilling ? 'Tentar agora' : 'Recarregar'}</button>
      </div>
    );
  }
  if (ins.features?.partial) {
    const km = ins.features.missingKm;
    return (
      <div className="note warn">
        Postos e alertas do mapa de {km ? `~${km} km` : 'alguns trechos'} do caminho ainda não carregaram (servidor do mapa ocupado).
        {ins.features.localExtra ? ' Nesses trechos, os postos vieram da base do VIAZ.' : ''}
        {' '}{ins.refilling ? 'Tentando de novo sozinho… ' : ''}Os radares e pedágios da lista oficial (ANTT) já estão no mapa.
        {' '}<button className="link" onClick={onRetry}>{ins.refilling ? 'Tentar agora' : 'Recarregar'}</button>
      </div>
    );
  }
  return null;
}

export function AnpWeek({ anp }) {
  if (!anp?.semana) return null;
  return <span>ANP, pesquisa de {fmtDate(anp.semana.inicio + 'T12:00')} a {fmtDate(anp.semana.fim + 'T12:00')}</span>;
}
