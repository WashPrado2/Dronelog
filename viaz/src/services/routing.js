// Cálculo de rotas com até 3 alternativas.
// Padrão: OSRM (OpenStreetMap, gratuito). Com chave TomTom configurada: rotas com trânsito em tempo real.
// Para evitar pedágio, balsa ou estrada de terra: Valhalla (OpenStreetMap, gratuito), que aceita essas opções.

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

/**
 * O Valhalla também é lento demais no interior (Campo Grande → Dourados dava 4h07, o real é ~3h05).
 * Calibrado com as mesmas 8 rotas de referência: erro médio caiu de 16,7% para 5,6% (pior caso 10%).
 */
export function valhallaCalibrated(distance, duration) {
  if (!(distance >= 3000) || !(duration > 0)) return duration;
  const v = (distance / duration) * 3.6;
  if (v < 54 || v >= 78) return duration;
  const nv = Math.max(v, 78 + (v - 54) * 0.4);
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

async function osrmRequest(points, { alternatives = 0, signal } = {}) {
  const { osrmUrl } = getConfig();
  const params = new URLSearchParams({
    overview: 'full', geometries: 'geojson', steps: 'true',
    alternatives: alternatives ? String(alternatives) : 'false',
  });
  const url = `${osrmUrl}/route/v1/driving/${points.map(fmtCoord).join(';')}?${params}`;
  const json = await fetchJson(url, { signal, timeout: 20000, retries: 1 });
  if (json.code !== 'Ok') {
    const msg = json.code === 'NoRoute' ? 'Não encontramos um caminho de carro entre esses pontos.' : `Roteador respondeu: ${json.message || json.code}`;
    throw new Error(msg);
  }
  return json.routes;
}

export function normalizeOsrm(r, { userWaypoints = 0, calibrate = calibratedDuration, provider = 'osrm' } = {}) {
  const coords = r.geometry.coordinates;
  const steps = [];
  let urbanDist = 0, tollDist = 0, ferry = false, unpavedDist = 0;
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
      const classes = new Set((s.intersections || []).flatMap((i) => i.classes || []));
      const isFerry = classes.has('ferry') || s.mode === 'ferry';
      // travessia de balsa: o tempo é o do barco (sem a espera), não se calibra
      s = { ...s, duration: isFerry ? s.duration : calibrate(s.distance, s.duration) };
      osrmDur += s.duration;
      if (classes.has('toll')) tollDist += s.distance;
      if (classes.has('unpaved')) unpavedDist += s.distance;
      if (isFerry) ferry = true;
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
      const ins = isFerry ? { text: `Pegue a balsa${name ? ` (${name})` : ''}`, icon: 'straight' } : osrmInstruction(s);
      steps.push({
        text: ins.text, icon: ins.icon, exit: ins.exit,
        name, location: s.maneuver.location, distance: s.distance, duration: s.duration,
        type, modifier: s.maneuver.modifier, ...(isFerry ? { ferry: true } : {}),
      });
    });
  });
  const mainRoads = [...roads.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
  const route = finalizeRoute({
    id: `r${++routeSeq}`,
    provider,
    coords,
    distance: r.distance,
    duration: osrmDur || r.duration,
    routerDuration: r.duration,
    steps,
    urbanDist,
    tollDist,
    hasToll: tollDist > 0,
    ferry,
    unpavedDist,
    mainRoads,
    summary: mainRoads.join(', '),
    traffic: [],
  });
  // balsas do caminho (para avisar e mostrar no mapa)
  route.ferries = route.steps.filter((s) => s.ferry).map((s, i) => ({
    id: `ferry-${i}-${Math.round(s.startDist)}`, along: s.startDist, coord: s.location, length: s.distance, duration: s.duration, name: s.name || '',
  }));
  return route;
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
      const [raw] = await osrmRequest([origin, via, dest], { signal: opts.signal });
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

async function osrmRoutes({ origin, destination: dest, waypoints = [], signal, single }, onProgress) {
  const pts = [origin, ...waypoints, dest];
  onProgress?.('Calculando rotas…');
  const raw = await osrmRequest(pts, { alternatives: waypoints.length || single ? 0 : 3, signal });
  const routes = raw.map((r) => normalizeOsrm(r, { userWaypoints: waypoints.length }));
  // descarta alternativas quase idênticas
  const unique = [];
  for (const r of routes) {
    if (unique.some((u) => overlapRatio(r, new LineIndex(u.coords, u.cum)) > 0.9)) continue;
    unique.push(r);
  }
  if (unique.length < 3 && !waypoints.length && !single) {
    await synthesizeAlternatives(unique[0], origin, dest, unique, { signal }, onProgress);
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

async function tomtomRoutes({ origin, destination: dest, waypoints = [], avoidTolls, avoidFerries, avoidUnpaved, departAt, signal, single }, onProgress) {
  onProgress?.('Calculando rotas com trânsito em tempo real…');
  const extra = {
    maxAlternatives: waypoints.length || single ? '0' : '2',
    instructionsType: 'text', language: 'pt-BR', computeTravelTimeFor: 'all', routeRepresentation: 'polyline',
  };
  if (departAt && new Date(departAt) > new Date(Date.now() + 5 * 60000)) extra.departAt = new Date(departAt).toISOString().slice(0, 19);
  const avoid = [avoidTolls && 'tollRoads', avoidFerries && 'ferries', avoidUnpaved && 'unpavedRoads'].filter(Boolean);
  const url = tomtomUrl([origin, ...waypoints, dest], extra) + avoid.map((a) => `&avoid=${a}`).join('') + '&sectionType=traffic&sectionType=tollRoad';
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

// ---------------------------------------------------------------- Valhalla (evitar pedágio, balsa ou estrada de terra)

/** Decodifica a geometria do Valhalla (polyline com 6 casas). */
export function decodePolyline(str, precision = 6) {
  const factor = 10 ** precision;
  const out = [];
  let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    for (const which of [0, 1]) {
      let shift = 0, result = 0, b;
      do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += d; else lon += d;
    }
    out.push([lon / factor, lat / factor]);
  }
  return out;
}

// tipo de manobra do Valhalla → tipo/direção no formato do OSRM (para reaproveitar as instruções em português)
const VH_MANEUVER = {
  1: ['depart'], 2: ['depart'], 3: ['depart'], 4: ['arrive', 'straight'], 5: ['arrive', 'right'], 6: ['arrive', 'left'],
  7: ['new name', 'straight'], 8: ['continue', 'straight'], 9: ['turn', 'slight right'], 10: ['turn', 'right'], 11: ['turn', 'sharp right'],
  12: ['turn', 'uturn'], 13: ['turn', 'uturn'], 14: ['turn', 'sharp left'], 15: ['turn', 'left'], 16: ['turn', 'slight left'],
  17: ['on ramp', 'straight'], 18: ['on ramp', 'right'], 19: ['on ramp', 'left'], 20: ['off ramp', 'right'], 21: ['off ramp', 'left'],
  22: ['fork', 'straight'], 23: ['fork', 'right'], 24: ['fork', 'left'], 25: ['merge', 'straight'], 26: ['roundabout', 'straight'],
  27: ['exit roundabout', 'straight'], 28: ['continue', 'straight'], 29: ['continue', 'straight'], 37: ['merge', 'slight right'], 38: ['merge', 'slight left'],
};
const REF_RE = /^(BR|[A-Z]{2})[- ]?\d{2,3}\b/i;

/** Converte uma viagem do Valhalla para o formato de resposta do OSRM (geometria, trechos e passos). */
export function valhallaToOsrm(trip) {
  const coordinates = [];
  const legs = [];
  for (const leg of trip.legs || []) {
    const shape = decodePolyline(leg.shape || '');
    const offset = coordinates.length ? coordinates.length - 1 : 0;
    coordinates.push(...(coordinates.length ? shape.slice(1) : shape));
    const steps = [];
    for (const m of leg.maneuvers || []) {
      const [type, modifier] = VH_MANEUVER[m.type] || ['continue', 'straight'];
      const names = m.street_names || m.begin_street_names || [];
      const refs = names.filter((n) => REF_RE.test(n));
      const plain = names.filter((n) => !REF_RE.test(n));
      const toward = (m.sign?.exit_toward_elements || m.sign?.exit_branch_elements || []).map((e) => e.text).filter(Boolean);
      const classes = [m.toll && 'toll', (m.ferry || m.type === 28 || m.travel_mode === 'ferry') && 'ferry', m.rough && 'unpaved'].filter(Boolean);
      steps.push({
        maneuver: { type, modifier, exit: m.roundabout_exit_count, bearing_after: m.bearing_after, location: shape[m.begin_shape_index] || shape[0] },
        name: plain[0] || '', ref: refs.join(';'), destinations: toward.length ? toward.join(', ') : '',
        exits: m.sign?.exit_number_elements?.[0]?.text || '',
        mode: classes.includes('ferry') ? 'ferry' : 'driving',
        distance: (m.length || 0) * 1000, duration: m.time || 0,
        intersections: [{ classes }],
        _shape: [offset + (m.begin_shape_index || 0), offset + (m.end_shape_index || 0)],
      });
    }
    legs.push({ steps });
  }
  return { geometry: { coordinates }, legs, distance: (trip.summary?.length || 0) * 1000, duration: trip.summary?.time || 0 };
}

async function valhallaRequest(points, { avoidTolls, avoidFerries, avoidUnpaved, alternates = 0, hard = true, signal } = {}) {
  const { valhallaUrl } = getConfig();
  const auto = {
    use_tolls: avoidTolls ? 0 : 0.5,
    use_ferry: avoidFerries ? 0 : 0.6,
    exclude_unpaved: !!avoidUnpaved,
  };
  if (hard && avoidTolls) auto.exclude_tolls = true;
  if (hard && avoidFerries) auto.exclude_ferries = true;
  const body = {
    locations: points.map((p) => ({ lon: +p[0].toFixed(6), lat: +p[1].toFixed(6), type: 'break' })),
    costing: 'auto', costing_options: { auto }, units: 'kilometers', alternates,
  };
  const json = await fetchJson(`${valhallaUrl}/route`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal, timeout: 30000, retries: 1,
  });
  if (!json.trip) throw Object.assign(new Error(json.error || 'Sem rota'), { noRoute: true });
  return [json.trip, ...(json.alternates || []).map((a) => a.trip).filter(Boolean)];
}

async function valhallaRoutes({ origin, destination: dest, waypoints = [], avoidTolls, avoidFerries, avoidUnpaved, signal, single }, onProgress) {
  const pts = [origin, ...waypoints, dest];
  if (avoidTolls || avoidFerries || avoidUnpaved) onProgress?.('Calculando rotas que evitam o que você pediu…');
  const opts = { avoidTolls, avoidFerries, avoidUnpaved, alternates: waypoints.length || single ? 0 : 2, signal };
  let trips, relaxed = false;
  try {
    trips = await valhallaRequest(pts, opts);
  } catch (e) {
    // servidor fora do ar ou lento: não insiste, vai direto para o plano B (OSRM + filtro)
    if (signal?.aborted || !(e.fatal || e.noRoute)) throw e;
    // o servidor respondeu que não existe caminho sem nenhum pedágio/balsa: aceita o mínimo possível
    trips = await valhallaRequest(pts, { ...opts, hard: false });
    relaxed = true;
  }
  const routes = trips.map((t) => normalizeOsrm(valhallaToOsrm(t), { userWaypoints: waypoints.length, calibrate: valhallaCalibrated, provider: 'valhalla' }));
  const unique = [];
  for (const r of routes) {
    if (unique.some((u) => overlapRatio(r, new LineIndex(u.coords, u.cum)) > 0.9)) continue;
    if (relaxed) r.avoidNote = 'Não há caminho sem passar por tudo o que você quis evitar. Esta é a rota que menos passa.';
    unique.push(r);
  }
  return unique;
}

/** Nota da rota quando não deu para evitar (pedágio, balsa, terra). */
export function avoidCheck(route, { avoidTolls, avoidFerries, avoidUnpaved } = {}) {
  const left = [];
  if (avoidTolls && route.hasToll) left.push('pedágio');
  if (avoidFerries && route.ferries?.length) left.push('balsa');
  if (avoidUnpaved && route.unpavedDist > 500) left.push('estrada de terra');
  return left;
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
 * opts: { origin, destination, waypoints, avoidTolls, avoidFerries, avoidUnpaved, departAt, signal }
 */
export async function calculateRoutes(opts, onProgress) {
  const { tomtomKey } = getConfig();
  const avoiding = opts.avoidTolls || opts.avoidFerries || opts.avoidUnpaved;
  let routes = [];
  if (tomtomKey) {
    try {
      routes = await tomtomRoutes(opts, onProgress);
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      console.warn('TomTom indisponível, usando OSRM:', e);
    }
  }
  if (!routes.length && avoiding) {
    try {
      routes = await valhallaRoutes(opts, onProgress);
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      console.warn('Valhalla indisponível, usando OSRM:', e);
    }
  }
  if (!routes.length) {
    try {
      routes = await osrmRoutes(opts, onProgress);
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      console.warn('OSRM indisponível:', e?.message || e);
      // plano B: o outro servidor de rotas (se ainda não foi tentado)
      if (!avoiding) {
        onProgress?.('O servidor de rotas não respondeu. Tentando outro…');
        try {
          routes = await valhallaRoutes({ ...opts, avoidTolls: false, avoidFerries: false, avoidUnpaved: false }, onProgress);
        } catch (e2) {
          if (opts.signal?.aborted) throw e2;
          console.warn('Valhalla indisponível:', e2?.message || e2);
        }
      }
      if (!routes.length) throw new Error('Não consegui calcular a rota agora: os servidores de rota não responderam. Confira a internet e tente de novo em instantes.');
      return labelRoutes(routes);
    }
    // sem o roteador que evita: prefere as alternativas que não passam pelo que foi pedido
    if (avoiding) {
      const ok = routes.filter((r) => !avoidCheck(r, opts).length);
      if (ok.length) routes = ok;
      else routes.forEach((r) => { r.avoidNote = 'O serviço que evita pedágio, balsa e terra não respondeu. Mostrando as rotas normais.'; });
    }
  }
  if (!routes.length) throw new Error('Nenhuma rota encontrada.');
  return labelRoutes(routes);
}

/** Recalcula a partir da posição atual (desvio de rota). */
export async function reroute(from, route, opts = {}) {
  const dest = route.coords[route.coords.length - 1];
  const routes = await calculateRoutes({ ...opts, origin: from, destination: dest, waypoints: [], single: true });
  return routes[0];
}
