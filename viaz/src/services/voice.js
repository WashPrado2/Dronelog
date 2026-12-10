// Voz em português, bipes de alerta (estilo detector de radar) e vibração.
// No app Android a voz é a do próprio celular (plugin), que continua falando com a tela bloqueada.
import { isNative } from '../lib/native.js';
import { logDiag } from './diag.js';

// iPhone/iPad (qualquer navegador de iPhone usa o motor do Safari)
export const isIOS = () => typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// modo da voz: 'tudo' (instruções + alertas), 'alertas' (só radares, perigos, clima…) ou 'mudo'
let mode = 'tudo';
let ptVoice = null;
let ctx = null;

function pickVoice() {
  if (typeof speechSynthesis === 'undefined') return null;
  // iPhone: a lista traz vozes que não podem ser usadas, e escolher pelo nome às vezes deixa mudo.
  // Só o idioma (pt-BR) já faz o iPhone usar a voz em português que estiver instalada.
  if (isIOS()) return null;
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => /pt[-_]BR/i.test(v.lang) && /google|luciana|francisca|natural/i.test(v.name))
    || voices.find((v) => /pt[-_]BR/i.test(v.lang))
    || voices.find((v) => /^pt/i.test(v.lang)) || null;
}
if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.onvoiceschanged = () => { ptVoice = pickVoice(); };
  ptVoice = pickVoice();
}

let tts = null; // leitor de texto do Android (só no app)
if (isNative()) {
  import('@capacitor-community/text-to-speech').then((m) => { tts = m.TextToSpeech; }).catch(() => {});
}
const hasVoice = () => !!tts || typeof speechSynthesis !== 'undefined';
let seq = 0;

// o navegador não deixou falar (precisa de um toque na tela): a tela mostra "Toque para ativar a voz"
let blocked = false;
const blockedListeners = new Set();
function setBlocked(v) {
  if (blocked === v) return;
  blocked = v;
  for (const f of blockedListeners) f(v);
}
export const isVoiceBlocked = () => blocked;
export function onVoiceBlocked(fn) { blockedListeners.add(fn); return () => blockedListeners.delete(fn); }

export const VOICE_MODES = ['tudo', 'alertas', 'mudo'];
const PRIO = { info: 1, instr: 2, alert: 3 };
const allowed = (kind) => mode === 'tudo' || (mode === 'alertas' && kind === 'alert');

let current = null; // fala em andamento { text, kind, prio, t, u }
let pending = null; // no máximo UMA fala esperando (nunca acumula fila)

export function setVoiceMode(m) {
  mode = VOICE_MODES.includes(m) ? m : 'tudo';
  if (mode === 'mudo') stopSpeaking();
  else if (current && !allowed(current.kind)) stopSpeaking();
  if (pending && !allowed(pending.kind)) pending = null;
}
export const getVoiceMode = () => mode;
/** Compatibilidade: liga (tudo) ou desliga (mudo). */
export const setVoiceEnabled = (v) => setVoiceMode(v ? 'tudo' : 'mudo');
export const isVoiceEnabled = () => mode !== 'mudo';

const synthBusy = () => (tts || current?.gap ? !!current : typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending));

/**
 * Fala um texto. kind: 'instr' (curva a curva), 'alert' (radar, perigo, clima, jornada) ou 'info'.
 * Um alerta interrompe uma instrução; falas antigas que ficaram esperando são descartadas.
 */
export function speak(text, { kind = 'info', interrupt = false } = {}) {
  if (!text || !hasVoice() || !allowed(kind)) return;
  const item = { text, kind, prio: PRIO[kind] || 1, t: Date.now() };
  if (current && !synthBusy()) current = null; // o navegador terminou sem avisar
  if (current) {
    if (interrupt || item.prio > current.prio) {
      hardStop();
      // iPhone: falar logo depois de cancelar às vezes some; espera um instante
      if (!tts && isIOS()) { current = { ...item, gap: true }; setTimeout(() => { if (current?.gap) { current = null; play(item); } }, 160); }
      else play(item);
      return;
    }
    if (!pending || item.prio >= pending.prio) pending = item;
    return;
  }
  play(item);
}

function next() {
  const p = pending;
  pending = null;
  if (p && Date.now() - p.t < 8000 && allowed(p.kind)) play(p);
}

