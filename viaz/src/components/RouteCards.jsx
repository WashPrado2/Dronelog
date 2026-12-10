import { fmtBRL, fmtDist, fmtDuration, fmtDayClock } from '../lib/format.js';
import { RadarIcon } from './RadarIcon.jsx';

const RISK = { alto: 'risco alto', medio: 'risco médio', baixo: 'risco baixo' };

/** As até 3 rotas lado a lado para comparar (cartões compactos). */
export default function RouteCards({ routes, selectedId, onSelect, summaries }) {
  return (
    <div className="route-cards">
      {routes.map((r) => {
        const s = summaries[r.id] || {};
        const sel = r.id === selectedId;
        const dur = s.duration ?? r.duration;
        const meta = [
          s.cost != null ? `⛽ ${fmtBRL(s.cost).replace(/,\d\d$/, '')}` : null,
          r.hasToll || s.tolls > 0 ? `💰 ${s.tolls > 0 ? s.tolls : ''}`.trim() : s.tolls === 0 ? 'sem pedágio' : null,
          s.cameras ? <><RadarIcon size={14} /> {s.cameras}</> : null,
          s.ferries ? `⛴️ ${s.ferries > 1 ? s.ferries + ' balsas' : 'balsa'}` : null,
          s.dirtKm >= 1 ? `🟫 ${Math.round(s.dirtKm)} km de terra` : null,
          s.risk && s.risk !== 'baixo' ? `🛡️ ${RISK[s.risk]}` : null,
        ].filter(Boolean);
        return (
          <button key={r.id} className={'route-card' + (sel ? ' sel' : '')} onClick={() => onSelect(r.id)} aria-pressed={sel}>
            <div className="rc-top">
              <span className="rc-dot" />
              <span className="rc-label">{r.label}</span>
              {r.tags?.slice(1, 2).map((t) => <span key={t} className="chip mini">{t}</span>)}
            </div>
            <div className="rc-main"><b className="rc-time">{fmtDuration(dur)}</b><span className="rc-dist">{fmtDist(r.distance)}</span></div>
            <div className="rc-sub">chega {fmtDayClock(s.arrival ?? Date.now() + dur * 1000)}{s.arrival ? ' com paradas' : ''}</div>
            {r.trafficDelay > 60 ? <div className="rc-traffic">+{fmtDuration(r.trafficDelay)} de trânsito</div> : null}
            {meta.length ? <div className="rc-meta">{meta.map((m, i) => <span key={i}>{m}</span>)}</div> : null}
          </button>
        );
      })}
    </div>
  );
}
