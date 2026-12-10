import { useState } from 'react';
import { fmtDayClock, fmtDist, fmtNum } from '../../lib/format.js';
import { EMERGENCY } from '../../services/share.js';

const LEVEL = {
  alto: ['Risco alto', 'bad', 'Bem acima da média das rodovias federais.'],
  medio: ['Risco médio', 'mid', 'Perto da média das rodovias federais.'],
  baixo: ['Risco baixo', 'good', 'Abaixo da média das rodovias federais.'],
};

const mmYYYY = (iso) => { if (!iso) return ''; const [y, m] = iso.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m - 1]}/${y}`; };

export default function Seguranca({ ctx }) {
  const { safety, weather, onFocus, onShare, onSos, hospitals = [], cities = [] } = ctx;
  const [all, setAll] = useState(false);
  const cityNear = (along) => {
    let best = null;
    for (const c of cities) { const d = Math.abs(c.along - along); if (d < 25000 && (!best || d < best.d)) best = { d, c }; }
    return best ? `${best.c.nome}-${best.c.uf}` : `km ${Math.round(along / 1000)}`;
  };
  const hs = safety?.hotspots || [];
  const lv = safety?.level ? LEVEL[safety.level] : null;
  return (
    <div className="tab-body">
      {!safety ? <p className="muted">Carregando dados de acidentes da PRF…</p> : (
        <div className="cp-card risk">
          <div className="row between">
            <h4>🛡️ Segurança da rota</h4>
            {lv ? <span className={'risk-chip ' + lv[1]}>{lv[0]}</span> : null}
          </div>
          {safety.kmFederal ? (
            <p>Nos trechos de rodovia federal desta rota, a PRF registrou <b>{fmtNum(safety.n)} acidentes</b> e <b>{fmtNum(safety.mortos)} mortes</b> de {mmYYYY(safety.periodo?.inicio)} a {mmYYYY(safety.periodo?.fim)}.{lv ? ` ${lv[2]}` : ''}</p>
          ) : <p className="muted">Esta rota quase não usa rodovias federais — não há dados da PRF para ela (estradas estaduais e municipais não entram).</p>}
        </div>
      )}

      {hs.length ? (
        <div className="alert-sec">
          <h4>⚠️ Trechos perigosos no caminho <small>({hs.length})</small></h4>
          <ul className="danger-list">
            {(all ? hs : hs.slice(0, 8)).map((h) => (
              <li key={h.id} onClick={() => onFocus(h.coord, 13)}>
                <span className="al-km">km {Math.round(h.along / 1000)}</span>
                <div>
                  <b>{h.icon} {h.label}</b> <small>· perto de {cityNear(h.along)}</small>
                  <small>{h.n} acidentes, {h.mortos} {h.mortos === 1 ? 'morte' : 'mortes'}{h.graves ? `, ${h.graves} feridos graves` : ''} · mais comum: {h.what}{h.noitePct >= 50 ? ` · ${h.noitePct}% à noite` : ''}{h.chuvaPct >= 25 ? ` · ${h.chuvaPct}% com chuva` : ''}</small>
                  {h.viaText ? <small className="tag-red">Causa frequente: {h.viaText}</small> : null}
                  <small className="tip">💡 {h.tip}</small>
                </div>
              </li>
            ))}
          </ul>
          {hs.length > 8 && !all ? <button className="link" onClick={() => setAll(true)}>Ver todos</button> : null}
          <p className="muted small">Durante a navegação o VIAZ avisa por voz antes de cada trecho.</p>
        </div>
      ) : safety ? <p className="muted">Nenhum trecho crítico da PRF nesta rota.</p> : null}

      <div className="alert-sec">
        <h4>🌦️ Clima no caminho <small>(na hora em que você passa)</small></h4>
        {weather?.status === 'loading' ? <p className="muted">Consultando a previsão…</p> : null}
        {weather?.status === 'error' ? <p className="muted">Previsão indisponível agora (sem internet?).</p> : null}
        {weather?.points?.length ? (
          <ul className="wx-list">
            {weather.points.map((p) => (
              <li key={p.along} className={'sev' + p.severity} onClick={() => onFocus(p.coord, 10)}>
                <time>{fmtDayClock(p.time)}</time>
                <span className="wx-ico">{p.icon}</span>
                <div><b>{cityNear(p.along)}</b><small>{p.text} · {Math.round(p.temp)}°C{p.pop ? ` · chuva ${p.pop}%` : ''}{p.gust >= 40 ? ` · rajadas ${Math.round(p.gust)} km/h` : ''}{p.visibility != null && p.visibility < 2000 ? ` · visibilidade ${fmtDist(p.visibility)}` : ''}</small></div>
              </li>
            ))}
          </ul>
        ) : weather?.status === 'ok' ? <p className="muted">A saída está além do prazo da previsão (16 dias).</p> : null}
      </div>

      <div className="alert-sec">
        <h4>🆘 Emergência</h4>
        <div className="sos-grid">
          {EMERGENCY.map((e) => <a key={e.n} className="sos-btn" href={`tel:${e.n}`}><b>{e.n}</b><span>{e.label}</span></a>)}
        </div>
        <div className="row gap wrap">
          <button className="btn" onClick={onShare}>📍 Compartilhar viagem</button>
          <button className="btn danger" onClick={onSos}>🆘 Pedir ajuda (enviar localização)</button>
        </div>
        {hospitals.length ? <p className="muted small">🏥 {hospitals.length} hospitais perto do caminho (aparecem no SOS durante a viagem).</p> : null}
      </div>
      <p className="source">Acidentes: PRF — dados abertos (rodovias federais), severidade pelo padrão UPS do DNIT. Clima: Open-Meteo.</p>
    </div>
  );
}
