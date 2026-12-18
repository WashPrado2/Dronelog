// Dados do OpenStreetMap ao longo da rota via Overpass API:
// postos de combustível, radares fixos, pedágios, lombadas, placas de perigo,
// trechos sem asfalto / com pavimento ruim e limites de velocidade.

import { getConfig } from '../config.js';
import { fetchWithTimeout } from './http.js';
import { logDiag } from './diag.js';
import { LineIndex, simplify, sliceByDistance, sideOf, haversine, bearing, angleDiff } from '../lib/geo.js';
import { parseMeasure } from './truck.js';

// Servidores públicos do Overpass ficam ocupados com frequência (respondem 429/504 ou demoram).
// Cada servidor que falha fica de "castigo" por um tempo e o próximo pedido vai direto para outro.
const serverRest = new Map(); // url → até quando evitar (ms)
const hostOf = (url) => { try { return new URL(url).host; } catch { return 'servidor'; } };

/** Para os testes: esquece quais servidores falharam. */
export function resetOverpassHealth() { serverRest.clear(); }

/** Quanto falta (ms) para algum servidor sair do "castigo" (0 = já tem um livre). */
function msUntilServerFree() {
  const { overpassUrls } = getConfig();
  const now = Date.now();
  return Math.max(0, Math.min(...overpassUrls.map((u) => (serverRest.get(u) || 0) - now)));
}

/**
 * Consulta o Overpass, tentando os servidores em ordem a partir de `start`.
 * Se a resposta veio cortada (consulta pesada demais), o erro leva o que chegou em `partial`.
 */
export async function overpass(query, { signal, timeout = 90000, start = 0 } = {}) {
  const { overpassUrls } = getConfig();
  const n = overpassUrls.length;
  const now = Date.now();
  const order = Array.from({ length: n }, (_, k) => overpassUrls[(start + k) % n]);
  const ready = order.filter((u) => !(serverRest.get(u) > now));
  if (!ready.length) throw Object.assign(new Error('servidores do mapa ocupados'), { busy: true });
  let lastErr, partial = null;
  for (const url of ready) {
    try {
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
      }, timeout, signal);
      if (!res.ok) {
        // 429 = muitos pedidos, 504 = fila cheia: passa logo; outros erros: evita por mais tempo
        serverRest.set(url, Date.now() + (res.status === 429 || res.status === 504 ? 15000 : 45000));
        throw new Error(`${hostOf(url)}: ${res.status === 429 || res.status === 504 ? 'ocupado' : 'erro'} ${res.status}`);
      }
      const json = await res.json();
      if (json.remark && /runtime error|timed out|out of memory/i.test(json.remark)) {
        if ((json.elements || []).length > (partial?.elements.length || 0)) partial = json;
        throw new Error(`${hostOf(url)}: consulta pesada demais`);
      }
      serverRest.delete(url);
      return json;
    } catch (e) {
      if (signal?.aborted) throw e;
      if (!e.message?.startsWith(hostOf(url))) {
        // tempo esgotado ou sem conexão com esse servidor
        serverRest.set(url, Date.now() + 60000);
        lastErr = new Error(`${hostOf(url)}: ${/tempo/i.test(e.message || '') ? 'tempo esgotado' : 'sem resposta'}`);
      } else lastErr = e;
    }
  }
  throw Object.assign(lastErr || new Error('Overpass indisponível'), { partial });
}

const polyString = (coords) => coords.map((p) => `${p[1].toFixed(5)},${p[0].toFixed(5)}`).join(',');

/** Divide uma linha em pedaços de até n pontos (com 1 ponto de sobreposição). */
export function chunkLine(coords, n = 250) {
  const out = [];
  for (let i = 0; i < coords.length - 1; i += n) out.push(coords.slice(i, Math.min(coords.length, i + n + 1)));
  return out;
}

