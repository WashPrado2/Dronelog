import { useCallback, useEffect, useRef, useState } from 'react';
import { UiIcon } from './UiIcons.jsx';
import { ManeuverIcon } from './Icons.jsx';
import { fmtDist, fmtDuration, fmtClock, fmtDayClock, fmtPrice } from '../lib/format.js';
import { REPORT_TYPES } from '../services/reports.js';
import { testVoice } from '../services/voice.js';
import { NavVoiceBanner } from './VoiceHelp.jsx';
import { RadarIcon, ReportIcon } from './RadarIcon.jsx';

const ALERT_ICON = { bump: '⛰️', toll: '💰', hazard: '⚠️', road: '🪨', danger: '⚠️', weather: '🌧️', plan: '📍', weighbridge: '⚖️', restriction: '⛔', nosignal: '📵', ferry: '⛴️' };

const VOICE_OPTS = [
  { m: 'tudo', icon: 'volume', label: 'Tudo', sub: 'Curvas e alertas' },
  { m: 'alertas', icon: 'volume-alert', label: 'Só alertas', sub: 'Radar, perigo, clima, paradas' },
  { m: 'mudo', icon: 'mute', label: 'Mudo', sub: 'Sem voz e sem bipe' },
];

/** "1,2 km" → número grande e unidade pequena. */
function Dist({ m }) {
  const [n, u] = fmtDist(m).split(' ');
  return <b className="man-dist">{n}<small>{u}</small></b>;
}

