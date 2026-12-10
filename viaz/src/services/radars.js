// Radares do caminho, só no sentido em que você vai passar:
//  - lista oficial da ANTT (rodovias federais com pedágio): posição, sentido (crescente/decrescente) e limite de cada radar;
//  - radares do OpenStreetMap (o resto das estradas), filtrando os que são da outra pista;
//  - a ANTT vale mais: onde ela tem radar, o ponto do OpenStreetMap no mesmo lugar é descartado.

import { LineIndex, haversine, angleDiff } from '../lib/geo.js';
import { kmDirection } from './safety.js';

const CARDINAL = {
  N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
  S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
  L: 90, O: 270, NO: 315, SO: 225, NNO: 337.5, ONO: 292.5, OSO: 247.5, SSO: 202.5, ENL: 67.5,
};

/** Tag direction do OpenStreetMap → 'forward' | 'backward' | 'both' | graus | null. */
export function parseDirection(v) {
  if (v == null || v === '') return null;
  const s = String(v).trim();
  const low = s.toLowerCase();
  if (low === 'forward' || low === 'backward') return low;
  if (low === 'both' || low === 'all') return 'both';
  if (/^\d{1,3}(\.\d+)?$/.test(s)) return ((parseFloat(s) % 360) + 360) % 360;
  const up = s.toUpperCase();
  if (up in CARDINAL) return CARDINAL[up];
  return null;
}

/**
 * Um radar do OpenStreetMap vale para quem vai pela rota?
 * c: { direction, offset (m da rota), side ('direita'|'esquerda'), routeBrg (rumo da rota no radar), wayBrg (rumo da via do radar, se ele é um ponto dela) }
 */
export function osmCameraApplies(c) {
  const d = parseDirection(c.direction);
  if (d === 'both') return true;
  if (d === 'forward' || d === 'backward') {
    if (c.wayBrg == null || c.routeBrg == null) return c.offset <= 12;
    const sameWay = angleDiff(c.wayBrg, c.routeBrg) < 90;
    return d === 'forward' ? sameWay : !sameWay;
  }
  if (typeof d === 'number') {
    if (c.routeBrg == null) return true;
    return angleDiff(d, c.routeBrg) <= 100;
  }
  // sem direção marcada: ponto da própria via da rota vale; fora dela, do lado esquerdo e afastado, é da pista do outro sentido
  if (c.offset <= 2.5) return true;
  if (c.side === 'esquerda' && c.offset > 10) return false;
  return c.offset <= 30;
}

/**
 * Junta os radares oficiais (ANTT) e os do OpenStreetMap ao longo da rota.
 * radarsJson: public/data/radares.json · osmCams: features.cameras · kmHits: km da PRF casados com a rota (sentido da rodovia).
 */
export function radarsAlongRoute(route, radarsJson, osmCams = [], index = new LineIndex(route.coords, route.cum), kmHits = [], { heavy = false } = {}) {
  const list = radarsJson?.radares || [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of route.coords) {
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
  }
  const pad = 0.01;
  const cand = [];
  for (const r of list) {
    const [lon, lat, , , , , , , , marginal] = r;
    if (lon < minX - pad || lon > maxX + pad || lat < minY - pad || lat > maxY + pad) continue;
    const near = index.nearest([lon, lat], 60);
    if (!near) continue;
    // radar da pista marginal: só se a rota passa por ela
    if (marginal && near.dist > 10) continue;
    cand.push({ r, near });
  }
  // sentido em que a rota percorre cada rodovia: km da PRF + os próprios radares (km × posição na rota)
  const hits = [...kmHits, ...cand.map(({ r, near }) => ({ br: r[2], km: r[4], along: near.along }))];
  const out = [];
  for (const { r, near } of cand) {
    const [lon, lat, br, uf, km, sentido, vl, vp, tipo] = r;
    let dirKnown = sentido === 0;
    if (sentido) {
      const dir = kmDirection(hits, br, near.along);
      if (dir) {
        if (dir !== (sentido === 1 ? 'crescente' : 'decrescente')) continue; // radar do outro sentido
        dirKnown = true;
      }
    }
    const limit = (heavy ? vp || vl : vl || vp) || null;
    out.push({
      id: `antt-${br}-${uf}-${km}-${sentido}`, coord: [lon, lat], along: near.along, maxspeed: limit,
      type: tipo ? 'lombada' : 'radar', source: 'antt', br, uf, km, dirKnown,
      name: `BR-${String(br).padStart(3, '0')} km ${String(km).replace('.', ',')}`,
    });
  }
  for (const c of osmCams || []) {
    // a ANTT cobre esse ponto (em qualquer sentido): fica a informação oficial
    if (cand.some(({ r, near }) => Math.abs(near.along - c.along) < 250 && haversine([r[0], r[1]], c.coord) < 200)) continue;
    if (!osmCameraApplies(c)) continue;
    out.push({ ...c, type: c.type || 'radar', source: 'osm', dirKnown: c.direction != null && c.direction !== '' });
  }
  out.sort((a, b) => a.along - b.along);
  const dedup = [];
  for (const c of out) {
    const last = dedup[dedup.length - 1];
    if (last && c.along - last.along < 40) {
      if (c.source === 'antt' && last.source !== 'antt') dedup[dedup.length - 1] = c;
      continue;
    }
    dedup.push(c);
  }
  return dedup;
}

/** Rótulo e fala de um radar. */
export function cameraLabel(c) {
  const what = c.type === 'lombada' ? 'Lombada eletrônica' : 'Radar';
  return { label: c.maxspeed ? `${what} ${c.maxspeed} km/h` : what === 'Radar' ? 'Radar fixo' : what, voice: what };
}
