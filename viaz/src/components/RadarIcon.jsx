// Ícone de radar: placa de velocidade (círculo branco com borda vermelha), igual à da estrada.
// Com o limite conhecido mostra o número; sem ele, um velocímetro. Radar móvel ganha um tripé.

import { REPORT_TYPES } from '../services/reports.js';

const RED = '#d0101b';

export function RadarIcon({ size = 20, limit, mobile = false, title }) {
  const v = parseInt(limit, 10);
  const n = v > 0 && v < 200 ? String(v) : '';
  return (
    <svg className="radar-ico" width={size} height={size} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-hidden={title ? undefined : 'true'} aria-label={title}>
      <circle cx="12" cy="12" r="11.4" fill="#fff" stroke="rgba(0,0,0,.28)" strokeWidth="0.6" />
      <circle cx="12" cy="12" r="9.3" fill="none" stroke={RED} strokeWidth="3.4" />
      {n ? (
        <text x="12" y="12.6" textAnchor="middle" dominantBaseline="middle" fill="#111" fontWeight="800"
          fontSize={n.length > 2 ? 7.6 : 9.6} fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" letterSpacing="-0.3">{n}</text>
      ) : (
        <g fill="none" stroke="#111" strokeWidth="1.7" strokeLinecap="round">
          <path d="M7.3 14.7A5 5 0 1 1 16.7 14.7" />
          <path d="M12 13L14.7 9.8" />
          <circle cx="12" cy="13" r="0.9" fill="#111" />
        </g>
      )}
      {mobile ? (
        <g>
          <circle cx="19.3" cy="19.3" r="4.4" fill="#111827" stroke="#fff" strokeWidth="1.1" />
          <path d="M19.3 16.9L17.4 21.3M19.3 16.9L21.2 21.3M19.3 16.9V21.5" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
        </g>
      ) : null}
    </svg>
  );
}

/** Ícone de um tipo de alerta da comunidade: radares usam a placa; os demais, o emoji. */
export function ReportIcon({ type, size = 18 }) {
  const def = REPORT_TYPES[type];
  if (!def) return '⚠️';
  return def.camera ? <RadarIcon size={size} mobile={type === 'radar_movel'} /> : def.icon;
}