/** Tela de navegação: manobra, velocidade, limite, alertas e chegada. */
export default function NavHUD({ nav, destTitle, onEnd, onReport, voiceMode = 'tudo', onVoiceMode, follow, onRecenter, onOverview, sim, onSimSpeed, rerouting, nextStation, fuelLabel, northUp, onToggleNorth, etaStops, stopsLeft, nextPlan, jornada, online, detector, onSos, onShare, onToggleEta, etaMode, weather, liveOn }) {
  const [voiceMenu, setVoiceMenu] = useState(false);
  // os botões e o velocímetro ficam sempre acima do painel de baixo (que cresce com avisos)
  const ro = useRef(null);
  const bottomRef = useCallback((el) => {
    ro.current?.disconnect();
    if (!el || typeof ResizeObserver === 'undefined') return;
    const set = () => document.documentElement.style.setProperty('--nb-h', `${el.offsetHeight}px`);
    set();
    ro.current = new ResizeObserver(set);
    ro.current.observe(el);
  }, []);
  useEffect(() => () => { ro.current?.disconnect(); document.documentElement.style.removeProperty('--nb-h'); }, []);
  if (!nav) {
    return (
      <div className="nav-top"><div className="maneuver"><div className="man-ico"><span className="spinner" /></div><div className="man-text"><span className="man-road">Aguardando sinal do GPS…</span><small>Vá para um lugar aberto, longe de prédios.</small></div></div></div>
    );
  }
  const { next, distToManeuver, after, speedKmh, limit, limitInferred, overLimit, active, remaining, remainingTime, eta, arrived, offRoute } = nav;
  const showAfter = after && next && after.startDist - next.startDist < 400;
  const alertIcon = !active ? '' : active.kind === 'camera' ? <RadarIcon size={30} limit={active.limit} mobile={active.type === 'radar_movel'} />
    : active.kind === 'report' ? <ReportIcon type={active.type} size={28} /> : active.icon || ALERT_ICON[active.kind];
  const wx = weather && (weather.raining || weather.severity || weather.soon) ? weather : null;
  return (
    <>
      <div className="nav-top">
        {arrived ? (
          <div className="maneuver arrived"><div className="man-ico"><ManeuverIcon icon="arrive" size={40} /></div><div className="man-text"><span className="man-road">Você chegou!</span><small>{destTitle}</small></div></div>
        ) : rerouting || offRoute ? (
          <div className="maneuver warn"><div className="man-ico"><span className="spinner" /></div><div className="man-text"><span className="man-road">Recalculando rota…</span><small>Você saiu do caminho planejado.</small></div></div>
        ) : (
          <div className="maneuver">
            <div className="man-ico"><ManeuverIcon icon={next?.icon || 'arrive'} size={44} exit={next?.exit} /></div>
            <div className="man-text">
              <Dist m={distToManeuver} />
              <span className="man-road">{next?.text || 'Siga até o destino'}</span>
            </div>
          </div>
        )}
        {showAfter && !arrived ? <div className="then"><span>Depois</span><ManeuverIcon icon={after.icon} size={18} /> <span>{after.text}</span></div> : null}
        {active && !arrived ? (
          <div className={'nav-alert ' + (active.kind === 'camera' ? 'cam' : active.kind === 'danger' || active.kind === 'restriction' ? 'danger' : active.kind === 'weather' ? 'wx' : '')}>
            <span className="na-icon">{alertIcon}</span>
            <b>{active.label}</b>
            {active.noDist && active.dist < 300 ? null : <span className="na-dist">{fmtDist(Math.max(0, active.dist))}</span>}
          </div>
        ) : null}
        <NavVoiceBanner />
      </div>

      <div className="nav-side">
        <div className={'speedo' + (overLimit ? ' over' : '')}>
          <b>{speedKmh != null ? Math.round(speedKmh) : '--'}</b><small>km/h</small>
        </div>
        {limit ? <div className={'limit-sign' + (overLimit ? ' over' : '') + (limitInferred ? ' est' : '')} title={limitInferred ? 'Limite do Código de Trânsito (sem placa no mapa)' : 'Limite de velocidade'}>{limit}{limitInferred ? <small>estimado</small> : null}</div> : null}
      </div>

      <div className="nav-fabs">
        <button className="fab sos" onClick={onSos} title="Emergência (SOS)" aria-label="Emergência SOS">SOS</button>
        <div className="fab-wrap">
          <button className={'fab' + (voiceMode !== 'tudo' ? ' voice-' + voiceMode : '')} onClick={() => setVoiceMenu((v) => !v)} title="Voz" aria-label="Opções de voz" aria-expanded={voiceMenu}>
            <UiIcon name={VOICE_OPTS.find((o) => o.m === voiceMode)?.icon || 'volume'} />
          </button>
          {voiceMenu ? (
            <div className="voice-menu" role="menu">
              {VOICE_OPTS.map((o) => (
                <button key={o.m} role="menuitemradio" aria-checked={voiceMode === o.m} className={voiceMode === o.m ? 'on' : ''} onClick={() => { onVoiceMode?.(o.m); setVoiceMenu(false); }}>
                  <UiIcon name={o.icon} size={22} /><span><b>{o.label}</b><small>{o.sub}</small></span>
                </button>
              ))}
              <button className="vm-test" onClick={() => { if (voiceMode === 'mudo') onVoiceMode?.('tudo'); testVoice(); setVoiceMenu(false); }}>
                <span className="vm-ico">🔊</span><span><b>Testar a voz</b><small>Fala uma frase agora</small></span>
              </button>
            </div>
          ) : null}
        </div>
        <button className="fab" onClick={onToggleNorth} title="Orientação" aria-label="Orientação do mapa">{northUp ? <b>N</b> : <UiIcon name="compass" />}</button>
        <button className="fab" onClick={onOverview} title="Ver rota inteira" aria-label="Ver rota inteira"><UiIcon name="route" /></button>
        <button className="fab report" onClick={onReport} title="Informar alerta" aria-label="Informar alerta"><UiIcon name="alert" /></button>
      </div>
      {!follow ? <button className="recenter" onClick={onRecenter}><UiIcon name="nav" size={18} /> Recentralizar</button> : null}

      <div className="nav-bottom" ref={bottomRef}>
        <div className="nb-progress"><i style={{ width: `${Math.round((nav.progress || 0) * 100)}%` }} /></div>
        <div className="nav-chips">
          {wx ? <span className={'nchip wxc' + (wx.severity >= 2 ? ' bad' : wx.severity || wx.raining ? ' warn' : '')}>{wx.icon} {wx.temp != null ? `${Math.round(wx.temp)}° · ` : ''}{wx.raining || wx.severity ? wx.text : `chuva ~${fmtClock(wx.soon.at)}`}</span> : null}
          {online === false ? <span className="nchip off">📵 sem sinal · rota salva</span> : null}
          {jornada ? <span className={'nchip' + (jornada.left <= 0 ? ' bad' : jornada.left < 1800 ? ' warn' : '')}>⏱ {fmtDuration(jornada.cont)} dirigindo{jornada.law ? ` / ${fmtDuration(jornada.limit)}` : ''}</span> : null}
          {detector ? <span className={'nchip' + (detector.mounted ? ' ok' : '')}>🕳️ {detector.noSensor ? 'sem sensor' : detector.mounted ? `sensor ok${detector.detections ? ` · ${detector.detections}` : ''}` : 'prenda o celular'}</span> : null}
          {liveOn ? <span className="nchip live">● ao vivo</span> : null}
        </div>
        {nextPlan ? (
          <div className="next-station plan">📍 <b>{nextPlan.label}</b> · {nextPlan.place} · em {fmtDist(nextPlan.dist)}{nextPlan.time ? ` · ~${fmtClock(nextPlan.time)}` : ''}</div>
        ) : nextStation ? (
          <div className="next-station">⛽ {nextStation.name} · <b>{nextStation.price ? fmtPrice(nextStation.price) : ''}</b> {fuelLabel} · em {fmtDist(nextStation.dist)}</div>
        ) : null}
        {sim ? (
          <div className="sim-ctl">
            <small>SIMULAÇÃO · velocidade</small>
            <div className="seg tiny">{[1, 4, 15, 60].map((m) => <button key={m} className={sim.multiplier === m ? 'on' : ''} onClick={() => onSimSpeed(m)}>{m}×</button>)}</div>
          </div>
        ) : null}
        <div className="nb-row">
          <button className="nb-end" onClick={onEnd} aria-label="Encerrar navegação"><UiIcon name="close" size={24} stroke={2.6} /></button>
          <button className="nb-info" onClick={onToggleEta} title="Chegada com ou sem as paradas">
            <b className="nb-eta">{fmtDayClock(etaMode === 'stops' && etaStops ? etaStops : eta)}</b>
            <span>{fmtDuration(remainingTime)} · {fmtDist(remaining)}{stopsLeft ? ` · ${etaMode === 'stops' ? `com ${stopsLeft} ${stopsLeft > 1 ? 'paradas' : 'parada'}` : 'sem paradas'}` : ''}</span>
          </button>
          <button className={'nb-share' + (liveOn ? ' on' : '')} onClick={onShare} aria-label="Compartilhar viagem"><UiIcon name="share" size={22} /><small>Compartilhar</small></button>
        </div>
      </div>
    </>
  );
}