function play(item) {
  if (tts) {
    const id = ++seq;
    current = { ...item, id };
    tts.speak({ text: item.text, lang: 'pt-BR', rate: 1.0, category: 'playback', queueStrategy: 0 })
      .catch(() => {})
      .finally(() => { if (current?.id !== id) return; current = null; next(); });
    return;
  }
  try {
    if (speechSynthesis.paused) speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(item.text);
    u.lang = 'pt-BR';
    if (ptVoice) u.voice = ptVoice;
    u.rate = 1.05;
    let started = false;
    u.onstart = () => { started = true; setBlocked(false); if (item.kind !== 'test' && !allowed(item.kind)) hardStop(); };
    const done = (e) => {
      if (e?.error && !/interrupted|canceled/.test(e.error)) logDiag('voz', `erro ao falar: ${e.error}`);
      if (current?.u !== u) return;
      current = null;
      next();
    };
    u.onend = done;
    u.onerror = done;
    current = { ...item, u };
    speechSynthesis.speak(u);
    // não começou a falar: o navegador bloqueou (falta um toque na tela) ou travou
    setTimeout(() => {
      if (started || current?.u !== u || speechSynthesis.speaking) return;
      current = null;
      setBlocked(true);
      logDiag('voz', 'o navegador não deixou falar (precisa de um toque na tela)');
    }, 2500);
  } catch { current = null; }
}

function hardStop() {
  pending = null;
  current = null; // (cancela também uma fala que esperava o instante depois de cancelar)
  if (tts) { tts.stop().catch(() => {}); return; }
  try { speechSynthesis.cancel(); } catch { /* */ }
}

export function stopSpeaking() {
  if (hasVoice()) hardStop();
}

/**
 * Deve ser chamada num toque do usuário: navegadores (principalmente o do iPhone) só liberam o som assim.
 * iPhone: pede o som de "reprodução", que toca mesmo com o aparelho no modo silencioso.
 */
export function unlockAudio() {
  try {
    if (!tts && isIOS() && navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch { /* navegador antigo */ }
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* sem áudio */ }
  try {
    if (!tts && typeof speechSynthesis !== 'undefined') {
      if (speechSynthesis.paused) speechSynthesis.resume();
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.rate = 2;
      u.lang = 'pt-BR';
      speechSynthesis.speak(u);
    }
  } catch { /* sem voz */ }
  setBlocked(false);
}

/** Fim da navegação: devolve o som do iPhone ao normal (a música de outro app volta a tocar junto). */
export function releaseAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* */ }
}

/** Botão "Testar a voz" (no toque). */
export function testVoice() {
  unlockAudio();
  hardStop();
  const item = { text: 'Olá! Esta é a voz do VIAZ. Se você está me ouvindo, está tudo certo.', kind: 'test', prio: 9, t: Date.now() };
  if (!tts && isIOS()) { current = { ...item, gap: true }; setTimeout(() => { if (current?.gap) { current = null; play(item); } }, 160); }
  else play(item);
  beep('ok');
}

/** Para o relatório de teste: qual voz e se o navegador bloqueou. */
export function voiceInfo() {
  if (tts) return 'voz do Android';
  if (typeof speechSynthesis === 'undefined') return 'sem voz neste navegador';
  const n = speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang)).length;
  const sess = typeof navigator !== 'undefined' && navigator.audioSession ? ` · sessão ${navigator.audioSession.type}` : '';
  return `${ptVoice ? ptVoice.name : 'voz padrão pt-BR'} · ${n} vozes pt${blocked ? ' · BLOQUEADA' : ''}${sess}`;
}

// voltou para o app (iPhone): a voz às vezes trava depois de ir para o fundo; limpa a fila
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || tts || typeof speechSynthesis === 'undefined') return;
    if (current && !speechSynthesis.speaking) { current = null; pending = null; try { speechSynthesis.cancel(); } catch { /* */ } }
  });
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

/** kind: 'radar' (dois tons), 'excesso' (rápido e agudo), 'alerta' (um tom), 'ok', 'passou' (passou pelo radar, baixinho) */
export function beep(kind = 'alerta') {
  if (mode === 'mudo') return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (kind === 'radar') { tone(880, 0, 0.14); tone(1320, 0.17, 0.2); }
    else if (kind === 'excesso') { for (let i = 0; i < 4; i++) tone(1760, i * 0.12, 0.08, 0.3, 'square'); }
    else if (kind === 'ok') { tone(660, 0, 0.1); tone(990, 0.12, 0.12); }
    else if (kind === 'passou') { tone(1320, 0, 0.09, 0.12); tone(990, 0.1, 0.14, 0.12); }
    else tone(988, 0, 0.18);
  } catch { /* sem áudio */ }
}

export function vibrate(pattern = [200]) {
  try { navigator.vibrate?.(pattern); } catch { /* */ }
}
