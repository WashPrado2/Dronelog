// Em que município fica o talhão (vai no relatório mensal do MAPA).
// Com internet: limite oficial do município no OpenStreetMap. Sem internet: a sede municipal mais perto.

import { distancia } from '../lib/geo.js';

const UF = {
  'acre': 'AC', 'alagoas': 'AL', 'amapá': 'AP', 'amazonas': 'AM', 'bahia': 'BA', 'ceará': 'CE', 'distrito federal': 'DF',
  'espírito santo': 'ES', 'goiás': 'GO', 'maranhão': 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG',
  'pará': 'PA', 'paraíba': 'PB', 'paraná': 'PR', 'pernambuco': 'PE', 'piauí': 'PI', 'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN', 'rio grande do sul': 'RS', 'rondônia': 'RO', 'roraima': 'RR', 'santa catarina': 'SC',
  'são paulo': 'SP', 'sergipe': 'SE', 'tocantins': 'TO',
};

let base = null;
async function sedes() {
  if (!base) {
    base = fetch('/data/municipios.json')
      .then((r) => { if (!r.ok) throw new Error('sem base'); return r.json(); })
      .then((j) => j.dados.map(([, nome, uf, lat, lon]) => ({ nome, uf, p: [lon, lat] })))
      .catch((e) => { base = null; throw e; });
  }
  return base;
}

/** Sede municipal mais perto (aproximação para quando não há internet). */
export async function sedeMaisPerto([lon, lat]) {
  const lista = await sedes();
  let melhor = null;
  let dMin = Infinity;
  for (const m of lista) {
    if (Math.abs(m.p[1] - lat) > 1.5 || Math.abs(m.p[0] - lon) > 1.5) continue;
    const d = distancia(m.p, [lon, lat]);
    if (d < dMin) { dMin = d; melhor = m; }
  }
  return melhor ? { municipio: melhor.nome, uf: melhor.uf, aproximado: true } : null;
}

async function nominatim([lon, lat]) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1&accept-language=pt-BR&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`, { signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    const a = j.address || {};
    if (a.country_code && a.country_code !== 'br') return null;
    const municipio = a.municipality || a.city || a.town || a.village || a.county;
    const iso = a['ISO3166-2-lvl4'] || '';
    const uf = iso.startsWith('BR-') ? iso.slice(3) : UF[String(a.state || '').toLowerCase()] || '';
    return municipio ? { municipio, uf, aproximado: false } : null;
  } catch { return null; } finally { clearTimeout(t); }
}

/** Município e UF de um ponto [lon, lat]. */
export async function municipioDe(ponto) {
  return (await nominatim(ponto)) || (await sedeMaisPerto(ponto).catch(() => null));
}
