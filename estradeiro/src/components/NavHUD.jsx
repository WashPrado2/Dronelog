import { UiIcon } from './UiIcons.jsx';
import { ManeuverIcon } from './Icons.jsx';
import { fmtDist, fmtDuration, fmtClock, fmtPrice } from '../lib/format.js';
import { REPORT_TYPES } from '../services/reports.js';

const ALERT_ICON = { camera: '📷', bump: '⛰️', toll: '💰', hazard: '⚠️', road: '🪨' };

/** Tela de navegação: manobra, velocidade, limite, alertas e chegada. */
export default function NavHUD({ nav, destTitle, onEnd, onReport, onToggleVoice, voice, follow, onRecenter, onOverview, sim, onSimSpeed, rerouting, nextStation, fuelLabel, northUp, onToggleNorth }) {
  if (!nav) {
    return (
      <div className="nav-top"><div className="maneuver"><div className="man-text"><b>Aguardando sinal do GPS…</b><small>Vá para um lugar aberto, longe de prédios.</small></div></div></div>
    );
  }
  const { next, distToManeuver, after, speedKmh, limit, overLimit, active, remaining, remainingTime, eta, arrived, offRoute } = nav;
  const showAfter = after && next && after.startDist - next.startDist < 400;
  const alertIcon = active ? (active.kind === 'report' ? REPORT_TYPES[active.type]?.icon || '⚠️' : ALERT_ICON[active.kind]) : '';
  return (
    <>
      <div className="nav-top">
        {arrived ? (
          <div className="maneuver arrived"><ManeuverIcon icon="arrive" size={44} /><div className="man-text"><b>Você chegou!</b><small>{destTitle}</small></div></div>
        ) : rerouting || offRoute ? (
          <div className="maneuver warn"><div className="spinner" /><div className="man-text"><b>Recalculando rota…</b><small>Você saiu do caminho planejado.</small></div></div>
        ) : (
          <div className="maneuver">
            <ManeuverIcon icon={next?.icon || 'arrive'} size={48} exit={next?.exit} />
            <div className="man-text">
              <b className="man-dist">{fmtDist(distToManeuver)}</b>
              <span>{next?.text || 'Siga até o destino'}</span>
            </div>
          </div>
        )}
        {showAfter && !arrived ? <div className="then"><span>Depois</span><ManeuverIcon icon={after.icon} size={20} /> <span>{after.text}</span></div> : null}
        {active && !arrived ? (
          <div className={'nav-alert ' + (active.kind === 'camera' ? 'cam' : '')}>
            <span className="na-icon">{alertIcon}</span>
            <b>{active.label}</b>
            <span className="na-dist">{fmtDist(Math.max(0, active.dist))}</span>
          </div>
        ) : null}
      </div>

      <div className="nav-side">
        <div className={'speedo' + (overLimit ? ' over' : '')}>
          <b>{speedKmh != null ? Math.round(speedKmh) : '--'}</b><small>km/h</small>
        </div>
        {limit ? <div className={'limit-sign' + (overLimit ? ' over' : '')}>{limit}</div> : null}
      </div>

      <div className="nav-fabs">
        <button className="fab" onClick={onToggleVoice} title="Voz"><UiIcon name={voice ? 'volume' : 'mute'} /></button>
        <button className="fab" onClick={onToggleNorth} title="Orientação">{northUp ? <b>N</b> : <UiIcon name="compass" />}</button>
        <button className="fab" onClick={onOverview} title="Ver rota inteira"><UiIcon name="route" /></button>
        <button className="fab report" onClick={onReport} title="Informar alerta"><UiIcon name="alert" /></button>
      </div>
      {!follow ? <button className="recenter" onClick={onRecenter}>◎ Recentralizar</button> : null}

      <div className="nav-bottom">
        {nextStation ? (
          <div className="next-station">⛽ {nextStation.name} · <b>{nextStation.price ? fmtPrice(nextStation.price) : ''}</b> {fuelLabel} · em {fmtDist(nextStation.dist)}</div>
        ) : null}
        <div className="nb-row">
          <button className="nb-end" onClick={onEnd} aria-label="Encerrar navegação"><UiIcon name="close" size={24} stroke={2.6} /></button>
          <div className="nb-info">
            <b className="nb-eta">{fmtClock(eta)}</b>
            <span>{fmtDuration(remainingTime)} · {fmtDist(remaining)}</span>
          </div>
          {sim ? (
            <div className="sim-ctl">
              <small>SIMULAÇÃO</small>
              <div className="seg tiny">{[1, 4, 15, 60].map((m) => <button key={m} className={sim.multiplier === m ? 'on' : ''} onClick={() => onSimSpeed(m)}>{m}×</button>)}</div>
            </div>
          ) : <div className="nb-progress"><i style={{ width: `${Math.round((nav.progress || 0) * 100)}%` }} /></div>}
        </div>
      </div>
    </>
  );
}
