// Atualização automática do site (fase de testes): o celular pergunta ao servidor se há versão nova
// e, se houver, troca sozinho — nunca no meio de uma viagem. O iPhone às vezes segura a versão antiga
// no cache; aqui ela é trocada à força.
import { APP_VERSION, logDiag } from './diag.js';
import { PROD_URL } from '../config.js';

let busy = false; // navegando: não recarrega
let waiting = null; // versão nova esperando o fim da viagem
let lastCheck = 0;

/** O app avisa quando está navegando (não dá para recarregar no meio da estrada). */
export function setUpdateBusy(b) {
  busy = !!b;
  if (!busy && waiting) apply(waiting);
}

/**
 * O endereço aberto é um "link de versão" da Vercel (fica parado numa versão para sempre)?
 * Devolve o endereço fixo, que sempre tem a versão mais nova, ou null.
 */
export function frozenLinkTarget(loc = typeof location !== 'undefined' ? location : null, prodUrl = PROD_URL) {
  if (!loc || !prodUrl) return null;
  let prod;
  try { prod = new URL(prodUrl); } catch { return null; }
  if (loc.hostname === prod.hostname) return null;
  if (!/\.vercel\.app$/i.test(loc.hostname)) return null; // computador do desenvolvedor, outro domínio
  return prod.origin;
}

export async function checkForUpdate({ force = false } = {}) {
  if (APP_VERSION === 'dev' || typeof fetch === 'undefined') return null;
  const now = Date.now();
  if (!force && now - lastCheck < 5 * 60 * 1000) return null;
  lastCheck = now;
  try {
    const r = await fetch('/version.json?t=' + now, { cache: 'no-store' });
    if (!r.ok) return null;
    const { version } = await r.json();
    if (!version || version === APP_VERSION) return null;
    // já tentou trocar para esta versão nesta sessão e não deu: não fica recarregando sem parar
    if (sessionStorage.getItem('rc1_upd') === version) return null;
    logDiag('versão', `nova no servidor: ${version}`);
    if (busy) { waiting = version; return version; }
    await apply(version);
    return version;
  } catch { return null; }
}

function toast(text) {
  try {
    const el = document.createElement('div');
    el.className = 'update-toast';
    el.textContent = text;
    document.body.appendChild(el);
  } catch { /* */ }
}

async function apply(version) {
  waiting = null;
  try { sessionStorage.setItem('rc1_upd', version); } catch { /* */ }
  toast('Atualizando o VIAZ para a versão nova…');
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null;
  const reg = await sw?.getRegistration().catch(() => null);
  // 1) jeito normal: o service worker novo assume e a página recarrega sozinha
  if (reg) {
    const took = new Promise((resolve) => sw.addEventListener('controllerchange', resolve, { once: true }));
    reg.update().catch(() => {});
    const ok = await Promise.race([took.then(() => true), new Promise((r) => setTimeout(() => r(false), 6000))]);
    if (ok) { location.reload(); return; }
  }
  // 2) não trocou: apaga só a cópia offline do app (mapas baixados e dados ficam) e recarrega do servidor
  try {
    if (reg) await reg.unregister();
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => /precache/i.test(k)).map((k) => caches.delete(k)));
  } catch { /* */ }
  location.reload();
}

/** Liga as verificações: ao abrir, ao voltar para o app e de hora em hora. */
export function installAutoUpdate() {
  if (typeof window === 'undefined') return;
  setTimeout(() => checkForUpdate({ force: true }), 4000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
  setInterval(() => checkForUpdate(), 60 * 60 * 1000);
}
