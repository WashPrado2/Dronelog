import { ManeuverIcon } from '../Icons.jsx';
import { fmtDist } from '../../lib/format.js';

export default function Trajeto({ ctx }) {
  const steps = ctx.route.steps;
  return (
    <div className="tab-body">
      <ul className="steps">
        {steps.map((s, i) => (
          <li key={i} onClick={() => s.location && ctx.onFocus(s.location, 16)}>
            <span className="step-icon"><ManeuverIcon icon={s.icon} size={26} exit={s.exit} /></span>
            <span className="step-text">{s.text}<small>km {Math.round((s.startDist || 0) / 1000)}{s.distance > 0 ? ` · depois siga ${fmtDist(s.distance)}` : ''}</small></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
