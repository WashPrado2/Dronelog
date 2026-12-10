import { useState } from 'react';
import VehicleEditor from '../VehicleEditor.jsx';
import { FUEL_TYPES, ethanolVerdict } from '../../services/fuel.js';
import { referencePrice, PRICE_SOURCE_LABEL } from '../../services/anp.js';
import { fmtBRL, fmtLiters, fmtPrice, fmtNum, titleCase } from '../../lib/format.js';
import { AnpWeek } from './common.jsx';

export default function Combustivel({ ctx }) {
  const { vehicle, setVehicle, trip, tripPrice, plan, anp, ins, route } = ctx;
  const [editing, setEditing] = useState(false);
  const fuel = vehicle.fuel;
  const oc = ins.originCity;
  const verdict = vehicle.flex && anp
    ? ethanolVerdict(referencePrice(anp, 'E', { ibge: oc?.ibge, uf: oc?.uf })?.price, referencePrice(anp, 'G', { ibge: oc?.ibge, uf: oc?.uf })?.price, vehicle.ethanolRatio)
    : null;
  const stopsNeeded = Math.max(0, Math.ceil((trip.liters - vehicle.level * vehicle.tank * 0.9) / (vehicle.tank * 0.8)));
  return (
    <div className="tab-body">
      <VehicleEditor vehicle={vehicle} onChange={setVehicle} />

      <div className="card price-card">
        <div className="row between">
          <div>
            <small>Preço do {FUEL_TYPES[fuel].short.toLowerCase()} usado na conta</small>
            <div className="price-big">{fmtPrice(tripPrice.price)}<small>/{FUEL_TYPES[fuel].unit}</small></div>
            <small className="muted">{tripPrice.label}</small>
          </div>
          <button className="btn ghost small" onClick={() => setEditing((e) => !e)}>{editing ? 'Fechar' : 'Usar meu preço'}</button>
        </div>
        {editing && (
          <div className="row gap">
            <input className="input" inputMode="decimal" placeholder="Ex.: 5,89" defaultValue={tripPrice.source === 'manual' ? String(tripPrice.price).replace('.', ',') : ''}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              onBlur={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0) ctx.setManualPrice(fuel, v); }} />
            {tripPrice.source === 'manual' ? <button className="btn small" onClick={() => { ctx.setManualPrice(fuel, null); setEditing(false); }}>Voltar ao preço da ANP</button> : null}
          </div>
        )}
      </div>

      <div className="stats">
        <div className="stat big"><b>{fmtBRL(trip.cost)}</b><span>custo estimado de combustível</span></div>
        <div className="stat"><b>{fmtLiters(trip.liters)}</b><span>litros na viagem</span></div>
        <div className="stat"><b>{fmtNum(trip.kmPerL, 1)} km/L</b><span>média ({Math.round(trip.highwayKm)} km estrada, {Math.round(trip.urbanKm)} km cidade)</span></div>
        <div className="stat"><b>R$ {fmtNum(trip.cost / (route.distance / 1000), 2)}</b><span>por km</span></div>
        <div className="stat"><b>{Math.round(trip.autonomyKm)} km</b><span>autonomia com tanque cheio</span></div>
        <div className="stat"><b>{stopsNeeded}</b><span>paradas mínimas</span></div>
      </div>
      {verdict ? <div className={'note ' + (verdict.best === fuel ? 'ok' : 'warn')}>🌽 {verdict.text} em {oc?.nome || 'sua região'}{verdict.best !== fuel ? ` — considere trocar para ${FUEL_TYPES[verdict.best].short.toLowerCase()}.` : '.'}</div> : null}

      <h4>⛽ Plano de abastecimento mais barato</h4>
      {!plan ? <p className="muted">Carregando postos do caminho…</p> : (
        <>
          {ins.status === 'error' ? <div className="note warn">Os postos do mapa não carregaram agora (servidor ocupado). Este plano usa só os postos da pesquisa da ANP nas cidades do caminho. O app tenta de novo sozinho em instantes.</div> : null}
          {plan.warning ? <div className="note warn">{plan.warning}</div> : null}
          {plan.stops.length === 0 && !plan.warning ? <div className="note ok">Com {Math.round(vehicle.level * 100)}% no tanque você chega sem abastecer.</div> : null}
          <ol className="plan">
            {plan.stops.map((s, i) => (
              <li key={i} onClick={() => s.station.coord && ctx.onFocus(s.station.coord, 15)}>
                <div className="plan-n">{i + 1}</div>
                <div className="plan-body">
                  <b>{s.station.label}</b>
                  <small>{s.station.sub}</small>
                  <small>km {Math.round(s.station.along / 1000)} · chega com ~{Math.round(s.fuelOnArrival)} L · {PRICE_SOURCE_LABEL[s.station.source] || ''}</small>
                </div>
                <div className="plan-price">
                  <b>{fmtPrice(s.station.price)}</b>
                  <small>{fmtLiters(s.liters)} = {fmtBRL(s.cost)}</small>
                </div>
              </li>
            ))}
          </ol>
          {plan.stops.length ? (
            <p className="muted">Total nas paradas: <b>{fmtBRL(plan.cost)}</b> por {fmtLiters(plan.liters)}
              {plan.savings > 1 ? <> · economia estimada de <b className="green">{fmtBRL(plan.savings)}</b> em relação ao preço médio dos postos do caminho</> : null}.</p>
          ) : null}
        </>
      )}
      <p className="source">
        Preços: {anp ? <AnpWeek anp={anp} /> : 'base da ANP ainda não baixada'} · preços exatos só para postos pesquisados pela ANP ou informados por usuários;
        os demais usam a média da cidade/estado (marcados com “~”). {ctx.anpMissing ? 'A pesquisa da ANP ainda não foi baixada (veja “Preços dos combustíveis” no README).' : ''}
      </p>
      {ins.anpCities?.length ? <p className="muted">{ins.anpCities.length} cidades do caminho têm pesquisa de preço da ANP: {ins.anpCities.slice(0, 6).map((c) => titleCase(c.nome)).join(', ')}{ins.anpCities.length > 6 ? '…' : ''}</p> : null}
    </div>
  );
}
