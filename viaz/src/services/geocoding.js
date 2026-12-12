// Busca de endereços: coordenadas digitadas, links de mapas colados (WhatsApp, Google Maps, Apple, Waze),
// cidades (base local do IBGE), a base própria do VIAZ (lugares e endereços com número, ver localSearch.js)
// e o mapa aberto (Photon/OpenStreetMap).

import { getConfig, BRAZIL_BBOX } from '../config.js';
import { fetchJson } from './http.js';
import { parseLatLon } from '../lib/geo.js';
import { loadMunicipios, searchCities, ufFromStateName } from './municipios.js';
import { extractUrls, isMapLink, isShortMapLink, parseMapLink, textWithoutUrls } from '../lib/placeLinks.js';
import { isNative } from '../lib/native.js';
import { searchLocal } from './localSearch.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function photonLabel(p) {
  const uf = ufFromStateName(p.state);
  const street = p.street ? `${p.street}${p.housenumber ? ', ' + p.housenumber : ''}` : '';
  const title = p.name || street || p.city || p.county || 'Local';
  const parts = [];
  if (p.name && street) parts.push(street);
  if (p.district && p.district !== title) parts.push(p.district);
  const city = p.city || p.county;
  if (city && city !== title) parts.push(city);
  if (uf) parts.push(uf);
  return { title, subtitle: parts.join(' · ') };
}

const TYPE_ICON = {
  fuel: '⛽', restaurant: '🍽️', hotel: '🏨', motel: '🏨', hospital: '🏥', pharmacy: '💊', supermarket: '🛒',
  airport: '✈️', bus_station: '🚌', university: '🎓', school: '🏫', city: '🏙️', town: '🏘️', village: '🏡',
};

function mapPhoton(f) {
  const p = f.properties || {};
  const { title, subtitle } = photonLabel(p);
  return {
    id: `osm-${p.osm_type}-${p.osm_id}`,
    title,
    subtitle,
    coord: f.geometry.coordinates,
    icon: TYPE_ICON[p.osm_value] || (p.osm_key === 'place' ? '🏙️' : '📍'),
    source: 'osm',
  };
}

async function photon(q, { near, signal, limit = 12 } = {}) {
  const { photonUrl } = getConfig();
  const params = new URLSearchParams({ q, limit: String(limit), lang: 'default', bbox: BRAZIL_BBOX.join(',') });
  if (near) { params.set('lon', near[0].toFixed(4)); params.set('lat', near[1].toFixed(4)); }
  const json = await fetchJson(`${photonUrl}/api/?${params}`, { signal, timeout: 10000, retries: 0 });
  return (json.features || []).filter((f) => (f.properties?.countrycode || 'BR').toUpperCase() === 'BR').map(mapPhoton);
}

/** Abre um link curto de mapa (maps.app.goo.gl…) e devolve o endereço completo para onde ele leva. */
export async function resolveShortLink(url, { signal } = {}) {
  if (isNative()) {
    try {
      const { CapacitorHttp } = await import('@capacitor/core');
      const r = await CapacitorHttp.request({ url, method: 'GET', headers: { 'accept-language': 'pt-BR' }, connectTimeout: 8000, readTimeout: 8000 });
      if (r?.url && r.url !== url) return r.url;
    } catch { /* tenta pelo servidor do VIAZ */ }
  }
  // no site, o próprio servidor do VIAZ abre o link (/api/link); no app, o endereço oficial do site
  const { publicUrl } = getConfig();
  const bases = [];
  if (!isNative() && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) bases.push('');
  if (publicUrl && !bases.includes(publicUrl)) bases.push(publicUrl);
  let last = new Error('sem servidor para abrir o link');
  for (const base of bases) {
    try {
      const json = await fetchJson(`${base}/api/link?u=${encodeURIComponent(url)}`, { signal, timeout: 12000, retries: 0 });
      if (json?.url) return json.url;
    } catch (e) {
      if (signal?.aborted) throw e;
      last = e;
    }
  }
  throw last;
}

const firstLine = (text) => String(text || '').split(/\n+/).map((l) => textWithoutUrls(l)).find((l) => l.length >= 2) || '';
const coordLabel = (c) => `${c[1].toFixed(5)}, ${c[0].toFixed(5)}`;

