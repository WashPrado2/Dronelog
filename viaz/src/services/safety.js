// Segurança na estrada com dados oficiais:
//  - acidentes nas rodovias federais (PRF, últimos 3 anos): trechos críticos e risco de cada rota;
//  - praças de pedágio das rodovias federais concedidas (ANTT).
// Arquivos gerados por scripts/atualizar-seguranca.mjs.

import { DEFAULTS } from '../config.js';
import { LineIndex, bboxOf, haversine } from '../lib/geo.js';

const cache = new Map();
function getJson(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(DEFAULTS.dataBase + path).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((v) => { if (!v) cache.delete(path); return v; }));
  }
  return cache.get(path);
}

export const loadPrfSummary = () => getJson('prf/resumo.json');
export const loadPrfState = (uf) => getJson(`prf/${uf}.json`);
export const loadTollPlazas = () => getJson('pedagios.json');
export const loadRadars = () => getJson('radares.json');

/** O que mais acontece no trecho → o que fazer. */
export const TIPS = {
  frontal: { icon: '↔️', what: 'colisões frontais', tip: 'Só ultrapasse com visibilidade total.' },
  saida: { icon: '↪️', what: 'saídas de pista', tip: 'Reduza nas curvas e não dirija com sono.' },
  traseira: { icon: '🚗', what: 'batidas na traseira', tip: 'Mantenha distância do veículo da frente.' },
  cruzamento: { icon: '✖️', what: 'batidas em cruzamentos e acessos', tip: 'Atenção a quem entra e sai da pista.' },
  lateral: { icon: '⇉', what: 'batidas laterais', tip: 'Cuidado ao mudar de faixa.' },
  tombamento: { icon: '🚛', what: 'tombamentos', tip: 'Reduza a velocidade nas curvas.' },
  pedestres: { icon: '🚶', what: 'atropelamentos', tip: 'Atenção a pedestres, principalmente à noite.' },
  animais: { icon: '🐄', what: 'animais na pista', tip: 'Redobre a atenção, principalmente à noite.' },
  moto: { icon: '🏍️', what: 'quedas de motociclistas', tip: 'Atenção às motos.' },
  outros: { icon: '⚠️', what: 'acidentes', tip: 'Dirija com atenção.' },
};
export const VIA_PT = {
  buracos: 'buracos e afundamentos', pista: 'falhas na pista ou no acostamento', animais: 'animais na pista', sono: 'motorista dormindo',
  ultrapassagem: 'ultrapassagens indevidas', velocidade: 'velocidade incompatível', curva: 'curvas acentuadas', chuva: 'chuva e pista molhada', neblina: 'neblina ou fumaça',
};

/** Estados por onde a rota passa (pelas cidades do caminho). */
export function routeUfs(cities = [], extra = []) {
  return [...new Set([...cities.map((c) => c.uf), ...extra].filter(Boolean))];
}

/** Rodovias federais citadas nos nomes das manobras perto de uma posição ("BR-163" → 163). */
function brRefsAt(route, along) {
  const st = route.steps || [];
  let i = 0;
  while (i + 1 < st.length && st[i + 1].startDist <= along) i++;
  const refs = new Set();
  for (const s of [st[i], st[i - 1]]) {
    if (!s?.name) continue;
    for (const m of s.name.matchAll(/BR[-\s]?(\d{3})/gi)) refs.add(parseInt(m[1], 10));
  }
  return refs;
}

/** Aceita o ponto se a manobra ali não for de outra rodovia federal. */
function sameRoad(route, along, br) {
  const refs = brRefsAt(route, along);
  return !refs.size || refs.has(br);
}

/**
 * Acidentes ao longo da rota: soma por km da rodovia federal que a rota usa,
 * trechos críticos com a posição na rota e o risco comparado à média nacional.
 */
