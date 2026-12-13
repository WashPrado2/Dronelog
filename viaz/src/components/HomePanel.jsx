import { useMemo } from 'react';
import { nearestCity } from '../services/municipios.js';
import { referencePrice } from '../services/anp.js';
import { ethanolVerdict } from '../services/fuel.js';
import { fmtPriceShort, fmtClock } from '../lib/format.js';
import { AnpWeek } from './tabs/common.jsx';
import { UiIcon } from './UiIcons.jsx';
import { SavedChips } from './SavedPlaces.jsx';
import { findSaved } from '../lib/savedPlaces.js';

const SHOW = [['G', 'Gasolina'], ['E', 'Etanol'], ['D10', 'Diesel S10']];

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

/** Painel da tela inicial: preço do combustível na cidade onde você está e destinos recentes. */
export default function HomePanel({ db, anp, coord, fuel, recents, onPick, collapsed, onToggle, weather, onSos, onFeedback, saved, onSavedDefine, onSavedManage }) {
  const city = useMemo(() => (db && coord ? nearestCity(db, coord, 60) : null), [db, coord?.[0]?.toFixed(2), coord?.[1]?.toFixed(2)]);
  const prices = useMemo(() => {
    if (!anp) return null;
    const out = {};
    for (const [k] of SHOW) out[k] = referencePrice(anp, k, city ? { ibge: city.ibge, uf: city.uf } : {});
    return out;
  }, [anp, city]);
  const verdict = prices?.E && prices?.G ? ethanolVerdict(prices.E.price, prices.G.price) : null;
  const where = prices?.G?.source === 'anp-cidade' ? `em ${city.nome}` : prices?.G?.source === 'anp-estado' ? `em ${city.uf}` : 'no Brasil';
  const main = prices?.[fuel] || prices?.G;
  const mainLabel = (SHOW.find(([k]) => k === fuel) || SHOW[0])[1];

  if (collapsed) {
    return (
      <button className="home home-min" onClick={onToggle}>
        <UiIcon name="fuel" size={18} />
        <span>{main ? <>{mainLabel} <b>R$ {fmtPriceShort(main.price)}</b> {where}</> : 'Preços de combustível'}</span>
        {weather ? <em className="home-wx-mini">{weather.icon} {Math.round(weather.temp)}°</em> : null}
        <UiIcon name="chevronUp" size={18} />
      </button>
    );
  }

  return (
    <section className="home">
      <div className="home-head">
        <div>
          <div className="home-hi">{greeting()}! Para onde vamos?</div>
          <div className="home-sub">{city ? `Você está em ${city.nome}-${city.uf}` : coord ? 'Procurando sua cidade…' : 'Ative a localização para ver os preços daqui'}</div>
        </div>
        {weather ? (
          <div className={'home-wx' + (weather.severity >= 2 ? ' bad' : weather.raining || weather.severity ? ' warn' : '')} title="Tempo agora (Open-Meteo)">
            <span>{weather.icon}</span><b>{Math.round(weather.temp)}°</b>
          </div>
        ) : null}
        <button className="home-x" onClick={onToggle} aria-label="Recolher"><UiIcon name="chevronDown" size={20} /></button>
      </div>
      {weather && (weather.raining || weather.severity || weather.soon) ? (
        <div className={'home-wx-line' + (weather.severity >= 2 ? ' bad' : '')}>
          {weather.raining || weather.severity
            ? <>{weather.icon} <b>{weather.text} agora.</b> Na estrada: menos velocidade, mais distância e faróis acesos.</>
            : <>🌦️ <b>Chuva prevista</b> por volta das {fmtClock(weather.soon.at)}.</>}
        </div>
      ) : null}

      {prices ? (
        <>
          <div className="fuel-tiles">
            {SHOW.map(([k, label]) => {
              const p = prices[k];
              return (
                <div key={k} className={'fuel-tile' + (k === fuel ? ' mine' : '')}>
                  <span>{label}</span>
                  <b><small>R$</small>{p ? fmtPriceShort(p.price) : '—'}</b>
                  <em>{p?.min && p.min < p.price ? `a partir de ${fmtPriceShort(p.min)}` : 'média'}</em>
                </div>
              );
            })}
          </div>
          <div className="home-line">
            {verdict ? <span className={'pill ' + (verdict.best === 'E' ? 'pill-go' : 'pill-sun')}>{verdict.best === 'E' ? '🌽 ' : '⛽ '}{verdict.text}</span> : null}
            <span className="home-src">Média {where} · <AnpWeek anp={anp} /></span>
          </div>
        </>
      ) : (
        <p className="home-sub">Preços da ANP indisponíveis agora.</p>
      )}

      {saved ? <SavedChips saved={saved} onGo={onPick} onDefine={onSavedDefine} onManage={onSavedManage} /> : null}

      {recents?.length ? (
        <div className="recents">
          {recents.filter((r) => !r.saved && !findSaved(saved, r.coord)).slice(0, 6).map((r) => (
            <button key={r.title + (r.subtitle || '')} className="recent" onClick={() => onPick(r)}>
              <UiIcon name="clock" size={15} />
              <span>{r.title}</span>
            </button>
          ))}
        </div>
      ) : null}

      {onFeedback ? (
        <button className="fb-cta" onClick={onFeedback}>
          <span>🧪</span><span><b>Versão de teste.</b> Contar um problema ou ideia</span><UiIcon name="chevronRight" size={16} />
        </button>
      ) : null}
    </section>
  );
}
