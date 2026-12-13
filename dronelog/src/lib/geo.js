// Contas de mapa: área em hectares, centro, perímetro, limites e coordenadas.
// Pontos sempre como [longitude, latitude].

const R = 6378137; // raio da Terra (m), o mesmo dos GPS (WGS 84)
export const toRad = (d) => (d * Math.PI) / 180;

/** Área (m²) de um anel de pontos (aberto ou fechado), na superfície da Terra. */
export function areaAnel(anel) {
  const n = anel?.length || 0;
  if (n < 3) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const [lon1, lat1] = anel[i];
    const [lon2, lat2] = anel[(i + 1) % n];
    total += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((total * R * R) / 2);
}

/** Área de um talhão em hectares (contorno menos os buracos, como reserva ou sede dentro da área). */
export function areaHa(coords, buracos = []) {
  const m2 = areaAnel(coords) - (buracos || []).reduce((s, b) => s + areaAnel(b), 0);
  return Math.max(0, m2) / 10000;
}

/** Distância entre dois pontos (m). */
export function distancia(a, b) {
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Perímetro (m) de um anel fechado. */
export function perimetro(anel) {
  if (!anel || anel.length < 2) return 0;
  let p = 0;
  for (let i = 0; i < anel.length; i++) p += distancia(anel[i], anel[(i + 1) % anel.length]);
  return p;
}

/** Centro do talhão (centro de massa do desenho; se o desenho for estranho, média dos pontos). */
export function centro(anel) {
  if (!anel?.length) return null;
  const pts = semRepetirFim(anel);
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-14) {
    const n = pts.length;
    return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/** [oeste, sul, leste, norte] */
export function limites(pontos) {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const [x, y] of pontos) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  return [w, s, e, n];
}

/** Tira o último ponto se for igual ao primeiro (KML e GeoJSON fecham o anel). */
export function semRepetirFim(anel) {
  if (anel.length > 1) {
    const a = anel[0];
    const b = anel[anel.length - 1];
    if (Math.abs(a[0] - b[0]) < 1e-12 && Math.abs(a[1] - b[1]) < 1e-12) return anel.slice(0, -1);
  }
  return anel;
}

/** Coordenada válida? */
export const pontoValido = (p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180;

/** Latitude/longitude em graus decimais, como no GPS: -20.46543, -54.61623 */
export const fmtCoord = (p, casas = 6) => (p ? `${p[1].toFixed(casas)}, ${p[0].toFixed(casas)}` : '—');

/** Em graus, minutos e segundos: 20°27'55,5"S 54°36'58,4"O */
export function fmtDMS(p) {
  if (!p) return '—';
  const um = (v, pos, neg) => {
    const a = Math.abs(v);
    const g = Math.floor(a);
    const m = Math.floor((a - g) * 60);
    const s = ((a - g) * 60 - m) * 60;
    return `${g}°${String(m).padStart(2, '0')}'${s.toFixed(1).replace('.', ',').padStart(4, '0')}"${v < 0 ? neg : pos}`;
  };
  return `${um(p[1], 'N', 'S')} ${um(p[0], 'L', 'O')}`;
}

/** Lê "lat, lon" digitado (aceita vírgula ou ponto decimal). */
export function lerLatLon(texto) {
  const nums = String(texto || '').replace(/(\d),(\d)/g, '$1.$2').match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 2) return null;
  const lat = parseFloat(nums[0]);
  const lon = parseFloat(nums[1]);
  return pontoValido([lon, lat]) ? [lon, lat] : null;
}
