import { useState } from 'react';
import { FUEL_TYPES } from '../services/fuel.js';
import { PRICE_SOURCE_LABEL, isExactPrice } from '../services/anp.js';
import { REPORT_TYPES } from '../services/reports.js';
import { RadarIcon, ReportIcon } from './RadarIcon.jsx';
import { fmtPrice, fmtDist, fmtAgo, titleCase, fmtDate } from '../lib/format.js';

/** Detalhes de um posto, radar, alerta ou trecho tocado no mapa. */
export default function PoiSheet({ item, kind, onClose, onNavigate, onAddStop, onPrice, onConfirm, onDeny }) {
  const [priceFuel, setPriceFuel] = useState('G');
  const [price, setPrice] = useState('');
  if (!item) return null;
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>{title(item, kind)}</h3><button className="x" onClick={onClose}>✕</button></div>
        {item.along != null ? <p className="muted small">km {Math.round(item.along / 1000)} da rota{item.offset > 100 ? ` · ${fmtDist(item.offset)} da pista` : ''}{item.side ? ` · lado ${item.side}` : ''}</p> : null}

        {kind === 'station' && (
          <>
            {item.brand && item.brand !== item.name ? <p>Bandeira: <b>{item.brand}</b></p> : null}
            {item.cityName ? <p className="muted">{[item.street && `${item.street}${item.number ? ', ' + item.number : ''}`, `${item.cityName}-${item.uf}`].filter(Boolean).join(' · ')}</p> : null}
            {item.anp ? <p className="muted small">Na ANP: {titleCase(item.anp.nome)} — {titleCase(item.anp.endereco || '')}{item.anp.data ? ` (coleta ${fmtDate(item.anp.data + 'T12:00')})` : ''}</p> : null}
            <table className="prices">
              <tbody>
                {Object.entries(item.prices || {}).map(([f, p]) => (
                  <tr key={f}><td>{FUEL_TYPES[f]?.label || f}</td><td className={isExactPrice(item.priceSource[f]) ? '' : 'est'}><b>{isExactPrice(item.priceSource[f]) ? '' : '~'}{fmtPrice(p)}</b></td><td><small>{PRICE_SOURCE_LABEL[item.priceSource[f]]}</small></td></tr>
                ))}
              </tbody>
            </table>
            {item.open24 ? <p>🕐 Aberto 24 horas</p> : item.opening ? <p className="muted small">Horário: {item.opening}</p> : null}
            <div className="price-form">
              <b>Viu o preço na bomba? Informe:</b>
              <div className="row gap">
                <select value={priceFuel} onChange={(e) => setPriceFuel(e.target.value)}>
                  {Object.entries(FUEL_TYPES).map(([k, f]) => <option key={k} value={k}>{f.short}</option>)}
                </select>
                <input className="input" inputMode="decimal" placeholder="R$ 0,00" value={price} onChange={(e) => setPrice(e.target.value)} />
                <button className="btn small" onClick={() => { const v = parseFloat(price.replace(',', '.')); if (v > 1 && v < 20) { onPrice(item, priceFuel, v); setPrice(''); } }}>Enviar</button>
              </div>
            </div>
            <div className="row gap wrap">
              <button className="btn" onClick={() => onAddStop(item)}>➕ Parar aqui</button>
              <button className="btn ghost" onClick={() => onNavigate(item)}>Ir só até aqui</button>
            </div>
          </>
        )}
        {kind === 'camera' && <p>{item.maxspeed ? <>Limite: <b>{item.maxspeed} km/h</b></> : 'Limite não informado no mapa.'} {item.name}{item.source === 'antt' ? ' · lista oficial da ANTT' : ''}</p>}
        {kind === 'ferry' && <p>Travessia de cerca de <b>{Math.max(5, Math.round((item.duration || 0) / 60))} min</b>, fora a espera na fila. Confira horários e preço antes de sair. Para evitar: <b>Evitar → Balsa</b>.</p>}
        {kind === 'road' && <p>{item.label} — {fmtDist(item.length)}{item.name ? ` (${item.name})` : ''}</p>}
        {kind === 'report' && (
          <>
            <p>Informado {fmtAgo(item.createdAt)}{item.confirmations ? ` · confirmado ${item.confirmations}×` : ''}{item.note ? ` — ${item.note}` : ''}</p>
            <div className="row gap">
              <button className="btn" onClick={() => onConfirm(item)}>👍 Ainda está lá</button>
              <button className="btn ghost" onClick={() => onDeny(item)}>👎 Não está mais</button>
            </div>
          </>
        )}
        {kind === 'toll' && <p>{item.operator ? <>Concessionária: <b>{item.operator}</b>. </> : null}{item.charge ? `Tarifa: ${item.charge}` : item.source === 'antt' ? 'Praça oficial (ANTT).' : 'Tarifa não informada no mapa.'}{item.charged === false ? ' Não cobra neste sentido.' : ''}</p>}
        {kind === 'danger' && (
          <>
            <p><b>{item.n} acidentes</b> e <b>{item.mortos} {item.mortos === 1 ? 'morte' : 'mortes'}</b>{item.graves ? `, ${item.graves} feridos graves` : ''} neste trecho (PRF, últimos 3 anos).</p>
            <p>Mais comum: <b>{item.what}</b>.{item.noitePct >= 50 ? ` ${item.noitePct}% aconteceram à noite.` : ''}{item.viaText ? ` Causa frequente: ${item.viaText}.` : ''}</p>
            <p className="tip">💡 {item.tip}</p>
          </>
        )}
        {kind === 'plan' && (
          <p>Parada planejada pelo copiloto: chegada ~{new Date(item.arrive).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}, {Math.round(item.dur / 60)} min.{item.fuel?.liters ? ` Abastecer ~${Math.round(item.fuel.liters)} L.` : ''}</p>
        )}
      </div>
    </div>
  );
}

function title(item, kind) {
  if (kind === 'station') return `⛽ ${item.name}`;
  if (kind === 'camera') return <><RadarIcon size={24} limit={item.maxspeed} /> {item.type === 'lombada' ? 'Lombada eletrônica' : 'Radar'}</>;
  if (kind === 'ferry') return `⛴️ ${item.name || 'Balsa'}`;
  if (kind === 'toll') return `💰 ${item.name || 'Pedágio'}`;
  if (kind === 'bump') return '⛰️ Lombada';
  if (kind === 'hazard') return `⚠️ ${item.label}`;
  if (kind === 'road') return item.kind === 'obra' ? '🚧 Obras' : item.kind === 'terra' ? '🟫 Estrada de terra' : '🪨 Trecho ruim';
  if (kind === 'report') return <><ReportIcon type={item.type} size={24} /> {REPORT_TYPES[item.type]?.label || 'Alerta'}</>;
  if (kind === 'danger') return `⚠️ ${item.label}`;
  if (kind === 'plan') return `📍 ${item.place?.name || 'Parada'}`;
  return 'Detalhes';
}
