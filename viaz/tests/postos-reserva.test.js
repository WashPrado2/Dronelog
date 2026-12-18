import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import { featuresFromPlaces, mergeLocalFeatures, splitAddr, brandFromName, localRouteFeatures } from '../src/services/routePlaces.js';
import { buildIndex, leavesAlongLine, _resetLocalSearch } from '../src/services/localSearch.js';
import { pointAtDistance, destination } from '../src/lib/geo.js';
import { straightRoute } from './helpers.js';

const route = straightRoute({ km: 100, stepKm: 50 });
const at = (km, offsetM = 0, lado = 90) => destination(pointAtDistance(route.coords, route.cum, km * 1000).point, lado, offsetM);
const lugar = (id, name, cat, coord, extra = {}) => ({ id, name, cat, coord, city: 'Cidade', uf: 'MS', conf: 7, addr: '', ...extra });

describe('postos da base do VIAZ (reserva do mapa)', () => {
  it('monta os postos no formato do mapa, com lado, distância, marca e endereço', () => {
    const f = featuresFromPlaces(route, [
      lugar('a', 'Auto Posto Ipiranga Trevo', 'Posto de combustível', at(10, 30, 90), { addr: 'BR-163, km 12' }),
      lugar('b', 'Posto Bom Jesus', 'Posto de combustível', at(40, 60, 270), { addr: 'Av. Brasil, 1200 - Centro' }),
      lugar('c', 'Posto Longe', 'Posto de combustível', at(60, 3000)),
    ]);
    expect(f.stations).toHaveLength(2);
    const [a, b] = f.stations;
    expect(a).toMatchObject({ name: 'Auto Posto Ipiranga Trevo', brand: 'Ipiranga', side: 'direita', city: 'Cidade', number: '', open24: false, tags: {}, source: 'viaz' });
    expect(a.along).toBeCloseTo(10000, -2);
    expect(a.offset).toBeLessThan(40);
    expect(b).toMatchObject({ brand: '', side: 'esquerda', street: 'Av. Brasil', number: '1200' });
    expect(f).toMatchObject({ partial: true, local: true, bumps: [], roadSegs: [], cameras: [] });
  });

  it('junta o mesmo posto repetido e prefere o nome sem acento quebrado', () => {
    const f = featuresFromPlaces(route, [
      lugar('a', 'A P SÃ¿O TOMÃ¿', 'Posto de combustível', at(20, 20), { conf: 9 }),
      lugar('b', 'Posto São Tomé (BR)', 'Posto de combustível', at(20.03, 25), { conf: 6 }),
    ]);
    expect(f.stations).toHaveLength(1);
    expect(f.stations[0]).toMatchObject({ name: 'Posto São Tomé (BR)', brand: 'Petrobras' });
  });

  it('marca o posto que tem restaurante ou conveniência do lado (bom para parar e comer)', () => {
    const f = featuresFromPlaces(route, [
      lugar('a', 'Posto Trevão', 'Posto de combustível', at(30, 20)),
      lugar('b', 'Churrascaria do Trevão', 'Restaurante', at(30.05, 40)),
      lugar('c', 'Posto Sozinho', 'Posto de combustível', at(70, 20)),
      lugar('d', 'Hotel Estrada', 'Hotel', at(71, 1500)),
      lugar('e', 'Hospital Regional', 'Hospital', at(80, 3000)),
      lugar('f', 'Motel Paradise', 'Hospedagem', at(72, 200)),
      lugar('g', 'Chácara Nosso Recanto', 'Hospedagem', at(73, 200)),
      lugar('h', 'Casa Grande Hotel', 'Hotel', at(74, 200)),
    ]);
    expect(f.stations.map((s) => [s.name, s.restaurant])).toEqual([['Posto Trevão', true], ['Posto Sozinho', false]]);
    expect(f.restaurants).toHaveLength(1);
    expect(f.hotels.map((h) => h.name)).toEqual(['Hotel Estrada', 'Casa Grande Hotel']);
    expect(f.hospitals[0].name).toBe('Hospital Regional');
  });

  it('lê endereço e marca', () => {
    expect(splitAddr('Rua 14 de Julho, 100')).toEqual({ street: 'Rua 14 de Julho', number: '100' });
    expect(splitAddr('Av. Reinaldo de Oliveira Pinto 160 P a S')).toEqual({ street: 'Av. Reinaldo de Oliveira Pinto', number: '160' });
    expect(splitAddr('BR 153 KM 692').number).toBe('');
    expect(splitAddr('Rodovia BR-163, km 25').number).toBe('');
    expect(splitAddr('Rua 14 de Julho')).toEqual({ street: 'Rua 14 de Julho', number: '' });
    expect(splitAddr('Rua 14 de Julho 350')).toEqual({ street: 'Rua 14 de Julho', number: '350' });
    expect(brandFromName('Posto Shell Select')).toBe('Shell');
    expect(brandFromName('Posto Ale')).toBe('Ale');
    expect(brandFromName('Posto Alegria')).toBe('');
  });

  it('com o mapa pela metade, completa só os trechos que faltaram', () => {
    const mapa = {
      stations: [{ id: 'osm1', along: 10000, coord: at(10, 20) }],
      restaurants: [], hotels: [], hospitals: [], bumps: [{ id: 'b' }],
      partial: true, missingKm: 30, gaps: [[50000, 80000]],
    };
    const local = featuresFromPlaces(route, [
      lugar('a', 'Mesmo posto', 'Posto de combustível', at(10.02, 30)), // já veio do mapa
      lugar('b', 'Posto no trecho bom', 'Posto de combustível', at(30, 20)), // o mapa respondeu aqui
      lugar('c', 'Posto no buraco', 'Posto de combustível', at(60, 20)),
    ]);
    const m = mergeLocalFeatures(mapa, local);
    expect(m.stations.map((s) => s.name || s.id)).toEqual(['osm1', 'Posto no buraco']);
    expect(m.bumps).toEqual(mapa.bumps);
    expect(m.localExtra).toBe(true);
    // mapa completo: nada muda
    const full = { ...mapa, partial: false };
    expect(mergeLocalFeatures(full, local)).toBe(full);
  });
});

