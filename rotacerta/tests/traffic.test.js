import { describe, it, expect } from 'vitest';
import { analyzeDepartures, holidays, holidayContext, cityWeight } from '../src/services/traffic.js';
import { straightRoute } from './helpers.js';

describe('melhores horários', () => {
  it('feriados móveis (Páscoa 2027 = 28/03)', () => {
    const h = holidays(2027);
    const sexta = h.find((x) => x.name === 'Sexta-feira Santa').date;
    expect(sexta.getMonth()).toBe(2);
    expect(sexta.getDate()).toBe(26);
    expect(holidayContext(new Date(2026, 11, 24, 10)).kind).toBe('feriado'); // véspera de Natal conta como feriado
    expect(holidayContext(new Date(2026, 10, 14, 10)).kind).toBe('vespera'); // véspera de 15/11
  });
  it('peso das cidades grandes', () => {
    expect(cityWeight({ nome: 'São Paulo', uf: 'SP' })).toBe(1);
    expect(cityWeight({ nome: 'Palmas', uf: 'TO', capital: true })).toBe(0.3);
    expect(cityWeight({ nome: 'Coxim', uf: 'MS' })).toBe(0);
  });
  it('evita sair no horário de pico ao atravessar uma metrópole', () => {
    // 40 km lentos (urbanos) dentro de São Paulo
    const route = straightRoute({ km: 40, stepKm: 2, speedKmh: 30 });
    const cities = [{ nome: 'São Paulo', uf: 'SP', along: 20000 }];
    const start = new Date(2026, 11, 9, 0, 0); // quarta-feira
    const r = analyzeDepartures(route, cities, { start: new Date(Math.max(start, Date.now())), hours: 24 });
    expect(r.options.length).toBeGreaterThan(0);
    const peak = r.options.find((o) => o.depart.getHours() === 18);
    if (peak) {
      expect(r.best.duration).toBeLessThan(peak.duration);
      expect(peak.hotspots[0].city).toBe('São Paulo');
    }
    expect([18, 17, 7, 8]).not.toContain(r.best.depart.getHours());
  });
});