export function routeFeaturesQuery(poly, { truck = false } = {}) {
  const P = poly;
  const truckPart = truck ? `
(
  way["highway"]["maxheight"](around:20,${P});
  way["highway"]["maxweight"](around:20,${P});
  way["highway"]["hgv"~"^(no|destination)$"](around:20,${P});
)->.r;
.r out tags geom;` : '';
  return `[out:json][timeout:60];
(
  node["amenity"="fuel"](around:1200,${P});
  way["amenity"="fuel"](around:1200,${P});
)->.f;
(
  node["highway"="speed_camera"](around:120,${P});
  node["enforcement"="maxspeed"](around:120,${P});
  node["barrier"="toll_booth"](around:150,${P});
  node["traffic_calming"~"^(bump|hump|table|cushion|yes|rumble_strip)$"](around:60,${P});
  node["hazard"](around:150,${P});
)->.n;
(
  way["highway"]["highway"!~"^(track|path|footway|cycleway|steps|pedestrian|bridleway|service|construction|proposed)$"]["surface"~"^(unpaved|dirt|gravel|fine_gravel|ground|sand|earth|mud|compacted|grass|pebblestone)$"](around:40,${P});
  way["highway"]["highway"!~"^(track|path|footway|cycleway|steps|pedestrian|bridleway|proposed)$"]["smoothness"~"^(bad|very_bad|horrible|very_horrible|impassable)$"](around:40,${P});
  way["highway"="construction"](around:40,${P});
)->.w;
.f out center;
.n out;
.w out geom;
node.n["highway"="speed_camera"]->.cam;
way(bn.cam)["highway"];
out skel geom;
(
  node["amenity"~"^(restaurant|fast_food)$"](around:300,${P});
  node["tourism"~"^(hotel|guest_house|hostel)$"](around:2500,${P});
  way["tourism"~"^(hotel|guest_house|hostel)$"](around:2500,${P});
  node["highway"~"^(rest_area|services)$"](around:500,${P});
  way["highway"~"^(rest_area|services)$"](around:500,${P});
  node["amenity"="parking"]["hgv"~"^(yes|designated)$"](around:800,${P});
  way["amenity"="parking"]["hgv"~"^(yes|designated)$"](around:800,${P});
  node["amenity"="weighbridge"](around:300,${P});
  way["amenity"="weighbridge"](around:300,${P});
  node["amenity"="hospital"](around:4000,${P});
  way["amenity"="hospital"](around:4000,${P});
)->.p;
.p out center;${truckPart}`;
}

export const HAZARD_PT = {
  animal_crossing: 'Travessia de animais', cyclists: 'Ciclistas', children: 'Crianças', curve: 'Curva perigosa',
  curves: 'Curvas perigosas', dangerous_junction: 'Cruzamento perigoso', falling_rocks: 'Queda de pedras',
  fog: 'Neblina', ice: 'Pista escorregadia', landslide: 'Deslizamento', school_zone: 'Área escolar',
  slippery: 'Pista escorregadia', steep_incline: 'Ladeira íngreme', turn: 'Curva', turns: 'Curvas',
  pedestrians: 'Pedestres', frost_heave: 'Pavimento irregular', bump: 'Lombada', damaged_road: 'Pista danificada',
  queues_likely: 'Fila provável', road_works: 'Obras', flooding: 'Alagamento', low_flying_aircraft: 'Aeronaves',
};

const SURFACE_PT = {
  unpaved: 'sem pavimento', dirt: 'terra', gravel: 'cascalho', fine_gravel: 'cascalho fino', ground: 'terra',
  sand: 'areia', earth: 'terra', mud: 'lama', compacted: 'terra compactada', grass: 'grama', pebblestone: 'cascalho',
};
const SMOOTH_PT = {
  bad: 'pavimento ruim', very_bad: 'pavimento muito ruim', horrible: 'pavimento péssimo',
  very_horrible: 'pavimento péssimo', impassable: 'intransitável',
};

