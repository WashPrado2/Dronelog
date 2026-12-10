import { describe, it, expect } from 'vitest';
import { straightRoute } from './helpers.js';
import { planItinerary, routeClock, syntheticFuelStops, buildStopCandidates, remainingStopTime, timeAtAlong, LAWS } from '../src/services/itinerary.js';

const at = (h, m = 0, day = 7) => new Date(2026, 11, day, h, m).getTime(); // dezembro/2026, horário local
const hours = (ms) => ms / 3600e3;

describe('relógio da rota', () => {
  it('converte distância em tempo e volta', () => {
    const r = straightRoute({ km: 180, speedKmh: 90 });
    const c = routeClock(r);
    expect(c.at(90000)).toBeCloseTo(3600, -1);
    expect(c.after(0, 3600)).toBeCloseTo(90000, -2);
    expect(c.after(90000, 1e9)).toBe(r.geomDistance);
  });
});

describe('copiloto: carro', () => {
  it('viagem curta (2h) não tem paradas', () => {
    const r = straightRoute({ km: 180, speedKmh: 90 });
    const it2 = planItinerary({ route: r, depart: at(8) });
    expect(it2.stops).toHaveLength(0);
    expect(hours(it2.arrival - at(8))).toBeCloseTo(2, 1);
  });

  it('pausa a cada ~3h, almoço no horário e chegada soma as paradas', () => {
    const r = straightRoute({ km: 720, speedKmh: 90, stepKm: 20 }); // 8h dirigindo
    const it2 = planItinerary({ route: r, depart: at(6) });
    const types = it2.stops.flatMap((s) => s.types);
    expect(types).toContain('rest');
    expect(types).toContain('meal');
    // nenhum trecho com mais de 3h40 dirigindo sem parar
    for (const s of it2.stops) expect(s.legDrive).toBeLessThanOrEqual(3.67 * 3600);
    // e sem exagero: 8 h de estrada pedem 2 ou 3 paradas, não 5
    expect(it2.stops.length).toBeLessThanOrEqual(3);
    const meal = it2.stops.find((s) => s.types.includes('meal'));
    const mh = new Date(meal.arrive).getHours() + new Date(meal.arrive).getMinutes() / 60;
    expect(mh).toBeGreaterThanOrEqual(11.5);
    expect(mh).toBeLessThanOrEqual(14);
    expect(it2.arrival).toBeCloseTo(at(6) + (it2.driving + it2.stopped) * 1000, -3);
    expect(it2.stopped).toBeGreaterThan(45 * 60);
  });

  it('não para para almoçar logo depois de sair no horário do almoço', () => {
    const r = straightRoute({ km: 450, speedKmh: 90, stepKm: 15 });
    const it2 = planItinerary({ route: r, depart: at(12, 15) });
    expect(it2.stops.some((s) => s.types.includes('meal') && s.arrive < at(14))).toBe(false);
  });

  it('viagem de 23h: dorme à noite e chega no dia seguinte', () => {
    const r = straightRoute({ km: 1700, speedKmh: 75, stepKm: 25 }); // ~22h40
    const it2 = planItinerary({ route: r, depart: at(5) });
    const sleep = it2.stops.find((s) => s.types.includes('sleep'));
    expect(sleep).toBeTruthy();
    const sh = new Date(sleep.arrive).getHours();
    expect(sh >= 17 && sh <= 23).toBe(true);
    expect(new Date(sleep.depart).getHours()).toBe(5);
    expect(it2.nights).toBe(1);
    expect(new Date(it2.arrival).getDate()).toBe(8);
    expect(it2.costs.hotel).toBeGreaterThan(0);
  });

  it('sem pernoite: segue direto e avisa', () => {
    const r = straightRoute({ km: 1700, speedKmh: 75, stepKm: 25 });
    const it2 = planItinerary({ route: r, depart: at(5), prefs: { sleep: false, maxDriveDay: 30 } });
    expect(it2.nights).toBe(0);
    expect(it2.warnings.join(' ')).toMatch(/sem dormir/);
  });

  it('usa o posto do plano de abastecimento e junta com a pausa', () => {
    const r = straightRoute({ km: 400, speedKmh: 90, stepKm: 10 });
    const fuelStops = [{ along: 170000, liters: 30, cost: 180, station: { label: 'Posto Barato', price: 6, coord: [0, 0] } }];
    const it2 = planItinerary({ route: r, depart: at(14), fuelStops, prefs: { meals: false } });
    const fs = it2.stops.find((s) => s.types.includes('fuel'));
    expect(fs.along).toBe(170000);
    expect(fs.types).toContain('rest'); // abastece e já descansa (1h53 de direção)
    expect(it2.costs.fuel).toBe(180);
  });

  it('escolhe a cidade maior para dormir', () => {
    const r = straightRoute({ km: 1400, speedKmh: 90, stepKm: 20 });
    const cities = [
      { nome: 'Pequena', uf: 'GO', along: 1040000, dist: 500, coord: [0, 1], ibge: 1 },
      { nome: 'Grande', uf: 'GO', along: 1000000, dist: 500, coord: [0, 2], ibge: 2, capital: true },
    ];
    const cands = buildStopCandidates({ cities });
    const it2 = planItinerary({ route: r, depart: at(7), candidates: cands, prefs: { meals: false, restEvery: 6 } });
    const sleep = it2.stops.find((s) => s.types.includes('sleep'));
    expect(sleep.place.name).toBe('Grande-GO');
  });

  it('divide o custo entre os passageiros', () => {
    const r = straightRoute({ km: 720, speedKmh: 90 });
    const it2 = planItinerary({ route: r, depart: at(6), fuelCost: 400, tollCost: 60, prefs: { passengers: 4 } });
    expect(it2.costs.meals).toBe(it2.meals * 45 * 4);
    expect(it2.costs.perPerson).toBeCloseTo(it2.costs.total / 4, 5);
  });
});

