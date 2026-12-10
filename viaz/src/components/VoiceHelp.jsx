import { useEffect, useState } from 'react';
import { testVoice, isIOS, isVoiceBlocked, onVoiceBlocked, getVoiceMode } from '../services/voice.js';
import { isNative } from '../lib/native.js';

const iphoneWeb = () => isIOS() && !isNative();

/** Dica do iPhone: o motivo nº 1 de "a voz não sai". */
export function IphoneSoundTip() {
  if (!iphoneWeb()) return null;
  return (
    <small className="voice-tip">
      No iPhone, confira se o aparelho <b>não está no modo silencioso</b> (chave ou botão na lateral; aparece um sino riscado 🔕) e se o volume está alto.
      Se o VIAZ abriu dentro do WhatsApp, abra no Safari.
    </small>
  );
}

/** Botão "Testar a voz" (Ajustes e guia). */
export function VoiceTestButton({ className = 'btn small ghost' }) {
  const [tried, setTried] = useState(false);
  return (
    <div className="voice-test">
      <button className={className} onClick={() => { testVoice(); setTried(true); }}>🔊 Testar a voz</button>
      {tried ? <small className="muted">Ouviu “Olá! Esta é a voz do VIAZ”? Se não, veja a dica abaixo.</small> : null}
      <IphoneSoundTip />
    </div>
  );
}

/** Durante a navegação: avisa quando o navegador bloqueou a voz e, no iPhone, lembra do modo silencioso. */
export function NavVoiceBanner() {
  const [blocked, setBlocked] = useState(isVoiceBlocked());
  const [tip, setTip] = useState(() => iphoneWeb() && getVoiceMode() !== 'mudo' && !sessionStorage.getItem('rc1_voice_tip'));
  useEffect(() => onVoiceBlocked(setBlocked), []);
  useEffect(() => {
    if (!tip) return;
    sessionStorage.setItem('rc1_voice_tip', '1');
    const t = setTimeout(() => setTip(false), 12000);
    return () => clearTimeout(t);
  }, [tip]);
  if (blocked) {
    return <button className="voice-banner warn" onClick={() => testVoice()}>🔇 A voz está bloqueada. <b>Toque aqui para ativar</b></button>;
  }
  if (tip) {
    return (
      <button className="voice-banner" onClick={() => { testVoice(); setTip(false); }}>
        🔕 Não ouve a voz? Tire o iPhone do modo silencioso e aumente o volume. <b>Testar</b>
      </button>
    );
  }
  return null;
}
