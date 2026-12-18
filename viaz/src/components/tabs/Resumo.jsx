import { fmtBRL, fmtDist, fmtDuration, fmtLiters, fmtDayClock } from '../../lib/format.js';
import { FeaturesStatus } from './common.jsx';
import { RadarIcon } from '../RadarIcon.jsx';

export default function Resumo({ ctx }) {
  const { route, ins, trip, duration, plan, vehicle } = ctx;
  const f = ins.features;
  const badKm = f ? f.roadSegs.filter((s) => s.kind !== 'obra').reduce((a, s) => a + s.length, 0) / 1000 : null;
  const cities = (ins.cities || []).filter((c, i, arr) => i === 0 || c.along - arr[i - 1].along > 3000);
  const reports = ins.reports || [];
  // radares e pedágios: lista oficial da ANTT + OpenStreetMap (a ANTT aparece mesmo se o OpenStreetMap falhar)
  const cams = ins.cameras || f?.cameras;
  const charged = (ins.tollPlazas || f?.tolls)?.filter((t) => t.charged !== false);
  return (
    <div className="tab-body">
      <div className="stats">
        <div className="stat big"><b>{fmtDuration(duration)}</b><span>chega {fmtDayClock(Date.now() + duration * 1000)}{duration > 5 * 3600 ? ' sem paradas' : ''}</span></div>
        <div className="stat"><b>{fmtDist(route.distance)}</b><span>distância</span></div>
        <div className="stat"><b>{fmtBRL(trip.cost)}</b><span>combustível · {fmtLiters(trip.liters)}</span></div>
        <div className="stat"><b>{plan?.stops?.length ?? '—'}</b><span>paradas p/ abastecer</span></div>
      </div>
      {route.trafficDelay > 60 ? <div className="note warn">🚦 Trânsito agora adiciona {fmtDuration(route.trafficDelay)} a esta rota (TomTom).</div> : null}
      {vehicle.maxSpeed ? <div className="note">Tempo calculado com velocidade máxima de {vehicle.maxSpeed} km/h para {vehicle.name.toLowerCase()}.</div> : null}
      {route.ferry ? <div className="note warn">⛴️ Esta rota inclui travessia de balsa.</div> : null}

      <FeaturesStatus ins={ins} onRetry={ctx.onRetry} />

      <div className="counts">
        <Count icon={<RadarIcon size={22} />} n={cams?.length} label="radares" onClick={() => ctx.setTab('alertas')} />
        <Count icon="💰" n={charged?.length} label="pedágios" extra={route.hasToll && charged && !charged.length ? '(sim)' : ''} onClick={() => ctx.setTab('alertas')} />
        <Count icon="⛰️" n={f?.local ? '—' : f?.bumps.length} label="lombadas" onClick={() => ctx.setTab('alertas')} />
        <Count icon="🪨" n={f?.local ? '—' : badKm != null ? Math.round(badKm) : undefined} label="km de terra/ruins" onClick={() => ctx.setTab('alertas')} />
        <Count icon="🕳️" n={reports.length} label="alertas da comunidade" onClick={() => ctx.setTab('alertas')} />
        <Count icon="⛽" n={f?.stations.length} label="postos no caminho" onClick={() => ctx.setTab('postos')} />
      </div>

      {route.summary ? <p className="muted">Principais vias: <b>{route.summary}</b></p> : null}
      {cities.length ? (
        <>
          <h4>Passa por</h4>
          <div className="chips wrap">
            {cities.slice(0, 40).map((c) => (
              <button key={c.ibge} className="chip" onClick={() => ctx.onFocus(c.coord, 12)}>
                {c.nome}-{c.uf} <small>km {Math.round(c.along / 1000)}</small>
              </button>
            ))}
            {cities.length > 40 ? <span className="chip ghost">+{cities.length - 40}</span> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

function Count({ icon, n, label, extra, onClick }) {
  return (
    <button className="count" onClick={onClick}>
      <span className="count-icon">{icon}</span>
      <b>{n == null ? '…' : n}</b> <span>{label} {extra}</span>
    </button>
  );
}
