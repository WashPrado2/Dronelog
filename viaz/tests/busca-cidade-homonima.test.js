import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import { detectCity, searchLocal, _resetLocalSearch } from '../src/services/localSearch.js';
import { buildMunicipios } from '../src/services/municipios.js';

// Duas cidades chamadas Palmas: a capital do Tocantins e uma no Paraná (mais perto de Campo Grande)
const CG = [-54.6201, -20.4428];
const TO = [-48.3336, -10.1844];
const PR = [-51.9908, -26.4839];
const db = buildMunicipios({ dados: [
  [5002704, 'Campo Grande', 'MS', CG[1], CG[0], 1],
  [1721000, 'Palmas', 'TO', TO[1], TO[0], 1],
  [4117602, 'Palmas', 'PR', PR[1], PR[0], 0],
] });

const RAIZ = [-74.1, -34.0, 40.0];
const U = 1e5;
function chave(lon, lat, d) {
  let k = '', x0 = RAIZ[0], y0 = RAIZ[1], s = RAIZ[2];
  for (let i = 0; i < d; i++) { s /= 2; const bx = lon >= x0 + s ? 1 : 0, by = lat >= y0 + s ? 1 : 0; x0 += bx * s; y0 += by * s; k += String(bx + 2 * by); }
  return { k, x0, y0 };
}
const tile = (T, city, uf, places) => ({
  o: [T.x0, T.y0], l: [[city, uf]], s: [],
  p: places.map(([n, cat, [lon, lat]]) => [n, cat, Math.round((lon - T.x0) * U), Math.round((lat - T.y0) * U), 0, 8, '']),
});
const KTO = chave(TO[0], TO[1], 8), KPR = chave(PR[0], PR[1], 8);
const INDEX = { v: 't1', raiz: RAIZ, unid: U, cats: [['Lugar', '📍'], ['Hotel', '🏨']], t: { [KTO.k]: [1, 0, 30], [KPR.k]: [1, 0, 30] } };
const TILES = {
  [KTO.k]: tile(KTO, 'Palmas', 'TO', [['Pousada do Rio', 1, [TO[0] + 0.01, TO[1]]]]),
  [KPR.k]: tile(KPR, 'Palmas', 'PR', [['Pousada do Rio', 1, [PR[0] + 0.01, PR[1]]]]),
};
const resp = (obj, gz = true) => {
  const u8 = gz ? gzipSync(strToU8(JSON.stringify(obj))) : strToU8(JSON.stringify(obj));
  return { ok: true, status: 200, json: async () => obj, arrayBuffer: async () => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length) };
};

describe('cidade com o mesmo nome de outra (Palmas-TO e Palmas-PR)', () => {
  beforeEach(() => {
    _resetLocalSearch();
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const path = String(url).replace(/^.*\/lugares\//, '').replace(/\?.*$/, '');
      if (path === 'index.json') return resp(INDEX, false);
      const k = path.match(/^t\/(\d+)\.bin$/)?.[1];
      return TILES[k] ? resp(TILES[k]) : { ok: false, status: 404 };
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('longe das duas, fica com a capital e guarda a outra', () => {
    const r = detectCity(['palmas'], db, CG);
    expect(r.city.uf).toBe('TO');
    expect(r.alt.uf).toBe('PR');
    expect(detectCity(['palmas', 'pr'], db, CG)).toMatchObject({ city: { uf: 'PR' }, alt: null });
  });

  it('perto de uma delas, fica com a de perto', () => {
    expect(detectCity(['palmas'], db, [PR[0] + 0.3, PR[1]]).city.uf).toBe('PR');
  });

  it('"pousada do rio, palmas" saindo de Campo Grande mostra a de Palmas-TO primeiro e também a do Paraná', async () => {
    const r = await searchLocal('pousada do rio, palmas', { near: CG, db });
    expect(r.map((x) => x.sub || x.subtitle || '').join(' | ')).toMatch(/TO/);
    expect(r[0].coord[1]).toBeCloseTo(TO[1], 1);
    expect(r.some((x) => Math.abs(x.coord[1] - PR[1]) < 0.1)).toBe(true);
  });

  it('sem vírgula ("pousada do rio palmas") também procura nas duas', async () => {
    const r = await searchLocal('pousada do rio palmas', { near: CG, db });
    expect(r[0].coord[1]).toBeCloseTo(TO[1], 1);
    expect(r.some((x) => Math.abs(x.coord[1] - PR[1]) < 0.1)).toBe(true);
  });
});
