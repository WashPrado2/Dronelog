import { useEffect, useMemo, useState } from 'react';
import DepartureChart from '../DepartureChart.jsx';
import { analyzeDepartures, analyzeDeparturesTomTom } from '../../services/traffic.js';
import { getConfig } from '../../config.js';
import { fmtDuration, fmtClock, fmtDayClock, weekdayName } from '../../lib/format.js';

function dayStart(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  if (offset > 0) d.setHours(0, 0, 0, 0);
  return d;
}

export default function Horarios({ ctx }) {
  const { route, ins, durationFactor } = ctx;
  const [day, setDay] = useState(0);
  const [picked, setPicked] = useState(null);
  const [tt, setTt] = useState(null); // resultado TomTom
  const [ttLoading, setTtLoading] = useState(false);
  const hasKey = !!getConfig().tomtomKey;
  const start = useMemo(() => dayStart(day), [day]);

  const model = useMemo(() => analyzeDepartures(route, ins.cities || [], { start, hours: 24, factor: durationFactor }), [route, ins.cities, start, durationFactor]);
  useEffect(() => { setTt(null); setPicked(null); }, [route, day]);
  const data = tt || model;
  const best = data.best;
  const sel = picked ? data.options.find((o) => o.depart.getTime() === picked.getTime()) : best;

  const loadTomTom = async () => {
    setTtLoading(true);
    try {
      const r = await analyzeDeparturesTomTom(route.coords[0], route.coords[route.coords.length - 1], { start });
      if (r.options.length) setTt(r);
    } catch { /* mantém o modelo */ }
    setTtLoading(false);
  };

  const days = [0, 1, 2, 3, 4, 5, 6].map((o) => ({ o, label: o === 0 ? 'Hoje' : o === 1 ? 'Amanhã' : weekdayName(dayStart(o)).slice(0, 3) }));

  return (
    <div className="tab-body">
      <div className="chips scroll">
        {days.map((d) => <button key={d.o} className={'chip' + (day === d.o ? ' on' : '')} onClick={() => setDay(d.o)}>{d.label}</button>)}
      </div>
      {best ? (
        <div className="best-time">
          <div>
            <small>Melhor horário para sair</small>
            <b>{fmtDayClock(best.depart)}</b>
            <span>chega {fmtDayClock(best.arrive)} · {fmtDuration(best.duration)}</span>
          </div>
          <button className="btn small" onClick={() => ctx.setDepartAt(best.depart)}>Planejar saída</button>
        </div>
      ) : <p className="muted">Sem horários para este dia.</p>}
      <DepartureChart options={data.options} best={best} selected={sel?.depart} onPick={(o) => setPicked(o.depart)} />
      {sel ? (
        <div className="card">
          <b>Saindo {fmtDayClock(sel.depart)}</b> → chega {fmtDayClock(sel.arrive)} · <b>{fmtDuration(sel.duration)}</b>
          {sel.extra > 120 ? <div className="muted">≈ {fmtDuration(sel.extra)} a mais por trânsito{sel.hotspots?.length ? ` (${sel.hotspots.map((h) => h.city).join(', ')})` : ''}</div> : <div className="muted">Trânsito leve no caminho.</div>}
          {sel.nightSec > 1800 ? <div className="muted">🌙 {fmtDuration(sel.nightSec)} dirigindo em rodovia à noite</div> : null}
        </div>
      ) : null}
      {data.notes.map((n, i) => <div key={i} className="note">{n}</div>)}
      {ctx.departAt ? <div className="note ok">Saída planejada: {fmtDayClock(ctx.departAt)} (chegada {fmtClock(new Date(ctx.departAt.getTime() + ctx.duration * 1000))}). <button className="link" onClick={() => ctx.setDepartAt(null)}>Limpar</button></div> : null}
      <p className="source">
        {data.source === 'tomtom'
          ? 'Fonte: TomTom (trânsito histórico e em tempo real).'
          : 'Estimativa com base em padrões típicos de trânsito (horários de pico nas cidades grandes do caminho, feriados e direção noturna). Não usa trânsito ao vivo.'}
      </p>
      {hasKey && data.source !== 'tomtom' ? <button className="btn ghost full" disabled={ttLoading} onClick={loadTomTom}>{ttLoading ? 'Consultando TomTom…' : 'Usar trânsito real (TomTom)'}</button> : null}
      {!hasKey ? <p className="source">Para trânsito em tempo real, cole uma chave gratuita da TomTom em Ajustes.</p> : null}
    </div>
  );
}
