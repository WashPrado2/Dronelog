// Lê links de mapas colados na busca (Google Maps, WhatsApp, Apple Mapas, Waze, "geo:")
// e tira deles a coordenada e o nome do lugar. Links curtos (maps.app.goo.gl) precisam ser
// abertos antes para descobrir o endereço completo: veja resolveShortLink em services/geocoding.js.

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
const PAIR = new RegExp(`^\\s*${NUM}\\s*,\\s*${NUM}\\s*$`);

const ok = (lat, lon) => isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
const pair = (s) => {
  const m = String(s || '').replace(/%2C/gi, ',').replace(/\+/g, '').match(PAIR);
  if (!m) return null;
  const lat = +m[1], lon = +m[2];
  return ok(lat, lon) ? [lon, lat] : null;
};
const decode = (s) => { try { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } catch { return String(s); } };

/** Links (http/https e geo:) que aparecem num texto colado. */
export function extractUrls(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/(?:https?:\/\/[^\s<>"']+|\bgeo:[^\s<>"']+)/gi)) out.push(m[0].replace(/[).,;!?]+$/, ''));
  return out;
}

const SHORT_HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.apple|waze\.com\/ul\/h)/i;

/** Link curto que só mostra o lugar depois de aberto (maps.app.goo.gl/…, goo.gl/maps/…, maps.apple/p/…). */
export function isShortMapLink(url) {
  try {
    const u = new URL(url);
    const h = u.hostname.toLowerCase();
    if (h === 'maps.app.goo.gl' || h === 'g.co' || (h === 'goo.gl' && u.pathname.startsWith('/maps'))) return true;
    if ((h === 'maps.apple' || h === 'maps.apple.com') && /^\/p\//.test(u.pathname)) return true;
    return false;
  } catch { return SHORT_HOSTS.test(String(url).replace(/^https?:\/\//, '')); }
}

/** É um link de mapa conhecido? */
export function isMapLink(url) {
  if (/^geo:/i.test(url)) return true;
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    return /(^|\.)google\.[a-z.]+$/.test(h) || h === 'maps.app.goo.gl' || h === 'goo.gl' || h === 'g.co'
      || h === 'maps.apple.com' || h === 'maps.apple' || /(^|\.)waze\.com$/.test(h) || h === 'openstreetmap.org' || h === 'osm.org';
  } catch { return false; }
}

/**
 * Coordenada e nome a partir de um link de mapa.
 * Retorna { coord: [lon, lat] | null, name: string | null, query: string | null (texto a procurar) }.
 */
export function parseMapLink(url) {
  const res = { coord: null, name: null, query: null };
  const s = String(url || '').trim();
  if (/^geo:/i.test(s)) {
    // geo:-16.68,-49.26?q=-16.68,-49.26(Arena)
    const body = s.slice(4);
    const [pos, qs = ''] = body.split('?');
    const q = new URLSearchParams(qs).get('q') || '';
    const label = q.match(/\(([^)]+)\)\s*$/);
    res.name = label ? decode(label[1]) : null;
    res.coord = pair(q.replace(/\(.*\)\s*$/, '')) || pair(pos.split(';')[0]);
    if (!res.coord && q) res.query = decode(q.replace(/\(.*\)\s*$/, ''));
    return res;
  }
  let u;
  try { u = new URL(s); } catch { return res; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const p = u.searchParams;
  const path = decode(u.pathname);
  const full = decode(s);

  // Google Maps: o alfinete exato vem em !3d<lat>!4d<lon>; "@lat,lon" é só o centro da tela
  const pin = full.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/g);
  if (pin) {
    const last = pin[pin.length - 1].match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
    if (ok(+last[1], +last[2])) res.coord = [+last[2], +last[1]];
  }
  const place = path.match(/\/maps\/place\/([^/]+)/);
  if (place) {
    const n = place[1].replace(/\+/g, ' ').trim();
    if (pair(n)) res.coord ||= pair(n); else res.name = n;
  }
  // parâmetros comuns: q / query (Google, WhatsApp), ll / sll / coordinate (Apple), daddr / destination (rotas), to=ll.lat,lon (Waze)
  for (const k of ['q', 'query', 'destination', 'daddr', 'll', 'coordinate', 'sll', 'center', 'mlat']) {
    const v = p.get(k);
    if (!v) continue;
    if (k === 'mlat') { const c = pair(`${v},${p.get('mlon')}`); if (c) res.coord ||= c; continue; }
    const c = pair(v.replace(/^loc:/, ''));
    if (c) { res.coord ||= c; continue; }
    if ((k === 'q' || k === 'query' || k === 'destination' || k === 'daddr') && !res.query) res.query = v.trim();
  }
  const to = p.get('to');
  if (to && /^ll\./.test(to)) res.coord ||= pair(to.slice(3));
  if (host === 'maps.apple.com' && p.get('name')) res.name ||= p.get('name');
  if (host.endsWith('openstreetmap.org') && u.hash) {
    const m = u.hash.match(/map=\d+\/(-?[\d.]+)\/(-?[\d.]+)/);
    if (m && !res.coord) res.coord = pair(`${m[1]},${m[2]}`);
  }
  // por último o centro da tela do Google ("@-16.68,-49.26,17z")
  if (!res.coord) {
    const at = path.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
    if (at && ok(+at[1], +at[2])) res.coord = [+at[2], +at[1]];
  }
  if (res.query && !res.name) {
    // "Arena Cachoeira, R. 10, 123 - Setor X, Goiânia - GO" -> nome = primeira parte
    const first = res.query.split(',')[0].trim();
    if (first && first.length < 60 && /[a-zà-ú]/i.test(first) && !/^\d/.test(first)) res.name = first;
  }
  return res;
}

/** Texto colado sem o link (o Google Maps costuma mandar "Nome\nEndereço\nlink"). */
export function textWithoutUrls(text) {
  return String(text || '').replace(/(?:https?:\/\/[^\s<>"']+|\bgeo:[^\s<>"']+)/gi, ' ').replace(/\s+/g, ' ').trim();
}

/** Link para procurar o texto no Google Maps, perto de onde a pessoa está. */
export function googleMapsSearchUrl(q, near) {
  const query = encodeURIComponent(String(q || '').trim());
  if (near && isFinite(near[0]) && isFinite(near[1])) return `https://www.google.com/maps/search/${query}/@${near[1].toFixed(4)},${near[0].toFixed(4)},13z`;
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}
