import { describe, it, expect } from 'vitest';
import { normalizeOsrm, labelRoutes, overlapRatio } from '../src/services/routing.js';
import { destination, LineIndex } from '../src/lib/geo.js';

function osrmLeg(start, bearingDeg, km, firstType = 'depart') {
  const pts = Array.from({ length: km + 1 }, (_, i) => destination(start, bearingDeg, i * 1000));
  const half = Math.floor(km / 2);
  return {
    pts,
    leg: {
      summary: 'BR-163',
      steps: [
        { maneuver: { type: firstType, location: pts[0], bearing_after: bearingDeg }, name: '', ref: 'BR-163', distance: half * 1000, duration: half * 40, intersections: [{ classes: ['toll'] }] },
        { maneuver: { type: 'turn', modifier: 'right', location: pts[half] }, name: 'Avenida Brasil', ref: '', distance: (km - half) * 1000, duration: (km - half) * 120, intersections: [] },
        { maneuver: { type: 'arrive', location: pts[km] }, name: '', distance: 0, duration: 0 },
      ],
    },
  };
}

describe('normalização de rotas OSRM', () => {
  it('junta pernas criadas por ponto de passagem artificial', () => {
    const a = osrmLeg([-54.6, -20.4], 0, 10);
    const b = osrmLeg(a.pts[10], 0, 10);
    const r = normalizeOsrm({
      geometry: { coordinates: [...a.pts, ...b.pts.slice(1)] }, distance: 20000, duration: 1600, legs: [a.leg, b.leg],
    }, { userWaypoints: 0 });
    // sem "chegou à parada" nem nova partida no meio
    expect(r.steps.filter((s) => s.icon === 'arrive').length).toBe(1);
    expect(r.steps.filter((s) => s.icon === 'depart').length).toBe(1);
    // posições das manobras em ordem crescente
    for (let i = 1; i < r.steps.length; i++) expect(r.steps[i].startDist).toBeGreaterThanOrEqual(r.steps[i - 1].startDist);
    expect(r.hasToll).toBe(true);
    expect(r.urbanDist).toBeGreaterThan(0); // trecho a 30 km/h conta como cidade
    expect(r.mainRoads[0]).toBe('BR-163');
    expect(r.geomDistance).toBeCloseTo(20000, -2);
  });
  it('não repete "saia da rotatória" depois de "pegue a saída"', () => {
    const pts = Array.from({ length: 4 }, (_, i) => destination([-54.6, -20.4], 0, i * 1000));
    const r = normalizeOsrm({
      geometry: { coordinates: pts }, distance: 3000, duration: 300,
      legs: [{ steps: [
        { maneuver: { type: 'depart', location: pts[0] }, name: 'Rua A', distance: 1000, duration: 100 },
        { maneuver: { type: 'roundabout', exit: 2, modifier: 'straight', location: pts[1] }, name: 'Avenida B', distance: 300, duration: 30 },
        { maneuver: { type: 'exit roundabout', modifier: 'straight', location: pts[1] }, name: 'Avenida B', distance: 1700, duration: 170 },
        { maneuver: { type: 'arrive', location: pts[3] }, name: '', distance: 0, duration: 0 },
      ] }],
    });
    expect(r.steps.map((s) => s.type)).toEqual(['depart', 'roundabout', 'arrive']);
    expect(r.steps[1].distance).toBe(2000);
    expect(r.steps[1].text).toMatch(/2ª saída/);
  });

  it('mantém parada pedida pelo usuário', () => {
    const a = osrmLeg([-54.6, -20.4], 0, 10);
    const b = osrmLeg(a.pts[10], 0, 10);
    const r = normalizeOsrm({ geometry: { coordinates: [...a.pts, ...b.pts.slice(1)] }, distance: 20000, duration: 1600, legs: [a.leg, b.leg] }, { userWaypoints: 1 });
    expect(r.steps.some((s) => s.waypoint)).toBe(true);
  });
  it('rotula a mais rápida, a mais curta e sem pedágio', () => {
    const rs = labelRoutes([
      { id: 'a', duration: 100, distance: 1000, hasToll: true },
      { id: 'b', duration: 90, distance: 1200, hasToll: true },
      { id: 'c', duration: 120, distance: 900, hasToll: false },
    ]);
    expect(rs[0].id).toBe('b');
    expect(rs[0].tags).toContain('Mais rápida');
    expect(rs.find((r) => r.id === 'c').tags).toEqual(['Mais curta', 'Sem pedágio']);
  });
  it('mede sobreposição entre rotas', () => {
    const a = osrmLeg([-54.6, -20.4], 0, 30);
    const r1 = normalizeOsrm({ geometry: { coordinates: a.pts }, distance: 30000, duration: 2000, legs: [a.leg] });
    const r2 = normalizeOsrm({ geometry: { coordinates: a.pts.map((p) => destination(p, 90, 5000)) }, distance: 30000, duration: 2000, legs: [a.leg] });
    expect(overlapRatio(r1, new LineIndex(r1.coords, r1.cum))).toBe(1);
    expect(overlapRatio(r2, new LineIndex(r1.coords, r1.cum))).toBe(0);
  });
});
