import { fmtBRL, fmtDist, fmtDuration, fmtDayClock } from '../lib/format.js';

/** As até 3 rotas lado a lado para comparar. */
export default function RouteCards({ routes, selectedId, onSelect, summaries }) {
  return (
    <div className="route-cards">
      {routes.map((r) => {
        const s = summaries[r.id] || {};
        const sel = r.id === selectedId;
        return (
          <button key={r.id} className={'route-card' + (sel ? ' sel' : '')} style={{ '--c': r.color }} onClick={() => onSelect(r.id)}>
            <div className="rc-top">
              <span className="rc-dot" />
              <span className="rc-label">{r.label}</span>
              {r.tags?.slice(1).map((t) => <span key={t} className="chip mini">{t}</span>)}
            </div>
            <div className="rc-time">{fmtDuration(s.duration ?? r.duration)}</div>
            <div className="rc-sub">{fmtDist(r.distance)} · chega {fmtDayClock(s.arrival ?? Date.now() + (s.duration ?? r.duration) * 1000)}{s.arrival ? <small> c/ paradas</small> : null}</div>
            {r.trafficDelay > 60 ? <div className="rc-traffic">+{fmtDuration(r.trafficDelay)} de trânsito</div> : null}
            <div className="rc-fuel">⛽ {s.cost != null ? fmtBRL(s.cost) : '—'} <small>({s.liters != null ? Math.round(s.liters) + ' L' : '—'})</small></div>
            <div className="rc-meta">
              {r.hasToll || s.tolls > 0
                ? <span title="Tem pedágio">💰 {s.tolls > 1 ? `${s.tolls} pedágios` : 'pedágio'}</span>
                : s.tolls === 0 ? <span>sem pedágio</span> : null}
              {s.cameras != null ? <span>📷 {s.cameras}</span> : null}
              {s.badKm ? <span>🪨 {Math.round(s.badKm)} km ruins</span> : null}
              {s.risk ? <span className={'risk-mini ' + s.risk} title="Risco de acidentes (PRF)">🛡️ {s.risk === 'alto' ? 'risco alto' : s.risk === 'medio' ? 'risco médio' : 'risco baixo'}</span> : null}
            </div>
            {r.summary ? <div className="rc-via">via {r.summary}</div> : null}
          </button>
        );
      })}
    </div>
  );
}
