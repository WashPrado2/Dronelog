import { describe, it, expect, beforeEach } from 'vitest';
import { straightRoute } from './helpers.js';
import { destination } from '../src/lib/geo.js';
import { tollMultiplier, tollEstimate, parseMeasure, restrictionConflicts, DriverLog, driverLogVoice, vehicleKind } from '../src/services/truck.js';
import { weatherSeverity, parseRouteWeather, weatherWarnings, weatherSamples, parseWeatherHere, conditionAt } from '../src/services/weather.js';
import { tileXY, tilesForRoute, likelyNoSignal } from '../src/services/offline.js';
import { routeSafety, tollsAlongRoute, kmDirection } from '../src/services/safety.js';
import { buildTripAlertItems } from '../src/services/navigation.js';
import { vehicleFromPreset } from '../src/services/fuel.js';

// localStorage mínimo para o DriverLog (o teste roda no Node)
beforeEach(() => {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i], get length() { return m.size; } };
});

describe('caminhão: pedágio, medidas e restrições', () => {
  it('pedágio por eixo, moto paga metade e eixo suspenso não paga', () => {
    expect(tollMultiplier(vehicleFromPreset('popular'))).toBe(1);
    expect(tollMultiplier(vehicleFromPreset('moto'))).toBe(0.5);
    const carreta = vehicleFromPreset('carreta');
    expect(vehicleKind(carreta)).toBe('caminhao');
    expect(tollMultiplier(carreta)).toBe(carreta.axles);
    expect(tollMultiplier({ ...carreta, suspendedAxles: 1 })).toBe(carreta.axles - 1);
    expect(tollEstimate(3, carreta, 10).cost).toBe(3 * 10 * carreta.axles);
  });

  it('lê altura/peso do OpenStreetMap', () => {
    expect(parseMeasure('4,5 m')).toBe(4.5);
    expect(parseMeasure('4.2')).toBe(4.2);
    expect(parseMeasure('45 t')).toBe(45);
    expect(parseMeasure("14'6\"")).toBeCloseTo(4.42, 2);
    expect(parseMeasure('none')).toBeNull();
  });

  it('avisa viaduto baixo, ponte com limite e proibição para caminhão', () => {
    const v = { ...vehicleFromPreset('carreta'), height: 4.4, weight: 45 };
    const list = [
      { id: 1, along: 100, maxheight: 4.2 }, { id: 2, along: 200, maxheight: 4.6 },
      { id: 3, along: 300, maxweight: 30 }, { id: 4, along: 400, hgv: 'no' },
    ];
    const c = restrictionConflicts(list, v);
    expect(c.map((x) => x.id)).toEqual([1, 3, 4]);
    expect(c[0].why).toMatch(/altura máxima 4,2 m/);
    expect(restrictionConflicts(list, vehicleFromPreset('popular'))).toEqual([]);
  });
});

describe('jornada (tempo dirigindo)', () => {
  const H = 3600e3, M = 60e3;
  const drive = (log, t0, minutes, kmh = 80) => { let ev = [], t = t0; for (let i = 0; i < minutes; i++) { t += M; const e = log.update(kmh, t); if (e) ev.push(e); } return { ev, t }; };

  it('caminhão: avisa 30 min antes das 5h30 e ao estourar', () => {
    const log = new DriverLog({ kind: 'caminhao', persist: false, now: 0 });
    log.update(80, 0);
    const { ev } = drive(log, 0, 5.5 * 60 + 5);
    expect(ev.map((e) => e.type)).toEqual(['soon', 'over']);
    expect(driverLogVoice(ev[0], 'caminhao')).toMatch(/30 minutos/);
  });

  it('paradas de 5 min ou mais somam até completar a pausa de 30 min', () => {
    const log = new DriverLog({ kind: 'caminhao', persist: false, now: 0 });
    log.update(80, 0);
    let { t } = drive(log, 0, 240);
    // três paradas de 10 min (a lei permite fracionar)
    let rested = false;
    for (let k = 0; k < 3; k++) {
      log.update(0, t); t += 10 * M; log.update(0, t);
      const r = drive(log, t, 5); t = r.t;
      if (r.ev.some((e) => e.type === 'rested')) rested = true;
    }
    expect(rested).toBe(true);
    expect(log.status().cont).toBeLessThan(15 * 60);
  });

  it('parada curta (2 min, semáforo) não conta como pausa', () => {
    const log = new DriverLog({ kind: 'carro', restEvery: 2, persist: false, now: 0 });
    log.update(80, 0);
    let { t } = drive(log, 0, 60);
    log.update(0, t); t += 2 * M;
    ({ t } = drive(log, t, 10));
    expect(log.status().cont / 60).toBeGreaterThan(65);
  });
});

