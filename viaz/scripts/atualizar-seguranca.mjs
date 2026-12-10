// Gera os dados de segurança usados pelo app:
//   public/data/prf/resumo.json  período, totais e média nacional
//   public/data/prf/UF.json      acidentes por km de rodovia federal + trechos críticos, por estado
//   public/data/pedagios.json    praças de pedágio das rodovias federais concedidas (ANTT)
//   public/data/radares.json     radares fixos e lombadas eletrônicas das rodovias federais concedidas (ANTT)
//
// Uso:
//   node scripts/atualizar-seguranca.mjs                  (baixa tudo)
//   node scripts/atualizar-seguranca.mjs --prf=pasta      (usa .zip/.csv da PRF já baixados nessa pasta)
//   node scripts/atualizar-seguranca.mjs --antt=arquivo.json
//   node scripts/atualizar-seguranca.mjs --so-radares [--radares=arquivo.json]
//
// Fontes (dados abertos):
//   PRF — Acidentes agrupados por ocorrência (últimos 3 anos): https://www.gov.br/prf/pt-br/acesso-a-informacao/dados-abertos/dados-abertos-da-prf
//   ANTT — Praças de pedágio: https://dados.antt.gov.br/dataset/praca-de-pedagio
//   ANTT — Dados dos radares: https://dados.antt.gov.br/dataset/radar

import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_PRF = path.join(ROOT, 'public/data/prf');
const OUT_PEDAGIOS = path.join(ROOT, 'public/data/pedagios.json');
const PRF_PAGE = 'https://www.gov.br/prf/pt-br/acesso-a-informacao/dados-abertos/dados-abertos-da-prf';
const ANTT_API = 'https://dados.antt.gov.br/api/3/action/package_show?id=praca-de-pedagio';
const OUT_RADARES = path.join(ROOT, 'public/data/radares.json');
const RADAR_API = 'https://dados.antt.gov.br/api/3/action/package_show?id=radar';
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' };

// Unidade Padrão de Severidade (UPS), usada pelo DNIT: sem vítimas 1, com feridos 4, com mortos 13.
export const UPS = { 'Sem Vítimas': 1, 'Com Vítimas Feridas': 4, 'Com Vítimas Fatais': 13 };
export const HOTSPOT_UPS = 250; // por janela de 5 km, no período (equivale a ~2× a média nacional por km)

// tipo de acidente -> código curto (o app transforma em dica)
export const TIPO = {
  'Colisão frontal': 'frontal', 'Colisão lateral sentido oposto': 'frontal',
  'Saída de leito carroçável': 'saida', 'Colisão com objeto': 'saida',
  'Colisão traseira': 'traseira', 'Engavetamento': 'traseira',
  'Colisão transversal': 'cruzamento', 'Colisão lateral mesmo sentido': 'lateral',
  'Tombamento': 'tombamento', 'Capotamento': 'tombamento', 'Derramamento de carga': 'tombamento',
  'Atropelamento de Pedestre': 'pedestres', 'Atropelamento de Animal': 'animais',
  'Queda de ocupante de veículo': 'moto', 'Incêndio': 'outros', 'Eventos atípicos': 'outros', 'Sinistro pessoal de trânsito': 'outros',
};
// causas ligadas à via (para destacar buracos e pavimento ruim)
const CAUSA_VIA = {
  'Pista esburacada': 'buracos', 'Afundamento ou ondulação no pavimento': 'buracos', 'Demais falhas na via': 'pista',
  'Acostamento em desnível': 'pista', 'Falta de acostamento': 'pista', 'Ausência de sinalização': 'pista',
  'Animais na Pista': 'animais', 'Condutor Dormindo': 'sono', 'Ultrapassagem Indevida': 'ultrapassagem',
  'Transitar na contramão': 'ultrapassagem', 'Velocidade Incompatível': 'velocidade', 'Curva acentuada': 'curva',
  'Chuva': 'chuva', 'Pista Escorregadia': 'chuva', 'Acumulo de água sobre o pavimento': 'chuva', 'Neblina': 'neblina', 'Fumaça': 'neblina',
};

