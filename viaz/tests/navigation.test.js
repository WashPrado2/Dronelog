import { describe, it, expect } from 'vitest';
import { NavigationEngine, buildAlertItems } from '../src/services/navigation.js';
import { pointAtDistance, destination } from '../src/lib/geo.js';
import { straightRoute } from './helpers.js';

function drive(engine, route, { speedKmh = 100, from = 0, to = route.geomDistance, every = 100 } = {}) {
  const events = [];
  let last;
  engine.onEvent = (e) => events.push(e);
  for (let d = from; d <= to; d += every) {
    const p = pointAtDistance(route.coords, route.cum, d);
    last = engine.update({ coord: p.point, speed: speedKmh / 3.6, heading: p.bearing, accuracy: 5, timestamp: d * 10 });
  }
  return { events, last };
}

describe('navegação', () => {
  const route = straightRoute({ km: 30, stepKm: 10 });
  const features = {
    cameras: [{ id: 'cam1', along: 15000, coord: pointAtDistance(route.coords, route.cum, 15000).point, maxspeed: 80 }],
    bumps: [], tolls: [], hazards: [], roadSegs: [],
  };

  it('avisa o radar uma vez, com o limite, e bipa por excesso de velocidade', () => {
    const eng = new NavigationEngine(route, { items: buildAlertItems(features) });
    const { events } = drive(eng, route, { speedKmh: 100, to: 16000 });
    const alerts = events.filter((e) => e.type === 'alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].text).toMatch(/^Radar a .*Limite 80\. Reduza a velocidade$/);
    // avisa ~25 s antes: a 100 km/h, uns 700 m
    expect(alerts[0].dist).toBeGreaterThan(590); // amostras a cada 100 m
    expect(alerts[0].dist).toBeLessThan(720);
    expect(events.some((e) => e.type === 'camPassed')).toBe(true);
    expect(events.some((e) => e.type === 'overspeed' && e.camera)).toBe(true);
  });

  it('não bipa quem está dentro do limite', () => {
    const eng = new NavigationEngine(route, { items: buildAlertItems(features) });
    const { events } = drive(eng, route, { speedKmh: 80, to: 16000 });
    expect(events.some((e) => e.type === 'overspeed')).toBe(false);
    expect(events.find((e) => e.type === 'alert').text).toMatch(/Limite 80$/);
  });

  it('fala as manobras antes de chegar nelas e avisa a chegada', () => {
    const eng = new NavigationEngine(route, {});
    const { events, last } = drive(eng, route, { speedKmh: 100 });
    const voices = events.filter((e) => e.type === 'voice').map((e) => e.text);
    expect(voices.some((t) => /^Em 2 quilômetros, continue na BR-163/.test(t))).toBe(true);
    expect(events.some((e) => e.type === 'arrived')).toBe(true);
    expect(last.remaining).toBeLessThan(50);
  });

  it('não repete o mesmo aviso de manobra nem fala "Em 0 metros"', () => {
    // manobras a cada 250 m (cidade, trevos em sequência)
    const curta = straightRoute({ km: 3, stepKm: 0.25 });
    for (const [speedKmh, every] of [[100, 37], [60, 23], [30, 11], [110, 150]]) {
      const eng = new NavigationEngine(curta, {});
      const { events } = drive(eng, curta, { speedKmh, every });
      const voices = events.filter((e) => e.type === 'voice' && e.maneuver).map((e) => e.text);
      expect(voices.some((t) => /Em 0 metros/.test(t))).toBe(false);
      // mesma manobra não ganha dois "Em 200 metros" seguidos
      for (let i = 1; i < voices.length; i++) if (/^Em /.test(voices[i])) expect(voices[i]).not.toBe(voices[i - 1]);
      // no máximo um aviso por degrau (longe, perto, agora)
      expect(voices.length).toBeLessThanOrEqual(3 * curta.steps.length);
    }
  });

  it('calcula tempo restante e detecta saída da rota', () => {
    const eng = new NavigationEngine(route, {});
    const p = pointAtDistance(route.coords, route.cum, 15000);
    const st = eng.update({ coord: p.point, speed: 25, heading: 0, accuracy: 5 });
    expect(st.remaining).toBeCloseTo(15000, -2);
    expect(st.remainingTime).toBeCloseTo(route.duration / 2, -1);
    const events = [];
    eng.onEvent = (e) => events.push(e);
    const off = destination(p.point, 90, 500);
    for (let i = 0; i < 3; i++) eng.update({ coord: off, speed: 20, heading: 90, accuracy: 5 });
    expect(events.some((e) => e.type === 'offroute')).toBe(true);
  });

  it('mostra a distância restante na escala do roteador quando a linha desenhada é simplificada', () => {
    const r = { ...route, distance: route.geomDistance * 1.1 };
    const eng = new NavigationEngine(r, {});
    const p = pointAtDistance(r.coords, r.cum, 10000);
    const st = eng.update({ coord: p.point, speed: 25, heading: 0, accuracy: 5 });
    expect(st.remaining).toBeCloseTo(20000 * 1.1, -2);
  });
});