/** Interpreta a tag maxspeed do OSM (km/h). */
export function parseMaxspeed(v) {
  if (v == null) return null;
  const s = String(v).split(';')[0].trim().toLowerCase();
  if (!s || s === 'none' || s === 'signals' || s === 'walk') return null;
  const m = s.match(/^(\d{1,3})(?:\s*(mph|km\/h|kmh))?$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return m[2] === 'mph' ? Math.round(n * 1.609) : n;
}

const elCoord = (el) => (el.type === 'node' ? [el.lon, el.lat] : el.center ? [el.center.lon, el.center.lat] : null);

/**
 * Converte a resposta do Overpass em itens posicionados ao longo da rota.
 * Exportada separadamente para facilitar testes.
 */
export function processRouteElements(route, elements, index = new LineIndex(route.coords, route.cum)) {
  const stations = [], cameras = [], tolls = [], bumps = [], hazards = [], roadSegs = [];
  const restaurants = [], hotels = [], restAreas = [], truckParking = [], weighbridges = [], hospitals = [], restrictions = [];
  const seen = new Set();
  // rumo da via em cada radar que é um ponto dela (para a tag direction=forward/backward)
  const camIds = new Set(elements.filter((e) => e.type === 'node' && e.tags?.highway === 'speed_camera').map((e) => e.id));
  const camWayBrg = new Map();
  for (const el of elements) {
    if (el.type !== 'way' || el.tags || !el.nodes || !el.geometry) continue;
    el.nodes.forEach((id, k) => {
      if (!camIds.has(id) || camWayBrg.has(id)) return;
      const a = el.geometry[Math.max(0, k - 1)], b = el.geometry[Math.min(el.geometry.length - 1, k + 1)];
      if (a && b && (a.lat !== b.lat || a.lon !== b.lon)) camWayBrg.set(id, bearing([a.lon, a.lat], [b.lon, b.lat]));
    });
  }
  for (const el of elements) {
    const key = el.type + '/' + el.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const t = el.tags || {};
    if (el.type === 'way' && el.geometry && t.highway && (t.maxheight || t.maxweight || (t.hgv && /^(no|destination)$/.test(t.hgv)))) {
      // restrição para caminhões: só vale se a via é parte da rota (vários pontos encostados nela)
      const alongs = [];
      for (const g of el.geometry) { const near = index.nearest([g.lon, g.lat], 12); if (near) alongs.push(near.along); }
      if (alongs.length >= 2 && Math.max(...alongs) - Math.min(...alongs) > 15) {
        const from = Math.min(...alongs);
        restrictions.push({
          id: key, along: from, to: Math.max(...alongs), coord: [el.geometry[0].lon, el.geometry[0].lat],
          maxheight: parseMeasure(t.maxheight), maxweight: parseMeasure(t.maxweight), hgv: t.hgv || '', name: t.ref || t.name || '',
        });
      }
      if (!(t.surface && SURFACE_PT[t.surface]) && !(t.smoothness && SMOOTH_PT[t.smoothness]) && t.highway !== 'construction') continue;
    }
    if (el.type === 'way' && el.geometry && (t.highway) && !['rest_area', 'services'].includes(t.highway)) {
      // trecho ruim/sem asfalto: só conta se a via realmente fizer parte da rota
      const alongs = [];
      for (const g of el.geometry) {
        const near = index.nearest([g.lon, g.lat], 25);
        if (near) alongs.push(near.along);
      }
      if (alongs.length < 2) continue;
      const from = Math.min(...alongs), to = Math.max(...alongs);
      if (to - from < 150) continue;
      let kind, label;
      if (t.highway === 'construction') { kind = 'obra'; label = 'Via em obras'; }
      else if (t.surface && SURFACE_PT[t.surface]) { kind = 'terra'; label = `Trecho de ${SURFACE_PT[t.surface]}`; }
      else { kind = 'ruim'; label = `Trecho com ${SMOOTH_PT[t.smoothness] || 'pavimento ruim'}`; }
      roadSegs.push({ kind, label, from, to, name: t.ref || t.name || '' });
      continue;
    }
    const c = elCoord(el);
    if (!c) continue;
    if (t.amenity === 'fuel') {
      const near = index.nearest(c, 1300);
      if (!near) continue;
      const a = route.coords[near.index], b = route.coords[near.index + 1] || a;
      stations.push({
        id: key, coord: c, along: near.along, offset: near.dist, side: sideOf(c, a, b),
        name: t.name || t.brand || t.operator || 'Posto', brand: t.brand || t.operator || '',
        city: t['addr:city'] || '', street: t['addr:street'] || '', number: t['addr:housenumber'] || '',
        open24: t.opening_hours === '24/7', opening: t.opening_hours || '',
        diesel: t['fuel:diesel'] === 'yes' || t['fuel:HGV_diesel'] === 'yes' || t.hgv === 'yes',
        gnv: t['fuel:cng'] === 'yes', shop: !!t.shop, restaurant: t.restaurant === 'yes' || !!t['amenity_1'],
        tags: t,
      });
    } else if (t.highway === 'speed_camera' || (t.enforcement === 'maxspeed' && el.type === 'node')) {
      const near = index.nearest(c, 60);
      if (!near) continue;
      const a = route.coords[near.index], b = route.coords[near.index + 1] || a;
      cameras.push({
        id: key, coord: c, along: near.along, maxspeed: parseMaxspeed(t.maxspeed), name: t.name || '',
        direction: t.direction || t['camera:direction'] || '', offset: near.dist, side: sideOf(c, a, b),
        routeBrg: index.segmentBearing(near.index), wayBrg: camWayBrg.get(el.id) ?? null, source: 'osm',
      });
    } else if (t.barrier === 'toll_booth') {
      const near = index.nearest(c, 120);
      if (!near) continue;
      tolls.push({ id: key, coord: c, along: near.along, name: t.name || t.operator || 'Pedágio', charge: t.charge || '' });
    } else if (t.traffic_calming) {
      const near = index.nearest(c, 25);
      if (!near) continue;
      bumps.push({ id: key, coord: c, along: near.along, kind: t.traffic_calming });
    } else if (t.hazard) {
      const near = index.nearest(c, 100);
      if (!near) continue;
      hazards.push({ id: key, coord: c, along: near.along, label: HAZARD_PT[t.hazard] || 'Atenção', kind: t.hazard });
    } else {
      const poi = (max) => { const near = index.nearest(c, max); return near ? { id: key, coord: c, along: near.along, offset: near.dist, name: t.name || t.brand || '' } : null; };
      let p;
      if ((t.amenity === 'restaurant' || t.amenity === 'fast_food') && (p = poi(350))) restaurants.push(p);
      else if (t.tourism && (p = poi(2600))) hotels.push({ ...p, stars: t.stars || '' });
      else if ((t.highway === 'rest_area' || t.highway === 'services') && (p = poi(600))) restAreas.push({ ...p, kind: t.highway });
      else if (t.amenity === 'parking' && (p = poi(900))) truckParking.push({ ...p, fee: t.fee || '' });
      else if (t.amenity === 'weighbridge' && (p = poi(350))) weighbridges.push(p);
      else if (t.amenity === 'hospital' && (p = poi(4500))) hospitals.push({ ...p, phone: t.phone || t['contact:phone'] || '', emergency: t.emergency || '' });
    }
  }

  // o mesmo posto pode existir como ponto e como área: mantém um
  stations.sort((a, b) => a.along - b.along);
  const dedupStations = [];
  for (const s of stations) {
    const dup = dedupStations.find((d) => Math.abs(d.along - s.along) < 300 && haversine(d.coord, s.coord) < 80);
    if (dup) { if (!dup.brand && s.brand) Object.assign(dup, { brand: s.brand, name: s.name }); continue; }
    dedupStations.push(s);
  }
  // une trechos ruins sobrepostos do mesmo tipo
  roadSegs.sort((a, b) => a.from - b.from);
  const merged = [];
  for (const s of roadSegs) {
    const last = merged[merged.length - 1];
    if (last && last.kind === s.kind && s.from <= last.to + 200) last.to = Math.max(last.to, s.to);
    else merged.push({ ...s });
  }
  for (const s of merged) {
    s.length = s.to - s.from;
    s.along = s.from;
    s.coords = sliceByDistance(route.coords, route.cum, s.from, s.to);
    s.coord = s.coords[0];
    s.id = `seg-${s.kind}-${Math.round(s.from)}`;
  }
  const byAlong = (a, b) => a.along - b.along;
  return {
    stations: dedupStations,
    cameras: dedupe(cameras.sort(byAlong), 30),
    tolls: dedupe(tolls.sort(byAlong), 200),
    bumps: dedupe(bumps.sort(byAlong), 15),
    hazards: hazards.sort(byAlong),
    roadSegs: merged,
    restaurants: restaurants.sort(byAlong),
    hotels: hotels.sort(byAlong),
    restAreas: restAreas.sort(byAlong),
    truckParking: truckParking.sort(byAlong),
    weighbridges: dedupe(weighbridges.sort(byAlong), 200),
    hospitals: hospitals.sort(byAlong),
    restrictions: restrictions.sort(byAlong),
  };
}

function dedupe(list, minGap) {
  const out = [];
  for (const x of list) if (!out.length || x.along - out[out.length - 1].along > minGap) out.push(x);
  return out;
}

const featureCache = new Map(); // só resultados completos
const pieceCache = new Map(); // pedaços já baixados: tentar de novo busca só o que faltou

/** Usa dados já salvos no aparelho (viagem retomada sem internet). */
export function primeFeatureCache(routeId, features, truck = false) { if (features) featureCache.set(routeId + (truck ? ':t' : ''), features); }

const lineKm = (coords) => { let d = 0; for (let i = 1; i < coords.length; i++) d += haversine(coords[i - 1], coords[i]); return d / 1000; };

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(t); reject(signal.reason); };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Busca tudo ao longo da rota, em pedaços. Para aguentar servidor ocupado:
 *  - 2 pedaços de cada vez, cada um começando num servidor diferente;
 *  - o que falhar é dividido ao meio e tentado de novo (com espera), duas vezes;
 *  - pedaços que chegaram ficam guardados: "Recarregar" busca só o que faltou.
 * O resultado diz se ficou faltando algo (partial, missingKm).
 */
