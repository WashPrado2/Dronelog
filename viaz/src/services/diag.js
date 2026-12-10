// Diagnóstico para a fase de testes: guarda no aparelho os últimos erros e falhas de serviço
// (sem localização exata) e monta o texto do "Relatar problema".
import { load, save } from '../lib/storage.js';
import { isNative } from '../lib/native.js';

/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

const KEY = 'diag';
const MAX = 40;
let buf = null;
let lastKey = '';

const now = () => Date.now();
const list = () => (buf ??= (load(KEY, []) || []).slice(-MAX));

/** Registra um evento: kind = 'erro' | 'rede' | 'aviso' | 'info'. Repetições seguidas viram um contador. */
export function logDiag(kind, msg) {
  const m = String(msg?.message || msg || '').replace(/\s+/g, ' ').slice(0, 240);
  if (!m) return;
  const b = list();
  const k = kind + '|' + m;
  if (k === lastKey && b.length) {
    const last = b[b.length - 1];
    last.n = (last.n || 1) + 1;
    last.t = now();
  } else {
    b.push({ t: now(), k: kind, m });
    if (b.length > MAX) b.splice(0, b.length - MAX);
  }
  lastKey = k;
  save(KEY, b);
}

export const getDiag = () => list().slice();
export function clearDiag() { buf = []; lastKey = ''; save(KEY, []); }

let installed = false;
/** Captura erros não tratados e os avisos que o app já escreve no console. */
export function installDiagnostics() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => logDiag('erro', e.error?.stack?.split('\n').slice(0, 2).join(' ') || e.message));
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    if (r?.name === 'AbortError') return;
    logDiag('erro', r?.message || String(r));
  });
  for (const [fn, kind] of [['warn', 'aviso'], ['error', 'erro']]) {
    const orig = console[fn].bind(console);
    console[fn] = (...args) => {
      try { logDiag(kind, args.map((a) => (a instanceof Error ? a.message : typeof a === 'object' ? safeJson(a) : String(a))).join(' ')); } catch { /* nada */ }
      orig(...args);
    };
  }
}

function safeJson(o) {
  try { return JSON.stringify(o).slice(0, 160); } catch { return String(o); }
}

function device() {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad ' + ((ua.match(/OS (\d+[_\d]*)/) || [])[1] || '').replace(/_/g, '.')
    : /Android/.test(ua) ? 'Android ' + ((ua.match(/Android ([\d.]+)/) || [])[1] || '') : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'outro';
  const browser = /CriOS|Chrome\//.test(ua) && !/Edg|SamsungBrowser/.test(ua) ? 'Chrome' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'navegador';
  if (isNative()) return `${os} · app Android${typeof window !== 'undefined' ? ` · tela ${window.innerWidth}×${window.innerHeight}` : ''}`;
  const installedApp = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
  const tela = typeof window !== 'undefined' ? ` · tela ${window.innerWidth}×${window.innerHeight}` : '';
  return `${os} · ${browser}${installedApp ? ' · instalado' : ' · no navegador'}${tela}`;
}

const hhmm = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Texto pronto para mandar no WhatsApp.
 * ctx: { kind, text, trip, settings, gps } — só resumos, nada de coordenada exata.
 */
export function buildReport({ kind = 'Problema', text = '', trip = '', settings = {}, gps = '', voice = '', withTech = true } = {}) {
  const lines = [`*VIAZ — ${kind}*`, text.trim() || '(sem descrição)'];
  if (withTech) {
    lines.push('', '— dados técnicos —', `Versão: ${APP_VERSION}`, `Aparelho: ${device()}`);
    if (trip) lines.push(`Rota: ${trip}`);
    if (gps) lines.push(`GPS: ${gps}`);
    if (typeof location !== 'undefined' && location.host) lines.push(`Endereço: ${location.host}`);
    if (voice) lines.push(`Voz: ${voice}`);
    const s = settings || {};
    lines.push(`Ajustes: voz ${s.voiceMode || 'tudo'} · tema ${s.theme || 'auto'} · ícone ${s.userIcon || 'padrão'}${s.avoidTolls || s.avoidFerries || s.avoidUnpaved ? ' · evitar ' + [s.avoidTolls && 'pedágio', s.avoidFerries && 'balsa', s.avoidUnpaved && 'terra'].filter(Boolean).join('/') : ''}`);
    const d = getDiag().slice(-12);
    if (d.length) {
      lines.push('Últimos registros:');
      for (const e of d) lines.push(`${hhmm(e.t)} ${e.k}: ${e.m}${e.n > 1 ? ` (×${e.n})` : ''}`);
    }
  }
  return lines.join('\n').slice(0, 3500);
}

/** Abre o WhatsApp com o texto (para o número de teste, se configurado; senão a pessoa escolhe o contato). */
export function whatsappLink(text, phone = '') {
  const num = String(phone || '').replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
