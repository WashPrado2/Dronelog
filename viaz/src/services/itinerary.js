// Copiloto de viagem: monta o roteiro completo (abastecer, comer, descansar, dormir)
// com horários, lugares e custos, e calcula a chegada já contando as paradas.
//
// Carro: pausa a cada 2 h (recomendação de segurança), almoço/jantar no horário, pernoite opcional.
// Caminhão (Lei 13.103/2015, art. 67-C do CTB): no máximo 5h30 dirigindo sem parar, 30 min de
// descanso a cada 6 h de direção e 11 h de descanso a cada 24 h (as primeiras 8 h seguidas).
// Ônibus/van de passageiros: 30 min de descanso a cada 4 h de direção.

import { pointAtDistance } from '../lib/geo.js';

const H = 3600, MIN = 60;

export const LAWS = {
  caminhao: {
    name: 'Lei do Caminhoneiro (Lei 13.103/2015)',
    maxCont: 5.5 * H, breakMin: 30 * MIN, dailyRest: 11 * H, firstRest: 8 * H, workday: 13 * H,
    restLabel: 'Pausa obrigatória de 30 min', sleepLabel: 'Descanso diário obrigatório',
  },
  onibus: {
    name: 'Tempo de direção de motorista profissional (CTB art. 67-C)',
    maxCont: 4 * H, breakMin: 30 * MIN, dailyRest: 11 * H, firstRest: 8 * H, workday: 13 * H,
    restLabel: 'Pausa obrigatória de 30 min', sleepLabel: 'Descanso diário obrigatório',
  },
};

export const STOP_TYPES = {
  fuel: { icon: '⛽', label: 'Abastecer' },
  meal: { icon: '🍽️', label: 'Refeição' },
  rest: { icon: '☕', label: 'Pausa' },
  sleep: { icon: '🛏️', label: 'Pernoite' },
};

/** Preferências padrão do copiloto para cada tipo de veículo. */
export function defaultPrefs(kind = 'carro') {
  const pro = kind === 'caminhao' || kind === 'onibus';
  return {
    passengers: 1,
    restEvery: 3, // horas (carro: quem viaja costuma parar a cada 2h30–3h30); profissional segue a lei
    restMin: pro ? 30 : 15,
    fuelMin: pro ? 30 : 15, // abastecer + banheiro + café
    meals: true,
    mealMin: pro ? 60 : 40,
    mealCost: pro ? 35 : 45,
    lunchAt: 12, // horário preferido do almoço (null = não parar para almoçar)
    dinnerAt: 19, // horário preferido da janta (null = não parar para jantar)
    lunch: [11.5, 14], // janelas antigas (usadas só se lunchAt/dinnerAt não estiverem definidos)
    dinner: [18.5, 21],
    sleep: true,
    sleepAt: 22,
    wakeAt: 5,
    maxDriveDay: 12,
    hotelCost: 220,
    cabSleep: kind === 'caminhao', // caminhoneiro costuma dormir na cabine
  };
}

// ---------------------------------------------------------------- tempo ao longo da rota

/**
 * Relógio da rota: quanto tempo dirigindo até cada ponto (em metros da geometria).
 * factor ajusta a duração do roteador (velocidade máxima do veículo, trânsito).
 */
export function routeClock(route, factor = 1) {
  const D = [], T = [];
  let t = 0;
  for (const s of route.steps || []) {
    D.push(s.startDist || 0);
    T.push(t);
    t += (s.duration || 0) * factor;
  }
  const total = route.geomDistance || route.distance;
  D.push(total);
  T.push(t || route.duration * factor);
  // garante ordem crescente (manobras na mesma posição)
  for (let i = 1; i < D.length; i++) if (D[i] < D[i - 1]) D[i] = D[i - 1];
  const at = (d) => {
    if (d <= 0) return 0;
    if (d >= total) return T[T.length - 1];
    let lo = 0, hi = D.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= d) lo = m; else hi = m; }
    const span = D[hi] - D[lo];
    return T[lo] + (span > 0 ? ((d - D[lo]) / span) * (T[hi] - T[lo]) : 0);
  };
  /** Posição depois de dirigir `sec` segundos a partir de `from`. */
  const after = (from, sec) => {
    const target = at(from) + sec;
    if (target >= T[T.length - 1]) return total;
    if (target <= 0) return 0;
    let lo = 0, hi = T.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= target) lo = m; else hi = m; }
    const span = T[hi] - T[lo];
    return D[lo] + (span > 0 ? ((target - T[lo]) / span) * (D[hi] - D[lo]) : 0);
  };
  return { at, after, total, totalTime: T[T.length - 1] };
}

