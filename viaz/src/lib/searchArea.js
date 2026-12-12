import { load, save } from './storage.js';

/**
 * Em volta de onde a busca procura. Sem isso, "arena cachoeira" vira "uma arena na cidade de Cachoeira-BA".
 *
 * A região aproximada (~1 km) da última posição do GPS fica guardada só no aparelho: serve para a busca
 * funcionar quando o app abre sem localização (no iPhone, o GPS só liga depois de um toque).
 */
const KEY = 'regiao';
let lastSaved = null;

export function rememberRegion(coord) {
  if (!Array.isArray(coord) || !coord.every(Number.isFinite)) return;
  const c = [Math.round(coord[0] * 100) / 100, Math.round(coord[1] * 100) / 100];
  if (lastSaved && lastSaved[0] === c[0] && lastSaved[1] === c[1]) return;
  lastSaved = c;
  const old = load(KEY, null);
  if (Array.isArray(old) && old[0] === c[0] && old[1] === c[1]) return;
  save(KEY, c);
}

export function lastRegion() {
  const c = load(KEY, null);
  return Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) ? c : null;
}

/**
 * Devolve uma função near() para a busca. Ordem:
 * 1. GPS;
 * 2. o pedaço do mapa que a pessoa está olhando (zoom de cidade);
 * 3. liga o GPS e espera alguns segundos pela posição (menos tempo se já houver região guardada);
 * 4. última região conhecida.
 * near() devolve o ponto ou uma promessa dele (null se não houver nada).
 */
export function createNearResolver({
  getCoord, getMapCenter, startGps, gpsBlocked,
  region = lastRegion, waitMs = 7000, waitWithRegionMs = 2500, step = 200,
}) {
  let pending = null;
  let gaveUp = false;
  return function near() {
    const c = getCoord();
    if (c) return c;
    const m = getMapCenter();
    if (m) return m;
    if (gaveUp || gpsBlocked()) return region();
    startGps();
    if (!pending) {
      const limit = region() ? waitWithRegionMs : waitMs;
      const t0 = Date.now();
      pending = new Promise((resolve) => {
        const tick = () => {
          const got = getCoord();
          if (got) { pending = null; resolve(got); return; }
          if (gpsBlocked() || Date.now() - t0 >= limit) { pending = null; gaveUp = true; resolve(region()); return; }
          setTimeout(tick, step);
        };
        tick();
      });
    }
    return pending;
  };
}
