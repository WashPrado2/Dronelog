import { describe, it, expect } from 'vitest';
import { haversine, bearing, destination, cumulativeDistances, nearestOnLine, LineIndex, simplify, pointAtDistance, sliceByDistance, parseLatLon, angleDiff, sideOf } from '../src/lib/geo.js';

describe('geo', () => {
  it('haversine: 1 grau de latitude ≈ 111,2 km', () => {
    expect(haversine([0, 0], [0, 1])).toBeCloseTo(111195, -2);
  });
  it('Campo Grande → Palmas em linha reta ≈ 1.300 km', () => {
    const d = haversine([-54.6295, -20.4486], [-48.3558, -10.24]) / 1000;
    expect(d).toBeGreaterThan(1250);
    expect(d).toBeLessThan(1350);
  });
  it('destination e bearing são consistentes', () => {
    const a = [-48, -15];
    const b = destination(a, 60, 10000);
    expect(haversine(a, b)).toBeCloseTo(10000, -1);
    expect(bearing(a, b)).toBeCloseTo(60, 0);
  });
  it('angleDiff', () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(90, 270)).toBe(180);
  });
  it('LineIndex encontra o mesmo ponto que a busca linear', () => {
    const line = [];
    let p = [-50, -20];
    for (let i = 0; i < 2000; i++) { p = destination(p, 30 + 40 * Math.sin(i / 50), 300); line.push(p); }
    const cum = cumulativeDistances(line);
    const idx = new LineIndex(line, cum);
    for (let k = 0; k < 50; k++) {
      const q = destination(line[(k * 37) % line.length], 120, 50 + k * 7);
      const a = nearestOnLine(q, line, cum);
      const b = idx.nearest(q, 2000);
      expect(b).not.toBeNull();
      expect(b.dist).toBeCloseTo(a.dist, 3);
      expect(b.along).toBeCloseTo(a.along, 0);
    }
  });
  it('simplify mantém pontas e reduz pontos de reta', () => {
    const line = Array.from({ length: 100 }, (_, i) => destination([-50, -20], 0, i * 100));
    const s = simplify(line, 5);
    expect(s.length).toBe(2);
    expect(s[0]).toEqual(line[0]);
    expect(s[1]).toEqual(line[99]);
  });
  it('pointAtDistance e sliceByDistance', () => {
    const line = Array.from({ length: 11 }, (_, i) => destination([-50, -20], 90, i * 1000));
    const cum = cumulativeDistances(line);
    const p = pointAtDistance(line, cum, 2500);
    expect(haversine(line[0], p.point)).toBeCloseTo(2500, -1);
    const sl = sliceByDistance(line, cum, 2500, 5500);
    expect(haversine(sl[0], sl[sl.length - 1])).toBeCloseTo(3000, -1);
  });
  it('lado da via', () => {
    const a = [-50, -20], b = destination(a, 0, 1000);
    expect(sideOf(destination(a, 90, 50), a, b)).toBe('direita');
    expect(sideOf(destination(a, 270, 50), a, b)).toBe('esquerda');
  });
  it('lê coordenadas digitadas', () => {
    expect(parseLatLon('-20.46, -54.62')).toEqual([-54.62, -20.46]);
    expect(parseLatLon('-20,46 -54,62')).toEqual([-54.62, -20.46]);
    expect(parseLatLon('Palmas')).toBeNull();
  });
});