describe('clima no caminho', () => {
  it('classifica a gravidade', () => {
    expect(weatherSeverity({ code: 1 })).toBe(0);
    expect(weatherSeverity({ code: 63, pop: 80, precip: 3 })).toBe(1);
    expect(weatherSeverity({ code: 45, visibility: 300 })).toBe(2);
    expect(weatherSeverity({ code: 95, pop: 60 })).toBe(2);
    expect(weatherSeverity({ code: 95 })).toBe(1);
    // garoa e chuva fraca também contam (antes passavam em silêncio)
    expect(weatherSeverity({ code: 53, pop: 26, precip: 0.3 })).toBe(1);
    expect(weatherSeverity({ code: 61, pop: 40, precip: 0.1 })).toBe(1);
    expect(weatherSeverity({ code: 80, pop: 20, precip: 0 })).toBe(0);
    expect(weatherSeverity({ code: 3, pop: 80 })).toBe(1);
    expect(weatherSeverity({ code: 81, pop: 90, precip: 6 })).toBe(2);
  });

  it('usa a condição de agora e a de 15 min perto da saída', () => {
    const now = Date.UTC(2026, 11, 9, 20) ; // 16h em MS
    const t0 = now / 1000 - 2 * 3600;
    const time = Array.from({ length: 24 }, (_, i) => t0 + i * 3600);
    const data = {
      hourly: { time, weather_code: time.map(() => 3), precipitation_probability: time.map(() => 20), precipitation: time.map(() => 0), temperature_2m: time.map(() => 27) },
      current: { time: now / 1000, weather_code: 61, precipitation: 0.4, temperature_2m: 22, is_day: 1 },
      minutely_15: { time: Array.from({ length: 8 }, (_, i) => now / 1000 + i * 900), precipitation: [0.1, 0.1, 0, 0, 0, 0, 0, 0], weather_code: [61, 61, 3, 3, 3, 3, 3, 3] },
    };
    const c = conditionAt(data, now, now);
    expect(c.now).toBe(true);
    expect(c.text).toBe('Chuva fraca');
    expect(c.temp).toBe(22);
    expect(c.severity).toBe(1);
    // 3 h depois: volta para a previsão por hora (nublado)
    const later = conditionAt(data, now + 3 * 3600e3, now);
    expect(later.now).toBeUndefined();
    expect(later.severity).toBe(0);
  });

  it('tempo aqui: chovendo agora e quando a chuva começa', () => {
    const now = Date.UTC(2026, 11, 9, 20);
    const m = (codes, prec) => ({ time: codes.map((_, i) => now / 1000 + i * 900), weather_code: codes, precipitation: prec });
    const wet = parseWeatherHere({ current: { time: now / 1000, weather_code: 3, precipitation: 0, temperature_2m: 23, is_day: 1 }, minutely_15: m([53, 53, 3], [0.1, 0.1, 0]) }, now);
    expect(wet.raining).toBe(true);
    expect(wet.text).toBe('Garoa');
    const dry = parseWeatherHere({ current: { time: now / 1000, weather_code: 2, precipitation: 0, temperature_2m: 30, is_day: 1 }, minutely_15: m([2, 2, 2, 80, 81], [0, 0, 0, 0.5, 1]) }, now);
    expect(dry.raining).toBe(false);
    expect(dry.soon.at).toBe(now + 3 * 900e3);
    expect(dry.severity).toBe(0);
  });

  it('pega a previsão da hora em que você passa e junta os trechos ruins', () => {
    const r = straightRoute({ km: 540, speedKmh: 90 });
    const samples = weatherSamples(r);
    const t0 = Date.UTC(2026, 11, 7, 10) / 1000;
    const time = Array.from({ length: 48 }, (_, i) => t0 + i * 3600);
    // chove só a partir da 3ª hora
    const list = samples.map(() => ({ hourly: { time, weather_code: time.map((_, i) => (i >= 3 && i < 5 ? 63 : 1)), precipitation_probability: time.map((_, i) => (i >= 3 && i < 5 ? 90 : 5)), precipitation: time.map((_, i) => (i >= 3 && i < 5 ? 4 : 0)), temperature_2m: time.map(() => 25), wind_gusts_10m: time.map(() => 10), visibility: time.map(() => 20000), is_day: time.map(() => 1) } }));
    const timeAt = (along) => t0 * 1000 + (along / 25) * 1000; // 90 km/h
    const pts = parseRouteWeather(samples, list, timeAt);
    expect(pts.length).toBe(samples.length);
    expect(pts[0].severity).toBe(0);
    const w = weatherWarnings(pts);
    expect(w.length).toBe(1);
    expect(w[0].from).toBeGreaterThan(200000);
    expect(w[0].text).toMatch(/[Cc]huva/);
    expect(w[0].say).toMatch(/^Previsão de chuva/);
    // na navegação, chuva logo no começo vira alerta na posição atual (não fica para trás)
    const items = buildTripAlertItems({ weatherWarnings: [{ ...w[0], from: 5000, now: true, say: 'Atenção: chuva na região agora' }], weatherFrom: 3000 });
    expect(items[0].along).toBe(3000);
    expect(items[0].label).toMatch(/agora$/);
    expect(items[0].noDist).toBe(true);
  });
});