export async function fetchRouteFeatures(route, { signal, onProgress, truck = false, wait = pause } = {}) {
  const ck = route.id + (truck ? ':t' : '');
  if (featureCache.has(ck)) return featureCache.get(ck);
  const { overpassUrls } = getConfig();
  const nUrls = Math.max(1, overpassUrls.length);
  const simp = simplify(route.coords, 60);
  const pieces = chunkLine(simp, 250).map((coords, i) => ({ key: `${ck}|${simp.length}|${i}`, coords, w: 1, start: i % nUrls }));
  const total = pieces.length;
  let done = 0;
  const elements = [];
  const errors = [];
  const tick = (w) => { done += w; onProgress?.(Math.min(0.99, done / total)); };

  const getPiece = async (p) => {
    if (pieceCache.has(p.key)) return pieceCache.get(p.key);
    const halves = [pieceCache.get(p.key + 'a'), pieceCache.get(p.key + 'b')];
    if (halves[0] && halves[1]) return [...halves[0], ...halves[1]];
    const json = await overpass(routeFeaturesQuery(polyString(p.coords), { truck }), { signal, start: p.start, timeout: 70000 });
    const els = json.elements || [];
    pieceCache.set(p.key, els);
    return els;
  };
  const tryPiece = async (p) => {
    try {
      elements.push(...await getPiece(p));
      tick(p.w);
      return null;
    } catch (e) {
      if (signal?.aborted) throw e;
      errors.push(e.message);
      return { ...p, partial: e.partial };
    }
  };
  const split = (p) => {
    if (p.coords.length < 8) return [{ ...p, start: p.start + 1 }];
    const mid = Math.floor(p.coords.length / 2);
    return [
      { key: p.key + 'a', coords: p.coords.slice(0, mid + 1), w: p.w / 2, start: p.start + 1 },
      { key: p.key + 'b', coords: p.coords.slice(mid), w: p.w / 2, start: p.start + 2 },
    ];
  };

  onProgress?.(0);
  // 1ª rodada: 2 pedidos de cada vez
  let failed = [];
  let next = 0;
  const worker = async () => {
    while (next < pieces.length) {
      const f = await tryPiece(pieces[next++]);
      if (f) failed.push(f);
    }
  };
  await Promise.all([worker(), worker()]);
  // mais 2 rodadas só com o que faltou: pedaços menores e um pouco de espera
  for (const delay of [2500, 6000]) {
    if (!failed.length) break;
    // espera um pouco (e até algum servidor ficar livre, no máximo 20 s)
    await wait(Math.max(delay, Math.min(20000, msUntilServerFree())), signal);
    const again = [];
    for (const p of failed.flatMap(split)) {
      const f = await tryPiece(p);
      if (f) again.push(f);
    }
    failed = again;
  }
  onProgress?.(1);

  // o que veio cortado (consulta pesada demais) ainda ajuda
  for (const f of failed) if (f.partial?.elements) elements.push(...f.partial.elements);
  if (done === 0 && !elements.length) {
    logDiag('overpass', `rota ${Math.round(route.distance / 1000)} km: nada carregou (${[...new Set(errors)].slice(0, 3).join('; ')})`);
    throw new Error('Não foi possível carregar postos e alertas do mapa (servidor do OpenStreetMap ocupado). Os radares e pedágios da lista oficial (ANTT) continuam no mapa.');
  }
  const result = processRouteElements(route, elements);
  result.partial = failed.length > 0;
  result.missingKm = Math.round(failed.reduce((a, f) => a + lineKm(f.coords), 0));
  if (failed.length) {
    // trechos (em metros ao longo da rota) que ficaram sem resposta
    const li = new LineIndex(route.coords, route.cum);
    const at = (c) => li.nearest(c, 3000)?.along;
    result.gaps = failed.map((f) => {
      const a = at(f.coords[0]), b = at(f.coords[f.coords.length - 1]);
      return a == null || b == null ? [0, Infinity] : [Math.min(a, b), Math.max(a, b)];
    });
  }
  if (result.partial) {
    logDiag('overpass', `rota ${Math.round(route.distance / 1000)} km: faltou ~${result.missingKm} km (${[...new Set(errors)].slice(0, 3).join('; ')})`);
  } else {
    featureCache.set(ck, result);
  }
  return result;
}

