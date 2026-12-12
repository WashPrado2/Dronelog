// Busca própria do VIAZ: lugares (lojas, quadras, igrejas, restaurantes...) e endereços com número do Brasil.
// Os dados ficam divididos em pedaços (quadrados do mapa) e o app baixa só os pedaços perto da busca.
// Os pedaços são gerados todo mês por scripts/lugares/montar_lugares.py, com dados abertos da
// Overture Maps (lugares) e do IBGE/CNEFE (endereços), e publicados junto com o site em /lugares/.

import { gunzipSync, strFromU8 } from 'fflate';
import { getConfig } from '../config.js';
import { isNative } from '../lib/native.js';

export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// palavras que não precisam aparecer no nome
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'a', 'o', 'as', 'os']);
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
    return { id: `${key}.${i}`, name, n, t: n.split(' '), cat, lon: ox + x / u, lat: oy + y / u, li, conf: conf || 0, addr: addr || '' };
  });
  const streets = (j.s || []).map(([name, li, cep, flat]) => {
    const pts = [];
    let num = 0, x = 0, y = 0;
    for (let i = 0; i + 2 < flat.length; i += 3) { num += flat[i]; x += flat[i + 1]; y += flat[i + 2]; pts.push([num, ox + x / u, oy + y / u]); }
    const n = norm(name);
    return { name, n, t: n.split(' '), li, cep, pts };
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
    const pick = near ? cands.slice().sort((a, b) => distKm(a.coord, near) - distKm(b.coord, near))[0] : (cands.find((m) => m.capital) || cands[0]);
    return { city: pick, rest: t.slice(0, -k) };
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
  return 0;
}

/** Quanto o nome combina com as palavras digitadas (null = não combina). */
export function matchName(qt, nameToks) {
  let score = 0, used = 0, need = 0;
  const taken = new Array(nameToks.length).fill(false);
  for (const q of qt) {
    let best = 0, bi = -1;
    for (let i = 0; i < nameToks.length; i++) {
      if (taken[i]) continue;
      const s = tokScore(q, nameToks[i]);
      if (s > best) { best = s; bi = i; }
    }
    if (bi < 0) { if (STOP.has(q)) continue; return null; }
    taken[bi] = true;
    used++;
    need++;
    score += best;
  }
  if (!need) return null;
  let sobra = 0;
  for (let i = 0; i < nameToks.length; i++) if (!taken[i] && !STOP.has(nameToks[i]) && !TIPOS.has(nameToks[i])) sobra++;
  return { score: (score / need) * 10, sobra, used };
}

// palavra mais "rara" do que foi digitado: filtro rápido antes de comparar nome por nome
function filtroRapido(qt) {
  const ws = qt.filter((t) => !STOP.has(t)).map((t) => ALIAS[t] && t.length < 3 ? null : t).filter(Boolean);
  if (!ws.length) return () => true;
  const w = ws.reduce((a, b) => (b.length > a.length ? b : a));
  return (n) => n.includes(w);
}

const fmtKm = (km) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`);
const fmtCep = (c) => { const s = String(c).padStart(8, '0'); return `${s.slice(0, 5)}-${s.slice(5)}`; };

function placeResults(idx, tileList, qt, center, fullQuery) {
  const ok = filtroRapido(qt);
  const out = [];
  const qn = qt.join(' ');
  for (const T of tileList) {
    for (const p of T.places) {
      if (!ok(p.n)) continue;
      const m = matchName(qt, p.t);
      if (!m) continue;
      const km = distKm(center, [p.lon, p.lat]);
      let s = m.score - Math.min(8, m.sobra * 1.5) + p.conf * 0.6 - 6 * Math.log2(1 + km);
      if (p.n === qn) s += 15;
      if (p.t[0] && tokScore(qt[0], p.t[0]) >= 2) s += 4;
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

function streetResults(tileList, qt, num, center, near) {
  if (!qt.length) return [];
  const ok = filtroRapido(qt);
  const groups = new Map(); // nome + cidade -> trechos
  for (const T of tileList) {
    for (const st of T.streets) {
      if (!ok(st.n)) continue;
      const m = matchName(qt, st.t);
      if (!m) continue;
      const loc = T.locs[st.li] || ['', ''];
      const k = st.n + '|' + loc[0] + '|' + loc[1];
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
  // onde procurar: perto da pessoa; se depois da vírgula vier uma cidade ("..., campo grande"), nessa cidade;
  // se o texto terminar com o nome de uma cidade e perto da pessoa não houver nada parecido, também nessa cidade
  const cityExtra = pq.extra.length ? detectCity(pq.extra, db, near) : null;
  const cityToks = !cityExtra ? detectCity(pq.toks, db, near) : null;
  const variants = [];
  if (near && !(cityExtra && distKm(near, cityExtra.city.coord) > 40)) variants.push({ center: near, toks: pq.toks });
  if (cityExtra) variants.push({ center: cityExtra.city.coord, toks: pq.toks, maxKm: 30 });
  if (cityToks && cityToks.rest.length && !(near && distKm(near, cityToks.city.coord) < 25)) {
    variants.push({ center: cityToks.city.coord, toks: cityToks.rest, maxKm: 12, seFraco: true });
  }
  if (!variants.length) return [];

  const all = [];
  for (const v of variants) {
    if (v.seFraco && all.some((r) => r.score >= 25)) continue;
    const tileList = await loadAround(idx, v.center, v.maxKm ? { maxKm: v.maxKm, maxKb: 1200 } : undefined);
    if (signal?.aborted) return [];
    const show = { near };
    // cidade só deduzida do fim do texto: vale o que fica nela mesma
    const naCidade = (r) => !v.seFraco || distKm(v.center, r.coord) <= 12;
    // o texto inteiro como nome de lugar (com número de casa digitado, endereço vem antes)
    all.push(...placeResults(idx, tileList, v.toks, v.center, show).filter(naCidade).map((r) => ({ ...r, score: r.score - (pq.num != null ? 20 : 0) })));
    // como rua (com número, se tiver)
    if (pq.num != null) all.push(...streetResults(tileList, v.toks, pq.num, v.center, near).filter(naCidade));
    else {
      all.push(...streetResults(tileList, v.toks, null, v.center, near).filter(naCidade));
      if (pq.numAlt != null) all.push(...streetResults(tileList, v.toks.slice(0, -1), pq.numAlt, v.center, near).filter(naCidade).map((r) => ({ ...r, score: r.score + 2 })));
    }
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

export function _resetLocalSearch() {
  indexPromise = null;
  indexFailAt = 0;
  tiles.clear();
}
