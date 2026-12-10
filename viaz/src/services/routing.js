// Cálculo de rotas com até 3 alternativas.
// Padrão: OSRM (OpenStreetMap, gratuito). Com chave TomTom configurada: rotas com trânsito em tempo real.

import { getConfig } from '../config.js';
import { fetchJson } from './http.js';
import { osrmInstruction, wayName } from './instructions.js';
import { cumulativeDistances, haversine, bearing, destination, pointAtDistance, LineIndex } from '../lib/geo.js';

const URBAN_SPEED = 55 / 3.6; // abaixo disso consideramos trecho urbano (consumo de cidade)

const fmtCoord = (p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;

/**
 * O OSRM considera rodovia de pista simples sem limite marcado a 65 km/h (e 80% do limite quando marcado),
 * o que deixa viagens longas no interior bem mais lentas que a realidade (ex.: Campo Grande → Cuiabá dava 10h26,
 * o real é ~9h15). Calibrado com 8 rotas de referência (Centro-Oeste, Sul e Sudeste): erro médio caiu de 6,8% para 2,4%.
 * Só mexe em trechos longos (≥ 3 km) de estrada, nunca em cidade.
 */
export function calibratedDuration(distance, duration) {
  if (!(distance >= 3000) || !(duration > 0)) return duration;
  const v = (distance / duration) * 3.6;
  if (v < 52 || v >= 72) return duration;
  const nv = Math.max(v, 72 + (v - 52) * 0.3);
  return distance / (nv / 3.6);
}

let routeSeq = 0;

/** Completa uma rota normalizada com distâncias acumuladas e posição de cada manobra. */
export function finalizeRoute(route) {
  route.cum = cumulativeDistances(route.coords);
  const total = route.cum[route.cum.length - 1] || route.distance;
  // fator de correção entre a soma geométrica e a distância informada pelo roteador
  let last = 0;
  for (const s of route.steps) {
    if (s.location) {
      // procura o vértice da geometria mais próximo da manobra, sempre avançando
      let best = last, bestD = Infinity;
      const limit = Math.min(route.coords.length - 1, last + 6000);
      for (let i = last; i <= limit; i++) {
        const d = haversine(route.coords[i], s.location);
        if (d < bestD) { bestD = d; best = i; if (d < 0.5) break; }
      }
      last = best;
      s.startDist = route.cum[best];
    } else {
      s.startDist = s.startDist ?? 0;
    }
  }
  route.geomDistance = total;
  return route;
}

// ---------------------------------------------------------------- OSRM

async function osrmRequest(points, { alternatives = 0, avoidTolls = false, signal } = {}) {
  const { osrmUrl } = getConfig();
  const params = new URLSearchParams({
    overview: 'full', geometries: 'geojson', steps: 'true',
    alternatives: alternatives ? String(alternatives) : 'false',
  });
  if (avoidTolls) params.set('exclude', 'toll');
  const url = `${osrmUrl}/route/v1/driving/${points.map(fmtCoord).join(';')}?${params}`;
  const json = await fetchJson(url, { signal, timeout: 30000, retries: 1 });
  if (json.code !== 'Ok') {
    const msg = json.code === 'NoRoute' ? 'Não encontramos um caminho de carro entre esses pontos.' : `Roteador respondeu: ${json.message || json.code}`;
    throw new Error(msg);
  }
  return json.routes;
}

export function normalizeOsrm(r, { userWaypoints = 0 } = {}) {
  const coords = r.geometry.coordinates;
  const steps = [];
  let urbanDist = 0, tollDist = 0, ferry = false, unpavedHint = 0;
  const roads = new Map();
  let osrmDur = 0;
  r.legs.forEach((leg, li) => {
    leg.steps.forEach((s) => {
      const type = s.maneuver?.type;
      const lastLeg = li === r.legs.length - 1;
      if (type === 'arrive' && !lastLeg) {
        // chegada a um ponto intermediário (só aparece se foi uma parada pedida pelo usuário)
        if (li < userWaypoints) steps.push({ ...osrmInstruction(s), text: `Você chegou à parada ${li + 1}`, icon: 'arrive', location: s.maneuver.location, distance: 0, duration: 0, name: '', waypoint: true });
        return;
      }
      const speed = s.duration > 0 ? s.distance / s.duration : 0;
      if (speed && speed < URBAN_SPEED) urbanDist += s.distance;
      s = { ...s, duration: calibratedDuration(s.distance, s.duration) };
      osrmDur += s.duration;
      const classes = new Set((s.intersections || []).flatMap((i) => i.classes || []));
      if (classes.has('toll')) tollDist += s.distance;
      if (classes.has('ferry') || s.mode === 'ferry') ferry = true;
      const name = wayName(s);
      if (name && s.distance > 0) roads.set(name, (roads.get(name) || 0) + s.distance);
      if (type === 'depart' && li > userWaypoints) {
        // ponto de passagem criado só para gerar rota alternativa: junta ao passo anterior
        const prev = steps[steps.length - 1];
        if (prev) { prev.distance += s.distance; prev.duration += s.duration; }
        return;
      }
      const prevStep = steps[steps.length - 1];
      if ((type === 'exit roundabout' || type === 'exit rotary') && prevStep && /^(roundabout|rotary)/.test(prevStep.type || '')) {
        // "saia da rotatória" logo depois de "na rotatória, pegue a 2ª saída" é repetitivo: vira um passo só
        prevStep.distance += s.distance;
        prevStep.duration += s.duration;
        return;
      }
      const ins = osrmInstruction(s);
      steps.push({
        text: ins.text, icon: ins.icon, exit: ins.exit,
        name, location: s.maneuver.location, distance: s.distance, duration: s.duration,
        type, modifier: s.maneuver.modifier,
      });
    });
  });
  const mainRoads = [...roads.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
  return finalizeRoute({
    id: `r${++routeSeq}`,
    provider: 'osrm',
    coords,
    distance: r.distance,
    duration: osrmDur || r.duration,
    routerDuration: r.duration,
    steps,
    urbanDist,
    tollDist,
    hasToll: tollDist > 0,
    ferry,
    unpavedHint,
    mainRoads,
    summary: mainRoads.join(', '),
    traffic: [],
  });
}

/** Fração da rota `cand` que coincide (até 150 m) com a rota `ref`. */
export function overlapRatio(cand, refIndex) {
  const step = Math.max(500, cand.geomDistance / 400);
  let total = 0, same = 0;
  for (let d = 0; d <= cand.geomDistance; d += step) {
    const p = pointAtDistance(cand.coords, cand.cum, d).point;
    total++;
    if (refIndex.nearest(p, 150)) same++;
  }
  return total ? same / total : 1;
}

const hasUturn = (r) => r.legs.some((l) => l.steps.some((s) => s.maneuver?.modifier === 'uturn'));

/**
 * Quando o roteador devolve menos de 3 opções, cria alternativas forçando a passagem
 * por pontos deslocados para os lados da rota principal.
 */
async function synthesizeAlternatives(base, origin, dest, routes, opts, onProgress) {
  const straight = haversine(origin, dest);
  const course = bearing(origin, dest);
  const tries = [
    [0.5, 1, 0.16], [0.5, -1, 0.16], [0.4, 1, 0.28], [0.6, -1, 0.28], [0.35, -1, 0.12], [0.65, 1, 0.12],
  ];
  const indexes = routes.map((r) => new LineIndex(r.coords, r.cum));
  const best = Math.min(...routes.map((r) => r.duration));
  let attempts = 0;
  for (const [frac, side, off] of tries) {
    if (routes.length >= 3 || attempts >= 4) break;
    if (opts.signal?.aborted) break;
    attempts++;
    onProgress?.(`Procurando caminhos alternativos (${attempts})…`);
    const mid = pointAtDistance(base.coords, base.cum, base.geomDistance * frac).point;
    const dist = Math.min(180000, Math.max(6000, straight * off));
    const via = destination(mid, course + 90 * side, dist);
    try {
      const [raw] = await osrmRequest([origin, via, dest], { avoidTolls: opts.avoidTolls, signal: opts.signal });
      if (!raw || hasUturn(raw)) continue;
      if (raw.duration > best * 1.45 || raw.distance > base.distance * 1.45) continue;
      const cand = normalizeOsrm(raw, { userWaypoints: 0 });
      if (indexes.some((ix) => overlapRatio(cand, ix) > 0.8)) continue;
      routes.push(cand);
      indexes.push(new LineIndex(cand.coords, cand.cum));
    } catch (e) {
      if (opts.signal?.aborted) throw e;
    }
  }
}

async function osrmRoutes({ origin, destination: dest, waypoints = [], avoidTolls, signal, single }, onProgress) {
  const pts = [origin, ...waypoints, dest];
  onProgress?.('Calculando rotas…');
  const raw = await osrmRequest(pts, { alternatives: waypoints.length || single ? 0 : 3, avoidTolls, signal });
  const routes = raw.map((r) => normalizeOsrm(r, { userWaypoints: waypoints.length }));
  // descarta alternativas quase idênticas
  const unique = [];
  for (const r of routes) {
    if (unique.some((u) => overlapRatio(r, new LineIndex(u.coords, u.cum)) > 0.9)) continue;
    unique.push(r);
  }
  if (unique.length < 3 && !waypoints.length && !single) {
    await synthesizeAlternatives(unique[0], origin, dest, unique, { avoidTolls, signal }, onProgress);
  }
  return unique;
}

// ---------------------------------------------------------------- TomTom (opcional, trânsito real)

const TT_ICON = {
  TURN_LEFT: 'left', TURN_RIGHT: 'right', BEAR_LEFT: 'slight-left', BEAR_RIGHT: 'slight-right',
  KEEP_LEFT: 'fork-left', KEEP_RIGHT: 'fork-right', SHARP_LEFT: 'sharp-left', SHARP_RIGHT: 'sharp-right',
  MAKE_UTURN: 'uturn', TRY_MAKE_UTURN: 'uturn', STRAIGHT: 'straight', FOLLOW: 'straight',
  ARRIVE: 'arrive', ARRIVE_LEFT: 'arrive', ARRIVE_RIGHT: 'arrive', DEPART: 'depart',
  ROUNDABOUT_CROSS: 'roundabout', ROUNDABOUT_RIGHT: 'roundabout', ROUNDABOUT_LEFT: 'roundabout', ROUNDABOUT_BACK: 'roundabout',
  MOTORWAY_EXIT_LEFT: 'ramp-left', MOTORWAY_EXIT_RIGHT: 'ramp-right', TAKE_EXIT: 'ramp-right',
  ENTER_MOTORWAY: 'merge-right', ENTER_FREEWAY: 'merge-right', ENTER_HIGHWAY: 'merge-right', ENTRANCE_RAMP: 'ramp-right',
  WAYPOINT_REACHED: 'arrive', WAYPOINT_LEFT: 'arrive', WAYPOINT_RIGHT: 'arrive',
};

export function normalizeTomTom(r) {
  const coords = r.legs.flatMap((l) => l.points.map((p) => [p.longitude, p.latitude]));
  const steps = (r.guidance?.instructions || []).map((ins) => ({
    text: ins.message || ins.street || 'Continue',
    icon: TT_ICON[ins.maneuver] || 'straight',
    name: (ins.roadNumbers || [])[0] || ins.street || '',
    location: [ins.point.longitude, ins.point.latitude],
    distance: 0,
    duration: 0,
    offset: ins.routeOffsetInMeters,
    time: ins.travelTimeInSeconds,
    exit: ins.roundaboutExitNumber,
  }));
  for (let i = 0; i < steps.length; i++) {
    const next = steps[i + 1];
    steps[i].distance = next ? next.offset - steps[i].offset : 0;
    steps[i].duration = next ? next.time - steps[i].time : 0;
  }
  let urbanDist = 0;
  for (const s of steps) if (s.duration > 0 && s.distance / s.duration < URBAN_SPEED) urbanDist += s.distance;
  const route = finalizeRoute({
    id: `r${++routeSeq}`,
    provider: 'tomtom',
    coords,
    distance: r.summary.lengthInMeters,
    duration: r.summary.travelTimeInSeconds,
    trafficDelay: r.summary.trafficDelayInSeconds || 0,
    noTrafficDuration: r.summary.noTrafficTravelTimeInSeconds,
    steps,
    urbanDist,
    tollDist: 0,
    hasToll: (r.sections || []).some((s) => s.sectionType === 'TOLL_ROAD'),
    mainRoads: [],
    summary: '',
    traffic: [],
  });
  const roads = new Map();
  for (const s of steps) if (s.name) roads.set(s.name, (roads.get(s.name) || 0) + s.distance);
  route.mainRoads = [...roads.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
  route.summary = route.mainRoads.join(', ');
  route.traffic = (r.sections || [])
    .filter((s) => s.sectionType === 'TRAFFIC')
    .map((s) => ({
      from: route.cum[s.startPointIndex] || 0,
      to: route.cum[s.endPointIndex] || 0,
      level: s.magnitudeOfDelay ?? 1,
      delay: s.delayInSeconds || 0,
      kind: s.simpleCategory,
    }));
  route.tollDist = (r.sections || []).filter((s) => s.sectionType === 'TOLL_ROAD').reduce((a, s) => a + ((route.cum[s.endPointIndex] || 0) - (route.cum[s.startPointIndex] || 0)), 0);
  return route;
}

function tomtomUrl(points, extra) {
  const { tomtomKey } = getConfig();
  const loc = points.map((p) => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join(':');
  const params = new URLSearchParams({ key: tomtomKey, travelMode: 'car', routeType: 'fastest', traffic: 'true', ...extra });
  return `https://api.tomtom.com/routing/1/calculateRoute/${loc}/json?${params}`;
}

async function tomtomRoutes({ origin, destination: dest, waypoints = [], avoidTolls, departAt, signal, single }, onProgress) {
  onProgress?.('Calculando rotas com trânsito em tempo real…');
  const extra = {
    maxAlternatives: waypoints.length || single ? '0' : '2',
    instructionsType: 'text', language: 'pt-BR', computeTravelTimeFor: 'all', routeRepresentation: 'polyline',
  };
  if (departAt && new Date(departAt) > new Date(Date.now() + 5 * 60000)) extra.departAt = new Date(departAt).toISOString().slice(0, 19);
  if (avoidTolls) extra.avoid = 'tollRoads';
  const url = tomtomUrl([origin, ...waypoints, dest], extra) + '&sectionType=traffic&sectionType=tollRoad';
  const json = await fetchJson(url, { signal, timeout: 30000 });
  return (json.routes || []).map(normalizeTomTom);
}

/** Tempo de viagem previsto pela TomTom para uma data/hora de saída (trânsito histórico + ao vivo). */
export async function tomtomTravelTime(origin, dest, departAt, signal) {
  const url = tomtomUrl([origin, dest], { routeRepresentation: 'summaryOnly', computeTravelTimeFor: 'all', departAt: new Date(departAt).toISOString().slice(0, 19) });
  const json = await fetchJson(url, { signal, timeout: 20000, retries: 0 });
  const s = json.routes?.[0]?.summary;
  return s ? { duration: s.travelTimeInSeconds, delay: s.trafficDelayInSeconds || 0, historic: s.historicTrafficTravelTimeInSeconds } : null;
}

// ---------------------------------------------------------------- API pública

/** Rotula as rotas: mais rápida, mais curta, sem pedágio… */
export function labelRoutes(routes) {
  if (!routes.length) return routes;
  routes.sort((a, b) => a.duration - b.duration);
  const shortest = routes.reduce((a, b) => (b.distance < a.distance ? b : a));
  const anyToll = routes.some((r) => r.hasToll);
  routes.forEach((r, i) => {
    r.tags = [];
    if (i === 0) r.tags.push('Mais rápida');
    if (r === shortest && routes.length > 1) r.tags.push('Mais curta');
    if (anyToll && !r.hasToll) r.tags.push('Sem pedágio');
    r.label = r.tags[0] || `Alternativa ${i}`;
    r.color = '#1a6bff';
  });
  return routes;
}

/**
 * Calcula até 3 rotas entre origem e destino.
 * opts: { origin, destination, waypoints, avoidTolls, departAt, signal }
 */
export async function calculateRoutes(opts, onProgress) {
  const { tomtomKey } = getConfig();
  let routes = [];
  if (tomtomKey) {
    try {
      routes = await tomtomRoutes(opts, onProgress);
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      console.warn('TomTom indisponível, usando OSRM:', e);
    }
  }
  if (!routes.length) routes = await osrmRoutes(opts, onProgress);
  if (!routes.length) throw new Error('Nenhuma rota encontrada.');
  return labelRoutes(routes);
}

/** Recalcula a partir da posição atual (desvio de rota). */
export async function reroute(from, route, opts = {}) {
  const dest = route.coords[route.coords.length - 1];
  const routes = await calculateRoutes({ ...opts, origin: from, destination: dest, waypoints: [], single: true });
  return routes[0];
}