describe('copiloto: caminhão (Lei 13.103)', () => {
  it('nunca passa de 5h30 dirigindo sem pausa de 30 min', () => {
    const r = straightRoute({ km: 1500, speedKmh: 70, stepKm: 10 });
    const it2 = planItinerary({ route: r, depart: at(5), kind: 'caminhao', prefs: { meals: false } });
    let cont = 0;
    for (const s of it2.stops) {
      cont += s.legDrive;
      expect(cont).toBeLessThanOrEqual(LAWS.caminhao.maxCont + 1);
      if (s.dur >= 30 * 60) cont = 0;
    }
    expect(it2.stops.some((s) => s.law)).toBe(true);
  });

  it('faz o descanso diário de 11h (dorme na cabine sem custo de hotel)', () => {
    const r = straightRoute({ km: 1800, speedKmh: 70, stepKm: 15 }); // ~25h45 de direção
    const it2 = planItinerary({ route: r, depart: at(5), kind: 'caminhao' });
    const sleep = it2.stops.find((s) => s.types.includes('sleep'));
    expect(sleep).toBeTruthy();
    expect(sleep.dur).toBeGreaterThanOrEqual(8 * 3600);
    expect(it2.costs.hotel).toBe(0);
    // dentro de 24h desde a saída houve pelo menos 11h de descanso somando as paradas
    const day1 = it2.stops.filter((s) => s.arrive < at(5) + 24 * 3600e3);
    const rest = day1.reduce((a, s) => a + (s.dur >= 30 * 60 ? Math.min(s.dur, (at(5) + 24 * 3600e3 - s.arrive) / 1000) : 0), 0);
    expect(rest).toBeGreaterThanOrEqual(11 * 3600 - 60);
  });
});

describe('utilidades do copiloto', () => {
  it('paradas de combustível aproximadas pela autonomia', () => {
    const st = syntheticFuelStops({ total: 1000000, kmPerL: 10, tank: 50, startLiters: 50 });
    expect(st.length).toBe(2); // 450 km por tanque
    expect(st[0].along).toBeLessThan(450000);
  });

  it('tempo restante de paradas e horário em um ponto', () => {
    const r = straightRoute({ km: 720, speedKmh: 90 });
    const it2 = planItinerary({ route: r, depart: at(6) });
    const s = it2.stops[0];
    expect(remainingStopTime(it2, 0)).toBeCloseTo(it2.stopped, 3);
    expect(remainingStopTime(it2, s.along + 1000)).toBeCloseTo(it2.stopped - s.dur, 3);
    const tEnd = timeAtAlong(it2, r, 1, r.geomDistance);
    expect(tEnd).toBeCloseTo(it2.arrival, -3);
  });
});

describe('copiloto: ajustes finos', () => {
  it('quem sai à noite roda umas 5 h antes de dormir (não para logo depois de sair)', () => {
    const r = straightRoute({ km: 1800, speedKmh: 90, stepKm: 50 });
    const it2 = planItinerary({ route: r, depart: at(18, 45), prefs: { meals: false } });
    const sleep = it2.stops.find((s) => s.types.includes('sleep'));
    const drove = (sleep.arrive - at(18, 45)) / 3600e3;
    expect(drove).toBeGreaterThan(4.2);
    const h = new Date(sleep.arrive).getHours();
    expect(h >= 22 || h <= 1).toBe(true);
  });

  it('abastecer perto da hora da pausa vira "abastecer + pausa" (uma parada só)', () => {
    const r = straightRoute({ km: 400, speedKmh: 90, stepKm: 20 });
    const fuelStops = [{ along: 150000, liters: 30, cost: 180, station: { label: 'Posto', price: 6, coord: [0, 0] } }];
    const it2 = planItinerary({ route: r, depart: at(7), fuelStops, prefs: { meals: false } });
    const f = it2.stops.find((s) => s.types.includes('fuel'));
    expect(f.types).toContain('rest');
    expect(it2.stops.filter((s) => s.types.includes('rest')).length).toBe(1); // abastecer+pausa e chega sem outra parada
  });

  it('faltando pouco à noite, segue até o destino em vez de dormir a 2 h de casa', () => {
    const r = straightRoute({ km: 900, speedKmh: 90, stepKm: 30 }); // 10 h
    const it2 = planItinerary({ route: r, depart: at(14), prefs: { meals: false } });
    expect(it2.nights).toBe(0);
    expect(new Date(it2.arrival).getDate()).toBe(8);
    expect(new Date(it2.arrival).getHours()).toBeLessThanOrEqual(1);
  });

  it('caminhão: descanso diário sempre de 11 h seguidas', () => {
    const r = straightRoute({ km: 1800, speedKmh: 80, stepKm: 50 });
    const it2 = planItinerary({ route: r, depart: at(5), kind: 'caminhao' });
    const sleeps = it2.stops.filter((s) => s.types.includes('sleep'));
    expect(sleeps.length).toBeGreaterThan(0);
    for (const s of sleeps) expect(s.dur).toBeGreaterThanOrEqual(11 * 3600 - 1);
  });
});
