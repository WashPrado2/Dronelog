// Busca própria do VIAZ: lugares (lojas, quadras, igrejas, restaurantes...) e endereços com número do Brasil.
// Os dados ficam divididos em pedaços (quadrados do mapa) e o app baixa só os pedaços perto da busca.
// Os pedaços são gerados todo mês por scripts/lugares/montar_lugares.py, com dados abertos da
// Overture Maps (lugares) e do IBGE/CNEFE (endereços), e publicados junto com o site em /lugares/.

import { gunzipSync, strFromU8 } from 'fflate';
import { getConfig } from '../config.js';
import { isNative } from '../lib/native.js';

// apóstrofo some sem virar espaço: "McDonald's" -> "mcdonalds"
export const norm = (s) => String(s || '').replace(/['’‘`´]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// palavras que não precisam aparecer no nome (inclui "perto", "aberta"... de "farmácia aberta perto")
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'a', 'o', 'as', 'os',
  'perto', 'proximo', 'proxima', 'proximos', 'proximas', 'aberto', 'aberta', 'abertos', 'abertas', 'agora', 'aqui', 'mim', 'mais', 'hoje']);
// abreviações comuns
const ALIAS = {
  r: 'rua', av: 'avenida', avd: 'avenida', al: 'alameda', tv: 'travessa', trav: 'travessa', rod: 'rodovia', est: 'estrada', estr: 'estrada',
  pc: 'praca', pca: 'praca', pr: 'praca', lg: 'largo', bc: 'beco', vd: 'viaduto', dr: 'doutor', dra: 'doutora', sta: 'santa', sto: 'santo',
  sr: 'senhor', sra: 'senhora', cel: 'coronel', gen: 'general', gal: 'general', ten: 'tenente', cap: 'capitao', mal: 'marechal', pe: 'padre',
  fr: 'frei', pres: 'presidente', gov: 'governador', sen: 'senador', dep: 'deputado', ver: 'vereador', eng: 'engenheiro', prof: 'professor',
  profa: 'professora', vl: 'vila', jd: 'jardim', jdm: 'jardim', jar: 'jardim', pq: 'parque', res: 'residencial', cj: 'conjunto', conj: 'conjunto',
  qd: 'quadra', q: 'quadra', lt: 'lote', cond: 'condominio', hosp: 'hospital', esc: 'escola', fac: 'faculdade', univ: 'universidade',
  shop: 'shopping', supermerc: 'supermercado', merc: 'mercado', fazd: 'fazenda', faz: 'fazenda', igr: 'igreja',
};
// tipos de rua (não contam como palavra que faltou)
const TIPOS = new Set(['rua', 'avenida', 'alameda', 'travessa', 'rodovia', 'estrada', 'praca', 'largo', 'beco', 'viela', 'passagem', 'caminho', 'via', 'acesso', 'servidao', 'ramal', 'quadra', 'conjunto', 'ladeira', 'viaduto', 'vila']);

// ---------- números por extenso: o IBGE escreve "Rua Quatorze de Julho", as pessoas "Rua 14 de Julho" ----------
const UNID = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
const DEZ = { dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezeseis: 16, dezasseis: 16,
  dezessete: 17, dezesete: 17, dezoito: 18, dezenove: 19, dezanove: 19 };
const DEZENAS = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cincoenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const MESES = new Set(['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']);
const ROMANO = /^x{0,3}(ix|iv|v?i{0,3})$/;
function romano(t) {
  if (!t || !ROMANO.test(t)) return 0;
  const v = { i: 1, v: 5, x: 10 };
  let n = 0;
  for (let i = 0; i < t.length; i++) { const a = v[t[i]], b = v[t[i + 1]] || 0; n += a < b ? -a : a; }
  return n;
}

/**
 * Troca números escritos por extenso (e "XV de Novembro", "1º de Maio") por algarismos, nos dois lados da comparação.
 * Devolve { t, alt }: alt[i] guarda a palavra original quando ela virou número (para quem ainda está digitando "quator...").
 */
export function canonToks(toks) {
  let out = null, alt = null;
  for (let i = 0; i < toks.length; i++) {
    const w = toks[i];
    let n = 0, used = 1;
    if (DEZENAS[w]) {
      n = DEZENAS[w];
      if (toks[i + 1] === 'e' && UNID[toks[i + 2]]) { n += UNID[toks[i + 2]]; used = 3; }
    } else if (DEZ[w]) n = DEZ[w];
    else if (UNID[w]) n = (w === 'um' || w === 'uma') ? (i > 0 && TIPOS.has(toks[i - 1]) ? 1 : 0) : UNID[w];
    else if (w === 'primeiro' || w === 'primeira') n = 1;
    else if (/^\d{1,3}[oa]$/.test(w)) n = parseInt(w, 10);
    else if (toks[i + 1] === 'de' && MESES.has(toks[i + 2])) n = romano(w);
    if (!n) { if (out) { out.push(w); alt.push(null); } continue; }
    if (!out) { out = toks.slice(0, i); alt = new Array(i).fill(null); }
    out.push(String(n));
    alt.push(w);
    i += used - 1;
  }
  return out ? { t: out, alt } : { t: toks, alt: null };
}

