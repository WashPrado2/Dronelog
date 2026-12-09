import { useState } from 'react';
import VehicleEditor from './VehicleEditor.jsx';
import { MAP_STYLES } from '../mapStyles.js';
import { SUPABASE_SQL } from '../services/reports.js';

// [chave, nome, fundo, painel, cor principal]
const THEMES = [
  ['dia', 'Dia', '#f3f4f6', '#ffffff', '#ff5a1f'],
  ['noite', 'Noite', '#0f1115', '#1f2229', '#ffc21a'],
  ['rodovia', 'Rodovia', '#f3f4f6', '#ffffff', '#0e7a4a'],
];

export default function Settings({ settings, setSettings, vehicle, setVehicle, onClose, anp }) {
  const set = (patch) => setSettings({ ...settings, ...patch });
  const [copied, setCopied] = useState(false);
  const Toggle = ({ k, label }) => (
    <label className="toggle"><input type="checkbox" checked={!!settings[k]} onChange={(e) => set({ [k]: e.target.checked })} /><span>{label}</span></label>
  );
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card tall" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Ajustes</h3><button className="x" onClick={onClose}>✕</button></div>

        <h4>🎨 Cores do app</h4>
        <div className="theme-grid">
          {THEMES.map(([k, label, bg, panel, brand]) => (
            <button key={k} className={'theme-btn' + ((settings.theme || 'dia') === k ? ' on' : '')} onClick={() => set({ theme: k })}>
              <span className="theme-sw" style={{ background: bg }}>
                <i style={{ background: panel }} /><i style={{ background: brand }} />
              </span>
              {label}
            </button>
          ))}
        </div>

        <h4>🚗 Meu veículo</h4>
        <VehicleEditor vehicle={vehicle} onChange={setVehicle} />

        <h4>🔊 Voz e alertas</h4>
        <Toggle k="voice" label="Instruções por voz" />
        <Toggle k="alertCameras" label="Avisar radares (bipe + voz)" />
        <Toggle k="alertBumps" label="Avisar lombadas" />
        <Toggle k="alertReports" label="Avisar buracos, blitz, acidentes (comunidade)" />
        <Toggle k="alertRoad" label="Avisar trechos de terra / pavimento ruim" />
        <Toggle k="alertTolls" label="Avisar pedágios" />
        <label className="field"><span>Avisar excesso de velocidade acima do limite + <b>{settings.tolerance} km/h</b></span>
          <input type="range" min="0" max="20" step="1" value={settings.tolerance} onChange={(e) => set({ tolerance: parseInt(e.target.value, 10) })} /></label>

        <h4>🛣️ Rotas</h4>
        <Toggle k="avoidTolls" label="Evitar pedágios" />

        <h4>🗺️ Mapa</h4>
        <div className="style-grid">
          {Object.entries(MAP_STYLES).map(([k, s]) => (
            <button key={k} className={'style-btn' + (settings.mapStyle === k ? ' on' : '')} onClick={() => set({ mapStyle: k })}><span>{s.emoji}</span>{s.label}</button>
          ))}
        </div>
        <Toggle k="nightAuto" label="Mapa noturno automático durante a navegação à noite" />

        <h4>🚦 Trânsito em tempo real (opcional)</h4>
        <p className="muted small">Crie uma chave gratuita em developer.tomtom.com (2.500 consultas/dia grátis) e cole aqui. Libera: trânsito ao vivo no mapa, rotas desviando de congestionamentos e horários com dados reais.</p>
        <input className="input" placeholder="Chave da API TomTom" value={settings.tomtomKey || ''} onChange={(e) => set({ tomtomKey: e.target.value.trim() })} />

        <h4>👥 Alertas compartilhados (opcional)</h4>
        <p className="muted small">Sem isso, buracos e alertas que você informa ficam só no seu aparelho. Crie um projeto grátis em supabase.com, rode o SQL abaixo e cole a URL e a chave “anon”.</p>
        <input className="input" placeholder="URL do projeto (https://xxxx.supabase.co)" value={settings.supabaseUrl || ''} onChange={(e) => set({ supabaseUrl: e.target.value.trim() })} />
        <input className="input" placeholder="Chave anon (pública)" value={settings.supabaseKey || ''} onChange={(e) => set({ supabaseKey: e.target.value.trim() })} />
        <button className="btn ghost small" onClick={() => { navigator.clipboard?.writeText(SUPABASE_SQL); setCopied(true); }}>{copied ? '✓ SQL copiado' : 'Copiar SQL da tabela'}</button>

        <h4>ℹ️ Fontes de dados</h4>
        <ul className="sources">
          <li>Mapas e vias: © colaboradores do OpenStreetMap; estilos OpenFreeMap, CARTO, OpenTopoMap; satélite Esri.</li>
          <li>Rotas: OSRM (projeto aberto) ou TomTom, se configurado.</li>
          <li>Preços: ANP — Levantamento de Preços de Combustíveis {anp?.semana ? `(semana ${anp.semana.inicio} a ${anp.semana.fim})` : '(ainda não baixado)'}.</li>
          <li>Radares, pedágios, lombadas, trechos de terra: OpenStreetMap. Buracos e blitz: usuários.</li>
          <li>Municípios: IBGE (via kelvins/municipios-brasileiros).</li>
        </ul>
        <p className="muted small">Os alertas de radar são um auxílio. Respeite sempre a sinalização e os limites de velocidade.</p>
        <button className="btn danger ghost small" onClick={() => { if (confirm('Apagar histórico, veículo e alertas salvos neste aparelho?')) { Object.keys(localStorage).filter((k) => k.startsWith('rc1_')).forEach((k) => localStorage.removeItem(k)); location.reload(); } }}>Apagar dados deste aparelho</button>
      </div>
    </div>
  );
}
