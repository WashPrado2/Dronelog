import { MAP_STYLES } from '../mapStyles.js';
import { RadarIcon } from './RadarIcon.jsx';

const SHOW = [
  ['stations', '⛽ Postos e preços'], ['cameras', <><RadarIcon size={18} /> Radares</>], ['reports', '🕳️ Alertas da comunidade'],
  ['roads', '🪨 Trechos ruins / terra'], ['tolls', '💰 Pedágios'], ['bumps', '⛰️ Lombadas'], ['hazards', '⚠️ Placas de perigo'],
  ['danger', '🛡️ Trechos perigosos (PRF)'], ['plan', '📍 Paradas do copiloto'],
];

export default function LayerSheet({ settings, setSettings, onClose, hasTraffic }) {
  const set = (patch) => setSettings({ ...settings, ...patch });
  const show = settings.show || {};
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Tipo de mapa</h3><button className="x" onClick={onClose}>✕</button></div>
        <div className="style-grid">
          {['mapa', 'satelite', 'hibrido', 'relevo'].map((k) => [k, MAP_STYLES[k]]).map(([k, s]) => (
            <button key={k} className={'style-btn' + ((settings.mapStyle || 'mapa') === k ? ' on' : '')} onClick={() => set({ mapStyle: k })}><span>{s.emoji}</span>{s.label}</button>
          ))}
        </div>
        <label className={'toggle' + (hasTraffic ? '' : ' disabled')}>
          <input type="checkbox" disabled={!hasTraffic} checked={!!settings.showTraffic && hasTraffic} onChange={(e) => set({ showTraffic: e.target.checked })} />
          <span>🚦 Trânsito em tempo real {hasTraffic ? '' : '(precisa da chave TomTom em Ajustes)'}</span>
        </label>
        <h4>Mostrar no mapa</h4>
        {SHOW.map(([k, label]) => (
          <label key={k} className="toggle"><input type="checkbox" checked={show[k] !== false} onChange={(e) => set({ show: { ...show, [k]: e.target.checked } })} /><span>{label}</span></label>
        ))}
      </div>
    </div>
  );
}
