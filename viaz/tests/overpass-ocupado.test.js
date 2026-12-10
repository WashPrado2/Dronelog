// Servidor do OpenStreetMap (Overpass) ocupado: o app tenta outro servidor, divide o pedaço,
// tenta de novo e, se ainda faltar algo, busca só o que faltou na próxima vez.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fetchRouteFeatures, resetOverpassHealth } from '../src/services/overpass.js';
import { destination } from '../src/lib/geo.js';
import { finalizeRoute } from '../src/services/routing.js';

// rota em zigue-zague (não some ao simplificar): ~600 pontos → 3 pedaços de 250
function zigzagRoute(id) {
  const coords = [];
  let p = [-49.26, -16.68];
  for (let i = 0; i < 600; i++) {
    coords.push(destination(p, i % 2 ? 80 : 280, 300));
    p = destination(p, 0, 1000);
  }
  return finalizeRoute({ id, coords, distance: 600000, duration: 24000, steps: [], urbanDist: 0, traffic: [] });
}

const fuelAt = (id, coord) => ({ type: 'node', id, lat: coord[1], lon: coord[0], tags: { amenity: 'fuel', name: 'Posto ' + id } });
const ok = (elements) => ({ ok: true, status: 200, json: async () => ({ elements }) });
const busy = (status = 429) => ({ ok: false, status, json: async () => ({}) });
const noWait = () => Promise.resolve();

// o pedido traz a linha "lat,lon,..." do pedaço: devolve um posto no 1º ponto dele
function firstPoint(body) {
  const q = decodeURIComponent(String(body).replace(/^data=/, ''));
  const m = q.match(/around:1200,(-?[\d.]+),(-?[\d.]+)/);
  return [parseFloat(m[2]), parseFloat(m[1])];
}

let calls;
beforeEach(() => { resetOverpassHealth(); calls = []; });
afterEach(() => vi.unstubAllGlobals());

describe('Overpass ocupado', () => {
  it('servidor respondeu 429: vai para o próximo e carrega tudo', async () => {
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      calls.push(url);
      if (url.includes('overpass-api.de')) return busy(429);
      return ok([fuelAt(++n, firstPoint(opts.body))]);
    }));
    const r = await fetchRouteFeatures(zigzagRoute('a'), { wait: noWait });
    expect(r.partial).toBe(false);
    expect(r.stations.length).toBe(3);
    // depois do 429 o servidor ocupado fica de lado: não é chamado de novo a cada pedaço
    expect(calls.filter((u) => u.includes('overpass-api.de')).length).toBe(1);
  });

  it('pedaço pesado demais: divide ao meio e consegue', async () => {
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      const q = decodeURIComponent(String(opts.body));
      const pts = (q.match(/around:1200,([^)]*)\)/)[1].split(',').length) / 2;
      // só aceita pedaços pequenos (até 130 pontos)
      if (pts > 130) return { ok: true, status: 200, json: async () => ({ elements: [], remark: 'runtime error: Query timed out in "query" at line 3' }) };
      return ok([fuelAt(++n, firstPoint(opts.body))]);
    }));
    const r = await fetchRouteFeatures(zigzagRoute('b'), { wait: noWait });
    expect(r.partial).toBe(false);
    expect(r.stations.length).toBeGreaterThanOrEqual(3);
  });

  it('faltou um trecho: avisa quantos km e "Recarregar" busca só o que faltou', async () => {
    let n = 0, down = true;
    const route = zigzagRoute('c');
    const lastPiece = route.coords[route.coords.length - 1];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      calls.push(opts.body);
      const q = decodeURIComponent(String(opts.body));
      const hasEnd = q.includes(`${lastPiece[1].toFixed(5)},${lastPiece[0].toFixed(5)}`);
      if (down && hasEnd) return busy(504);
      return ok([fuelAt(++n, firstPoint(opts.body))]);
    }));
    const r1 = await fetchRouteFeatures(route, { wait: noWait });
    expect(r1.partial).toBe(true);
    expect(r1.missingKm).toBeGreaterThan(0);
    expect(r1.missingKm).toBeLessThan(250);
    expect(r1.stations.length).toBeGreaterThanOrEqual(2);

    // servidor voltou: só o pedaço que faltou é pedido de novo
    down = false;
    resetOverpassHealth();
    calls = [];
    const r2 = await fetchRouteFeatures(route, { wait: noWait });
    expect(r2.partial).toBe(false);
    expect(calls.length).toBeLessThanOrEqual(2);
    expect(r2.stations.length).toBeGreaterThan(r1.stations.length);
  });

  it('todos os servidores fora: mensagem clara (radares e pedágios oficiais continuam)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(fetchRouteFeatures(zigzagRoute('d'), { wait: noWait })).rejects.toThrow(/ANTT/);
  });
});