// ---------- erros de digitação ----------
// plural e feminino: "rodoviária" = "rodoviário", "lojas" = "loja"
export function stem(t) {
  let n = t.length;
  if (n > 4 && t[n - 1] === 's') n--;
  const c = t[n - 1];
  if (n > 4 && (c === 'a' || c === 'o' || c === 'e')) n--;
  return n === t.length ? t : t.slice(0, n);
}
// como a palavra soa: "cachoeira" = "caxoeira", "shoping" = "shopping", "rezende" = "resende"
const fonCache = new Map();
export function fon(t) {
  let f = fonCache.get(t);
  if (f !== undefined) return f;
  f = stem(t).replace(/ph/g, 'f').replace(/[cs]h/g, 'x').replace(/lh/g, 'li').replace(/nh/g, 'ni').replace(/h/g, '')
    .replace(/y/g, 'i').replace(/w/g, 'v').replace(/k/g, 'c').replace(/c(?=[ei])/g, 's').replace(/z/g, 's').replace(/(.)\1+/g, '$1');
  if (fonCache.size > 100000) fonCache.clear();
  fonCache.set(t, f);
  return f;
}
// diferença entre duas palavras (letra trocada, a mais, a menos ou invertida), parando em max+1
export function editDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    p2 = p1;
    p1 = cur;
  }
  return p1[b.length];
}
const ehNum = (t) => t.charCodeAt(0) >= 48 && t.charCodeAt(0) <= 57;
function fuzzyScore(q, w) {
  if (q.length < 4 || ehNum(q) || ehNum(w)) return 0;
  const fq = fon(q), fw = fon(w);
  if (fq === fw) return 2.6;
  if (fq.length >= 4 && fw.startsWith(fq)) return 1.8;
  if (fq[0] !== fw[0]) return 0;
  const max = q.length >= 8 ? 2 : 1;
  const d = editDist(fq, fw, max);
  return d > max ? 0 : d === 1 ? 2 : 1.6;
}

// ---------- tipos de lugar: "farmácia" acha a Drogasil, "posto de gasolina" acha os postos ----------
const TIPO_LUGAR = {
  farmacia: ['Farmácia'], drogaria: ['Farmácia'], remedio: ['Farmácia'],
  posto: ['Posto de combustível'], gasolina: ['Posto de combustível'], combustivel: ['Posto de combustível'], etanol: ['Posto de combustível'], diesel: ['Posto de combustível'],
  hospital: ['Hospital', 'Pronto-socorro', 'Pronto atendimento'], upa: ['Pronto atendimento', 'Pronto-socorro'], 'pronto': ['Pronto-socorro', 'Pronto atendimento'], socorro: ['Pronto-socorro', 'Pronto atendimento'],
  mercado: ['Mercado e alimentos', 'Mercado', 'Hipermercado', 'Atacadista', 'Atacado'], supermercado: ['Mercado e alimentos', 'Mercado', 'Hipermercado', 'Atacadista', 'Atacado'],
  atacadista: ['Atacadista', 'Atacado', 'Hipermercado'], restaurante: ['Restaurante'], comida: ['Restaurante', 'Lanchonete', 'Fast food', 'Comida', 'Comida e bebida'],
  lanchonete: ['Lanchonete', 'Fast food'], lanche: ['Lanchonete', 'Fast food', 'Food truck'], hamburguer: ['Lanchonete', 'Fast food'],
  hotel: ['Hotel', 'Pousada', 'Hospedagem'], pousada: ['Pousada', 'Hotel', 'Hospedagem'], hospedagem: ['Hospedagem', 'Hotel', 'Pousada'],
  banco: ['Banco', 'Caixa eletrônico'], caixa: ['Caixa eletrônico', 'Banco'], oficina: ['Oficina e serviços para carro', 'Serviços automotivos'],
  mecanico: ['Oficina e serviços para carro', 'Serviços automotivos'], borracharia: ['Oficina e serviços para carro', 'Serviços automotivos'],
  escola: ['Escola', 'Creche e pré-escola'], creche: ['Creche e pré-escola'], faculdade: ['Faculdade'], academia: ['Academia', 'Estúdio fitness'],
  igreja: ['Igreja', 'Lugar religioso', 'Organização religiosa'], shopping: ['Shopping'], cafe: ['Café', 'Cafeteria'], cafeteria: ['Cafeteria', 'Café'],
  bar: ['Bar'], estacionamento: ['Estacionamento'], aeroporto: ['Aeroporto'], dentista: ['Dentista'], clinica: ['Clínica', 'Clínica geral', 'Centro médico'],
  petshop: ['Pet shop', 'Pet shop e veterinário'], veterinario: ['Pet shop e veterinário'], parque: ['Parque'], praca: ['Praça'],
  policia: ['Polícia'], delegacia: ['Polícia'], bombeiro: ['Bombeiros'], cinema: ['Cinema'], conveniencia: ['Conveniência'],
  pedagio: ['Pedágio'], carregador: ['Carregador elétrico'], eletroposto: ['Carregador elétrico'], acai: ['Sucos e açaí'],
};
// tipos que só valem com a palavra no nome (nem todo terminal de ônibus é "a rodoviária")
const TIPO_COM_NOME = {
  rodoviaria: ['Transporte público', 'Agência de viagem'], terminal: ['Transporte público'],
  aeroporto: ['Aeroporto', 'Aviação'], estadio: ['Estádio e arena'], arena: ['Estádio e arena', 'Campo e quadra'],
};
let tipoCache = null;
/**
 * Tipos de lugar pedidos na busca: { cats: Set de categorias, comNome: precisa da palavra no nome },
 * ou null se o texto não for só um tipo de lugar ("farmácia", "posto de gasolina", "rodoviária").
 */
