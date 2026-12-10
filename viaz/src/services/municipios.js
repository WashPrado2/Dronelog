// Base de municípios do IBGE com coordenadas (dados: kelvins/municipios-brasileiros, licença MIT).
// Usada para: autocompletar cidades sem internet, saber por quais cidades a rota passa,
// ligar os preços da ANP (por município) ao mapa e estimar trânsito perto de cidades grandes.

import { DEFAULTS } from '../config.js';
import { normalize } from '../lib/format.js';
import { LineIndex, bboxOf } from '../lib/geo.js';

let cache = null;
let loading = null;

export const UF_NOMES = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí',
  RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima',
  SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};
const UF_POR_NOME = Object.fromEntries(Object.entries(UF_NOMES).map(([k, v]) => [normalize(v), k]));
export const ufFromStateName = (name) => UF_POR_NOME[normalize(name)] || (name && name.length === 2 ? name.toUpperCase() : '');

/** Transforma o JSON compacto em objetos. */
export function buildMunicipios(json) {
  const list = json.dados.map(([ibge, nome, uf, lat, lon, capital]) => ({
    ibge, nome, uf, coord: [lon, lat], capital: !!capital, key: normalize(nome),
  }));
  const byIbge = new Map(list.map((m) => [m.ibge, m]));
  const byNameUf = new Map(list.map((m) => [m.key + '|' + m.uf, m]));
  // grade de 0,5° para busca por proximidade
  const grid = new Map();
  for (const m of list) {
    const k = Math.floor(m.coord[0] * 2) * 1000 + Math.floor(m.coord[1] * 2);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(m);
  }
  return { list, byIbge, byNameUf, grid };
}

export async function loadMunicipios() {
  if (cache) return cache;
  if (!loading) {
    loading = fetch(DEFAULTS.dataBase + 'municipios.json')
      .then((r) => {
        if (!r.ok) throw new Error('Falha ao carregar municípios');
        return r.json();
      })
      .then((j) => (cache = buildMunicipios(j)))
      .catch((e) => {
        loading = null;
        throw e;
      });
  }
  return loading;
}

export const getMunicipiosSync = () => cache;

/** Autocompletar de cidades (sem internet). */
export function searchCities(db, q, limit = 5) {
  const nq = normalize(q);
  if (!db || nq.length < 2) return [];
  // "palmas to" ou "palmas - to" filtra pelo estado
  let namePart = nq, ufPart = '';
  const m2 = nq.match(/^(.*\S)\s+([A-Z]{2})$/);
  if (m2 && UF_NOMES[m2[2]]) { namePart = m2[1]; ufPart = m2[2]; }
  const out = [];
  for (const m of db.list) {
    if (ufPart && m.uf !== ufPart) continue;
    const i = m.key.indexOf(namePart);
    if (i === -1) continue;
    // começa com > palavra começa com > contém; capitais primeiro
    const score = (i === 0 ? 0 : m.key[i - 1] === ' ' ? 1 : 2) * 10 - (m.capital ? 5 : 0) + m.key.length / 100;
    out.push({ m, score });
  }
  out.sort((a, b) => a.score - b.score);
  return out.slice(0, limit).map((x) => x.m);
}

/** Município mais próximo de uma coordenada (pela sede municipal). */
export function nearestCity(db, coord, maxKm = 40) {
  if (!db) return null;
  let best = null, bestD = Infinity;
  const cx = Math.floor(coord[0] * 2), cy = Math.floor(coord[1] * 2);
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (const m of db.grid.get(x * 1000 + y) || []) {
        const dx = (m.coord[0] - coord[0]) * Math.cos((coord[1] * Math.PI) / 180);
        const dy = m.coord[1] - coord[1];
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = m; }
      }
    }
  }
  if (!best) return null;
  const km = Math.sqrt(bestD) * 111.2;
  return km <= maxKm ? { ...best, distKm: km } : null;
}

/**
 * Cidades cuja sede fica a até maxDist metros da rota, em ordem de passagem.
 * Retorna [{ ...municipio, along, dist }].
 */
export function citiesAlongRoute(db, route, maxDist = 6000, index) {
  if (!db || !route) return [];
  const idx = index || new LineIndex(route.coords, route.cum);
  const [a, b, c, d] = bboxOf(route.coords);
  const pad = 0.1;
  const out = [];
  for (const m of db.list) {
    const [x, y] = m.coord;
    if (x < a - pad || x > c + pad || y < b - pad || y > d + pad) continue;
    const near = idx.nearest(m.coord, maxDist);
    if (near) out.push({ ...m, along: near.along, dist: near.dist });
  }
  out.sort((p, q) => p.along - q.along);
  return out;
}
