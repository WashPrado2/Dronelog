import { useState } from 'react';
import VehicleEditor from './VehicleEditor.jsx';
import { MAP_STYLES } from '../mapStyles.js';
import { SUPABASE_SQL } from '../services/reports.js';
import { LIVE_SQL } from '../services/share.js';

// [chave, nome, fundo, painel, cor principal, explicação]
const THEMES = [
  ['auto', 'Automático', 'linear-gradient(90deg, #f5f7fa 50%, #0b0b0d 50%)', '#ffffff', '#1a6bff', 'claro de dia, preto à noite'],
  ['dia', 'Dia', '#f5f7fa', '#ffffff', '#1a6bff', 'sempre claro'],
  ['noite', 'Noite', '#0b0b0d', '#1e1f24', '#4d8dff', 'sempre preto'],
];
const PICK_STYLES = ['mapa', 'satelite', 'hibrido', 'relevo'];

export default function Settings({ settings, setSettings, vehicle, setVehicle, onClose, anp, onTestSensor }) {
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
          {THEMES.map(([k, label, bg, panel, brand, sub]) => (
            <button key={k} className={'theme-btn' + ((settings.theme || 'auto') === k ? ' on' : '')} onClick={() => set({ theme: k })}>
              <span className="theme-sw" style={{ background: bg }}>
                <i style={{ background: panel }} /><i style={{ background: brand }} />
              </span>
              {label}
              <small>{sub}</small>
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
        <Toggle k="alertDanger" label="Avisar trechos perigosos (acidentes da PRF)" />
        <Toggle k="alertWeather" label="Avisar chuva forte e neblina no caminho" />
        <Toggle k="alertPlan" label="Avisar as paradas planejadas pelo copiloto" />
        <Toggle k="alertFatigue" label="Lembrar de descansar (e o limite da Lei do Caminhoneiro)" />
        <label className="field"><span>Avisar excesso de velocidade acima do limite + <b>{settings.tolerance} km/h</b></span>
          <input type="range" min="0" max="20" step="1" value={settings.tolerance} onChange={(e) => set({ tolerance: parseInt(e.target.value, 10) })} /></label>

        <h4>🕳️ Detector automático de buracos</h4>
        <p className="muted small">Com o celular <b>preso no suporte</b>, o VIAZ sente os buracos pelo acelerômetro. Para não errar, ele ignora o celular solto ou na mão, toques na tela, velocidades abaixo de 20 km/h, pancadas laterais e lombadas conhecidas. No fim da viagem você confirma o que era buraco.</p>
        <Toggle k="potholeAuto" label="Detectar buracos automaticamente durante a navegação" />
        {settings.potholeAuto ? <button className="btn ghost small" onClick={onTestSensor}>Testar o sensor agora</button> : null}

        <h4>🆘 Contato de emergência</h4>
        <p className="muted small">No SOS, sua localização vai direto para essa pessoa (WhatsApp ou SMS).</p>
        <div className="grid2">
          <input className="input" placeholder="Nome" defaultValue={settings.sosName || ''} onBlur={(e) => set({ sosName: e.target.value.trim() })} />
          <input className="input" placeholder="Celular com DDD" inputMode="tel" defaultValue={settings.sosPhone || ''} onBlur={(e) => set({ sosPhone: e.target.value.trim() })} />
        </div>

        <h4>🛣️ Rotas</h4>
        <Toggle k="avoidTolls" label="Evitar pedágios" />

        <h4>🗺️ Mapa</h4>
        <div className="style-grid">
          {PICK_STYLES.map((k) => (
            <button key={k} className={'style-btn' + ((settings.mapStyle || 'mapa') === k ? ' on' : '')} onClick={() => set({ mapStyle: k })}><span>{MAP_STYLES[k].emoji}</span>{MAP_STYLES[k].label}</button>
          ))}
        </div>
        <p className="hint">O mapa acompanha as cores do app: claro de dia e escuro à noite.</p>

        <h4>🚦 Trânsito em tempo real (opcional)</h4>
        <p className="muted small">Crie uma chave gratuita em developer.tomtom.com (2.500 consultas/dia grátis) e cole aqui. Libera: trânsito ao vivo no mapa, rotas desviando de congestionamentos e horários com dados reais.</p>
        <input className="input" placeholder="Chave da API TomTom" value={settings.tomtomKey || ''} onChange={(e) => set({ tomtomKey: e.target.value.trim() })} />

        <h4>👥 Alertas compartilhados (opcional)</h4>
        <p className="muted small">Sem isso, buracos e alertas que você informa ficam só no seu aparelho. Crie um projeto grátis em supabase.com, rode o SQL abaixo e cole a URL e a chave “anon”.</p>
        <input className="input" placeholder="URL do projeto (https://xxxx.supabase.co)" value={settings.supabaseUrl || ''} onChange={(e) => set({ supabaseUrl: e.target.value.trim() })} />
        <input className="input" placeholder="Chave anon (pública)" value={settings.supabaseKey || ''} onChange={(e) => set({ supabaseKey: e.target.value.trim() })} />
        <button className="btn ghost small" onClick={() => { navigator.clipboard?.writeText(SUPABASE_SQL + '\n\n' + LIVE_SQL); setCopied(true); }}>{copied ? '✓ SQL copiado' : 'Copiar SQL das tabelas'}</button>
        <p className="muted small">O mesmo projeto também libera o link “ao vivo” para a família acompanhar a viagem.</p>

        <h4>ℹ️ Fontes de dados</h4>
        <ul className="sources">
          <li>Mapas e vias: © colaboradores do OpenStreetMap; estilos OpenFreeMap e OpenTopoMap; satélite Esri.</li>
          <li>Rotas: OSRM (projeto aberto) ou TomTom, se configurado.</li>
          <li>Preços: ANP — Levantamento de Preços de Combustíveis {anp?.semana ? `(semana ${anp.semana.inicio} a ${anp.semana.fim})` : '(ainda não baixado)'}.</li>
          <li>Radares, pedágios, lombadas, trechos de terra: OpenStreetMap. Buracos e blitz: usuários.</li>
          <li>Acidentes: PRF — dados abertos das rodovias federais. Praças de pedágio federais: ANTT.</li>
          <li>Clima: Open-Meteo (previsão gratuita).</li>
          <li>Municípios: IBGE (via kelvins/municipios-brasileiros).</li>
        </ul>
        <p className="muted small">Os alertas de radar são um auxílio. Respeite sempre a sinalização e os limites de velocidade.</p>
        <button className="btn danger ghost small" onClick={() => { if (confirm('Apagar histórico, veículo e alertas salvos neste aparelho?')) { Object.keys(localStorage).filter((k) => k.startsWith('rc1_')).forEach((k) => localStorage.removeItem(k)); try { indexedDB.deleteDatabase('viaz'); } catch { /* ok */ } location.reload(); } }}>Apagar dados deste aparelho</button>
      </div>
    </div>
  );
}