function tiposPedidos(idx, qt) {
  const ws = qt.filter((t) => !STOP.has(t));
  if (!ws.length || ws.length > 2) return null;
  if (tipoCache?.idx !== idx) {
    const porNome = new Map();
    idx.cats.forEach(([label], i) => { if (!porNome.has(label)) porNome.set(label, []); porNome.get(label).push(i); });
    const porPalavra = new Map();
    const add = (mapa, comNome) => { for (const [w, labels] of Object.entries(mapa)) porPalavra.set(stem(w), { cats: new Set(labels.flatMap((l) => porNome.get(l) || [])), comNome }); };
    add(TIPO_COM_NOME, true);
    add(TIPO_LUGAR, false);
    tipoCache = { idx, porPalavra };
  }
  let cats = null, comNome = false;
  for (const w of ws) {
    const t = tipoCache.porPalavra.get(stem(w));
    if (!t) return null;
    comNome ||= t.comNome;
    // "posto de gasolina": as duas palavras somam; "farmácia drogaria": idem
    cats = cats ? new Set([...cats, ...t.cats]) : new Set(t.cats);
  }
  return cats.size ? { cats, comNome } : null;
}

let indexPromise = null;
let indexFailAt = 0;
const tiles = new Map(); // chave do pedaço -> Promise<pedaço>
const MAX_TILES = 70;

function baseUrl() {
  const { lugaresUrl, publicUrl } = getConfig();
  if (lugaresUrl) return lugaresUrl.replace(/\/?$/, '/');
  if (isNative()) return publicUrl ? `${publicUrl}/lugares/` : '';
  return '/lugares/';
}

function decodeText(buf) {
  const u8 = new Uint8Array(buf);
  return strFromU8(u8[0] === 0x1f && u8[1] === 0x8b ? gunzipSync(u8) : u8);
}

/** Monta a lista de pedaços com o quadrado de cada um (em graus). */
export function buildIndex(j, base = '') {
  const [rx, ry, rs] = j.raiz;
  const leaves = [];
  for (const [k, [np, ns, kb]] of Object.entries(j.t || {})) {
    let ix = 0, iy = 0;
    const d = k === 'r' ? 0 : k.length;
    for (let i = 0; i < d; i++) { const q = k.charCodeAt(i) - 48; ix = ix * 2 + (q & 1); iy = iy * 2 + (q >> 1); }
    const s = rs / 2 ** d;
    const x0 = rx + ix * s, y0 = ry + iy * s;
    leaves.push({ k, x0, y0, x1: x0 + s, y1: y0 + s, np, ns, kb: kb || 1 });
  }
  return { v: j.v, unid: j.unid || 1e5, cats: j.cats || [['Lugar', '📍']], fonte: j.fonte || '', leaves, base };
}

async function loadIndex() {
  if (indexPromise) return indexPromise;
  if (Date.now() - indexFailAt < 60000) throw new Error('busca própria indisponível');
  const base = baseUrl();
  if (!base) throw new Error('sem endereço para a busca própria');
  indexPromise = fetch(base + 'index.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error('índice ' + r.status); return r.json(); })
    .then((j) => buildIndex(j, base))
    .catch((e) => { indexPromise = null; indexFailAt = Date.now(); throw e; });
  return indexPromise;
}

const KM_GRAU = 111.32;
function distKm(a, b) {
  const cos = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180);
  return Math.hypot((a[0] - b[0]) * cos, a[1] - b[1]) * KM_GRAU;
}
function distRectKm(c, L) {
  const cos = Math.cos((c[1] * Math.PI) / 180);
  const dx = Math.max(L.x0 - c[0], 0, c[0] - L.x1) * cos;
  const dy = Math.max(L.y0 - c[1], 0, c[1] - L.y1);
  return Math.hypot(dx, dy) * KM_GRAU;
}

/** Pedaços mais perto do ponto, até o limite de tamanho (os já baixados ficam guardados). */
export function pickLeaves(idx, c, { maxKb = 1800, maxTiles = 28, maxKm = 80 } = {}) {
  const arr = [];
  for (const L of idx.leaves) {
    const d = distRectKm(c, L);
    if (d <= maxKm) arr.push([d, L]);
  }
  arr.sort((a, b) => a[0] - b[0]);
  const out = [];
  let kb = 0;
  for (const [, L] of arr) {
    if (out.length && (kb + L.kb > maxKb || out.length >= maxTiles)) break;
    out.push(L);
    kb += L.kb;
  }
  return out;
}