// ---------------------------------------------------------------- utilidades

/** CSV com ";" e aspas (o da PRF tem ";" dentro de campos entre aspas). */
export function parseCsv(text, sep = ';') {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** Lê os arquivos de um .zip (só método "deflate" ou sem compressão, que é o que a PRF usa). */
export function unzip(buf) {
  const files = {};
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip inválido');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < count; k++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    files[name] = method === 0 ? data : inflateRawSync(data);
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

const num = (s) => { const n = parseFloat(String(s ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const r5 = (v) => Math.round(v * 1e5) / 1e5;
// empate: ordem alfabética, para o resultado não depender da ordem dos arquivos
const top = (counter) => Object.entries(counter).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] || [null, 0];

function kmBetween(a, b) {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toR, dLon = (b[0] - a[0]) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toR) * Math.cos(b[1] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Coordenada típica de um km: mediana, descartando pontos lançados longe dos demais. */
export function robustCenter(points) {
  if (!points.length) return null;
  let c = [median(points.map((p) => p[0])), median(points.map((p) => p[1]))];
  const near = points.filter((p) => kmBetween(p, c) < 3);
  if (near.length >= Math.max(1, points.length * 0.4)) c = [median(near.map((p) => p[0])), median(near.map((p) => p[1]))];
  return c;
}

// ---------------------------------------------------------------- PRF

/** Junta as ocorrências por estado, BR e km. */
export function aggregateAccidents(records) {
  const buckets = new Map();
  let minDate = '9999', maxDate = '0000';
  for (const d of records) {
    const km = num(d.km);
    const br = parseInt(d.br, 10);
    if (km == null || !br || !d.uf) continue;
    const k = `${d.uf}|${br}|${Math.floor(km)}`;
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = { uf: d.uf, br, km: Math.floor(km), n: 0, mortos: 0, graves: 0, ups: 0, pts: [], tipo: {}, via: {}, noite: 0, chuva: 0 }));
    b.n++;
    b.mortos += parseInt(d.mortos, 10) || 0;
    b.graves += parseInt(d.feridos_graves, 10) || 0;
    b.ups += UPS[d.classificacao_acidente] || 1;
    const lat = num(d.latitude), lon = num(d.longitude);
    if (lat != null && lon != null && lat > -34.5 && lat < 6 && lon > -75 && lon < -28) b.pts.push([lon, lat]);
    const t = TIPO[d.tipo_acidente] || 'outros';
    b.tipo[t] = (b.tipo[t] || 0) + 1;
    const v = CAUSA_VIA[d.causa_acidente];
    if (v) b.via[v] = (b.via[v] || 0) + 1;
    if (/noite|anoitecer/i.test(d.fase_dia || '')) b.noite++;
    if (/chuva|garoa|neblina|nevoeiro/i.test(d.condicao_metereologica || '')) b.chuva++;
    if (d.data_inversa) { if (d.data_inversa < minDate) minDate = d.data_inversa; if (d.data_inversa > maxDate) maxDate = d.data_inversa; }
  }
  for (const b of buckets.values()) { b.coord = robustCenter(b.pts); delete b.pts; }
  return { buckets: [...buckets.values()].filter((b) => b.coord), minDate, maxDate };
}

/**
 * Trechos críticos: janelas de 5 km seguidos da mesma BR com severidade alta
 * (soma de UPS acima do limite ou várias mortes), unidas em trechos de até 15 km.
 */
export function findHotspots(buckets, { window = 5, minUps = HOTSPOT_UPS, minDeaths = 4, maxLen = 15 } = {}) {
  const byRoad = new Map();
  for (const b of buckets) {
    const k = `${b.uf}|${b.br}`;
    if (!byRoad.has(k)) byRoad.set(k, new Map());
    byRoad.get(k).set(b.km, b);
  }
  const out = [];
  for (const kms of byRoad.values()) {
    const keys = [...kms.keys()].sort((a, b) => a - b);
    const flagged = new Set();
    for (const k0 of keys) {
      let ups = 0, mortos = 0;
      for (let k = k0; k < k0 + window; k++) { const b = kms.get(k); if (b) { ups += b.ups; mortos += b.mortos; } }
      if (ups >= minUps || mortos >= minDeaths) {
        // marca só os km que contribuem (não estica o trecho por km vazios nas pontas)
        const inside = [];
        for (let k = k0; k < k0 + window; k++) if (kms.get(k)?.ups >= 4) inside.push(k);
        for (const k of inside) flagged.add(k);
      }
    }
    const hot = [...flagged].sort((a, b) => a - b);
    let cur = null;
    const flush = () => { if (cur) out.push(summarize(cur.map((km) => kms.get(km)).filter(Boolean))); cur = null; };
    for (const km of hot) {
      const last = cur?.[cur.length - 1];
      if (cur && km - last <= 2 && km - cur[0] < maxLen) cur.push(km);
      else { flush(); cur = [km]; }
    }
    flush();
  }
  return out.filter((h) => h.ups >= minUps * 0.6 || h.mortos >= minDeaths).sort((a, b) => b.ups - a.ups || a.uf.localeCompare(b.uf) || a.br - b.br || a.km0 - b.km0);
}

function summarize(list) {
  const s = { uf: list[0].uf, br: list[0].br, km0: list[0].km, km1: list[list.length - 1].km + 1, n: 0, mortos: 0, graves: 0, ups: 0, noite: 0, chuva: 0 };
  const tipo = {}, via = {};
  for (const b of list) {
    s.n += b.n; s.mortos += b.mortos; s.graves += b.graves; s.ups += b.ups; s.noite += b.noite; s.chuva += b.chuva;
    for (const [k, v] of Object.entries(b.tipo)) tipo[k] = (tipo[k] || 0) + v;
    for (const [k, v] of Object.entries(b.via)) via[k] = (via[k] || 0) + v;
  }
  const [t, tn] = top(tipo);
  const [v, vn] = top(via);
  return {
    ...s,
    a: list[0].coord.map(r5), b: list[list.length - 1].coord.map(r5),
    tipo: t, tipoPct: Math.round((tn / s.n) * 100),
    via: vn >= 3 && vn / s.n >= 0.08 ? v : null, viaN: vn,
    noitePct: Math.round((s.noite / s.n) * 100), chuvaPct: Math.round((s.chuva / s.n) * 100),
  };
}

/** Grava o JSON; se só a data de geração mudaria, mantém o arquivo como está (evita commits à toa). */
async function writeJsonKeepDate(file, data, pretty = false) {
  try {
    const old = JSON.parse(await readFile(file, 'utf8'));
    if (JSON.stringify({ ...old, geradoEm: null }) === JSON.stringify({ ...data, geradoEm: null })) data = { ...data, geradoEm: old.geradoEm };
  } catch { /* arquivo novo */ }
  await writeFile(file, pretty ? JSON.stringify(data, null, 1) : JSON.stringify(data));
}

async function fetchBuf(url) {
  const res = await fetch(url, { headers: UA, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Descobre na página da PRF os arquivos "Acidentes AAAA (Agrupados por ocorrência)". */
export function findPrfLinks(html) {
  const out = [];
  const re = /Acidentes\s+(\d{4})\s*\(Agrupados por ocorr[êe]ncia\)/gi;
  let m;
  while ((m = re.exec(html))) {
    const after = html.slice(m.index, m.index + 3000);
    const link = after.match(/https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (link && !out.some((o) => o.year === +m[1])) out.push({ year: +m[1], id: link[1] });
  }
  return out.sort((a, b) => b.year - a.year);
}

async function loadPrfCsvTexts(dir) {
  const texts = [];
  if (dir) {
    for (const f of (await readdir(dir)).sort()) {
      const p = path.join(dir, f);
      if (/\.zip$|\.bin$/i.test(f)) for (const [n, data] of Object.entries(unzip(await readFile(p)))) { if (/\.csv$/i.test(n)) texts.push(new TextDecoder('latin1').decode(data)); }
      else if (/\.csv$/i.test(f)) texts.push(new TextDecoder('latin1').decode(await readFile(p)));
    }
    return texts;
  }
  const html = (await fetchBuf(PRF_PAGE)).toString('utf8');
  const links = findPrfLinks(html).slice(0, 3);
  if (!links.length) throw new Error('Não achei os arquivos de acidentes na página da PRF.');
  for (const { year, id } of links) {
    console.log(`PRF: baixando acidentes de ${year}…`);
    const buf = await fetchBuf(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
    for (const [n, data] of Object.entries(unzip(buf))) if (/\.csv$/i.test(n)) texts.push(new TextDecoder('latin1').decode(data));
  }
  return texts;
}

function csvRecords(text) {
  const rows = parseCsv(text);
  const head = rows.shift().map((h) => h.trim());
  return rows.filter((r) => r.length >= head.length - 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

async function buildPrf(dir) {
  const texts = await loadPrfCsvTexts(dir);
  const records = texts.flatMap(csvRecords);
  console.log(`PRF: ${records.length} ocorrências`);
  const { buckets, minDate, maxDate } = aggregateAccidents(records);
  const hotspots = findHotspots(buckets);
  const oldResumo = await readFile(path.join(OUT_PRF, 'resumo.json'), 'utf8').catch(() => null);
  await rm(OUT_PRF, { recursive: true, force: true });
  await mkdir(OUT_PRF, { recursive: true });
  if (oldResumo) await writeFile(path.join(OUT_PRF, 'resumo.json'), oldResumo);
  const ufs = [...new Set(buckets.map((b) => b.uf))].sort();
  for (const uf of ufs) {
    const bs = buckets.filter((b) => b.uf === uf).sort((a, b) => a.br - b.br || a.km - b.km);
    const data = {
      // [lon, lat, br, km, acidentes, mortos, ups]
      km: bs.map((b) => [r5(b.coord[0]), r5(b.coord[1]), b.br, b.km, b.n, b.mortos, b.ups]),
      trechos: hotspots.filter((h) => h.uf === uf).map(({ uf: _u, noite: _n, chuva: _c, ...h }) => h),
    };
    await writeFile(path.join(OUT_PRF, `${uf}.json`), JSON.stringify(data));
  }
  const totalUps = buckets.reduce((a, b) => a + b.ups, 0);
  const resumo = {
    fonte: 'PRF — Dados abertos, acidentes agrupados por ocorrência',
    periodo: { inicio: minDate, fim: maxDate },
    acidentes: records.length,
    mortos: buckets.reduce((a, b) => a + b.mortos, 0),
    kmComRegistro: buckets.length,
    upsPorKm: Math.round((totalUps / buckets.length) * 10) / 10,
    limiteTrecho: HOTSPOT_UPS,
    trechos: hotspots.length,
    ufs,
    geradoEm: new Date().toISOString(),
  };
  await writeJsonKeepDate(path.join(OUT_PRF, 'resumo.json'), resumo, true);
  console.log(`PRF: ${buckets.length} km com registro, ${hotspots.length} trechos críticos (${minDate} a ${maxDate})`);
}

// ---------------------------------------------------------------- ANTT

export function convertPlazas(json) {
  const list = json['praca-de-pedagio'] || json;
  const out = [];
  for (const p of list) {
    if (!/ativ/i.test(p.situacao || '')) continue;
    const lat = num(p.latitude), lon = num(p.longitude);
    if (lat == null || lon == null || lat < -34.5 || lat > 6 || lon < -75 || lon > -28) continue;
    out.push({ n: p.praca_de_pedagio, c: p.concessionaria, br: p.rodovia, uf: p.uf, km: num(p.km_m), lat: r5(lat), lon: r5(lon), s: p.sentido || '' });
  }
  return out;
}

async function buildAntt(file) {
  let json;
  if (file) json = JSON.parse(await readFile(file, 'utf8'));
  else {
    const meta = JSON.parse((await fetchBuf(ANTT_API)).toString('utf8'));
    const res = meta.result.resources.find((r) => /json/i.test(r.format) && /pra[çc]/i.test(r.name));
    if (!res) throw new Error('Arquivo JSON das praças de pedágio não encontrado na ANTT.');
    json = JSON.parse((await fetchBuf(res.url)).toString('utf8'));
  }
  const plazas = convertPlazas(json);
  await writeJsonKeepDate(OUT_PEDAGIOS, { fonte: 'ANTT — Praças de pedágio (rodovias federais concedidas)', geradoEm: new Date().toISOString(), pracas: plazas });
  console.log(`ANTT: ${plazas.length} praças de pedágio ativas`);
}

// ---------------------------------------------------------------- ANTT — radares

/**
 * Lista compacta: [lon, lat, rodovia (nº), uf, km, sentido, limite leves, limite pesados, tipo, marginal]
 * sentido: 0 = os dois, 1 = crescente, 2 = decrescente · tipo: 0 = radar (controlador), 1 = lombada eletrônica (redutor)
 */
export function convertRadars(json) {
  const list = json.radar || json;
  const out = [];
  for (const r of list) {
    if (!/ativ/i.test(r.situacao || '')) continue;
    const lat = num(r.latitude), lon = num(r.longitude);
    if (lat == null || lon == null || lat < -34.5 || lat > 6 || lon < -75 || lon > -28) continue;
    const br = parseInt(String(r.rodovia || '').replace(/\D/g, ''), 10) || 0;
    const sent = String(r.sentido || '').toLowerCase();
    const s = /crescente\s*\/|\/\s*decrescente|ambos/.test(sent) ? 0 : /^decrescente/.test(sent) ? 2 : /^crescente/.test(sent) ? 1 : 0;
    const vl = parseInt(r.velocidade_leve, 10) || null;
    const vp = parseInt(r.velocidade_pesado, 10) || vl;
    out.push([r5(lon), r5(lat), br, r.uf || '', num(r.km_m), s, vl, vp, /redutor/i.test(r.tipo_de_radar || '') ? 1 : 0, /marginal/i.test(r.tipo_de_pista || '') ? 1 : 0]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

async function buildRadars(file) {
  let json;
  if (file) json = JSON.parse((await readFile(file, 'utf8')).replace(/^﻿/, ''));
  else {
    const meta = JSON.parse((await fetchBuf(RADAR_API)).toString('utf8'));
    const res = meta.result.resources.find((r) => /json/i.test(r.format) && /radar/i.test(r.name));
    if (!res) throw new Error('Arquivo JSON dos radares não encontrado na ANTT.');
    json = JSON.parse((await fetchBuf(res.url)).toString('utf8').replace(/^﻿/, ''));
  }
  const radares = convertRadars(json);
  await writeJsonKeepDate(OUT_RADARES, {
    fonte: 'ANTT — Dados dos radares (rodovias federais concedidas)', geradoEm: new Date().toISOString(),
    campos: ['lon', 'lat', 'br', 'uf', 'km', 'sentido(0 ambos,1 crescente,2 decrescente)', 'limite leves', 'limite pesados', 'tipo(0 radar,1 lombada eletrônica)', 'marginal'],
    radares,
  });
  console.log(`ANTT: ${radares.length} radares ativos`);
}

// ---------------------------------------------------------------- main

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
  const only = process.argv.find((a) => a === '--so-prf' || a === '--so-antt' || a === '--so-radares');
  try {
    if (!only || only === '--so-prf') await buildPrf(arg('prf'));
    if (!only || only === '--so-antt') await buildAntt(arg('antt'));
    if (!only || only === '--so-antt' || only === '--so-radares') await buildRadars(arg('radares'));
  } catch (e) {
    console.error('Erro:', e.message);
    process.exit(1);
  }
}
