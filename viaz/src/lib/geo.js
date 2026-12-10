// Utilitários geográficos. Todas as coordenadas seguem a ordem GeoJSON: [longitude, latitude].

const R = 6371008.8; // raio médio da Terra em metros
const M_PER_DEG = (Math.PI / 180) * R; // ~111.195 m por grau de latitude

export const toRad = (d) => (d * Math.PI) / 180;
export const toDeg = (r) => (r * 180) / Math.PI;

/** Distância em metros entre dois pontos [lon, lat]. */
export function haversine(a, b) {
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Rumo inicial de a para b, em graus (0 = norte, sentido horário). */
export function bearing(a, b) {
  const φ1 = toRad(a[1]);
  const φ2 = toRad(b[1]);
  const Δλ = toRad(b[0] - a[0]);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Ponto a `dist` metros de `p` no rumo `brng`. */
export function destination(p, brng, dist) {
  const δ = dist / R;
  const θ = toRad(brng);
  const φ1 = toRad(p[1]);
  const λ1 = toRad(p[0]);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return [((toDeg(λ2) + 540) % 360) - 180, toDeg(φ2)];
}

/** Menor diferença absoluta entre dois ângulos (0..180). */
export function angleDiff(a, b) {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** Distâncias acumuladas (m) ao longo de uma linha. cum[i] = distância do início até coords[i]. */
export function cumulativeDistances(coords) {
  const cum = new Float64Array(coords.length);
  for (let i = 1; i < coords.length; i++) cum[i] = cum[i - 1] + haversine(coords[i - 1], coords[i]);
  return cum;
}

/**
 * Projeta p no segmento a-b usando projeção local equirretangular.
 * Retorna t (0..1), o ponto projetado e a distância em metros.
 */
export function projectToSegment(p, a, b) {
  const cos = Math.cos(toRad((a[1] + b[1]) / 2));
  const ax = a[0] * cos, ay = a[1];
  const bx = b[0] * cos, by = b[1];
  const px = p[0] * cos, py = p[1];
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + t * dx, qy = ay + t * dy;
  const dist = Math.hypot(px - qx, py - qy) * M_PER_DEG;
  return { t, point: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], dist };
}

/**
 * Ponto mais próximo de p sobre a linha (busca linear entre os índices from..to).
 * Retorna { index (início do segmento), t, point, along (m desde o início), dist (m) }.
 */
export function nearestOnLine(p, coords, cum, from = 0, to = coords.length - 1) {
  let best = null;
  const start = Math.max(0, from);
  const end = Math.min(coords.length - 1, to);
  for (let i = start; i < end; i++) {
    const r = projectToSegment(p, coords[i], coords[i + 1]);
    if (!best || r.dist < best.dist) {
      best = { index: i, t: r.t, point: r.point, dist: r.dist };
    }
  }
  if (!best) {
    if (coords.length === 1) return { index: 0, t: 0, point: coords[0], along: 0, dist: haversine(p, coords[0]) };
    return null;
  }
  best.along = cum[best.index] + best.t * (cum[best.index + 1] - cum[best.index]);
  return best;
}

/**
 * Índice espacial em grade para segmentos de uma linha longa (ex.: rota de 2.000 km com 40 mil pontos).
 * Permite achar rapidamente o ponto da rota mais próximo de um posto, radar etc.
 */
export class LineIndex {
  constructor(coords, cum = cumulativeDistances(coords), cellDeg = 0.05) {
    this.coords = coords;
    this.cum = cum;
    this.cell = cellDeg;
    this.grid = new Map();
    for (let i = 0; i < coords.length - 1; i++) {
      const a = coords[i], b = coords[i + 1];
      const x0 = Math.floor(Math.min(a[0], b[0]) / cellDeg), x1 = Math.floor(Math.max(a[0], b[0]) / cellDeg);
      const y0 = Math.floor(Math.min(a[1], b[1]) / cellDeg), y1 = Math.floor(Math.max(a[1], b[1]) / cellDeg);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const k = x * 100000 + y;
          let arr = this.grid.get(k);
          if (!arr) this.grid.set(k, (arr = []));
          arr.push(i);
        }
      }
    }
  }

  /** Ponto da linha mais próximo de p, dentro de maxDist metros (ou null). */
  nearest(p, maxDist = 1000) {
    const dLat = maxDist / M_PER_DEG;
    const dLon = maxDist / (M_PER_DEG * Math.max(0.01, Math.cos(toRad(p[1]))));
    const x0 = Math.floor((p[0] - dLon) / this.cell), x1 = Math.floor((p[0] + dLon) / this.cell);
    const y0 = Math.floor((p[1] - dLat) / this.cell), y1 = Math.floor((p[1] + dLat) / this.cell);
    let best = null;
    const seen = new Set();
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const arr = this.grid.get(x * 100000 + y);
        if (!arr) continue;
        for (const i of arr) {
          if (seen.has(i)) continue;
          seen.add(i);
          const r = projectToSegment(p, this.coords[i], this.coords[i + 1]);
          if (r.dist <= maxDist && (!best || r.dist < best.dist)) best = { index: i, t: r.t, point: r.point, dist: r.dist };
        }
      }
    }
    if (best) best.along = this.cum[best.index] + best.t * (this.cum[best.index + 1] - this.cum[best.index]);
    return best;
  }

  /** Todas as passagens da linha perto de p (útil quando a rota passa duas vezes no mesmo lugar). */
  segmentBearing(index) {
    return bearing(this.coords[index], this.coords[Math.min(index + 1, this.coords.length - 1)]);
  }
}