// ---------------------------------------------------------------- limites de velocidade

const UNPAVED = /^(unpaved|dirt|gravel|fine_gravel|ground|sand|earth|mud|compacted|grass|pebblestone)$/;
const URBAN_NAME = /^(avenida|av\.|rua|r\.|travessa|alameda|viaduto|ponte|marginal)\b/i;

/**
 * Limite do Código de Trânsito (art. 61) para rodovia sem placa marcada no mapa:
 * pista dupla 110 (pesados 90), pista simples 100 (pesados 90), estrada de terra 60.
 * Só para rodovias (com número, fora de avenidas e ruas): em cidade não dá para saber.
 */
export function inferredLimit(t, heavy = false) {
  if (!t || !t.highway || /_link$/.test(t.highway)) return null;
  if (t.surface && UNPAVED.test(t.surface)) return 60;
  if (URBAN_NAME.test(t.name || '')) return null;
  const hw = t.highway;
  if (hw === 'motorway') return heavy ? 90 : 110;
  if (!['trunk', 'primary', 'secondary'].includes(hw) || !t.ref) return null;
  const dual = t.oneway === 'yes' || t.dual_carriageway === 'yes';
  return heavy ? 90 : dual ? 110 : 100;
}

/**
 * Carrega os limites de velocidade (tag maxspeed) aos poucos, sempre ~30 km à frente,
 * e responde qual o limite em cada ponto da rota. Rodovia sem limite marcado usa o do Código de Trânsito (estimado).
 */
