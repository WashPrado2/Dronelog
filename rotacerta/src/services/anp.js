// Preços oficiais da ANP (Levantamento de Preços de Combustíveis, pesquisa semanal).
// Os arquivos em public/data/anp são gerados por scripts/atualizar-precos-anp.mjs (toda semana, via GitHub Actions).
//   resumo.json      → médias do Brasil, de cada estado e de cada município pesquisado
//   postos-UF.json   → preço de cada posto pesquisado no estado (nome, bandeira, endereço)

import { DEFAULTS } from '../config.js';
import { normalize } from '../lib/format.js';
import { LineIndex } from '../lib/geo.js';
import { nearestCity } from './municipios.js';

const cache = new Map();

async function getJson(path) {
  if (cache.has(path)) return cache.get(path);
  const p = fetch(DEFAULTS.dataBase + path)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  cache.set(path, p);
  const v = await p;
  if (!v) cache.delete(path);
  return v;
}

export const loadAnpSummary = () => getJson('anp/resumo.json');
export const loadAnpState = (uf) => getJson(`anp/postos-${uf}.json`);

/** Cidades pesquisadas pela ANP perto da rota (até maxDist metros da sede), com preços médios. */
export function anpCitiesAlongRoute(summary, route, index = new LineIndex(route.coords, route.cum), maxDist = 15000) {
  if (!summary?.municipios) return [];
  const out = [];
  for (const m of summary.municipios) {
    if (m.lat == null) continue;
    const near = index.nearest([m.lon, m.lat], maxDist);
    if (near) out.push({ ...m, coord: [m.lon, m.lat], along: near.along, dist: near.dist });
  }
  return out.sort((a, b) => a.along - b.along);
}

/** Preço de referência para um combustível: município > estado > Brasil. */
export function referencePrice(summary, fuel, { ibge, uf } = {}) {
  if (!summary) return null;
  const m = ibge && summary.municipios?.find((x) => x.ibge === ibge);
  if (m?.p?.[fuel]) return { price: m.p[fuel].med, min: m.p[fuel].min, source: 'anp-cidade', label: `média em ${m.nome}` };
  const s = uf && summary.estados?.[uf]?.[fuel];
  if (s) return { price: s.med, min: s.min, source: 'anp-estado', label: `média de ${uf}` };
  const b = summary.brasil?.[fuel];
  if (b) return { price: b.med, min: b.min, source: 'anp-brasil', label: 'média nacional' };
  return null;
}

// ---------------------------------------------------------------- casamento posto OSM ↔ posto ANP

const STOP = new Set(('POSTO POSTOS AUTO LTDA ME EPP EIRELI SA S A CIA COMERCIO COMERCIAL COMBUSTIVEIS COMBUSTIVEL DERIVADOS ' +
  'PETROLEO DE DA DO DOS DAS E REDE SERVICOS SERVICO ABASTECIMENTO LUBRIFICANTES CONVENIENCIA II III IV MATRIZ FILIAL ' +
  'REVENDEDORA REVENDA DISTRIBUIDORA GAS GASOLINA LIMITADA EMPREENDIMENTOS PARTICIPACOES').split(' '));

export const tokens = (s) => new Set(normalize(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w)));