describe('sem sinal e mapa offline', () => {
  it('tiles da rota cobrem do zoom 5 ao 14', () => {
    const r = straightRoute({ km: 60 });
    const tiles = tilesForRoute(r);
    const zs = new Set(tiles.map((t) => t[0]));
    expect([...zs].sort((a, b) => a - b)).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    const [fx, fy] = tileXY(r.coords[0], 14);
    expect(tiles.some(([z, x, y]) => z === 14 && x === Math.floor(fx) && y === Math.floor(fy))).toBe(true);
    expect(tiles.length).toBeLessThan(1000);
  });

  it('marca trecho longe de cidades como provável sem sinal', () => {
    const r = straightRoute({ km: 200 });
    // só existem cidades no começo e no fim
    const cities = [r.coords[0], r.coords[r.coords.length - 1]].map((c, i) => ({ nome: 'C' + i, uf: 'MS', coord: c }));
    const grid = new Map();
    for (const c of cities) { const k = Math.floor(c.coord[0] * 2) * 1000 + Math.floor(c.coord[1] * 2); grid.set(k, [...(grid.get(k) || []), c]); }
    const s = likelyNoSignal(r, { grid });
    expect(s.length).toBe(1);
    expect(s[0].from).toBeGreaterThan(20000);
    expect(s[0].to).toBeLessThan(180000);
  });
});