export function routeSafety(route, states, summary, index = new LineIndex(route.coords, route.cum)) {
  const [a, b, c, d] = bboxOf(route.coords);
  const pad = 0.05;
  const inBox = (p) => p[0] >= a - pad && p[0] <= c + pad && p[1] >= b - pad && p[1] <= d + pad;
  const seen = new Set();
  let n = 0, mortos = 0, ups = 0, kms = 0;
  const kmHits = [];
  for (const st of states) {
    if (!st) continue;
    for (const [lon, lat, br, km, acc, m, u] of st.km || []) {
      if (!inBox([lon, lat])) continue;
      const near = index.nearest([lon, lat], 400);
      if (!near || !sameRoad(route, near.along, br)) continue;
      const key = `${br}|${km}`;
      if (seen.has(key)) continue;
      seen.add(key);
      n += acc; mortos += m; ups += u; kms++;
      kmHits.push({ along: near.along, br, km, ups: u });
    }
  }
  const hotspots = [];
  for (const st of states) {
    for (const h of st?.trechos || []) {
      if (!inBox(h.a) && !inBox(h.b)) continue;
      const na = index.nearest(h.a, 600), nb = index.nearest(h.b, 600);
      if (!na && !nb) continue;
      if (!(na && nb) && h.km1 - h.km0 > 4) continue;
      const p = na || nb, q = nb || na;
      if (!sameRoad(route, p.along, h.br) || !sameRoad(route, q.along, h.br)) continue;
      let from = Math.min(p.along, q.along), to = Math.max(p.along, q.along);
      // as duas pontas devem estar a uma distância coerente com os km da rodovia
      const len = (h.km1 - h.km0) * 1000;
      if (na && nb && (to - from > len * 2 + 3000)) continue;
      if (to - from < 500) { from -= 250; to += 250; }
      const tip = TIPS[h.tipo] || TIPS.outros;
      hotspots.push({
        ...h, id: `prf-${h.br}-${h.km0}`, along: Math.max(0, from), to, length: to - from, coord: (na ? h.a : h.b),
        what: tip.what, tip: tip.tip, icon: tip.icon, viaText: h.via ? VIA_PT[h.via] : null,
        label: `BR-${String(h.br).padStart(3, '0')}, km ${h.km0} a ${h.km1}`,
      });
    }
  }
  hotspots.sort((x, y) => x.along - y.along);
  const routeKm = (route.distance || route.geomDistance) / 1000;
  // risco: severidade por km de rodovia federal da rota, comparada à média nacional por km com registro
  const perKm = kms ? ups / kms : 0;
  const ratio = summary?.upsPorKm && kms ? perKm / summary.upsPorKm : null;
  return {
    n, mortos, ups, kmFederal: kms, routeKm, perKm, ratio, hotspots, kmHits,
    level: ratio == null ? null : ratio >= 1.6 ? 'alto' : ratio >= 0.9 ? 'medio' : 'baixo',
    deadlyPer100: routeKm ? (mortos / routeKm) * 100 : 0,
    periodo: summary?.periodo || null,
  };
}

/** Trechos com acidentes causados por buracos (ajuda o motorista e o detector de buracos). */
export const potholeStretches = (safety) => (safety?.hotspots || []).filter((h) => h.via === 'buracos');

// ---------------------------------------------------------------- pedágios (ANTT + OpenStreetMap)

/**
 * Praças de pedágio na rota. Junta as praças oficiais da ANTT (rodovias federais)
 * com as do OpenStreetMap (estaduais), sem repetir.
 */
export function tollsAlongRoute(route, plazasJson, osmTolls = [], index = new LineIndex(route.coords, route.cum), kmHits = []) {
  const out = [];
  for (const p of plazasJson?.pracas || []) {
    const near = index.nearest([p.lon, p.lat], 350);
    if (!near) continue;
    const oneWay = /^\s*(crescente|decrescente)\s*$/i.test(p.s || '') ? p.s.trim().toLowerCase() : '';
    const dir = oneWay ? kmDirection(kmHits, parseInt(String(p.br).replace(/\D/g, ''), 10), near.along) : null;
    out.push({
      id: `antt-${p.n}-${p.km}`, along: near.along, coord: [p.lon, p.lat], name: `Pedágio ${p.n}`, operator: p.c, br: p.br, km: p.km,
      oneWay, charged: !(oneWay && dir && dir !== oneWay), source: 'antt',
    });
  }
  for (const t of osmTolls) {
    if (out.some((o) => Math.abs(o.along - t.along) < 1500 || haversine(o.coord, t.coord) < 1500)) continue;
    out.push({ ...t, charged: true, source: 'osm' });
  }
  return out.sort((x, y) => x.along - y.along);
}

/**
 * Sentido em que a rota percorre a rodovia perto de `along` ('crescente' se os km aumentam),
 * usando os km da PRF casados com a rota. null se não der para saber.
 */
export function kmDirection(kmHits, br, along) {
  const pts = kmHits.filter((h) => h.br === br && Math.abs(h.along - along) < 40000).sort((a, b) => a.along - b.along);
  if (pts.length < 2) return null;
  // compara pontos vizinhos: os km sobem ou descem conforme a rota anda?
  // ignora saltos (o km recomeça na divisa de estado) e trechos em que a rota não segue a rodovia
  let up = 0, down = 0;
  for (let i = 1; i < pts.length; i++) {
    const da = (pts[i].along - pts[i - 1].along) / 1000;
    const dk = pts[i].km - pts[i - 1].km;
    if (da < 0.3) continue;
    if (Math.abs(dk) > da * 1.6 + 1.5 || Math.abs(dk) < da * 0.4) continue;
    const w = 1 / (1 + Math.abs((pts[i].along + pts[i - 1].along) / 2 - along) / 5000);
    if (dk > 0) up += w; else down += w;
  }
  if (up > down * 2) return 'crescente';
  if (down > up * 2) return 'decrescente';
  return null;
}
