// Baixa a pesquisa semanal de preços da ANP (preço por posto) e gera os arquivos usados pelo app:
//   public/data/anp/resumo.json     médias por município/estado/Brasil + posto mais barato de cada cidade
//   public/data/anp/postos-UF.json  preço de cada posto pesquisado, por estado
//
// Uso:
//   node scripts/atualizar-precos-anp.mjs                 (descobre e baixa a planilha mais recente)
//   node scripts/atualizar-precos-anp.mjs planilha.xlsx   (usa um arquivo já baixado)
//
// Fonte: ANP — Levantamento de Preços de Combustíveis (dados abertos, atualizado toda semana).

import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ExcelJS from 'exceljs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/data/anp');
const PAGES = [
  'https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas',
  'https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/arquivos-precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas',
];
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' };

const UF_NOME = {
  ACRE: 'AC', ALAGOAS: 'AL', AMAPA: 'AP', AMAZONAS: 'AM', BAHIA: 'BA', CEARA: 'CE', 'DISTRITO FEDERAL': 'DF', 'ESPIRITO SANTO': 'ES',
  GOIAS: 'GO', MARANHAO: 'MA', 'MATO GROSSO': 'MT', 'MATO GROSSO DO SUL': 'MS', 'MINAS GERAIS': 'MG', PARA: 'PA', PARAIBA: 'PB',
  PARANA: 'PR', PERNAMBUCO: 'PE', PIAUI: 'PI', 'RIO DE JANEIRO': 'RJ', 'RIO GRANDE DO NORTE': 'RN', 'RIO GRANDE DO SUL': 'RS',
  RONDONIA: 'RO', RORAIMA: 'RR', 'SANTA CATARINA': 'SC', 'SAO PAULO': 'SP', SERGIPE: 'SE', TOCANTINS: 'TO',
};

export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function productCode(p) {
  const n = norm(p);
  if (n.includes('GLP')) return null;
  if (n.includes('GNV')) return 'GNV';
  if (n.includes('ETANOL') || n.includes('ALCOOL')) return 'E';
  if (n.includes('ADITIVADA')) return 'GA';
  if (n.includes('GASOLINA')) return n.includes('PREMIUM') ? null : 'G';
  if (n.includes('DIESEL')) return n.includes('S10') || n.includes('S 10') ? 'D10' : 'D';
  return null;
}

export function parsePrice(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'result' in v) return parsePrice(v.result);
  const n = parseFloat(String(v).replace(/[^\d,.-]/g, '').replace(',', '.'));
  return isFinite(n) ? n : null;
}

export function parseDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400e3)).toISOString().slice(0, 10); // número de série do Excel
  const m = String(v).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const iso = String(v).match(/(\d{4})-(\d{2})-(\d{2})/);
  return iso ? iso[0] : null;
}

const cellText = (c) => {
  const v = c?.value;
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t) => t.text).join('');
    if ('result' in v) return v.result ?? '';
    if (v.text) return v.text;
    if (v instanceof Date) return v;
  }
  return v;
};

const COLS = {
  cnpj: ['CNPJ'], razao: ['RAZAO', 'RAZAO SOCIAL'], fantasia: ['FANTASIA', 'NOME FANTASIA'], endereco: ['ENDERECO', 'NOME DA RUA', 'RUA'],
  numero: ['NUMERO', 'NUMERO RUA'], complemento: ['COMPLEMENTO'], bairro: ['BAIRRO'], cep: ['CEP'], municipio: ['MUNICIPIO'],
  estado: ['ESTADO', 'ESTADO SIGLA', 'UF'], bandeira: ['BANDEIRA'], produto: ['PRODUTO'], preco: ['PRECO DE REVENDA', 'VALOR DE VENDA', 'PRECO REVENDA'],
  data: ['DATA DA COLETA', 'DATA COLETA'],
};

