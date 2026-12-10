import { useState } from 'react';
import { buildReport, whatsappLink, APP_VERSION } from '../services/diag.js';
import { voiceInfo } from '../services/voice.js';
import { getConfig } from '../config.js';
import { openExternal } from '../lib/native.js';

const KINDS = [['Problema', '🐞 Problema'], ['Sugestão', '💡 Ideia'], ['Elogio', '👍 Gostei']];
const HINT = {
  Problema: 'O que aconteceu? Onde você estava e o que esperava que o app fizesse?',
  Sugestão: 'O que faria o VIAZ ficar melhor para você?',
  Elogio: 'O que funcionou bem?',
};

/** "Contar um problema ou ideia": monta a mensagem (com dados técnicos) e abre o WhatsApp. */
export default function FeedbackSheet({ onClose, settings, trip, gps }) {
  const [kind, setKind] = useState('Problema');
  const [text, setText] = useState('');
  const [tech, setTech] = useState(true);
  const [copied, setCopied] = useState(false);
  const phone = getConfig().feedbackPhone;
  const msg = () => buildReport({ kind, text, settings, trip, gps, voice: voiceInfo(), withTech: tech });
  const send = () => { openExternal(whatsappLink(msg(), phone)); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sem área de transferência */ }
  };
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card feedback" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Contar o que achou</h3><button className="x" onClick={onClose}>✕</button></div>
        <p className="muted small">Você está testando uma versão nova do VIAZ. Cada relato ajuda a deixar o app pronto para a estrada.</p>
        <div className="seg wide">
          {KINDS.map(([k, label]) => (
            <button key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{label}</button>
          ))}
        </div>
        <textarea className="input fb-text" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={HINT[kind]} autoFocus />
        <label className="toggle"><input type="checkbox" checked={tech} onChange={(e) => setTech(e.target.checked)} />
          <span>Incluir dados técnicos (versão, celular, rota e últimos erros; sem a sua localização exata)</span></label>
        <button className="btn primary full" onClick={send}>Enviar pelo WhatsApp</button>
        <button className="btn ghost full" onClick={copy}>{copied ? 'Copiado!' : 'Copiar o texto'}</button>
        <p className="muted small fb-foot">{phone ? 'Vai direto para quem organiza o teste.' : 'O WhatsApp vai pedir para você escolher o contato ou o grupo do teste.'} · versão {APP_VERSION}</p>
      </div>
    </div>
  );
}
