import { useState } from 'react';
import { EMERGENCY, sosText, tripShareText, shareText, smsLink, mapsLink } from '../services/share.js';
import { fmtDist } from '../lib/format.js';
import { haversine } from '../lib/geo.js';

/** Emergência: ligar 191/192/193/190, mandar a localização e ver o hospital mais perto. */
export default function SosSheet({ onClose, coord, road, contact, hospitals = [], dest, eta, speedKmh, liveUrl, onStartLive, liveAvailable, startWithShare }) {
  const [sent, setSent] = useState('');
  const near = coord ? hospitals.map((h) => ({ ...h, d: haversine(coord, h.coord) })).filter((h) => h.d < 80000).sort((a, b) => a.d - b.d).slice(0, 3) : [];
  const sendSos = async () => {
    const r = await shareText(sosText({ coord, road }), contact?.phone);
    setSent(r === 'cancelado' ? '' : 'Localização enviada.');
  };
  const sendTrip = async () => {
    const r = await shareText(tripShareText({ dest, eta, coord, liveUrl, speedKmh, road }), '');
    setSent(r === 'cancelado' ? '' : 'Viagem compartilhada.');
  };
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card tall sos" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>{startWithShare ? '📍 Compartilhar viagem' : '🆘 Emergência'}</h3><button className="x" onClick={onClose}>✕</button></div>
        {!startWithShare ? (
          <>
            <div className="sos-grid big">
              {EMERGENCY.map((e) => <a key={e.n} className="sos-btn" href={`tel:${e.n}`}><b>{e.n}</b><span>{e.label}</span><small>{e.sub}</small></a>)}
            </div>
            <button className="btn danger" onClick={sendSos}>Enviar minha localização{contact?.name ? ` para ${contact.name}` : ''}</button>
            {contact?.phone ? <a className="btn ghost" href={smsLink(contact.phone, sosText({ coord, road }))}>Mandar por SMS (sem internet)</a> : <p className="muted small">Cadastre um contato de emergência em Ajustes para enviar direto para ele.</p>}
            {coord ? <p className="muted small">Você está em {coord[1].toFixed(5)}, {coord[0].toFixed(5)}{road ? ` · ${road}` : ''}. <a href={mapsLink(coord)} target="_blank" rel="noreferrer">ver no mapa</a></p> : null}
            {near.length ? (
              <>
                <h4>🏥 Hospitais mais perto</h4>
                <ul className="plain">
                  {near.map((h) => (
                    <li key={h.id}><b>{h.name || 'Hospital'}</b> · {fmtDist(h.d)} em linha reta{h.phone ? <> · <a href={`tel:${h.phone}`}>{h.phone}</a></> : null}</li>
                  ))}
                </ul>
              </>
            ) : null}
            <hr />
          </>
        ) : null}
        <h4>📍 Família acompanhando</h4>
        <p className="muted small">Manda sua posição e a chegada prevista para quem você quiser.{liveAvailable ? ' Com o link ao vivo, a posição atualiza sozinha a cada minuto.' : ''}</p>
        {liveAvailable && !liveUrl ? <button className="btn" onClick={onStartLive}>🔴 Criar link ao vivo</button> : null}
        {liveUrl ? <p className="ok-line">🔴 Link ao vivo ativo: <a href={liveUrl} target="_blank" rel="noreferrer">{liveUrl}</a></p> : null}
        <button className="btn primary" onClick={sendTrip}>Compartilhar viagem</button>
        {sent ? <p className="ok-line">✓ {sent}</p> : null}
      </div>
    </div>
  );
}