/** Abre um pedaço: lugares e trechos de rua com coordenadas de verdade. */
export function decodeTile(idx, j, key = '') {
  const u = idx.unid, [ox, oy] = j.o;
  const places = (j.p || []).map(([name, cat, x, y, li, conf, addr], i) => {
    const n = norm(name);
    const c = canonToks(n.split(' '));
    return { id: `${key}.${i}`, name, n, t: c.t, alt: c.alt, f: c.alt ? n + ' ' + c.t.join(' ') : n, cat, lon: ox + x / u, lat: oy + y / u, li, conf: conf || 0, addr: addr || '' };
  });
  const streets = (j.s || []).map(([name, li, cep, flat]) => {
    const pts = [];
    let num = 0, x = 0, y = 0;
    for (let i = 0; i + 2 < flat.length; i += 3) { num += flat[i]; x += flat[i + 1]; y += flat[i + 2]; pts.push([num, ox + x / u, oy + y / u]); }
    const n = norm(name);
    const c = canonToks(n.split(' '));
    return { name, n, t: c.t, alt: c.alt, f: c.alt ? n + ' ' + c.t.join(' ') : n, li, cep, pts };
  });
  return { key, locs: j.l || [], places, streets };
}

function loadTile(idx, L) {
  let p = tiles.get(L.k);
  if (p) { tiles.delete(L.k); tiles.set(L.k, p); return p; }
  p = fetch(`${idx.base}t/${L.k}.bin?v=${encodeURIComponent(idx.v || '')}`)
    .then((r) => { if (!r.ok) throw new Error('pedaço ' + r.status); return r.arrayBuffer(); })
    .then((buf) => decodeTile(idx, JSON.parse(decodeText(buf)), L.k))
    .catch((e) => { tiles.delete(L.k); throw e; });
  tiles.set(L.k, p);
  while (tiles.size > MAX_TILES) tiles.delete(tiles.keys().next().value);
  return p;
}

async function loadAround(idx, c, opts) {
  const got = await Promise.allSettled(pickLeaves(idx, c, opts).map((L) => loadTile(idx, L)));
  return got.filter((g) => g.status === 'fulfilled').map((g) => g.value);
}

/** Começa a baixar os pedaços perto da pessoa assim que ela toca no campo de busca. */
export function warmLocalSearch(near) {
  if (!near) return;
  loadIndex().then((idx) => loadAround(idx, near)).catch(() => {});
}

// ---------- texto digitado ----------

const ehNumero = (t) => /^\d{1,5}$/.test(t);

/**
 * Separa o que foi digitado: nome/rua, número da casa, cidade e CEP.
 * "rua 37, 84" · "av afonso pena 1500" · "arena cachoeira, campo grande" · "79002-000"
 */
export function parseQuery(q) {
  const s = String(q || '').trim();
  const cepM = s.match(/^(?:cep\s*)?(\d{5})[-.\s]?(\d{3})$/i);
  if (cepM) return { cep: cepM[1] + cepM[2], toks: [], extra: [] };
  const parts = s.split(',').map((t) => t.trim()).filter(Boolean);
  let num = null;
  const extra = [];
  for (const p of parts.slice(1)) {
    const m = num == null && norm(p).match(/^(?:n|no|nr|num|numero)?\s*(\d{1,5})(?:\s+(.*))?$/);
    if (m) { num = +m[1]; if (m[2]) extra.push(m[2]); } else extra.push(p);
  }
  let toks = norm(parts[0] || '').split(' ').filter(Boolean);
  // "rua x n 84" / "rua x numero 84"
  const iN = toks.findIndex((t, i) => i > 0 && ['n', 'no', 'nr', 'num', 'numero'].includes(t) && ehNumero(toks[i + 1] || ''));
  if (num == null && iN > 0) { num = +toks[iN + 1]; toks = [...toks.slice(0, iN), ...toks.slice(iN + 2)]; }
  // "av afonso pena 1500": o último número depois do nome pode ser o da casa (também procura "Rua 37" inteiro)
  let numAlt = null;
  const last = toks[toks.length - 1];
  if (num == null && toks.length >= 2 && ehNumero(last) && toks.slice(0, -1).some((t) => /[a-z]/.test(t) && !TIPOS.has(ALIAS[t] || t))) numAlt = +last;
  return { toks, num, numAlt, extra: norm(extra.join(' ')).split(' ').filter(Boolean) };
}