export class SpeedLimitProvider {
  constructor(route, { ahead = 30000, heavy = false } = {}) {
    this.route = route;
    this.index = new LineIndex(route.coords, route.cum);
    this.ahead = ahead;
    this.heavy = heavy;
    this.loadedTo = 0;
    this.loading = null;
    this.intervals = []; // { from, to, limit, inferred }
    this.failures = 0;
    this.retryAt = 0;
  }

  ensure(along) {
    const total = this.route.geomDistance;
    if (this.loading || this.loadedTo >= total || along + this.ahead / 2 < this.loadedTo) return;
    // servidor ocupado: espera cada vez mais antes de tentar de novo (até 2 min), mas nunca desiste
    if (this.retryAt && Date.now() < this.retryAt) return;
    const from = Math.max(0, Math.max(this.loadedTo, along) - 200);
    const to = Math.min(total, from + this.ahead);
    this.loading = this.load(from, to)
      .then(() => { this.loadedTo = to; this.failures = 0; this.retryAt = 0; })
      .catch(() => { this.failures++; this.retryAt = Date.now() + Math.min(120000, 5000 * 2 ** (this.failures - 1)); })
      .finally(() => { this.loading = null; });
  }

  async load(from, to) {
    const coords = simplify(sliceByDistance(this.route.coords, this.route.cum, from, to), 15);
    const P = polyString(coords);
    const q = `[out:json][timeout:60];(way["highway"]["maxspeed"](around:20,${P});way["highway"~"^(motorway|trunk|primary|secondary)$"](around:20,${P});way["highway"]["surface"~"${UNPAVED.source}"](around:20,${P}););out tags geom;`;
    const json = await overpass(q, { timeout: 60000 });
    this.addWays(json.elements || []);
  }