/** Ponto a `d` metros do início da linha, com o rumo naquele trecho. */
export function pointAtDistance(coords, cum, d) {
  const n = coords.length;
  if (n === 0) return null;
  if (d <= 0) return { point: coords[0], index: 0, bearing: n > 1 ? bearing(coords[0], coords[1]) : 0 };
  if (d >= cum[n - 1]) return { point: coords[n - 1], index: n - 1, bearing: n > 1 ? bearing(coords[n - 2], coords[n - 1]) : 0 };
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid; else hi = mid;
  }
  const seg = cum[hi] - cum[lo];
  const t = seg > 0 ? (d - cum[lo]) / seg : 0;
  const a = coords[lo], b = coords[hi];
  return { point: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], index: lo, bearing: bearing(a, b) };
}

/** Trecho da linha entre as distâncias d0 e d1 (metros). */
export function sliceByDistance(coords, cum, d0, d1) {
  const a = pointAtDistance(coords, cum, d0);
  const b = pointAtDistance(coords, cum, d1);
  if (!a || !b) return [];
  const out = [a.point];
  for (let i = a.index + 1; i <= b.index; i++) out.push(coords[i]);
  out.push(b.point);
  return out;
}

/** Simplificação Douglas-Peucker com tolerância em metros (iterativa, segura para linhas enormes). */
export function simplify(coords, tolerance = 30) {
  const n = coords.length;
  if (n <= 2) return coords.slice();
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = projectToSegment(coords[i], coords[s], coords[e]).dist;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (idx >= 0 && maxD > tolerance) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(coords[i]);
  return out;
}

/** Caixa envolvente [minLon, minLat, maxLon, maxLat]. */
export function bboxOf(coords) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const p of coords) {
    if (p[0] < a) a = p[0];
    if (p[1] < b) b = p[1];
    if (p[0] > c) c = p[0];
    if (p[1] > d) d = p[1];
  }
  return [a, b, c, d];
}

/** Lado do ponto p em relação ao segmento a→b: 'esquerda' | 'direita'. */
export function sideOf(p, a, b) {
  const cos = Math.cos(toRad(a[1]));
  const cross = (b[0] - a[0]) * cos * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) * cos;
  return cross > 0 ? 'esquerda' : 'direita';
}

/** Interpreta "lat, lon" digitado pelo usuário. Retorna [lon, lat] ou null. */
export function parseLatLon(text) {
  const m = String(text || '').trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = parseFloat(m[1].replace(',', '.'));
  const lon = parseFloat(m[2].replace(',', '.'));
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return [lon, lat];
}