describe('segurança (PRF) e pedágios', () => {
  const r = straightRoute({ km: 100 });
  const p = (km) => destination(r.coords[0], 0, km * 1000);
  // km da BR-163 crescendo no sentido da rota; um trecho crítico entre os km 40 e 46
  const km = Array.from({ length: 100 }, (_, i) => [...p(i + 0.5), 163, 500 + i, 2, i >= 40 && i < 46 ? 2 : 0, i >= 40 && i < 46 ? 30 : 2]);
  const state = { km, trechos: [{ br: 163, km0: 540, km1: 546, n: 20, mortos: 5, graves: 3, ups: 300, a: p(40), b: p(46), tipo: 'colisao_frontal', tipoPct: 60, via: 'buracos', viaN: 4, noitePct: 55, chuvaPct: 10 }] };

  it('soma os acidentes dos km da rota e acha o trecho crítico na posição certa', () => {
    // 94 km com 2 UPS + 6 km com 30 UPS = 3,68 por km; a média nacional aqui é 2 → risco alto
    const s = routeSafety(r, [state], { upsPorKm: 2, periodo: { inicio: '2024-01-01', fim: '2026-10-31' } });
    expect(s.kmFederal).toBe(100);
    expect(s.mortos).toBe(12);
    expect(s.hotspots).toHaveLength(1);
    expect(s.hotspots[0].along).toBeGreaterThan(38000);
    expect(s.hotspots[0].to).toBeLessThan(48000);
    expect(s.hotspots[0].label).toBe('BR-163, km 540 a 546');
    expect(s.level).toBe('alto');
    expect(routeSafety(r, [state], { upsPorKm: 5 }).level).toBe('baixo');
    expect(kmDirection(s.kmHits, 163, 50000)).toBe('crescente');
  });

  it('praça de pedágio de um sentido só não cobra no outro', () => {
    const s = routeSafety(r, [state], { upsPorKm: 3 });
    const plazas = { pracas: [
      { n: 'A', c: 'Concessionária', br: '163', uf: 'MS', km: 520, lat: p(20)[1], lon: p(20)[0], s: 'Crescente' },
      { n: 'B', c: 'Concessionária', br: '163', uf: 'MS', km: 560, lat: p(60)[1], lon: p(60)[0], s: 'Decrescente' },
      { n: 'C', c: 'Longe', br: '163', uf: 'MS', km: 900, lat: p(60)[1], lon: p(60)[0] + 1, s: '' },
    ] };
    const t = tollsAlongRoute(r, plazas, [], undefined, s.kmHits);
    expect(t.map((x) => [x.name, x.charged])).toEqual([['Pedágio A', true], ['Pedágio B', false]]);
  });

  it('vira alertas de voz na navegação', () => {
    const s = routeSafety(r, [state], { upsPorKm: 3 });
    const items = buildTripAlertItems({
      safety: s, noSignal: [{ from: 70000, to: 90000, length: 20000 }],
      itinerary: { stops: [{ id: 's1', along: 60000, coord: p(60), types: ['fuel', 'rest'], place: { name: 'Posto X — Cidade-MS' } }] },
      weighbridges: [{ id: 'b1', along: 30000, coord: p(30), name: 'Balança' }],
      conflicts: [{ id: 'r1', along: 80000, coord: p(80), why: 'altura máxima 4,2 m (seu caminhão: 4,4 m)' }],
    });
    expect(items.map((i) => i.kind).sort()).toEqual(['danger', 'nosignal', 'plan', 'restriction', 'weighbridge']);
    expect(items.find((i) => i.kind === 'danger').voice).toMatch(/acidentes/);
    expect(items.find((i) => i.kind === 'plan').voice).toMatch(/abastecer e pausa, em Posto X/);
  });
});

describe('família acompanhando', () => {
  it('o link ao vivo leva o endereço e a chave pública; links estranhos são recusados', async () => {
    const { liveConfigFromLink } = await import('../src/services/share.js');
    const param = Buffer.from(JSON.stringify(['https://abc.supabase.co', 'chave-anon'])).toString('base64url');
    expect(liveConfigFromLink(param)).toEqual({ supabaseUrl: 'https://abc.supabase.co', supabaseKey: 'chave-anon' });
    const evil = Buffer.from(JSON.stringify(['javascript:alert(1)', 'x'])).toString('base64url');
    expect(liveConfigFromLink(evil)).toBeNull();
    expect(liveConfigFromLink('lixo')).toBeNull();
    expect(liveConfigFromLink(null)).toBeNull();
  });
});