/** Lê a planilha e devolve as linhas já normalizadas. */
export async function readRevendas(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const rows = [];
  for (const ws of wb.worksheets) {
    let header = null, map = null;
    ws.eachRow({ includeEmpty: false }, (row, rn) => {
      const vals = [];
      row.eachCell({ includeEmpty: true }, (c, col) => { vals[col] = cellText(c); });
      if (!map) {
        const names = vals.map((v) => norm(v));
        if (names.includes('CNPJ') && names.some((n) => n === 'PRODUTO')) {
          header = rn;
          map = {};
          for (const [k, opts] of Object.entries(COLS)) {
            const idx = names.findIndex((n) => opts.includes(n));
            if (idx >= 0) map[k] = idx;
          }
        }
        return;
      }
      const get = (k) => (map[k] != null ? vals[map[k]] : '');
      const price = parsePrice(get('preco'));
      const code = productCode(get('produto'));
      if (!price || !code || price < 0.5 || price > 20) return;
      const est = norm(get('estado'));
      rows.push({
        cnpj: String(get('cnpj')).replace(/\D/g, ''), razao: String(get('razao') || '').trim(), fantasia: String(get('fantasia') || '').trim(),
        endereco: [String(get('endereco') || '').trim(), String(get('numero') || '').trim()].filter(Boolean).join(', '),
        bairro: String(get('bairro') || '').trim(), municipio: norm(get('municipio')), uf: est.length === 2 ? est : UF_NOME[est] || est,
        bandeira: String(get('bandeira') || '').trim(), produto: code, preco: Math.round(price * 1000) / 1000, data: parseDate(get('data')),
      });
    });
    if (header) break;
  }
  return rows;
}

const round = (n) => Math.round(n * 1000) / 1000;

/** Agrega por posto, município, estado e Brasil. */
export function aggregate(rows, municipios) {
  const ibgeOf = new Map();
  for (const [ibge, nome, uf, lat, lon] of municipios.dados) {
    const v = { ibge, nome, uf, lat, lon };
    ibgeOf.set(`${norm(nome)}|${uf}`, v);
    // sem espaços: "SANT ANA DO LIVRAMENTO" (IBGE) = "SANTANA DO LIVRAMENTO" (ANP); "D OESTE" = "DOESTE"
    const compact = `${norm(nome).replace(/ /g, '')}|${uf}`;
    if (!ibgeOf.has(compact)) ibgeOf.set(compact, v);
  }
  const semDono = new Set();
  const postos = new Map();
  let dmin = null, dmax = null;
  for (const r of rows) {
    const m = ibgeOf.get(`${r.municipio}|${r.uf}`) || ibgeOf.get(`${r.municipio.replace(/ /g, '')}|${r.uf}`);
    if (!m) { semDono.add(`${r.municipio}-${r.uf}`); continue; }
    if (r.data) { if (!dmin || r.data < dmin) dmin = r.data; if (!dmax || r.data > dmax) dmax = r.data; }
    const key = r.cnpj || `${r.razao}|${r.endereco}`;
    let p = postos.get(key);
    if (!p) postos.set(key, (p = { i: m.ibge, uf: m.uf, f: r.fantasia || r.razao, r: r.razao, b: r.bandeira, e: r.endereco, bairro: r.bairro, d: r.data, p: {}, pd: {} }));
    if (!p.pd[r.produto] || (r.data && r.data >= p.pd[r.produto])) { p.p[r.produto] = r.preco; p.pd[r.produto] = r.data; }
    if (r.data && (!p.d || r.data > p.d)) p.d = r.data;
  }
  const stat = () => ({ sum: 0, n: 0, min: Infinity, max: -Infinity });
  const add = (s, v) => { s.sum += v; s.n++; if (v < s.min) s.min = v; if (v > s.max) s.max = v; };
  const fin = (s) => ({ med: round(s.sum / s.n), min: s.min, max: s.max, n: s.n });
  const brasil = {}, estados = {}, munis = new Map();
  for (const p of postos.values()) {
    delete p.pd;
    for (const [prod, v] of Object.entries(p.p)) {
      add((brasil[prod] ||= stat()), v);
      add(((estados[p.uf] ||= {})[prod] ||= stat()), v);
      let m = munis.get(p.i);
      if (!m) munis.set(p.i, (m = { p: {}, m: {} }));
      add((m.p[prod] ||= stat()), v);
      if (!m.m[prod] || v < m.m[prod].p) m.m[prod] = { f: p.f, e: [p.e, p.bairro].filter(Boolean).join(' - '), p: v };
    }
  }
  const byIbge = new Map(municipios.dados.map(([ibge, nome, uf, lat, lon]) => [ibge, { nome, uf, lat, lon }]));
  const municipiosOut = [...munis.entries()].map(([ibge, m]) => {
    const info = byIbge.get(ibge);
    return {
      ibge, nome: info.nome, uf: info.uf, lat: info.lat, lon: info.lon,
      p: Object.fromEntries(Object.entries(m.p).map(([k, s]) => [k, fin(s)])),
      m: m.m,
    };
  });
  const resumo = {
    fonte: 'ANP — Levantamento de Preços de Combustíveis (preços por posto revendedor)',
    geradoEm: new Date().toISOString(),
    semana: { inicio: dmin, fim: dmax },
    brasil: Object.fromEntries(Object.entries(brasil).map(([k, s]) => [k, fin(s)])),
    estados: Object.fromEntries(Object.entries(estados).map(([uf, o]) => [uf, Object.fromEntries(Object.entries(o).map(([k, s]) => [k, fin(s)]))])),
    municipios: municipiosOut,
  };
  const porUf = {};
  for (const p of postos.values()) {
    const { uf, ...rest } = p;
    (porUf[uf] ||= []).push(rest);
  }
  return { resumo, porUf, semDono: [...semDono], totalPostos: postos.size };
}

