// Funcionar sem sinal:
//  - baixa os pedaços do mapa (vector tiles) ao longo da rota para o celular;
//  - guarda a viagem em andamento (rota, alertas, paradas) para reabrir sem internet;
//  - aponta trechos com provável falta de sinal (longe de cidades) e lembra onde o sinal já caiu.

import { load, save } from '../lib/storage.js';
import { pointAtDistance, haversine, LineIndex } from '../lib/geo.js';
import { nearestCity } from './municipios.js';

// ---------------------------------------------------------------- pedaços do mapa

const toRad = (d) => (d * Math.PI) / 180;
/** Tile (x, y) fracionário de uma coordenada no zoom z. */
export function tileXY([lon, lat], z) {
  const n = 2 ** z;
  const x = ((lon + 180) / 360) * n;
  const s = Math.sin(toRad(Math.max(-85, Math.min(85, lat))));
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  return [x, y];
}

/**
 * Lista de tiles que cobrem a rota do zoom minZ ao maxZ.
 * Até o zoom 12 pega uma faixa de 1 tile para cada lado; no 13 e 14 só os tiles da estrada
 * (e o vizinho quando a estrada passa perto da borda), para o download ficar leve.
 */
export function tilesForRoute(route, { minZ = 5, maxZ = 14 } = {}) {
  const keys = new Set();
  const total = route.geomDistance;
  for (let z = minZ; z <= maxZ; z++) {
    const lat = route.coords[0][1];
    const tileM = (40075016 * Math.cos(toRad(lat))) / 2 ** z;
    const step = Math.max(50, tileM / 4);
    const pad = z <= 12 ? 1 : 0;
    for (let d = 0; d <= total + step; d += step) {
      const p = pointAtDistance(route.coords, route.cum, Math.min(d, total)).point;
      const [fx, fy] = tileXY(p, z);
      const x = Math.floor(fx), y = Math.floor(fy);
      const nx = pad ? [-1, 0, 1] : [0, ...(fx - x < 0.25 ? [-1] : fx - x > 0.75 ? [1] : [])];
      const ny = pad ? [-1, 0, 1] : [0, ...(fy - y < 0.25 ? [-1] : fy - y > 0.75 ? [1] : [])];
      for (const dx of nx) for (const dy of ny) keys.add(`${z}/${x + dx}/${y + dy}`);
    }
  }
  return [...keys].map((k) => k.split('/').map(Number));
}

/** Tamanho médio estimado de um tile vetorial (KB) para mostrar antes de baixar. */
export const estimateMB = (count) => Math.max(1, Math.round((count * 22) / 1024));

/**
 * Baixa os tiles (o service worker do app guarda cada um no celular).
 * template: "https://.../{z}/{x}/{y}.pbf"
 */
export async function downloadTiles(tiles, template, { onProgress, signal, concurrency = 6 } = {}) {
  let done = 0, bytes = 0, failed = 0, i = 0;
  const worker = async () => {
    while (i < tiles.length) {
      if (signal?.aborted) return;
      const [z, x, y] = tiles[i++];
      const url = template.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      try {
        const res = await fetch(url, { signal, mode: 'cors' });
        if (res.ok) bytes += (await res.arrayBuffer()).byteLength;
        else if (res.status !== 204 && res.status !== 404) failed++;
      } catch (e) {
        if (signal?.aborted) return;
        failed++;
      }
      done++;
      if (done % 10 === 0 || done === tiles.length) onProgress?.({ done, total: tiles.length, bytes, failed });
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (signal?.aborted) throw new DOMException('cancelado', 'AbortError');
  try { await navigator.storage?.persist?.(); } catch { /* opcional */ }
  return { done, total: tiles.length, bytes, failed };
}

// ---------------------------------------------------------------- viagem salva no aparelho (IndexedDB)

function db() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('viaz', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function kv(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}
export const idbGet = (k) => kv('readonly', (s) => s.get(k)).catch(() => null);
export const idbSet = (k, v) => kv('readwrite', (s) => s.put(v, k)).catch(() => null);
export const idbDel = (k) => kv('readwrite', (s) => s.delete(k)).catch(() => null);

/** Guarda a viagem atual (para continuar mesmo sem internet ou se o app fechar). */
export async function saveTrip(trip) {
  // objetos com funções/índices não podem ir para o IndexedDB
  const clean = JSON.parse(JSON.stringify(trip, (k, v) => (k === 'index' ? undefined : v)));
  await idbSet('viagem', { ...clean, savedAt: Date.now() });
}
export async function loadTrip() {
  const t = await idbGet('viagem');
  if (!t || Date.now() - t.savedAt > 3 * 24 * 3600e3) return null;
  return t;
}
export const clearTrip = () => idbDel('viagem');

// ---------------------------------------------------------------- sinal de celular

/**
 * Trechos com provável falta de sinal: pontos da rota a mais de `farKm` de qualquer sede de município
 * (as antenas ficam perto das cidades). É uma estimativa: quase sempre há antenas em distritos e na beira da BR.
 */
export function likelyNoSignal(route, munDb, { step = 3000, farKm = 28, minLen = 20000 } = {}) {
  if (!munDb) return [];
  const out = [];
  let cur = null;
  for (let d = 0; d <= route.geomDistance; d += step) {
    const p = pointAtDistance(route.coords, route.cum, d).point;
    const far = !nearestCity(munDb, p, farKm);
    if (far) {
      if (cur && d - cur.to <= step) cur.to = d;
      else { cur = { from: d, to: d, kind: 'estimado' }; out.push(cur); }
    } else cur = null;
  }
  return out.filter((s) => s.to - s.from >= minLen).map((s) => ({ ...s, length: s.to - s.from }));
}

const SIGNAL_KEY = 'semSinal';

/** Marca onde o sinal caiu (chamado durante a navegação quando o celular fica offline). */
export function recordNoSignal(coord) {
  const list = load(SIGNAL_KEY, []) || [];
  const last = list[list.length - 1];
  if (last && haversine(last.c, coord) < 800) return;
  list.push({ c: coord.map((v) => Math.round(v * 1e5) / 1e5), t: Date.now() });
  save(SIGNAL_KEY, list.slice(-3000));
}

/** Trechos da rota onde você já ficou sem sinal antes. */
export function knownNoSignal(route, index = new LineIndex(route.coords, route.cum)) {
  const pts = (load(SIGNAL_KEY, []) || []).map((p) => index.nearest(p.c, 400)).filter(Boolean).map((n) => n.along).sort((a, b) => a - b);
  const out = [];
  for (const a of pts) {
    const last = out[out.length - 1];
    if (last && a - last.to < 3000) last.to = a;
    else out.push({ from: a, to: a, kind: 'registrado' });
  }
  return out.map((s) => ({ ...s, from: s.from - 500, to: s.to + 500, length: s.to - s.from + 1000 }));
}

/** Endereço dos tiles do mapa padrão (OpenFreeMap) — o mesmo que o mapa usa. */
export async function vectorTemplate() {
  const res = await fetch('https://tiles.openfreemap.org/planet');
  if (!res.ok) throw new Error('Servidor do mapa indisponível');
  const j = await res.json();
  return { template: j.tiles[0], maxzoom: j.maxzoom || 14 };
}