let cityKeys = null;
function cityMap(db) {
  if (cityKeys?.db === db) return cityKeys.map;
  const map = new Map();
  for (const m of db.list) {
    const k = m.key.toLowerCase();
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(m);
  }
  cityKeys = { db, map };
  return map;
}
const UFS = new Set(['ac', 'al', 'ap', 'am', 'ba', 'ce', 'df', 'es', 'go', 'ma', 'mt', 'ms', 'mg', 'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'sp', 'se', 'to']);

/** Cidade escrita no fim da busca ("... campo grande", "... goiania go") e o resto do texto. */
export function detectCity(toks, db, near) {
  if (!db || toks.length < 1) return null;
  const map = cityMap(db);
  let uf = '';
  let t = toks;
  if (t.length >= 2 && UFS.has(t[t.length - 1])) { uf = t[t.length - 1].toUpperCase(); t = t.slice(0, -1); }
  for (let k = Math.min(5, t.length); k >= 1; k--) {
    const cands = (map.get(t.slice(-k).join(' ')) || []).filter((m) => !uf || m.uf === uf);
    if (!cands.length) continue;
    // várias cidades com o mesmo nome (Palmas-TO e Palmas-PR): a mais perto, ou a capital se as duas estão longe;
    // a outra também entra na busca (alt)
    const sorted = near ? cands.slice().sort((a, b) => distKm(a.coord, near) - distKm(b.coord, near)) : cands;
    const cap = cands.find((m) => m.capital);
    const pick = !near ? (cap || cands[0]) : cap && distKm(sorted[0].coord, near) > 150 ? cap : sorted[0];
    const alt = cands.length > 1 ? (cap && cap !== pick ? cap : sorted.find((m) => m !== pick)) : null;
    return { city: pick, rest: t.slice(0, -k), alt };
  }
  return null;
}

// ---------- comparação de nomes ----------

function tokScore(q, w) {
  if (w === q) return 3;
  const a = ALIAS[q];
  if (a && w === a) return 3;
  if (w.startsWith(q)) return q.length >= 3 ? 2 : 1.2;
  if (a && w.startsWith(a)) return 2;
  if (q.length >= 4 && w.length >= 4 && w[0] === q[0] && stem(q) === stem(w)) return 2.8;
  return 0;
}

/**
 * Quanto o nome combina com as palavras digitadas (null = não combina).
 * alt: palavras originais dos números por extenso; fuzzy: aceita erro de digitação (segunda tentativa).
 */
export function matchName(qt, nameToks, alt = null, fuzzy = false) {
  let score = 0, used = 0, need = 0, multa = 0;
  const taken = new Array(nameToks.length).fill(false);
  const pontua = (q, i, ultimo) => {
    // número no meio do texto só vale inteiro: "1º de maio" não é "13 de maio"
    if (!ultimo && ehNum(q)) return nameToks[i] === q ? 3 : 0;
    let s = tokScore(q, nameToks[i]);
    if (s < 3 && alt && alt[i]) s = Math.max(s, tokScore(q, alt[i]));
    if (fuzzy && s === 0) s = fuzzyScore(q, nameToks[i]);
    return s;
  };
  for (let j = 0; j < qt.length; j++) {
    const q = qt[j];
    let best = 0, bi = -1;
    // "mc donalds" = "mcdonalds"
    if (j + 1 < qt.length && q.length <= 4) {
      const junto = q + qt[j + 1];
      for (let i = 0; i < nameToks.length; i++) {
        if (!taken[i] && (nameToks[i] === junto || (j + 2 === qt.length && junto.length >= 5 && nameToks[i].startsWith(junto)))) { bi = i; best = 3; j++; break; }
      }
    }
    if (bi < 0) {
      for (let i = 0; i < nameToks.length; i++) {
        if (taken[i]) continue;
        const s = pontua(q, i, j === qt.length - 1);
        if (s > best) { best = s; bi = i; }
      }
    }
    // "mcdonalds" = "mc donalds"
    if (bi < 0 && fuzzy && q.length >= 5) {
      for (let i = 0; i + 1 < nameToks.length; i++) {
        if (!taken[i] && !taken[i + 1] && nameToks[i] + nameToks[i + 1] === q) { taken[i + 1] = true; bi = i; best = 2.6; break; }
      }
    }
    if (bi < 0) {
      if (STOP.has(q)) continue;
      // "av 25 de março" quando é "Rua 25 de Março": o tipo errado não impede, só pesa
      if (TIPOS.has(ALIAS[q] || q)) { multa += 4; continue; }
      return null;
    }
    taken[bi] = true;
    used++;
    need++;
    score += best;
  }
  // erro de digitação: só se o nome parecer bastante com o que foi digitado
  if (fuzzy && need && (score / need) * 10 < 20) return null;
  if (!need) return null;
  let sobra = 0;
  for (let i = 0; i < nameToks.length; i++) if (!taken[i] && !STOP.has(nameToks[i]) && !TIPOS.has(nameToks[i])) sobra++;
  return { score: (score / need) * 10 - multa, sobra, used };
}

// palavra mais "rara" do que foi digitado: filtro rápido antes de comparar nome por nome
function filtroRapido(qt, fuzzy) {
  if (fuzzy) return () => true;
  const ws = qt.filter((t) => !STOP.has(t)).map((t) => ALIAS[t] && t.length < 3 ? null : t).filter(Boolean);
  if (!ws.length) return () => true;
  const w = stem(ws.reduce((a, b) => (b.length > a.length ? b : a)));
  return (n) => n.includes(w);
}

const fmtKm = (km) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`);
const fmtCep = (c) => { const s = String(c).padStart(8, '0'); return `${s.slice(0, 5)}-${s.slice(5)}`; };

function placeResults(idx, tileList, qt, center, fullQuery, fuzzy = false) {
  const ok = filtroRapido(qt, fuzzy);
  const tipos = fuzzy ? null : tiposPedidos(idx, qt);
  const out = [];
  const qn = qt.join(' ');
  for (const T of tileList) {
    for (const p of T.places) {
      let m = ok(p.f) ? matchName(qt, p.t, p.alt, fuzzy) : null;
      if (tipos) {
        // busca por tipo ("farmácia"): os lugares desse tipo valem igual, vence o mais perto
        // (com ou sem a palavra no nome); quem só tem a palavra no nome ("Mercearia Rodoviária") fica atrás
        if (tipos.cats.has(p.cat) && (m || !tipos.comNome)) m = { score: 32, sobra: 0 };
        else if (m) m = { ...m, score: m.score - 8 };
      }
      if (!m) continue;
      const km = distKm(center, [p.lon, p.lat]);
      let s = m.score - Math.min(8, m.sobra * 1.5) + p.conf * 0.6 - 6 * Math.log2(1 + km);
      // busca por tipo: entre os lugares do tipo, vale a distância (a Drogasil a 100 m antes da "Farmácia X" a 500 m)
      if (!(tipos && tipos.cats.has(p.cat))) {
        if (p.n === qn || p.t.join(' ') === qn) s += 15;
        if (p.t[0] && tokScore(qt[0], p.t[0]) >= 2) s += 4;
      }
      out.push({ s, p, T, km });
    }
  }
  out.sort((a, b) => b.s - a.s);
  const seen = new Set();
  const res = [];
  for (const { s, p, T } of out) {
    const k = p.n + '|' + Math.round(p.lon * 300) + '|' + Math.round(p.lat * 300);
    if (seen.has(k)) continue;
    seen.add(k);
    const [label, icon] = idx.cats[p.cat] || idx.cats[0];
    const loc = T.locs[p.li];
    const sub = [fullQuery.near ? fmtKm(distKm(fullQuery.near, [p.lon, p.lat])) : '', label, p.addr, loc ? loc[0] + (loc[1] ? ' - ' + loc[1] : '') : ''].filter(Boolean);
    res.push({ id: 'lug-' + p.id, title: p.name, subtitle: sub.join(' · '), coord: [p.lon, p.lat], icon, source: 'local', score: s });
    if (res.length >= 8) break;
  }
  return res;
}

/**
 * Acha o número na rua. Junta os pontos conhecidos de todos os trechos (CEPs) da rua e:
 * - número exato conhecido: usa o ponto;
 * - entre dois números conhecidos e perto um do outro: calcula a posição entre eles;
 * - senão: o número conhecido mais próximo.
 * Ruas com o mesmo nome em bairros diferentes viram candidatos separados.
 * q = "qualidade" (0 = exato; quanto maior, mais aproximado).
 */
export function locateNumber(segs, N) {
  const pts = [];
  for (const sg of segs) for (const p of sg.pts) if (p[0] > 0) pts.push({ n: p[0], c: [p[1], p[2]], cep: sg.cep });
  const cands = [];
  const lo = pts.filter((p) => p.n <= N && N - p.n <= 400);
  const hi = pts.filter((p) => p.n > N && p.n - N <= 400);
  for (const a of lo) {
    if (a.n === N) { cands.push({ coord: a.c, q: 0, cep: a.cep }); continue; }
    let best = null;
    for (const b of hi) {
      const gap = b.n - a.n;
      // longe demais para a diferença de números: é outra rua com o mesmo nome (ou ponto errado)
      if (distKm(a.c, b.c) * 1000 > Math.max(250, gap * 3)) continue;
      if (!best || gap < best.gap) best = { b, gap };
    }
    if (best) {
      const f = (N - a.n) / best.gap;
      cands.push({ coord: [a.c[0] + (best.b.c[0] - a.c[0]) * f, a.c[1] + (best.b.c[1] - a.c[1]) * f], q: best.gap / 10, cep: a.cep });
    }
  }
  for (const p of pts) {
    const d = Math.abs(p.n - N);
    if (d <= 2000) cands.push({ coord: p.c, q: d + 5, cep: p.cep, aprox: true });
  }
  return cands.sort((a, b) => a.q - b.q);
}

function streetCenter(segs) {
  const all = segs.flatMap((s) => s.pts).sort((a, b) => a[0] - b[0]);
  const m = all[Math.floor(all.length / 2)];
  return m ? [m[1], m[2]] : null;
}

function streetResults(tileList, qt, num, center, near, fuzzy = false) {
  if (!qt.length) return [];
  const ok = filtroRapido(qt, fuzzy);
  const groups = new Map(); // nome + cidade -> trechos
  for (const T of tileList) {
    for (const st of T.streets) {
      if (!ok(st.f)) continue;
      const m = matchName(qt, st.t, st.alt, fuzzy);
      if (!m) continue;
      const loc = T.locs[st.li] || ['', ''];
      const k = st.t.join(' ') + '|' + loc[0] + '|' + loc[1];
      if (!groups.has(k)) groups.set(k, { name: st.name, loc, m, segs: [] });
      groups.get(k).segs.push(st);
    }
  }
  const res = [];
  for (const g of groups.values()) {
    const cityTxt = g.loc[0] ? g.loc[0] + (g.loc[1] ? ' - ' + g.loc[1] : '') : '';
    const base = g.m.score - Math.min(8, g.m.sobra * 2);
    if (num) {
      // melhor = número mais certo e mais perto de onde se procura
      const cands = locateNumber(g.segs, num).map((c) => ({ ...c, ef: c.q + 8 * Math.log2(1 + distKm(center, c.coord)) })).sort((a, b) => a.ef - b.ef);
      const picked = [];
      for (const c of cands) {
        if (picked.length && c.ef > picked[0].ef + 30) break;
        if (picked.some((p) => distKm(p.coord, c.coord) < 0.6)) continue;
        picked.push(c);
        if (picked.length >= 3) break;
      }
      if (!picked.length) {
        const c = streetCenter(g.segs);
        if (c) picked.push({ coord: c, q: 9999 });
      }
      for (const c of picked) {
        const km = distKm(center, c.coord);
        const achou = c.q <= 300;
        const sub = [near ? fmtKm(distKm(near, c.coord)) : '', achou ? (c.q > 25 ? 'número aproximado' : '') : `não achei o nº ${num} nesta rua`, cityTxt, c.cep ? 'CEP ' + fmtCep(c.cep) : ''].filter(Boolean);
        res.push({
          id: `rua-${g.name}-${cityTxt}-${num}-${c.coord.map((v) => v.toFixed(4)).join(',')}`,
          title: achou ? `${g.name}, ${num}` : g.name, subtitle: sub.join(' · '), coord: c.coord, icon: '🏠', source: 'local',
          score: base + 8 - (achou ? Math.min(6, c.q / 50) : 12) - 5 * Math.log2(1 + km),
        });
      }
    } else {
      const c = streetCenter(g.segs);
      if (!c) continue;
      const km = distKm(center, c);
      const ceps = [...new Set(g.segs.map((s) => s.cep).filter(Boolean))];
      const sub = [near ? fmtKm(distKm(near, c)) : '', cityTxt, ceps.length === 1 ? 'CEP ' + fmtCep(ceps[0]) : ''].filter(Boolean);
      res.push({ id: `rua-${g.name}-${cityTxt}`, title: g.name, subtitle: sub.join(' · '), coord: c, icon: '🛣️', source: 'local', score: base - 5 * Math.log2(1 + km) });
    }
  }
  return res.sort((a, b) => b.score - a.score).slice(0, 6);
}

async function searchCep(idx, cep) {
  const r = await fetch(`${idx.base}c/${cep.slice(0, 3)}.bin?v=${encodeURIComponent(idx.v || '')}`);
  if (!r.ok) return [];
  const j = JSON.parse(decodeText(await r.arrayBuffer()));
  const e = j[cep.slice(3)];
  if (!e) return [];
  const [x, y, rua, cidade, uf] = e;
  const coord = [x / idx.unid, y / idx.unid];
  return [{
    id: 'cep-' + cep, title: rua || `CEP ${fmtCep(cep)}`, subtitle: [rua ? `CEP ${fmtCep(cep)}` : '', cidade ? cidade + (uf ? ' - ' + uf : '') : ''].filter(Boolean).join(' · '),
    coord, icon: '📮', source: 'local', score: 100,
  }];
}

/**
 * Procura na base própria do VIAZ.
 * near: [lon, lat] de onde a pessoa está (ou do centro do mapa); db: municípios (para "..., cidade").
 */
export async function searchLocal(q, { near, db, signal } = {}) {
  const idx = await loadIndex();
  const pq = parseQuery(q);
  if (pq.cep) return searchCep(idx, pq.cep);
  if (!pq.toks.length) return [];
  const qtoks = canonToks(pq.toks).t;
  // onde procurar: perto da pessoa; se depois da vírgula vier uma cidade ("..., campo grande"), nessa cidade;
  // se o texto terminar com o nome de uma cidade e perto da pessoa não houver nada parecido, também nessa cidade
  const cityExtra = pq.extra.length ? detectCity(pq.extra, db, near) : null;
  const cityToks = !cityExtra ? detectCity(pq.toks, db, near) : null;
  const variants = [];
  const longe = (c) => !c || distKm(near, c.coord) > 40;
  if (near && !(cityExtra && longe(cityExtra.city) && longe(cityExtra.alt))) variants.push({ center: near, toks: qtoks, perto: true });
  if (cityExtra) {
    variants.push({ center: cityExtra.city.coord, toks: qtoks, maxKm: 30 });
    if (cityExtra.alt) variants.push({ center: cityExtra.alt.coord, toks: qtoks, maxKm: 30, outra: true });
  }
  if (cityToks && cityToks.rest.length && !(near && distKm(near, cityToks.city.coord) < 25)) {
    const rest = canonToks(cityToks.rest).t;
    variants.push({ center: cityToks.city.coord, toks: rest, maxKm: 12, seFraco: true });
    if (cityToks.alt && !(near && distKm(near, cityToks.alt.coord) < 25)) variants.push({ center: cityToks.alt.coord, toks: rest, maxKm: 12, seFraco: true, outra: true });
  }
  if (!variants.length) return [];

  const all = [];
  for (const v of variants) {
    // cidade só deduzida do fim do texto: só procura lá se perto da pessoa não achou nada bom
    if (v.seFraco && all.some((r) => r.perto && r.score >= 25)) continue;
    const tileList = await loadAround(idx, v.center, v.maxKm ? { maxKm: v.maxKm, maxKb: 1200 } : undefined);
    if (signal?.aborted) return [];
    const show = { near };
    // cidade só deduzida do fim do texto: vale o que fica nela mesma
    const naCidade = (r) => !v.seFraco || distKm(v.center, r.coord) <= 12;
    const procura = (fuzzy) => {
      const r = [];
      // o texto inteiro como nome de lugar (com número de casa digitado, endereço vem antes)
      r.push(...placeResults(idx, tileList, v.toks, v.center, show, fuzzy).filter(naCidade).map((x) => ({ ...x, score: x.score - (pq.num != null ? 20 : 0) })));
      // como rua (com número, se tiver)
      if (pq.num != null) r.push(...streetResults(tileList, v.toks, pq.num, v.center, near, fuzzy).filter(naCidade));
      else {
        r.push(...streetResults(tileList, v.toks, null, v.center, near, fuzzy).filter(naCidade));
        if (pq.numAlt != null) r.push(...streetResults(tileList, v.toks.slice(0, -1), pq.numAlt, v.center, near, fuzzy).filter(naCidade).map((x) => ({ ...x, score: x.score + 2 })));
      }
      return r;
    };
    // nada com as palavras certinhas? tenta de novo aceitando erro de digitação
    let got = procura(false);
    if (!got.length && !v.seFraco) got = procura(true);
    // a outra cidade com o mesmo nome aparece, mas logo depois da principal
    all.push(...(v.perto ? got.map((r) => ({ ...r, perto: true })) : v.outra ? got.map((r) => ({ ...r, score: r.score - 15 })) : got));
  }
  all.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const top = all[0]?.score ?? 0;
  return all.filter((r) => r.score >= top - 40 && (seen.has(r.id) ? false : seen.add(r.id))).slice(0, 8);
}

/** Créditos dos dados (para a tela de Ajustes). */
export async function localSearchInfo() {
  try {
    const idx = await loadIndex();
    return { versao: idx.v, fonte: idx.fonte, pedacos: idx.leaves.length };
  } catch {
    return null;
  }
}

/** Pedaços que a linha da rota atravessa (com folga de `bufKm`), na ordem do caminho. */
export function leavesAlongLine(idx, coords, bufKm = 1.5) {
  const buf = bufKm / KM_GRAU;
  const grid = new Map(); // quadrado de 1 grau -> pedaços que encostam nele
  for (const L of idx.leaves) {
    for (let x = Math.floor(L.x0 - buf * 3); x <= Math.floor(L.x1 + buf * 3); x++) {
      for (let y = Math.floor(L.y0 - buf); y <= Math.floor(L.y1 + buf); y++) {
        const k = `${x},${y}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(L);
      }
    }
  }
  const out = new Map();
  for (const [x, y] of coords) {
    const bx = buf / Math.max(0.2, Math.cos((y * Math.PI) / 180));
    for (const L of grid.get(`${Math.floor(x)},${Math.floor(y)}`) || []) {
      if (!out.has(L.k) && x >= L.x0 - bx && x <= L.x1 + bx && y >= L.y0 - buf && y <= L.y1 + buf) out.set(L.k, L);
    }
  }
  return [...out.values()];
}