export function brandKey(s) {
  const n = normalize(s);
  if (!n || n === 'BRANCA' || n === 'BANDEIRA BRANCA') return '';
  if (/PETROBRAS|^BR\b|VIBRA/.test(n)) return 'BR';
  if (/SHELL|RAIZEN/.test(n)) return 'SHELL';
  if (/IPIRANGA/.test(n)) return 'IPIRANGA';
  if (/\bALE\b|ALESAT/.test(n)) return 'ALE';
  if (/TAURUS/.test(n)) return 'TAURUS';
  if (/SIM\b/.test(n)) return 'SIM';
  return n.split(' ')[0];
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Pontuação de 0 a ~1,5 indicando se o posto do mapa (OSM) é o mesmo da planilha da ANP. */
export function matchScore(osm, anp) {
  const nameA = tokens(`${osm.name} ${osm.tags?.operator || ''}`);
  const nameB = tokens(`${anp.f} ${anp.r}`);
  let score = jaccard(nameA, nameB);
  const bo = brandKey(osm.brand || osm.tags?.brand || ''), ba = brandKey(anp.b);
  if (bo && ba) score += bo === ba ? 0.25 : -0.5;
  if (osm.street && anp.e) {
    const st = jaccard(tokens(osm.street), tokens(anp.e));
    if (st > 0.4) score += 0.3;
    if (osm.number && normalize(anp.e).includes(` ${osm.number}`)) score += 0.2;
  }
  return score;
}

/**
 * Coloca preço em cada posto do caminho.
 * Ordem de preferência: preço informado por usuário (recente) > preço do próprio posto na ANP >
 * média da cidade na ANP > média do estado > média nacional.
 */
export async function priceStations(stations, { summary, municipiosDb, userPrices = [] }) {
  const ufs = new Set();
  const cityOf = new Map();
  for (const s of stations) {
    let city = null;
    if (s.city && municipiosDb) {
      const near = nearestCity(municipiosDb, s.coord, 80);
      const byName = near && municipiosDb.byNameUf.get(normalize(s.city) + '|' + near.uf);
      city = byName || null;
    }
    if (!city && municipiosDb) city = nearestCity(municipiosDb, s.coord, 60);
    cityOf.set(s.id, city);
    if (city) ufs.add(city.uf);
  }
  const stateData = {};
  await Promise.all([...ufs].map(async (uf) => { stateData[uf] = await loadAnpState(uf); }));
  const byIbge = new Map();
  for (const uf of ufs) for (const p of stateData[uf]?.postos || []) {
    if (!byIbge.has(p.i)) byIbge.set(p.i, []);
    byIbge.get(p.i).push(p);
  }
  const week = summary?.semana;
  return stations.map((s) => {
    const city = cityOf.get(s.id);
    const out = { ...s, cityName: city?.nome || s.city || '', uf: city?.uf || '', ibge: city?.ibge, prices: {}, priceSource: {} };
    // 1) posto da ANP
    const cands = (city && byIbge.get(city.ibge)) || [];
    let best = null, bestScore = 0;
    for (const a of cands) {
      const sc = matchScore(s, a);
      if (sc > bestScore) { bestScore = sc; best = a; }
    }
    if (best && bestScore >= 0.6) {
      out.anp = { nome: best.f || best.r, endereco: best.e, bairro: best.bairro, bandeira: best.b, data: best.d };
      for (const [k, v] of Object.entries(best.p)) { out.prices[k] = v; out.priceSource[k] = 'anp-posto'; }
    }
    // 2) médias
    for (const fuel of ['G', 'GA', 'E', 'D10', 'D', 'GNV']) {
      if (out.prices[fuel]) continue;
      const ref = referencePrice(summary, fuel, { ibge: city?.ibge, uf: city?.uf });
      if (ref) { out.prices[fuel] = ref.price; out.priceSource[fuel] = ref.source; }
    }
    // 3) preços informados por usuários nos últimos 7 dias
    for (const u of userPrices) {
      if (u.stationId !== s.id || !u.price || !u.fuel) continue;
      if (Date.now() - u.createdAt > 7 * 86400e3) continue;
      const prevSrc = out.priceSource[u.fuel];
      if (prevSrc === 'usuario' && out.userAt > u.createdAt) continue;
      out.prices[u.fuel] = u.price;
      out.priceSource[u.fuel] = 'usuario';
      out.userAt = u.createdAt;
    }
    out.week = week;
    return out;
  });
}

export const PRICE_SOURCE_LABEL = {
  usuario: 'informado por usuário',
  'anp-posto': 'preço deste posto (ANP)',
  'anp-cidade': 'média da cidade (ANP)',
  'anp-estado': 'média do estado (ANP)',
  'anp-brasil': 'média nacional (ANP)',
  manual: 'preço de referência',
};
export const isExactPrice = (src) => src === 'usuario' || src === 'anp-posto';
