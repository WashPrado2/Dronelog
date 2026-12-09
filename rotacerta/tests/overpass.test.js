import { describe, it, expect } from 'vitest';
import { processRouteElements, parseMaxspeed, SpeedLimitProvider, chunkLine } from '../src/services/overpass.js';
import { destination } from '../src/lib/geo.js';
import { straightRoute } from './helpers.js';

const node = (id, coord, tags) => ({ type: 'node', id, lat: coord[1], lon: coord[0], tags });
const way = (id, coords, tags) => ({ type: 'way', id, geometry: coords.map(([lon, lat]) => ({ lat, lon })), tags });

describe('dados do OpenStreetMap ao longo da rota', () => {
  const route = straightRoute({ km: 50 });
  const at = (km, side = 0, off = 0) => destination(destination(route.coords[0], 0, km * 1000), side, off);

  it('posiciona postos, radares, pedágios e lombadas', () => {
    const els = [
      node(1, at(10, 90, 40), { amenity: 'fuel', name: 'Posto Trevo', brand: 'Ipiranga' }),
      node(2, at(30, 270, 600), { amenity: 'fuel', name: 'Posto Longe' }),
      node(3, at(5, 90, 3000), { amenity: 'fuel', name: 'Fora da rota' }),
      node(4, at(20, 90, 10), { highway: 'speed_camera', maxspeed: '80' }),
      node(5, at(25, 90, 300), { highway: 'speed_camera' }), // longe demais da pista
      node(6, at(40, 90, 5), { barrier: 'toll_booth', name: 'Praça de Pedágio Km 40' }),
      node(7, at(12, 90, 3), { traffic_calming: 'bump' }),
    ];
    const r = processRouteElements(route, els);
    expect(r.stations.map((s) => s.name)).toEqual(['Posto Trevo', 'Posto Longe']);
    expect(r.stations[0].side).toBe('direita');
    expect(r.stations[1].side).toBe('esquerda');
    expect(r.stations[0].along).toBeCloseTo(10000, -2);
    expect(r.cameras).toHaveLength(1);
    expect(r.cameras[0].maxspeed).toBe(80);
    expect(r.tolls[0].name).toBe('Praça de Pedágio Km 40');
    expect(r.bumps).toHaveLength(1);
  });

  it('só conta trecho de terra que faz parte da rota (ignora estrada que cruza)', () => {
    const along = [at(20), at(22), at(24)];
    const crossing = [at(30, 90, 2000), at(30), at(30, 270, 2000)];
    const r = processRouteElements(route, [
      way(10, along, { highway: 'primary', surface: 'unpaved', ref: 'BR-235' }),
      way(11, crossing, { highway: 'unclassified', surface: 'dirt' }),
      way(12, [at(26), at(27)], { highway: 'primary', smoothness: 'very_bad' }),
    ]);
    expect(r.roadSegs).toHaveLength(2);
    expect(r.roadSegs[0].kind).toBe('terra');
    expect(r.roadSegs[0].length).toBeCloseTo(4000, -2);
    expect(r.roadSegs[1].kind).toBe('ruim');
  });

  it('lê a tag maxspeed', () => {
    expect(parseMaxspeed('80')).toBe(80);
    expect(parseMaxspeed('60 mph')).toBe(97);
    expect(parseMaxspeed('BR:urban')).toBeNull();
    expect(parseMaxspeed('none')).toBeNull();
  });

  it('limite de velocidade por trecho da rota', () => {
    const sl = new SpeedLimitProvider(route);
    sl.addWays([
      way(20, [at(0), at(10)], { highway: 'trunk', maxspeed: '110' }),
      way(21, [at(10), at(12)], { highway: 'trunk', maxspeed: '60', 'maxspeed:forward': '50' }),
      way(22, [at(5, 90, 2000), at(5), at(5, 270, 2000)], { highway: 'residential', maxspeed: '30' }), // cruza a rota
    ]);
    expect(sl.limitAt(5000)).toBe(110);
    expect(sl.limitAt(11000)).toBe(50);
    expect(sl.limitAt(30000)).toBeNull();
  });

  it('divide linhas longas para consultas menores', () => {
    const line = Array.from({ length: 1001 }, (_, i) => [i, 0]);
    const ch = chunkLine(line, 350);
    expect(ch.length).toBe(3);
    expect(ch[0][350]).toEqual(ch[1][0]);
    expect(ch[2][ch[2].length - 1]).toEqual([1000, 0]);
  });
});