// ---------------------------------------------------------------- lugares para parar

/**
 * Junta cidades, postos e pontos do OpenStreetMap em uma lista de lugares para parar,
 * cada um com uma nota de 0 a 1 para cada finalidade.
 */
export function buildStopCandidates({ cities = [], anpCities = [], stations = [], features = null, truck = false }) {
  const out = [];
  const anpSet = new Set(anpCities.map((c) => c.ibge));
  for (const c of cities) {
    if (c.dist > 8000) continue;
    const size = c.capital ? 3 : anpSet.has(c.ibge) ? 2 : 1;
    out.push({
      along: c.along, coord: c.coord, name: `${c.nome}-${c.uf}`, kind: 'cidade', size,
      score: { meal: 0.35 + size * 0.15, rest: 0.5, sleep: truck ? 0.25 + size * 0.1 : [0, 0.3, 0.75, 1][size] },
    });
  }
  for (const s of stations) {
    if (s.offset > 1500) continue;
    const t = s.tags || {};
    const food = s.restaurant || t.restaurant === 'yes' || t.food === 'yes' || !!s.shop;
    const hgv = s.diesel || t.hgv === 'yes';
    out.push({
      along: s.along, coord: s.coord, name: s.name + (s.cityName ? ` — ${s.cityName}-${s.uf}` : ''), kind: 'posto', stationId: s.id,
      score: { meal: food ? 0.75 : 0.4, rest: 0.85, sleep: truck ? (hgv || s.open24 ? 0.85 : 0.5) : 0.05 },
    });
  }
  const f = features || {};
  for (const r of f.restaurants || []) out.push({ along: r.along, coord: r.coord, name: r.name || 'Restaurante', kind: 'restaurante', score: { meal: 1, rest: 0.7, sleep: 0 } });
  for (const h of f.hotels || []) out.push({ along: h.along, coord: h.coord, name: h.name || 'Hotel', kind: 'hotel', score: { meal: 0.4, rest: 0.4, sleep: truck ? 0.45 : 1 } });
  for (const a of f.restAreas || []) out.push({ along: a.along, coord: a.coord, name: a.name || (a.kind === 'services' ? 'Área de serviços' : 'Área de descanso'), kind: 'descanso', score: { meal: a.kind === 'services' ? 0.7 : 0.2, rest: 1, sleep: truck ? 0.8 : 0.1 } });
  for (const p of truck ? f.truckParking || [] : []) out.push({ along: p.along, coord: p.coord, name: p.name || 'Estacionamento de caminhões', kind: 'patio', score: { meal: 0.3, rest: truck ? 1 : 0.5, sleep: truck ? 1 : 0 } });
  return out.sort((a, b) => a.along - b.along);
}

/** Paradas de combustível aproximadas quando não há plano de postos (rotas não selecionadas). */
export function syntheticFuelStops({ total, kmPerL, tank, startLiters, reserveLiters = tank * 0.1, price = 0 }) {
  const lpm = 1 / (kmPerL * 1000);
  const stops = [];
  let pos = 0, fuel = Math.min(tank, startLiters);
  for (let guard = 0; guard < 100; guard++) {
    const reach = pos + Math.max(0, fuel - reserveLiters) / lpm;
    if (reach >= total) break;
    const at = Math.max(pos + 1000, pos + (reach - pos) * 0.92);
    fuel -= (at - pos) * lpm;
    const liters = tank - fuel;
    stops.push({ along: at, liters, cost: liters * price, synthetic: true });
    fuel = tank;
    pos = at;
  }
  return stops;
}