describe('pedaços da base ao longo da rota', () => {
  const RAIZ = [-74.1, -34.0, 40.0];
  const chave = (lon, lat, d) => {
    let k = '', x0 = RAIZ[0], y0 = RAIZ[1], s = RAIZ[2];
    for (let i = 0; i < d; i++) { s /= 2; const bx = lon >= x0 + s ? 1 : 0, by = lat >= y0 + s ? 1 : 0; x0 += bx * s; y0 += by * s; k += String(bx + 2 * by); }
    return { k, x0, y0 };
  };
  const cats = [['Lugar', '📍'], ['Posto de combustível', '⛽'], ['Restaurante', '🍽️'], ['Igreja', '⛪']];
  const start = route.coords[0];
  const A = chave(start[0], start[1], 9);
  const B = chave(route.coords[route.coords.length - 1][0], route.coords[route.coords.length - 1][1], 9);
  const LONGE = chave(-46.63, -23.55, 9);
  const INDEX = { v: 't1', raiz: RAIZ, unid: 1e5, cats, t: { [A.k]: [2, 0, 10], [B.k]: [1, 0, 10], [LONGE.k]: [1, 0, 10] } };
  const tile = (T, places) => ({ o: [T.x0, T.y0], l: [['Campo Grande', 'MS']], p: places.map(([n, c, coord, conf]) => [n, c, Math.round((coord[0] - T.x0) * 1e5), Math.round((coord[1] - T.y0) * 1e5), 0, conf, '']), s: [] });
  const TILES = {
    [A.k]: tile(A, [['Posto Saída', 1, at(1, 30), 8], ['Igreja Matriz', 3, at(1.5, 30), 8]]),
    [B.k]: tile(B, [['Posto Chegada', 1, at(99, 30), 8]]),
    [LONGE.k]: tile(LONGE, [['Posto São Paulo', 1, [-46.63, -23.55], 8]]),
  };
  const resp = (obj, gz = true) => {
    const u8 = gz ? gzipSync(strToU8(JSON.stringify(obj))) : strToU8(JSON.stringify(obj));
    return { ok: true, status: 200, json: async () => obj, arrayBuffer: async () => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length) };
  };
  let calls;
  beforeEach(() => {
    _resetLocalSearch();
    calls = [];
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      calls.push(String(url));
      const path = String(url).replace(/^.*\/lugares\//, '').replace(/\?.*$/, '');
      if (path === 'index.json') return resp(INDEX, false);
      const k = path.match(/^t\/(\d+)\.bin$/)?.[1];
      return TILES[k] ? resp(TILES[k]) : { ok: false, status: 404 };
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('pega só os pedaços por onde a rota passa', () => {
    const idx = buildIndex(INDEX);
    const ks = leavesAlongLine(idx, route.coords).map((L) => L.k);
    expect(ks).toContain(A.k);
    expect(ks).toContain(B.k);
    expect(ks).not.toContain(LONGE.k);
  });

  it('baixa os pedaços do caminho e devolve só postos, restaurantes, hotéis e hospitais', async () => {
    const f = await localRouteFeatures(route);
    expect(f.stations.map((s) => s.name)).toEqual(['Posto Saída', 'Posto Chegada']);
    expect(calls.some((u) => u.includes(LONGE.k))).toBe(false);
  });

  it('sem a base (fora do ar), avisa com erro em vez de dizer que não há postos', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => (String(url).endsWith('index.json') || String(url).includes('index.json') ? resp(INDEX, false) : { ok: false, status: 500 })));
    await expect(localRouteFeatures(route)).rejects.toThrow(/indisponível/);
  });
});
