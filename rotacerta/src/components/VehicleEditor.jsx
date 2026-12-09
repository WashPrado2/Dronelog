import { VEHICLE_PRESETS, FUEL_TYPES, fuelsFor, vehicleFromPreset } from '../services/fuel.js';

const num = (v, def) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n > 0 ? n : def; };

/** Escolha do veículo e consumo. */
export default function VehicleEditor({ vehicle, onChange, compact }) {
  const set = (patch) => onChange({ ...vehicle, ...patch });
  return (
    <div className="vehicle-editor">
      <label className="field">
        <span>Veículo</span>
        <select value={vehicle.preset} onChange={(e) => onChange({ ...vehicleFromPreset(e.target.value), level: vehicle.level })}>
          {VEHICLE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
        </select>
      </label>
      <div className="seg">
        {fuelsFor(vehicle).map((f) => (
          <button key={f} className={vehicle.fuel === f ? 'on' : ''} onClick={() => set({ fuel: f })}>{FUEL_TYPES[f].short}</button>
        ))}
      </div>
      <div className="grid3">
        <label className="field"><span>Cidade (km/L)</span>
          <input inputMode="decimal" defaultValue={vehicle.city} key={'c' + vehicle.preset} onBlur={(e) => set({ city: num(e.target.value, vehicle.city) })} /></label>
        <label className="field"><span>Estrada (km/L)</span>
          <input inputMode="decimal" defaultValue={vehicle.highway} key={'h' + vehicle.preset} onBlur={(e) => set({ highway: num(e.target.value, vehicle.highway) })} /></label>
        <label className="field"><span>Tanque (L)</span>
          <input inputMode="decimal" defaultValue={vehicle.tank} key={'t' + vehicle.preset} onBlur={(e) => set({ tank: num(e.target.value, vehicle.tank) })} /></label>
      </div>
      {vehicle.flex && vehicle.fuel === 'E' ? <p className="hint">Com etanol, o consumo é calculado como {Math.round((vehicle.ethanolRatio || 0.7) * 100)}% do da gasolina.</p> : null}
      {!compact && (
        <label className="field">
          <span>Combustível no tanque agora: <b>{Math.round(vehicle.level * 100)}%</b> ({Math.round(vehicle.level * vehicle.tank)} L)</span>
          <input type="range" min="0" max="1" step="0.05" value={vehicle.level} onChange={(e) => set({ level: parseFloat(e.target.value) })} />
        </label>
      )}
    </div>
  );
}