// ---------------------------------------------------------------- o roteiro

const dayStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const clockAt = (ms, hours) => dayStart(ms) + hours * H * 1000;

/**
 * Janela de uma refeição em horas do dia: { a, b, ideal, skipAfter }.
 * Com o horário escolhido pela pessoa (lunchAt/dinnerAt), para perto dele: de 45 min antes a 1h15 depois.
 * null = não parar para essa refeição.
 */
export function mealWindow(prefs, key) {
  const at = key === 'almoço' ? prefs.lunchAt : prefs.dinnerAt;
  if (at === null || at === false) return null;
  if (typeof at === 'number' && isFinite(at)) return { a: at - 0.75, b: at + 1.25, ideal: at, skipAfter: at - 0.75 };
  const [a, b] = (key === 'almoço' ? prefs.lunch : prefs.dinner) || (key === 'almoço' ? [11.5, 14] : [18.5, 21]);
  return { a, b, ideal: a + 50 / 60, skipAfter: a - 1 };
}

/** Próxima refeição (almoço ou jantar) ainda não feita cuja janela termina depois de `t`. */
function nextMeal(t, prefs, done, departMs) {
  for (let day = 0; day < 4; day++) {
    for (const key of ['almoço', 'jantar']) {
      const w = mealWindow(prefs, key);
      if (!w) continue;
      const base = dayStart(t) + day * 24 * H * 1000;
      const start = base + w.a * H * 1000, end = base + w.b * H * 1000;
      const id = `${new Date(base).toDateString()}-${key}`;
      if (end <= t || done.has(id)) continue;
      // saiu já perto do horário: considera que comeu antes de sair
      if (departMs > base + w.skipAfter * H * 1000 && departMs < end) { done.add(id); continue; }
      return { id, key, start, end, ideal: base + w.ideal * H * 1000 };
    }
  }
  return null;
}

/**
 * Quais refeições caem durante a viagem (para perguntar o horário só quando faz sentido).
 * Considera almoço entre 11h e 14h e janta entre 18h e 21h, longe da saída e da chegada.
 */
export function mealsInTrip(depart, arrival) {
  const out = { lunch: false, dinner: false };
  if (!(arrival - depart >= 2.5 * H * 1000)) return out;
  const from = depart + 45 * MIN * 1000, to = arrival - 30 * MIN * 1000;
  for (let base = dayStart(depart); base < arrival; base += 24 * H * 1000) {
    for (const [k, a, b] of [['lunch', 11, 14], ['dinner', 18, 21]]) {
      if (base + a * H * 1000 < to && base + b * H * 1000 > from) out[k] = true;
    }
  }
  return out;
}

/** Hora de acordar depois de dormir a partir de `s` (ms). */
function wakeTime(s, prefs, minSleepSec) {
  let w = clockAt(s, prefs.wakeAt);
  while (w <= s) w += 24 * H * 1000;
  const min = s + minSleepSec * 1000;
  const max = s + Math.max(minSleepSec, 12 * H) * 1000;
  return Math.min(Math.max(w, min), max);
}

/**
 * Monta o roteiro.
 *  route, factor           rota e fator de duração (velocidade do veículo)
 *  depart                  saída (ms)
 *  kind                    'carro' | 'caminhao' | 'onibus' | 'moto'
 *  prefs                   preferências (defaultPrefs)
 *  fuelStops               [{ along, liters, cost, station }] do plano de abastecimento
 *  candidates              lugares (buildStopCandidates)
 *  tollCost                custo estimado de pedágios
 *  fuelCost                custo de combustível da viagem (quando não há plano)
 */
