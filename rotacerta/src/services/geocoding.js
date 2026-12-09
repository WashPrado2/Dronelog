// Busca de endereços: coordenadas digitadas, cidades (base local) e endereços/lugares (Photon/OpenStreetMap).

import { getConfig, BRAZIL_BBOX } from '../config.js';
import { fetchJson } from './http.js';
import { parseLatLon } from '../lib/geo.js';
import { loadMunicipios, searchCities, ufFromStateName } from './municipios.js';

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

/**
 * Sugestões para o texto digitado.
 * near: [lon, lat] para priorizar resultados próximos.
 */
export async function searchPlaces(q, { near, signal } = {}) {
  q = String(q || '').trim();
  if (q.length < 2) return [];
  const coord = parseLatLon(q);
  if (coord) return [{ id: 'coord', title: q, subtitle: 'Coordenadas', coord, icon: '📌', source: 'coord' }];

  const results = [];
  try {
    const db = await loadMunicipios();
    for (const m of searchCities(db, q, 3)) {
      results.push({
        id: 'ibge-' + m.ibge, title: m.nome, subtitle: `${m.uf} · cidade${m.capital ? ' (capital)' : ''}`,
        coord: m.coord, icon: '🏙️', source: 'ibge', city: m,
      });
    }
  } catch { /* base local indisponível */ }

  const { photonUrl } = getConfig();
  const params = new URLSearchParams({ q, limit: '8', lang: 'default', bbox: BRAZIL_BBOX.join(',') });
  if (near) { params.set('lon', near[0].toFixed(4)); params.set('lat', near[1].toFixed(4)); }
  try {
    const json = await fetchJson(`${photonUrl}/api/?${params}`, { signal, timeout: 10000, retries: 0 });
    for (const f of json.features || []) {
      if ((f.properties?.countrycode || 'BR').toUpperCase() !== 'BR') continue;
      const r = mapPhoton(f);
      // evita repetir a mesma cidade vinda da base local
      if (results.some((x) => x.title === r.title && Math.abs(x.coord[0] - r.coord[0]) + Math.abs(x.coord[1] - r.coord[1]) < 0.15)) continue;
      results.push(r);
    }
  } catch (e) {
    if (signal?.aborted) throw e;
    if (!results.length) throw e;
  }
  return results.slice(0, 8);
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