/**
 * Lugares de certas categorias (nomes da lista `cats` do índice) nos pedaços por onde a rota passa.
 * Serve de reserva quando o servidor do mapa (OpenStreetMap) não responde: postos, restaurantes, hotéis...
 * Não guarda os pedaços abertos na memória da busca (são muitos numa viagem longa).
 */
export async function placesAlongRoute(coords, { cats, bufKm = 1.5, signal, conc = 6, maxKb = 15000 } = {}) {
  const idx = await loadIndex();
  const want = new Map();
  idx.cats.forEach(([label], i) => { if (cats.includes(label)) want.set(i, label); });
  let kb = 0;
  const leaves = leavesAlongLine(idx, coords, bufKm).filter((L) => (kb += L.kb) <= maxKb);
  const out = [];
  let next = 0, ok = 0;
  const work = async () => {
    while (next < leaves.length) {
      if (signal?.aborted) return;
      const L = leaves[next++];
      try {
        const cached = tiles.get(L.k);
        if (cached) {
          const t = await cached;
          for (const p of t.places) {
            if (want.has(p.cat)) out.push({ id: p.id, name: p.name, cat: want.get(p.cat), coord: [p.lon, p.lat], city: t.locs[p.li]?.[0] || '', uf: t.locs[p.li]?.[1] || '', conf: p.conf, addr: p.addr });
          }
        } else {
          const r = await fetch(`${idx.base}t/${L.k}.bin?v=${encodeURIComponent(idx.v || '')}`, { signal });
          if (!r.ok) continue;
          const j = JSON.parse(decodeText(await r.arrayBuffer()));
          const u = idx.unid, [ox, oy] = j.o, locs = j.l || [];
          (j.p || []).forEach(([name, cat, x, y, li, conf, addr], i) => {
            if (want.has(cat)) out.push({ id: `${L.k}.${i}`, name, cat: want.get(cat), coord: [ox + x / u, oy + y / u], city: locs[li]?.[0] || '', uf: locs[li]?.[1] || '', conf: conf || 0, addr: addr || '' });
          });
        }
        ok++;
      } catch (e) {
        if (signal?.aborted) return;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(conc, leaves.length) }, work));
  if (signal?.aborted) throw Object.assign(new Error('cancelado'), { name: 'AbortError' });
  if (leaves.length && !ok) throw new Error('base de lugares indisponível');
  return out;
}

export function _resetLocalSearch() {
  indexPromise = null;
  indexFailAt = 0;
  tiles.clear();
}
