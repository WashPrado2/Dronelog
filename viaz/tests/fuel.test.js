import { describe, it, expect } from 'vitest';
import { planRefuels, estimateTripFuel, ethanolVerdict, vehicleFromPreset, adjustedDuration, consumption } from '../src/services/fuel.js';

describe('combustível', () => {
  it('estima litros separando cidade e estrada', () => {
    const v = { ...vehicleFromPreset('popular'), city: 10, highway: 15 };
    const r = estimateTripFuel({ distance: 160000, urbanDist: 10000 }, v, 6);
    expect(r.liters).toBeCloseTo(10 / 10 + 150 / 15, 5);
    expect(r.cost).toBeCloseTo(r.liters * 6, 5);
  });
  it('etanol rende 70% no flex', () => {
    const v = vehicleFromPreset('popular');
    expect(consumption(v, 'E').highway).toBeCloseTo(v.highway * 0.7, 5);
    expect(ethanolVerdict(4.0, 6.0).best).toBe('E');
    expect(ethanolVerdict(4.5, 6.0).best).toBe('G');
  });
  it('caminhão limitado a 80 km/h demora mais', () => {
    const route = { duration: 3600, steps: [{ distance: 100000, duration: 3600 }] };
    expect(adjustedDuration(route, { maxSpeed: 80 })).toBeCloseTo(4500, 0);
  });
  it('plano: não para se chega com o tanque atual', () => {
    const p = planRefuels({ total: 300000, stations: [{ along: 100000, price: 5 }], kmPerL: 15, tank: 50, startLiters: 50 });
    expect(p.stops.length).toBe(0);
    expect(p.feasible).toBe(true);
  });
  it('plano: prefere o posto barato mais à frente e põe só o necessário no caro', () => {
    // tanque 50 L, 10 km/L → 450 km úteis (reserva de 5 L). Viagem de 1.000 km saindo com 20 L (150 km úteis).
    const stations = [
      { id: 'caro1', along: 100000, price: 6.5 },
      { id: 'barato', along: 400000, price: 5.5 },
      { id: 'caro2', along: 700000, price: 6.4 },
    ];
    const p = planRefuels({ total: 1000000, stations, kmPerL: 10, tank: 50, startLiters: 20, reserveLiters: 5, minPurchase: 0 });
    expect(p.feasible).toBe(true);
    expect(p.stops.map((s) => s.station.id)).toEqual(['caro1', 'barato', 'caro2']);
    const [s1, s2, s3] = p.stops;
    expect(s1.liters).toBeCloseTo(25, 0); // só o suficiente para chegar ao barato (30 L de consumo + 5 de reserva - 10 no tanque)
    expect(s2.liters).toBeCloseTo(45, 0); // enche no barato
    expect(s3.liters).toBeCloseTo(15, 0); // completa só o que falta até o destino
    expect(p.cost).toBeCloseTo(25 * 6.5 + 45 * 5.5 + 15 * 6.4, 0);
  });
  it('plano: com preços parecidos, poucas paradas e de tanque cheio', () => {
    // 1.500 km, posto a cada 50 km com preço entre 6,00 e 6,06 — antes virava um monte de paradas pequenas
    const stations = Array.from({ length: 29 }, (_, i) => ({ id: 'p' + i, along: (i + 1) * 50000, price: 6 + ((i * 37) % 7) / 100 }));
    const p = planRefuels({ total: 1500000, stations, kmPerL: 12.5, tank: 50, startLiters: 50, reserveLiters: 5 });
    expect(p.feasible).toBe(true);
    expect(p.stops.length).toBeLessThanOrEqual(3);
    for (const s of p.stops.slice(0, -1)) expect(s.liters).toBeGreaterThan(30);
    // o primeiro abastecimento não é logo na saída
    expect(p.stops[0].station.along).toBeGreaterThan(200000);
  });
  it('plano: avisa quando não alcança nenhum posto', () => {
    const p = planRefuels({ total: 900000, stations: [{ along: 600000, price: 5 }], kmPerL: 10, tank: 50, startLiters: 10, reserveLiters: 5 });
    expect(p.feasible).toBe(false);
    expect(p.warning).toMatch(/abaste/i);
  });
});
