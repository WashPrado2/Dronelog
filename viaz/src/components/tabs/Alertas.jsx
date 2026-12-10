import { useState } from 'react';
import { REPORT_TYPES } from '../../services/reports.js';
import { fmtAgo, fmtDist } from '../../lib/format.js';
import { FeaturesStatus } from './common.jsx';
import { cameraLabel } from '../../services/radars.js';
import { RadarIcon, ReportIcon } from '../RadarIcon.jsx';

function Section({ title, icon, items, render, empty, max = 8 }) {
  const [all, setAll] = useState(false);
  if (!items) return null;
  return (
    <div className="alert-sec">
      <h4>{icon} {title} <small>({items.length})</small></h4>
      {!items.length ? <p className="muted">{empty}</p> : (
        <ul className="alert-list">
          {(all ? items : items.slice(0, max)).map(render)}
        </ul>
      )}
      {items.length > max && !all ? <button className="link" onClick={() => setAll(true)}>Ver todos</button> : null}
    </div>
  );
}

export default function Alertas({ ctx }) {
  const { ins } = ctx;
  const f = ins.features;
  const km = (a) => `km ${Math.round(a / 1000)}`;
  const li = (it, text, sub) => (
    <li key={it.id} onClick={() => ctx.onFocus(it.coord, 16)}>
      <span className="al-km">{km(it.along)}</span><span className="al-text">{text}{sub ? <small>{sub}</small> : null}</span>
    </li>
  );
  return (
    <div className="tab-body">
      <FeaturesStatus ins={ins} onRetry={ctx.onRetry} />
      <Section title="Alertas da comunidade" icon="🕳️" items={ins.reports || []} empty="Nenhum buraco, blitz ou acidente informado neste caminho."
        render={(r) => li(r, <><ReportIcon type={r.type} size={16} /> {REPORT_TYPES[r.type]?.label || r.type}</>, `${fmtAgo(r.createdAt)}${r.note ? ' · ' + r.note : ''}${r.confirmations ? ` · ${r.confirmations} confirmações` : ''}`)} />
      <Section title="Radares no seu sentido" icon={<RadarIcon size={20} />} items={ins.cameras || f?.cameras} empty="Nenhum radar fixo conhecido neste caminho (lista da ANTT e OpenStreetMap)."
        render={(c) => li(c, <><RadarIcon size={18} limit={c.maxspeed} /> {cameraLabel(c).label}</>, [c.name, c.source === 'antt' ? 'lista oficial ANTT' : 'OpenStreetMap'].filter(Boolean).join(' · '))} />
      <Section title="Pedágios" icon="💰" items={ins.tollPlazas || f?.tolls} empty={ctx.route.hasToll ? 'A rota tem trechos pedagiados, mas as praças não estão marcadas no mapa.' : 'Sem pedágio.'}
        render={(t) => li(t, t.name, [t.charged === false ? 'não cobra no seu sentido' : '', t.br ? `${t.br} km ${String(t.km).replace('.', ',')}` : '', t.charge ? `Tarifa: ${t.charge}` : '', t.source === 'antt' ? 'lista oficial ANTT' : ''].filter(Boolean).join(' · '))} />
      {f ? (
        <>
          <Section title="Trechos de terra, ruins ou em obras" icon="🪨" items={f.roadSegs} empty="Nenhum trecho ruim marcado no mapa."
            render={(s) => li(s, s.label, `${fmtDist(s.length)}${s.name ? ' · ' + s.name : ''}`)} />
          <Section title="Lombadas e redutores" icon="⛰️" items={f.bumps} empty="Nenhuma lombada marcada." max={5}
            render={(b) => li(b, 'Lombada')} />
          <Section title="Placas de perigo" icon="⚠️" items={f.hazards} empty="Nenhuma." max={5}
            render={(h) => li(h, h.label)} />
        </>
      ) : null}
      <p className="source">Radares e pedágios das rodovias federais concedidas: lista oficial da ANTT. No resto das estradas, e para lombadas e trechos ruins: OpenStreetMap (colaborativo, pode estar incompleto). Buracos, blitz e acidentes: informados pelos usuários. Toque em ⚠️ no mapa para informar.</p>
    </div>
  );
}
