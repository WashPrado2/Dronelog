// fetch com tempo limite, cancelamento e novas tentativas.
import { logDiag } from './diag.js';

export class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function fetchWithTimeout(url, opts = {}, timeout = 20000, signal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error('Tempo esgotado')), timeout);
  const onAbort = () => ctrl.abort(signal.reason);
  if (signal) {
    if (signal.aborted) ctrl.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export async function fetchJson(url, { timeout = 20000, retries = 1, signal, ...opts } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithTimeout(url, opts, timeout, signal);
      if (!res.ok) {
        const err = new HttpError(`Erro ${res.status} ao consultar ${new URL(url).host}`, res.status);
        // 4xx (exceto 429) não adianta repetir
        if (res.status < 500 && res.status !== 429) throw Object.assign(err, { fatal: true });
        throw err;
      }
      return await res.json();
    } catch (e) {
      if (signal?.aborted) throw e;
      if (e.fatal) { logDiag('rede', `${hostOf(url)}: ${e.message}`); throw e; }
      lastErr = e;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  logDiag('rede', `${hostOf(url)}: ${lastErr?.message || 'falhou'}`);
  throw lastErr;
}

function hostOf(url) {
  try { return new URL(url).host; } catch { return 'servidor'; }
}