export function planItinerary({ route, factor = 1, depart = Date.now(), kind = 'carro', prefs: p0 = {}, fuelStops = [], candidates = [], tollCost = 0, fuelCost = null }) {
  const prefs = { ...defaultPrefs(kind), ...p0 };
  const law = LAWS[kind] || null;
  const clock = routeClock(route, factor);
  const total = clock.total;
  const posAt = (d) => pointAtDistance(route.coords, route.cum, d)?.point;

  let t = depart, pos = 0, cont = 0, dayDrive = 0, dayT0 = depart;
  const mealsDone = new Set();
  const fuelQ = [...fuelStops].filter((f) => f.along > 50 && f.along < total - 50).sort((a, b) => a.along - b.along);
  const stops = [];
  const warnings = [];
  const restEvery = law ? law.maxCont - 15 * MIN : prefs.restEvery * H;
  const restMin = law ? Math.max(law.breakMin / MIN, prefs.restMin) : prefs.restMin; // minutos

  for (let guard = 0; guard < 300; guard++) {
    const remaining = clock.at(total) - clock.at(pos);
    const needs = [];
    const fuel = fuelQ[0];
    if (fuel) needs.push({ type: 'fuel', from: fuel.along, to: fuel.along, ideal: fuel.along, w: 3 });

    // pausa para descansar
    if (remaining > 25 * MIN) {
      const due = clock.after(pos, Math.max(0, restEvery - cont));
      if (due < total - 1000) {
        // carro: janela larga para juntar a pausa com o abastecimento ou a refeição (menos paradas, como na vida real)
        const early = clock.after(pos, Math.max(0, restEvery - cont - (law ? 60 : 75) * MIN));
        const late = law ? due : clock.after(pos, Math.max(0, restEvery - cont + 40 * MIN));
        needs.push({ type: 'rest', from: early, to: late, ideal: due, w: law ? 3 : 1.5 });
      }
    }
    // refeição
    if (prefs.meals) {
      const m = nextMeal(t, prefs, mealsDone, depart);
      if (m) {
        const from = clock.after(pos, Math.max(0, (m.start - t) / 1000));
        const to = clock.after(pos, Math.max(0, (m.end - t) / 1000));
        const leftAfter = clock.at(total) - clock.at(from);
        if (from < total && leftAfter > 50 * MIN) needs.push({ type: 'meal', from, to: Math.min(to, total - 1000), ideal: clock.after(pos, Math.max(0, (m.ideal - t) / 1000)), w: 2, meal: m });
        else if (from >= total || leftAfter <= 50 * MIN) mealsDone.add(m.id);
      }
    }
    // pernoite / descanso diário
    if (prefs.sleep || law) {
      let secs = Infinity;
      if (law) {
        // 11 h seguidas (a lei permite dividir 8 h + 3 h, mas o roteiro usa o jeito mais seguro e sempre legal)
        const restNeed = law.dailyRest;
        secs = Math.max(0, (dayT0 + (24 * H - restNeed) * 1000 - t) / 1000);
        secs = Math.min(secs, Math.max(0, law.workday - (t - dayT0) / 1000));
      } else {
        secs = Math.max(0, prefs.maxDriveDay * H - dayDrive);
      }
      if (prefs.sleep) {
        let night = clockAt(t, prefs.sleepAt);
        if (night - 24 * H * 1000 <= t && t < clockAt(t, prefs.wakeAt)) night -= 24 * H * 1000; // já é madrugada
        let secsNight = Math.max(0, (night - t) / 1000);
        // saiu à tarde/noite: roda umas 5 h antes de parar (no máximo 3 h depois do horário de dormir)
        if (dayDrive + secsNight < 5 * H) secsNight = Math.min(secsNight + 3 * H, Math.max(secsNight, 5 * H - dayDrive));
        // só para à noite se já dirigiu um bom tempo hoje (quem sai à noite quer rodar)
        if (dayDrive + secsNight >= 3 * H) secs = Math.min(secs, secsNight);
      }
      const at = clock.after(pos, secs);
      const leftAfter = clock.at(total) - clock.at(at);
      // carro: faltando pouco (até ~2h30) e chegando antes da 1h, ninguém dorme no caminho: segue e chega
      const arriveNoSleep = new Date(t + remaining * 1000);
      const lateOk = arriveNoSleep.getHours() >= 12 || arriveNoSleep.getHours() < 1;
      const pushOn = !law && leftAfter <= 2.5 * H && lateOk && dayDrive + remaining <= (prefs.maxDriveDay + 1.5) * H;
      if (at < total && leftAfter > (law ? 45 * MIN : 90 * MIN) && !pushOn) {
        const back = clock.after(pos, Math.max(0, secs - 100 * MIN));
        needs.push({ type: 'sleep', from: back, to: law ? at : clock.after(pos, secs + 25 * MIN), ideal: at, w: 4 });
      }
    }

    // o pernoite também serve de pausa: se as janelas se encontram, resolve as duas no mesmo lugar
    const rest = needs.find((n) => n.type === 'rest'), sleep = needs.find((n) => n.type === 'sleep');
    if (rest && sleep && rest.to >= sleep.from) {
      needs.splice(needs.indexOf(rest), 1);
      if (law) sleep.to = Math.min(sleep.to, rest.to);
      sleep.from = Math.min(sleep.from, sleep.to);
    }
    if (!needs.length) break;
    // a necessidade mais urgente define a janela; tenta resolver outras no mesmo lugar
    needs.sort((a, b) => a.to - b.to);
    const main = needs[0];
    const options = [];
    for (const c of candidates) if (c.along >= main.from && c.along <= main.to && c.along > pos + 500) options.push({ along: c.along, place: c });
    if (fuel && fuel.along >= main.from && fuel.along <= main.to) options.push({ along: fuel.along, place: { name: fuel.station?.label || fuel.label || 'Posto', kind: 'posto', coord: fuel.station?.coord, score: { meal: 0.5, rest: 0.85, sleep: law ? 0.7 : 0.05 } }, fuel: true });
    options.push({ along: Math.max(pos + 500, Math.min(main.ideal, main.to)), place: null });

    let best = null;
    for (const o of options) {
      const covered = needs.filter((n) => (n.type === 'fuel' ? o.fuel : o.along >= n.from - 1 && o.along <= n.to + 1));
      if (!covered.includes(main)) continue;
      let score = 0;
      for (const n of covered) {
        score += n.w;
        if (n.type !== 'fuel') score += (o.place?.score?.[n.type] ?? 0) * 2;
      }
      // perto do horário ideal é melhor
      const span = Math.max(1, main.to - main.from);
      score -= (Math.abs(o.along - main.ideal) / span) * 0.8;
      if (!best || score > best.score) best = { ...o, score, covered };
    }
    if (!best) break;

    // dirige até o lugar
    const drive = clock.at(best.along) - clock.at(pos);
    const legDist = best.along - pos;
    t += drive * 1000;
    cont += drive;
    dayDrive += drive;
    pos = best.along;

    const types = best.covered.map((n) => n.type);
    // já vai parar para abastecer e a pausa está chegando: aproveita e descansa ali mesmo
    if (types.includes('fuel') && !types.includes('rest') && !types.includes('sleep') && cont >= restEvery * 0.5) types.push('rest');
    if (types.includes('fuel')) fuelQ.shift();
    let dur = 0;
    const parts = [];
    if (types.includes('fuel')) parts.push(prefs.fuelMin * MIN);
    if (types.includes('rest')) parts.push(restMin * MIN);
    if (types.includes('meal')) parts.push(prefs.mealMin * MIN);
    dur = parts.length ? Math.max(...parts) + (parts.length - 1) * 5 * MIN : 0;
    let wake = null;
    if (types.includes('sleep')) {
      const minSleep = law ? law.dailyRest : 6 * H;
      wake = wakeTime(t + dur * 1000, prefs, minSleep);
      dur = (wake - t) / 1000;
    }
    const meal = best.covered.find((n) => n.type === 'meal')?.meal;
    if (meal) mealsDone.add(meal.id);
    // refeições que caem dentro do pernoite ficam feitas
    if (wake) for (const k of ['almoço', 'jantar']) {
      for (let d = 0; d < 2; d++) {
        const base = dayStart(t) + d * 24 * H * 1000;
        const w = mealWindow(prefs, k);
        if (!w) continue;
        const st = base + w.a * H * 1000;
        if (st >= t && st < wake) mealsDone.add(`${new Date(base).toDateString()}-${k}`);
      }
    }

    const fuelInfo = types.includes('fuel') ? fuel : null;
    const place = best.place || nearestPlace(candidates, pos) || { name: `km ${Math.round((pos / total) * (route.distance || total) / 1000)}`, kind: 'estrada' };
    const stop = {
      id: `s${stops.length + 1}`, along: pos, coord: best.place?.coord || fuelInfo?.station?.coord || posAt(pos),
      place, types, arrive: t, depart: t + dur * 1000, dur, legDrive: drive, legDist,
      fuel: fuelInfo ? { liters: fuelInfo.liters, cost: fuelInfo.cost, price: fuelInfo.station?.price, label: fuelInfo.station?.label, synthetic: !!fuelInfo.synthetic } : null,
      mealKey: meal?.key || null,
      law: law && (types.includes('rest') || types.includes('sleep')) ? (types.includes('sleep') ? law.sleepLabel : law.restLabel) : null,
    };
    stops.push(stop);
    t += dur * 1000;
    // pausas de 30 min (ou 15 no carro) zeram a direção contínua
    if (dur >= restMin * MIN - 1) cont = 0;
    if (wake) { dayDrive = 0; dayT0 = t; cont = 0; }
  }

  // último trecho
  const lastDrive = clock.at(total) - clock.at(pos);
  t += lastDrive * 1000;
  const driving = clock.totalTime;
  const stopped = stops.reduce((a, s) => a + s.dur, 0);
  const nights = stops.filter((s) => s.types.includes('sleep')).length;
  const meals = stops.filter((s) => s.types.includes('meal')).length;
  const fuelTotal = fuelCost != null ? fuelCost : stops.reduce((a, s) => a + (s.fuel?.cost || 0), 0);
  const mealTotal = meals * prefs.mealCost * prefs.passengers;
  const hotelTotal = prefs.cabSleep && kind === 'caminhao' ? 0 : nights * prefs.hotelCost;
  const totalCost = fuelTotal + tollCost + mealTotal + hotelTotal;

  const arrH = new Date(t).getHours();
  if (arrH >= 0 && arrH < 5) warnings.push('Chegada de madrugada. Se puder, saia mais cedo ou durma no caminho.');
  if (!law && !prefs.sleep && driving > 12 * H) warnings.push('Mais de 12 horas ao volante sem dormir: cansaço é uma das maiores causas de acidentes.');

  return {
    depart, arrival: t, stops, driving, stopped, nights, meals, lastLeg: { drive: lastDrive, dist: total - pos },
    costs: { fuel: fuelTotal, tolls: tollCost, meals: mealTotal, hotel: hotelTotal, total: totalCost, perPerson: totalCost / Math.max(1, prefs.passengers) },
    prefs, law, warnings,
  };
}

function nearestPlace(candidates, along) {
  let best = null;
  for (const c of candidates) {
    if (c.kind !== 'cidade') continue;
    const d = Math.abs(c.along - along);
    if (d < 20000 && (!best || d < best.d)) best = { d, c };
  }
  return best ? { name: `perto de ${best.c.name}`, kind: 'estrada', coord: null } : null;
}

/** Horário estimado em que você passa por um ponto da rota (dirigindo + paradas antes dele). */
export function timeAtAlong(itin, route, factor, along) {
  if (!itin) return null;
  const clock = routeClock(route, factor);
  let t = itin.depart + clock.at(along) * 1000;
  for (const s of itin.stops) if (s.along < along) t += s.dur * 1000;
  return t;
}

/** Tempo das paradas planejadas que ainda estão à frente (para a chegada prevista na navegação). */
export function remainingStopTime(itin, along) {
  if (!itin) return 0;
  return itin.stops.filter((s) => s.along > along + 300).reduce((a, s) => a + s.dur, 0);
}
