import { describe, it, expect, beforeEach } from 'vitest';
import { parseDirection, osmCameraApplies, radarsAlongRoute, cameraLabel } from '../src/services/radars.js';
import { kmDirection } from '../src/services/safety.js';
import { inferredLimit, SpeedLimitProvider } from '../src/services/overpass.js';
import { destination } from '../src/lib/geo.js';
import { straightRoute } from './helpers.js';

describe('radares no sentido certo', () => {
  const route = straightRoute({ km: 30, stepKm: 10 }); // indo para o norte
  const start = route.coords[0];
  // rodovia com km crescendo para o norte: quem vai pela rota anda no sentido "crescente"
  const at = (m, side = 0) => destination(destination(start, 0, m), 90, side);
  const radar = (m, km, sentido, vl = 80, extra = {}) => {
    const [lon, lat] = at(m, extra.side || 6);
    return [lon, lat, 163, 'MS', km, sentido, vl, extra.vp ?? vl, extra.tipo ?? 0, extra.marginal ?? 0];
  };

  it('lê a tag direction do OpenStreetMap', () => {
    expect(parseDirection('forward')).toBe('forward');
    expect(parseDirection('NE')).toBe(45);
    expect(parseDirection('SO')).toBe(225);
    expect(parseDirection('270')).toBe(270);
    expect(parseDirection('both')).toBe('both');
    expect(parseDirection('')).toBeNull();
  });

  it('descarta radar da ANTT do outro sentido e mantém o seu', () => {
    const json = { radares: [radar(5000, 405, 1), radar(5000, 405, 2, 60, { side: -25 }), radar(15000, 415, 1, 100), radar(15200, 415.2, 2, 60, { side: -25 })] };
    const cams = radarsAlongRoute(route, json, [], undefined, []);
    expect(cams.map((c) => c.maxspeed)).toEqual([80, 100]);
    expect(cams.every((c) => c.source === 'antt' && c.dirKnown)).toBe(true);
  });

  it('na volta (km diminuindo) fica com os do sentido decrescente', () => {
    const json = { radares: [radar(5000, 425, 2, 60), radar(5000, 425, 1, 80, { side: -25 }), radar(15000, 415, 2, 40, { tipo: 1 }), radar(15100, 414.9, 1, 80, { side: -25 })] };
    const cams = radarsAlongRoute(route, json, [], undefined, []);
    expect(cams.map((c) => c.maxspeed)).toEqual([60, 40]);
    expect(cameraLabel(cams[1]).label).toBe('Lombada eletrônica 40 km/h');
  });

  it('usa o limite de pesados para caminhão e ônibus', () => {
    const json = { radares: [radar(5000, 405, 0, 80, { vp: 60 })] };
    expect(radarsAlongRoute(route, json, [], undefined, [], { heavy: true })[0].maxspeed).toBe(60);
    expect(radarsAlongRoute(route, json, [], undefined, [], { heavy: false })[0].maxspeed).toBe(80);
  });

  it('ignora radar de pista marginal afastada e radar longe da estrada', () => {
    const json = { radares: [radar(5000, 405, 0, 60, { marginal: 1, side: 30 }), radar(8000, 408, 0, 60, { side: 200 })] };
    expect(radarsAlongRoute(route, json, [], undefined, [])).toHaveLength(0);
  });

  it('o ponto do OpenStreetMap no mesmo lugar de um radar da ANTT é descartado', () => {
    const json = { radares: [radar(5000, 405, 1)] };
    const osm = [{ id: 'n1', coord: at(5050, 3), along: 5050, maxspeed: 60, direction: '', offset: 3, side: 'direita', routeBrg: 0 }];
    const cams = radarsAlongRoute(route, json, osm, undefined, []);
    expect(cams).toHaveLength(1);
    expect(cams[0].source).toBe('antt');
  });

  it('radar do OpenStreetMap: vale o do seu sentido, não o da outra pista', () => {
    const base = { offset: 0.5, side: 'direita', routeBrg: 0 };
    expect(osmCameraApplies({ ...base, direction: '' })).toBe(true);
    expect(osmCameraApplies({ ...base, direction: 'forward', wayBrg: 2 })).toBe(true);
    expect(osmCameraApplies({ ...base, direction: 'forward', wayBrg: 181 })).toBe(false);
    expect(osmCameraApplies({ ...base, direction: 'backward', wayBrg: 181 })).toBe(true);
    expect(osmCameraApplies({ ...base, direction: 'S' })).toBe(false);
    expect(osmCameraApplies({ ...base, direction: '10' })).toBe(true);
    // fora da via, do lado esquerdo e afastado: pista do outro sentido
    expect(osmCameraApplies({ direction: '', offset: 22, side: 'esquerda', routeBrg: 0 })).toBe(false);
    expect(osmCameraApplies({ direction: '', offset: 8, side: 'direita', routeBrg: 0 })).toBe(true);
  });

  it('sentido da rodovia não se confunde quando o km recomeça na divisa', () => {
    const hits = [
      { br: 116, km: 320, along: 0 }, { br: 116, km: 325, along: 5000 }, { br: 116, km: 330, along: 10000 },
      { br: 116, km: 1, along: 14000 }, { br: 116, km: 6, along: 19000 }, { br: 116, km: 11, along: 24000 },
    ];
    expect(kmDirection(hits, 116, 12000)).toBe('crescente');
    expect(kmDirection(hits, 116, 20000)).toBe('crescente');
    expect(kmDirection(hits.map((h) => ({ ...h, km: -h.km })), 116, 12000)).toBe('decrescente');
  });
});

describe('limite de velocidade sem placa no mapa', () => {
  it('usa o Código de Trânsito só em rodovia', () => {
    expect(inferredLimit({ highway: 'trunk', ref: 'BR-163', oneway: 'yes' })).toBe(110);
    expect(inferredLimit({ highway: 'primary', ref: 'BR-262' })).toBe(100);
    expect(inferredLimit({ highway: 'primary', ref: 'BR-262' }, true)).toBe(90);
    expect(inferredLimit({ highway: 'unclassified', surface: 'unpaved' })).toBe(60);
    expect(inferredLimit({ highway: 'primary', ref: 'BR-163', name: 'Avenida Costa e Silva' })).toBeNull();
    expect(inferredLimit({ highway: 'primary' })).toBeNull();
    expect(inferredLimit({ highway: 'trunk_link', ref: 'BR-163' })).toBeNull();
  });

  it('a placa marcada no mapa vence o limite estimado', () => {
    const route = straightRoute({ km: 10, stepKm: 5 });
    const sl = new SpeedLimitProvider(route);
    const geom = (a, b) => [a, b].map((m) => { const [lon, lat] = destination(route.coords[0], 0, m); return { lon, lat }; });
    sl.addWays([
      { geometry: geom(0, 10000), tags: { highway: 'trunk', ref: 'BR-163' } },
      { geometry: geom(4000, 6000), tags: { highway: 'trunk', ref: 'BR-163', maxspeed: '80' } },
    ]);
    expect(sl.limitAt(2000)).toBe(100);
    expect(sl.inferredAt(2000)).toBe(true);
    expect(sl.limitAt(5000)).toBe(80);
    expect(sl.inferredAt(5000)).toBe(false);
  });
});