async function findLatestUrl() {
  for (const page of PAGES) {
    try {
      const res = await fetch(page, { headers: UA, redirect: 'follow' });
      if (!res.ok) continue;
      const html = await res.text();
      const links = [...html.matchAll(/href="([^"]+\.xlsx[^"]*)"/gi)].map((m) => new URL(m[1], page).href).filter((u) => /revenda/i.test(u));
      if (!links.length) continue;
      // data final no nome do arquivo (formatos variam: 2026-11-29_2026-12-05, 2026.11.29_2026.12.05, 2711-03122022)
      const score = (u) => {
        const all = [...u.matchAll(/(20\d\d)[-._](\d\d)[-._](\d\d)/g)].map((m) => m[1] + m[2] + m[3]);
        return all.length ? all.sort().pop() : '0';
      };
      links.sort((a, b) => score(b).localeCompare(score(a)));
      return links[0];
    } catch (e) {
      console.warn('Falha ao ler', page, e.message);
    }
  }
  throw new Error('Não encontrei a planilha de preços por posto no site da ANP.');
}

async function download(url) {
  for (const u of [url, url.replace(/\/?$/, '') + '/@@download/file']) {
    const res = await fetch(u, { headers: UA, redirect: 'follow' });
    if (!res.ok) continue;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.slice(0, 2).toString() === 'PK') return buf; // arquivo .xlsx (zip)
  }
  throw new Error('Falha ao baixar ' + url);
}

async function main() {
  const local = process.argv[2];
  let buffer;
  if (local) {
    buffer = await readFile(local);
    console.log('Lendo', local);
  } else {
    const url = await findLatestUrl();
    console.log('Baixando', url);
    buffer = await download(url);
  }
  const rows = await readRevendas(buffer);
  if (rows.length < 100) throw new Error(`Planilha com poucas linhas (${rows.length}) — formato mudou?`);
  const municipios = JSON.parse(await readFile(path.join(ROOT, 'public/data/municipios.json'), 'utf8'));
  const { resumo, porUf, semDono, totalPostos } = aggregate(rows, municipios);
  await mkdir(OUT, { recursive: true });
  for (const f of await readdir(OUT)) if (f.startsWith('postos-')) await unlink(path.join(OUT, f));
  await writeFile(path.join(OUT, 'resumo.json'), JSON.stringify(resumo));
  for (const [uf, list] of Object.entries(porUf)) {
    await writeFile(path.join(OUT, `postos-${uf}.json`), JSON.stringify({ semana: resumo.semana, postos: list }));
  }
  console.log(`OK: ${rows.length} preços, ${totalPostos} postos, ${resumo.municipios.length} municípios, semana ${resumo.semana.inicio} a ${resumo.semana.fim}`);
  if (semDono.length) console.log(`Municípios não reconhecidos (${semDono.length}):`, semDono.slice(0, 15).join(', '));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