/** Lugar a partir de um link de mapa colado (com ou sem nome e endereço junto). */
export async function placesFromLink(text, url, { near, signal } = {}) {
  let info = parseMapLink(url);
  if (!info.coord && isShortMapLink(url)) {
    try {
      const full = await resolveShortLink(url, { signal });
      info = parseMapLink(full);
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  const pasted = firstLine(text);
  const name = (pasted && pasted.length <= 60 ? pasted : '') || info.name || '';
  if (info.coord) {
    return [{ id: `link-${info.coord.join(',')}`, title: name || 'Lugar do link', subtitle: `Do link colado · ${coordLabel(info.coord)}`, coord: info.coord, icon: '🔗', source: 'link' }];
  }
  // sem coordenada: procura o endereço que veio no link ou no texto colado
  const rest = textWithoutUrls(text);
  const queries = [];
  const q = info.query || rest;
  if (q) {
    const parts = q.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 2) queries.push(parts.slice(1).join(', ')); // sem o nome do lugar: só o endereço
    queries.push(q);
  }
  for (const qq of queries) {
    if (qq.length < 3) continue;
    try {
      const found = await photon(qq, { near, signal, limit: 5 });
      if (found.length) return found.slice(0, 3).map((r) => ({ ...r, title: name || r.title, subtitle: [name && r.title !== name ? r.title : '', r.subtitle].filter(Boolean).join(' · ') + ' · pelo endereço do link', source: 'link' }));
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  return [{ id: 'link-fail', title: 'Não consegui ler o lugar desse link', subtitle: 'Escreva o nome ou o endereço do lugar, ou marque no mapa', icon: '⚠️', info: true }];
}

/**
 * Ordena os lugares: primeiro os que têm todas as palavras digitadas no nome, depois os mais perto.
 */
function rank(items, q) {
  const words = norm(q).split(' ').filter((w) => w.length > 1);
  if (!words.length) return items;
  const score = (r) => {
    const t = norm(`${r.title} ${r.subtitle || ''}`), title = norm(r.title);
    if (words.every((w) => title.includes(w))) return 0;
    if (words.every((w) => t.includes(w))) return 1;
    return 2 - words.filter((w) => t.includes(w)).length / words.length;
  };
  return items.map((r, i) => ({ r, i, s: score(r) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.r);
}

const comTempo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('demorou')), ms))]);
const perto = (a, b, km) => Math.abs(a[0] - b[0]) * 100 < km && Math.abs(a[1] - b[1]) * 111 < km;

/** O mesmo lugar vindo de duas bases (mesmo nome, ou um nome dentro do outro, e bem perto). */
function mesmoLugar(a, b) {
  if (!a.coord || !b.coord || !perto(a.coord, b.coord, 0.35)) return false;
  const ta = norm(a.title), tb = norm(b.title);
  return ta === tb || (ta.length > 4 && tb.includes(ta)) || (tb.length > 4 && ta.includes(tb));
}

/**
 * Sugestões para o texto digitado.
 * near: [lon, lat] para priorizar resultados próximos.
 */
export async function searchPlaces(q, { near, signal } = {}) {
  const raw = String(q || '');
  q = raw.trim();
  if (q.length < 2) return [];
  const link = extractUrls(raw).find(isMapLink);
  if (link) return placesFromLink(raw, link, { near, signal });
  const coord = parseLatLon(q);
  if (coord) return [{ id: 'coord', title: q, subtitle: 'Coordenadas', coord, icon: '📌', source: 'coord' }];

  const results = [];
  let db = null;
  try {
    db = await loadMunicipios();
    for (const m of searchCities(db, q, 3)) {
      results.push({
        id: 'ibge-' + m.ibge, title: m.nome, subtitle: `${m.uf} · cidade${m.capital ? ' (capital)' : ''}`,
        coord: m.coord, icon: '🏙️', source: 'ibge', city: m,
      });
    }
  } catch { /* base local indisponível */ }

  // a base própria (lugares pequenos e endereços com número) e o mapa aberto, ao mesmo tempo
  const [local, aberto] = await Promise.allSettled([
    comTempo(searchLocal(q, { near, db, signal }), 9000),
    photon(q, { near, signal }),
  ]);
  if (signal?.aborted) throw new DOMException('cancelada', 'AbortError');
  for (const r of local.status === 'fulfilled' ? local.value : []) results.push(r);
  const found = aberto.status === 'fulfilled' ? rank(aberto.value, q) : [];
  for (const r of found) {
    // evita repetir a mesma cidade vinda da base local
    if (results.some((x) => x.source === 'ibge' && x.title === r.title && perto(x.coord, r.coord, 15))) continue;
    if (results.some((x) => x.source === 'local' && mesmoLugar(x, r))) continue;
    results.push(r);
  }
  if (!results.length && aberto.status === 'rejected' && local.status === 'rejected') throw aberto.reason;
  return rank(results, q).slice(0, 8);
}

/** Endereço aproximado de uma coordenada. */
export async function reverseGeocode(coord, { signal } = {}) {
  const { photonUrl } = getConfig();
  try {
    const json = await fetchJson(`${photonUrl}/reverse?lon=${coord[0]}&lat=${coord[1]}&lang=default`, { signal, timeout: 8000, retries: 0 });
    const f = json.features?.[0];
    if (f) return { ...mapPhoton(f), coord };
  } catch { /* sem rede */ }
  return { id: 'coord', title: `${coord[1].toFixed(5)}, ${coord[0].toFixed(5)}`, subtitle: 'Ponto no mapa', coord, icon: '📌', source: 'coord' };
}
