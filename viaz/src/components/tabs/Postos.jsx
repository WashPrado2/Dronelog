import { useMemo, useState } from 'react';
import { FUEL_TYPES, fuelsFor } from '../../services/fuel.js';
import { PRICE_SOURCE_LABEL, isExactPrice } from '../../services/anp.js';
import { fmtDist, fmtPrice, titleCase } from '../../lib/format.js';
import { FeaturesStatus, AnpWeek } from './common.jsx';

export default function Postos({ ctx }) {
  const { vehicle, ins, anp } = ctx;
  const [fuel, setFuel] = useState(vehicle.fuel);
  const [sort, setSort] = useState('preco');
  const [onlyExact, setOnlyExact] = useState(false);
  const [limit, setLimit] = useState(30);
  const [far, setFar] = useState(false);
  const stations = ins.stations || ins.features?.stations || [];

  const list = useMemo(() => {
    // padrão: só postos na beira da estrada (até 1,5 km de desvio)
    let l = stations.filter((s) => s.offset < (far ? 3000 : 1500));
    if (onlyExact) l = l.filter((s) => isExactPrice(s.priceSource?.[fuel]));
    if (sort === 'preco') {
      // preço exato (ANP no posto ou informado por usuários) primeiro; estimado (média da cidade) depois
      const rank = (s) => (s.prices?.[fuel] ? (isExactPrice(s.priceSource?.[fuel]) ? 0 : 1) : 2);
      l = [...l].sort((a, b) => rank(a) - rank(b) || (a.prices?.[fuel] || 99) - (b.prices?.[fuel] || 99) || a.along - b.along);
    } else l = [...l].sort((a, b) => a.along - b.along);
    return l;
  }, [stations, fuel, sort, onlyExact, far]);

  const anpCities = (ins.anpCities || []).filter((c) => c.p?.[fuel]);
  const cheapestCity = anpCities.reduce((a, c) => (!a || c.p[fuel].min < a.p[fuel].min ? c : a), null);

  return (
    <div className="tab-body">
      <div className="row between wrap gap">
        <div className="seg">
          {[...new Set([...fuelsFor(vehicle), 'D10', 'G'])].slice(0, 4).map((f) => (
            <button key={f} className={fuel === f ? 'on' : ''} onClick={() => setFuel(f)}>{FUEL_TYPES[f].short}</button>
          ))}
        </div>
        <div className="seg">
          <button className={sort === 'preco' ? 'on' : ''} onClick={() => setSort('preco')}>Mais barato</button>
          <button className={sort === 'caminho' ? 'on' : ''} onClick={() => setSort('caminho')}>Ordem no caminho</button>
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={onlyExact} onChange={(e) => setOnlyExact(e.target.checked)} /> Só postos com preço exato (ANP ou usuários)</label>
      <label className="check"><input type="checkbox" checked={far} onChange={(e) => setFar(e.target.checked)} /> Incluir postos até 3 km fora da estrada</label>
      <FeaturesStatus ins={ins} onRetry={ctx.onRetry} />

      {cheapestCity ? (
        <div className="note ok">
          💡 Mais barato no caminho segundo a ANP: <b>{titleCase(cheapestCity.nome)}-{cheapestCity.uf}</b> (km {Math.round(cheapestCity.along / 1000)}) —
          {cheapestCity.m?.[fuel] ? <> {titleCase(cheapestCity.m[fuel].f)} a <b>{fmtPrice(cheapestCity.m[fuel].p)}</b>{cheapestCity.m[fuel].e ? `, ${titleCase(cheapestCity.m[fuel].e)}` : ''}</> : <> a partir de <b>{fmtPrice(cheapestCity.p[fuel].min)}</b></>}
        </div>
      ) : null}

      <ul className="station-list">
        {list.slice(0, limit).map((s) => {
          const price = s.prices?.[fuel];
          const src = s.priceSource?.[fuel];
          const exact = isExactPrice(src);
          return (
            <li key={s.id} onClick={() => ctx.onPoi(s.id, 'station')}>
              <div className="st-main">
                <b>{s.name}</b>
                <small>{[s.brand && s.brand !== s.name ? s.brand : '', s.cityName && `${s.cityName}-${s.uf}`].filter(Boolean).join(' · ')}</small>
                <small>km {Math.round(s.along / 1000)} · {s.side === 'direita' ? 'à direita' : 'à esquerda'}{s.offset > 150 ? ` · desvio ${fmtDist(s.offset)}` : ''}{s.open24 ? ' · 24h' : ''}</small>
              </div>
              <div className={'st-price' + (exact ? '' : ' est')}>
                <b>{price ? (exact ? '' : '~') + fmtPrice(price) : '—'}</b>
                <small>{PRICE_SOURCE_LABEL[src] || 'sem preço'}</small>
              </div>
            </li>
          );
        })}
      </ul>
      {list.length > limit ? <button className="btn ghost full" onClick={() => setLimit((l) => l + 40)}>Mostrar mais ({list.length - limit})</button> : null}
      {!list.length && ins.status === 'ok' ? <p className="muted">Nenhum posto encontrado no mapa ao longo desta rota.</p> : null}

      {anpCities.length ? (
        <>
          <h4>Cidades do caminho com pesquisa de preços da ANP</h4>
          <ul className="city-prices">
            {anpCities.map((c) => (
              <li key={c.ibge} onClick={() => ctx.onFocus(c.coord, 12)}>
                <div><b>{titleCase(c.nome)}-{c.uf}</b><small>km {Math.round(c.along / 1000)}{c.dist > 3000 ? ` · ${Math.round(c.dist / 1000)} km fora da rota` : ''}</small>
                  {c.m?.[fuel] ? <small>Mais barato: {titleCase(c.m[fuel].f)}{c.m[fuel].e ? ` — ${titleCase(c.m[fuel].e)}` : ''}</small> : null}</div>
                <div className="cp-prices"><b>{fmtPrice(c.p[fuel].min)}</b><small>média {fmtPrice(c.p[fuel].med)}</small></div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="source">Postos: OpenStreetMap. Preços: {anp ? <AnpWeek anp={anp} /> : 'base da ANP não carregada'}; “~” = estimativa pela média da cidade/estado. Toque num posto para informar o preço que você viu.</p>
    </div>
  );
}
