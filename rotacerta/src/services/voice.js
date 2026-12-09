// Voz em português, bipes de alerta (estilo detector de radar) e vibração.

let enabled = true;
let ptVoice = null;
let ctx = null;

function pickVoice() {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => /pt[-_]BR/i.test(v.lang) && /google|luciana|francisca|natural/i.test(v.name))
    || voices.find((v) => /pt[-_]BR/i.test(v.lang))
    || voices.find((v) => /^pt/i.test(v.lang)) || null;
}
if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.onvoiceschanged = () => { ptVoice = pickVoice(); };
  ptVoice = pickVoice();
}

export const setVoiceEnabled = (v) => { enabled = v; if (!v) stopSpeaking(); };
export const isVoiceEnabled = () => enabled;

export function speak(text, { interrupt = false } = {}) {
  if (!enabled || !text || typeof speechSynthesis === 'undefined') return;
  if (interrupt) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'pt-BR';
  if (ptVoice) u.voice = ptVoice;
  u.rate = 1.05;
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

/** Deve ser chamada num toque do usuário (navegadores só liberam áudio assim). */
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (typeof speechSynthesis !== 'undefined') {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    }
  } catch { /* sem áudio */ }
}

function tone(freq, start, dur, vol = 0.25, type = 'sine') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.01);
  g.gain.linearRampToValueAtTime(0, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.02);
}

/** kind: 'radar' (dois tons), 'excesso' (rápido e agudo), 'alerta' (um tom), 'ok' */
export function beep(kind = 'alerta') {
  if (!enabled) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (kind === 'radar') { tone(880, 0, 0.14); tone(1320, 0.17, 0.2); }
    else if (kind === 'excesso') { for (let i = 0; i < 4; i++) tone(1760, i * 0.12, 0.08, 0.3, 'square'); }
    else if (kind === 'ok') { tone(660, 0, 0.1); tone(990, 0.12, 0.12); }
    else tone(988, 0, 0.18);
  } catch { /* sem áudio */ }
}

export function vibrate(pattern = [200]) {
  try { navigator.vibrate?.(pattern); } catch { /* */ }
}
