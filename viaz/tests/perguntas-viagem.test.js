import { describe, it, expect } from 'vitest';
import { straightRoute } from './helpers.js';
import { planItinerary, mealsInTrip, mealWindow, defaultPrefs } from '../src/services/itinerary.js';
import { tripChoices } from '../src/components/tabs/Viagem.jsx';

const at = (h, m = 0, day = 7) => new Date(2026, 11, day, h, m).getTime();
const hourOf = (ms) => new Date(ms).getHours() + new Date(ms).getMinutes() / 60;

describe('horário das refeições escolhido pela pessoa', () => {
  it('almoço às 13h: para perto das 13h', () => {
    const r = straightRoute({ km: 720, speedKmh: 90, stepKm: 20 }); // 8h dirigindo
    const it2 = planItinerary({ route: r, depart: at(6), prefs: { lunchAt: 13 } });
    const meal = it2.stops.find((s) => s.mealKey === 'almoço');
    expect(meal).toBeTruthy();
    expect(hourOf(meal.arrive)).toBeGreaterThanOrEqual(12.25);
    expect(hourOf(meal.arrive)).toBeLessThanOrEqual(14.25);
    const meal11 = planItinerary({ route: r, depart: at(6), prefs: { lunchAt: 11 } }).stops.find((s) => s.mealKey === 'almoço');
    expect(hourOf(meal11.arrive)).toBeLessThan(hourOf(meal.arrive));
  });

  it('"não parar" para o almoço: só a janta', () => {
    const r = straightRoute({ km: 1300, speedKmh: 90, stepKm: 20 }); // ~14h30 dirigindo
    const it2 = planItinerary({ route: r, depart: at(6), prefs: { lunchAt: null, dinnerAt: 19, sleep: false } });
    expect(it2.stops.some((s) => s.mealKey === 'almoço')).toBe(false);
    const dinner = it2.stops.find((s) => s.mealKey === 'jantar');
    expect(dinner).toBeTruthy();
    expect(hourOf(dinner.arrive)).toBeGreaterThanOrEqual(18.25);
    expect(hourOf(dinner.arrive)).toBeLessThanOrEqual(20.25);
  });

  it('preferências antigas (sem horário escolhido) continuam com a janela de antes', () => {
    expect(mealWindow({ lunch: [11.5, 14] }, 'almoço')).toMatchObject({ a: 11.5, b: 14 });
    expect(mealWindow({ ...defaultPrefs(), lunchAt: 12 }, 'almoço')).toMatchObject({ a: 11.25, ideal: 12 });
    expect(mealWindow({ ...defaultPrefs(), dinnerAt: null }, 'jantar')).toBeNull();
  });
});

describe('pernoite ou ir direto', () => {
  it('ir direto não tem pernoite; dormir no caminho tem', () => {
    const r = straightRoute({ km: 1700, speedKmh: 75, stepKm: 25 }); // ~22h40
    const direct = planItinerary({ route: r, depart: at(5), prefs: { sleep: false } });
    const night = planItinerary({ route: r, depart: at(5), prefs: { sleep: true } });
    expect(direct.nights).toBe(0);
    expect(night.nights).toBe(1);
    expect(direct.arrival).toBeLessThan(night.arrival);
  });
});

describe('quando perguntar', () => {
  it('só pergunta das refeições que caem na viagem', () => {
    expect(mealsInTrip(at(8), at(9, 30))).toEqual({ lunch: false, dinner: false }); // viagem curta
    expect(mealsInTrip(at(8), at(16))).toEqual({ lunch: true, dinner: false });
    expect(mealsInTrip(at(15), at(23))).toEqual({ lunch: false, dinner: true });
    expect(mealsInTrip(at(6), at(10, 0, 8))).toEqual({ lunch: true, dinner: true });
  });

  it('resumo das escolhas para a aba Viagem', () => {
    expect(tripChoices({ ...defaultPrefs(), sleep: false }, 'carro')).toBe('Ir direto, sem pernoite · almoço 12h · janta 19h');
    expect(tripChoices({ ...defaultPrefs(), sleep: true, sleepAt: 22, lunchAt: 13, dinnerAt: null }, 'carro')).toBe('Dormir no caminho (22h) · almoço 13h · sem janta');
    expect(tripChoices({ ...defaultPrefs('caminhao'), meals: false }, 'caminhao')).toBe('Descanso da lei · sem almoço · sem janta');
    expect(tripChoices({ ...defaultPrefs(), sleep: true }, 'carro', 0)).toBe('Sem pernoite nesta viagem · almoço 12h · janta 19h');
  });
});
