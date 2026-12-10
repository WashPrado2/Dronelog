// Instalar o VIAZ na tela inicial (PWA). No Android/Chrome o navegador avisa que dá para instalar
// (evento beforeinstallprompt); no iPhone é pelo botão Compartilhar do Safari.
import { isNative } from '../lib/native.js';

let deferred = null;
const listeners = new Set();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((fn) => fn());
  });
}

export const canPromptInstall = () => !!deferred;
export function onInstallChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  e.prompt();
  const r = await e.userChoice.catch(() => null);
  listeners.forEach((fn) => fn());
  return r?.outcome === 'accepted';
}

export function isStandalone() {
  if (isNative()) return true; // é o app Android
  if (typeof window === 'undefined') return false;
  return !!(window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone);
}

/** 'iphone' | 'android' | 'outro' */
export function platform() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document)) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return 'outro';
}

/** No iPhone só o Safari instala o app. */
export const iphoneNotSafari = () => platform() === 'iphone' && /CriOS|FxiOS|EdgiOS|GSA\//.test(navigator.userAgent);