  addWays(elements) {
    for (const w of elements) {
      if (!w.geometry || w.geometry.length < 2) continue;
      const pts = [];
      for (let i = 0; i < w.geometry.length; i++) {
        const g = w.geometry[i];
        const near = this.index.nearest([g.lon, g.lat], 15);
        if (near) pts.push({ i, along: near.along, seg: near.index });
      }
      if (pts.length < 2) continue;
      const fromA = Math.min(...pts.map((p) => p.along));
      const toA = Math.max(...pts.map((p) => p.along));
      if (toA - fromA < 30) continue;
      // a via está no mesmo sentido da rota? (para maxspeed:forward/backward)
      const g0 = w.geometry[pts[0].i], g1 = w.geometry[pts[pts.length - 1].i];
      const wayBrg = bearing([g0.lon, g0.lat], [g1.lon, g1.lat]);
      const routeBrg = this.index.segmentBearing(pts[0].seg);
      const forward = angleDiff(wayBrg, routeBrg) < 90;
      const t = w.tags || {};
      let limit = null;
      if (this.heavy) limit = parseMaxspeed(t['maxspeed:hgv']) ?? parseMaxspeed(forward ? t['maxspeed:hgv:forward'] : t['maxspeed:hgv:backward']);
      limit = limit ?? parseMaxspeed(forward ? t['maxspeed:forward'] : t['maxspeed:backward']) ?? parseMaxspeed(t.maxspeed);
      if (limit && this.heavy && t['maxspeed:hgv'] == null && /^(motorway|trunk|primary|secondary)$/.test(t.highway || '') && limit > 90 && t.ref) limit = 90;
      let inferred = false;
      if (!limit) { limit = inferredLimit(t, this.heavy); inferred = true; }
      if (!limit) continue;
      this.intervals.push({ from: fromA, to: toA, limit, inferred });
    }
    this.intervals.sort((a, b) => a.from - b.from);
  }

  /** Trecho que vale em `along`: o marcado no mapa vence o estimado; entre iguais, o último que começa antes. */
  intervalAt(along) {
    let best = null, guess = null;
    for (const iv of this.intervals) {
      if (iv.from > along) break;
      if (iv.to < along) continue;
      if (iv.inferred) guess = iv; else best = iv;
    }
    return best || guess;
  }

  limitAt(along) { return this.intervalAt(along)?.limit ?? null; }

  inferredAt(along) { return !!this.intervalAt(along)?.inferred; }
}
