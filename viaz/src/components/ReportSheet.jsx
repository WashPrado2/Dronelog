import { REPORT_TYPES } from '../services/reports.js';
import { RadarIcon } from './RadarIcon.jsx';

/** Grade de tipos de alerta para informar (estilo Waze). */
export default function ReportSheet({ onPick, onClose, shared, where }) {
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>O que você está vendo?</h3><button className="x" onClick={onClose}>✕</button></div>
        <p className="muted small">{where}. {shared ? 'Será compartilhado com outros motoristas.' : 'Fica salvo neste aparelho (configure o compartilhamento em Ajustes).'}</p>
        <div className="report-grid">
          {Object.entries(REPORT_TYPES).map(([k, t]) => (
            <button key={k} className="report-btn" style={{ '--c': t.color }} onClick={() => onPick(k)}>
              <span>{t.camera ? <RadarIcon size={30} mobile={k === 'radar_movel'} /> : t.icon}</span><small>{t.label}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
