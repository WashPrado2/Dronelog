import { fmtDuration } from '../lib/format.js';

/** Barras: duração da viagem para cada horário de saída. */
export default function DepartureChart({ options, best, selected, onPick }) {
  if (!options?.length) return null;
  const max = Math.max(...options.map((o) => o.duration));
  const min = Math.min(...options.map((o) => o.duration));
  const span = Math.max(60, max - min);
  return (
    <div className="dep-chart" role="list">
      {options.map((o) => {
        const h = 28 + ((o.duration - min) / span) * 72;
        const isBest = best && o.depart.getTime() === best.depart.getTime();
        const isSel = selected && o.depart.getTime() === selected.getTime();
        const delayRatio = (o.duration - min) / span;
        const color = isBest ? '#0b9e6f' : delayRatio < 0.34 ? '#86c5a8' : delayRatio < 0.67 ? '#f0b44c' : '#e46a5e';
        return (
          <button key={o.depart.getTime()} role="listitem" className={'dep-bar' + (isSel ? ' sel' : '')} onClick={() => onPick?.(o)} title={`Saindo ${o.depart.getHours()}h: ${fmtDuration(o.duration)}`}>
            <span className="dep-fill" style={{ height: `${h}%`, background: color }} />
            <span className="dep-h">{String(o.depart.getHours()).padStart(2, '0')}</span>
          </button>
        );
      })}
    </div>
  );
}
