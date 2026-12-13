import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import {
  parseQuery, matchName, locateNumber, detectCity, buildIndex, pickLeaves, decodeTile, searchLocal, norm, _resetLocalSearch,
  canonToks, fon, editDist,
} from '../src/services/localSearch.js';
import { buildMunicipios } from '../src/services/municipios.js';

// mini base: Campo Grande (MS) num pedaço só
const RAIZ = [-74.1, -34.0, 40.0];
const U = 1e5;
// chave do pedaço que contém o ponto, na profundidade d
function chave(lon, lat, d) {
  let k = '';
  let x0 = RAIZ[0], y0 = RAIZ[1], s = RAIZ[2];
  for (let i = 0; i < d; i++) {
    s /= 2;
    const bx = lon >= x0 + s ? 1 : 0, by = lat >= y0 + s ? 1 : 0;
    x0 += bx * s; y0 += by * s;
    k += String(bx + 2 * by);
  }
  return { k, x0, y0 };
}
const CG = [-54.6201, -20.4428];
const T = chave(CG[0], CG[1], 8);
const rel = (lon, lat) => [Math.round((lon - T.x0) * U), Math.round((lat - T.y0) * U)];
// trecho de rua: [nome, cidade, cep, [[num, lon, lat], ...]] -> formato do pedaço (primeiro absoluto, depois diferenças)
function rua(nome, li, cep, pts) {
  const flat = [];
  let ant = [0, 0, 0];
  for (const [n, lon, lat] of pts) {
    const [x, y] = rel(lon, lat);
    flat.push(n - ant[0], x - ant[1], y - ant[2]);
    ant = [n, x, y];
  }
  return [nome, li, cep, flat];
}
const TILE = {
  o: [T.x0, T.y0],
  l: [['Campo Grande', 'MS']],
  p: [
    ['Arena Cachoeira', 1, ...rel(-54.58424, -20.46349), 0, 8, 'R. Raul Píres Barbosa, 821'],
    ['Arena Beach Cachoeirinha', 1, ...rel(-54.70, -20.50), 0, 9, ''],
    ['Rua 10', 2, ...rel(-54.6100, -20.4500), 0, 6, ''],
    ['Padaria Pão Quente', 3, ...rel(-54.6190, -20.4430), 0, 7, 'Rua 14 de Julho, 100'],
    ["McDonald's", 4, ...rel(-54.6150, -20.4600), 0, 9, 'Av. Afonso Pena, 2000'],
    ['Drogasil', 5, ...rel(-54.6205, -20.4430), 0, 9, ''],
    ['Farmácia Central', 5, ...rel(-54.6300, -20.4500), 0, 8, ''],
    ['Mercearia Rodoviária', 3, ...rel(-54.6240, -20.4637), 0, 7, ''],
    ['Rodoviária de Campo Grande', 6, ...rel(-54.6014, -20.5136), 0, 8, ''],
  ],
  s: [
    rua('Avenida Afonso Pena', 0, 79005000, [[1413, -54.6228, -20.4648], [1447, -54.6225, -20.4648], [1465, -54.6223, -20.4647]]),
    rua('Avenida Afonso Pena', 0, 79002071, [[1536, -54.6216, -20.4650], [1560, -54.6214, -20.4649], [1600, -54.6210, -20.4649]]),
    // ponto errado (208 no meio dos 2000) não pode puxar o 1500 para longe
    rua('Avenida Afonso Pena', 0, 79002073, [[208, -54.6161, -20.4637], [2043, -54.6169, -20.4639], [2081, -54.6163, -20.4636]]),
    // duas "Rua 10" em bairros diferentes
    rua('Rua 10', 0, 79100010, [[200, -54.6000, -20.4300], [260, -54.5995, -20.4300]]),
    rua('Rua 10', 0, 79200020, [[210, -54.6600, -20.4900], [290, -54.6592, -20.4900]]),
    rua('Rua Sem Número', 0, 79300000, [[0, -54.6400, -20.4400], [0, -54.6410, -20.4405]]),
    // o IBGE escreve os números por extenso
    rua('Rua Quatorze de Julho', 0, 79010470, [[100, -54.6190, -20.4500], [200, -54.6190, -20.4490]]),
  ],
};
const INDEX = {
  v: 'teste-1', raiz: RAIZ, unid: U,
  cats: [['Lugar', '📍'], ['Estádio e arena', '🏟️'], ['Estacionamento', '🅿️'], ['Padaria', '🥖'], ['Fast food', '🍟'], ['Farmácia', '💊'], ['Transporte público', '🚌']],
  t: { [T.k]: [9, 7, 3] },
};
const CEPS = { '79002': { '073': [Math.round(-54.6160 * U), Math.round(-20.4637 * U), 'Avenida Afonso Pena', 'Campo Grande', 'MS'] } };

const db = buildMunicipios({ dados: [[5002704, 'Campo Grande', 'MS', -20.4428, -54.6201, 1], [2902203, 'Cachoeira', 'BA', -12.6183, -38.9559, 0], [3550308, 'São Paulo', 'SP', -23.5505, -46.6333, 1]] });

function resp(obj, gz = true) {
  const u8 = gz ? gzipSync(strToU8(JSON.stringify(obj))) : strToU8(JSON.stringify(obj));
  return { ok: true, status: 200, json: async () => obj, arrayBuffer: async () => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length) };
}

describe('busca própria: texto digitado', () => {
  it('separa rua, número, cidade e CEP', () => {
    expect(parseQuery('rua 37, 84')).toMatchObject({ toks: ['rua', '37'], num: 84 });
    expect(parseQuery('Av. Afonso Pena, nº 1500, Campo Grande')).toMatchObject({ toks: ['av', 'afonso', 'pena'], num: 1500, extra: ['campo', 'grande'] });
    expect(parseQuery('afonso pena 1500')).toMatchObject({ toks: ['afonso', 'pena', '1500'], num: null, numAlt: 1500 });
    expect(parseQuery('rua 37').numAlt).toBeNull(); // "Rua 37" é o nome da rua
    expect(parseQuery('rua das flores numero 12')).toMatchObject({ toks: ['rua', 'das', 'flores'], num: 12 });
    expect(parseQuery('79002-073')).toMatchObject({ cep: '79002073' });
    expect(parseQuery('cep 79002073')).toMatchObject({ cep: '79002073' });
  });

  it('compara nomes com abreviações e começo de palavra', () => {
    expect(matchName(['av', 'afonso', 'pena'], norm('Avenida Afonso Pena').split(' '))).not.toBeNull();
    expect(matchName(['arena', 'cach'], norm('Arena Cachoeira').split(' ')).score).toBeGreaterThan(20);
    expect(matchName(['arena', 'cachoeira'], norm('Arena Fitness').split(' '))).toBeNull();
    expect(matchName(['dr', 'camillo'], norm('Rua Doutor Camillo Mendes').split(' '))).not.toBeNull();
    expect(matchName(['rua', 'de', 'flores'], norm('Rua Flores').split(' '))).not.toBeNull(); // "de" não precisa aparecer
  });

  it('números por extenso viram algarismos dos dois lados', () => {
    const c = (t) => canonToks(norm(t).split(' ')).t.join(' ');
    expect(c('Rua Quatorze de Julho')).toBe('rua 14 de julho');
    expect(c('Rua Vinte e Cinco de Março')).toBe('rua 25 de marco');
    expect(c('Rua XV de Novembro')).toBe('rua 15 de novembro');
    expect(c('Avenida Primeiro de Maio')).toBe('avenida 1 de maio');
    expect(c('1º de Maio')).toBe('1 de maio');
    expect(c('1o de maio')).toBe('1 de maio');
    expect(c('Rua Um')).toBe('rua 1');
    expect(c('Um Lugar Bom')).toBe('um lugar bom');
    expect(c('Dom Pedro II')).toBe('dom pedro ii');
    expect(canonToks(['rua', 'quatorze']).alt).toEqual([null, 'quatorze']); // quem ainda digita "quator..." também acha
    expect(matchName(['rua', 'quator'], ['rua', '14'], [null, 'quatorze'])).not.toBeNull();
  });

  it('aceita erro de digitação só na segunda tentativa, e com cuidado', () => {
    expect(fon('cachoeira')).toBe(fon('caxoeira'));
    expect(fon('shopping')).toBe(fon('shoping'));
    expect(editDist('aren', 'arne', 1)).toBe(1); // letras invertidas
    expect(editDist('caxoer', 'caxoeir', 1)).toBe(1);
    const nome = norm('Arena Cachoeira').split(' ');
    expect(matchName(['arena', 'cachoera'], nome)).toBeNull();
    expect(matchName(['arena', 'cachoera'], nome, null, true)).not.toBeNull();
    expect(matchName(['areana', 'caxoeira'], nome, null, true)).not.toBeNull();
    expect(matchName(['arena', 'fitness'], nome, null, true)).toBeNull();
    expect(matchName(['rodoviaria'], norm('Terminal Rodoviário').split(' '))).not.toBeNull(); // feminino/masculino
  });

  it('apóstrofo, palavras grudadas, tipo de rua errado e número no meio', () => {
    expect(norm("McDonald's")).toBe('mcdonalds');
    expect(matchName(['mc', 'donalds'], ['mcdonalds'])).not.toBeNull();
    expect(matchName(['mcdonalds'], ['mc', 'donalds'], null, true)).not.toBeNull();
    const rua25 = canonToks(norm('Rua Vinte e Cinco de Março').split(' ')).t;
    const av = matchName(['av', '25', 'de', 'marco'], rua25);
    expect(av).not.toBeNull();
    expect(av.score).toBeLessThan(matchName(['rua', '25', 'de', 'marco'], rua25).score);
    expect(matchName(['rua', '1', 'de', 'maio'], ['rua', '13', 'de', 'maio'])).toBeNull();
    expect(matchName(['rua', '1'], ['rua', '13'])).not.toBeNull(); // ainda digitando
  });

  it('acha a cidade no fim do texto, a mais perto de quem procura', () => {
    expect(detectCity(['arena', 'cachoeira', 'campo', 'grande'], db, CG)).toMatchObject({ city: { nome: 'Campo Grande' }, rest: ['arena', 'cachoeira'] });
    expect(detectCity(['padaria', 'sao', 'paulo', 'sp'], db, CG).city.uf).toBe('SP');
    expect(detectCity(['padaria'], db, CG)).toBeNull();
  });
});

describe('busca própria: número da casa', () => {
  const idx = buildIndex(INDEX);
  const tile = decodeTile(idx, TILE, T.k);
  const segs = (n) => tile.streets.filter((s) => s.n === norm(n));

  it('lê o pedaço com as coordenadas certas', () => {
    const p = tile.places.find((x) => x.name === 'Arena Cachoeira');
    expect(p.lon).toBeCloseTo(-54.58424, 4);
    expect(p.lat).toBeCloseTo(-20.46349, 4);
    expect(segs('Avenida Afonso Pena')[0].pts[2][0]).toBe(1465);
  });

  it('calcula a posição entre dois números conhecidos, mesmo em CEPs diferentes', () => {
    const [best] = locateNumber(segs('Avenida Afonso Pena'), 1500);
    expect(best.q).toBeLessThan(10);
    expect(best.coord[0]).toBeGreaterThan(-54.6224);
    expect(best.coord[0]).toBeLessThan(-54.6215);
  });

  it('número exato conhecido e ruas iguais em bairros diferentes', () => {
    const c = locateNumber(segs('Rua 10'), 260);
    expect(c[0].q).toBe(0);
    expect(c[0].coord[0]).toBeCloseTo(-54.5995, 4);
    expect(c[0].coord[1]).toBeCloseTo(-20.43, 4);
    const c2 = locateNumber(segs('Rua 10'), 250);
    const exatos = c2.filter((x) => x.q < 10);
    expect(exatos.length).toBe(2); // um em cada bairro
  });

  it('escolhe os pedaços mais perto até o limite', () => {
    const big = buildIndex({ ...INDEX, t: { [T.k]: [1, 1, 500], [chave(-46.63, -23.55, 8).k]: [1, 1, 500] } });
    const got = pickLeaves(big, CG, { maxKb: 600 });
    expect(got.map((L) => L.k)).toEqual([T.k]);
  });
});

describe('busca própria: resultados', () => {
  let calls;
  beforeEach(() => {
    _resetLocalSearch();
    calls = [];
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      calls.push(String(url));
      const path = String(url).replace(/^.*\/lugares\//, '').replace(/\?.*$/, '');
      if (path === 'index.json') return resp(INDEX, false);
      if (path === `t/${T.k}.bin`) return resp(TILE);
      const m = path.match(/^c\/(\d{3})\.bin$/);
      if (m) return resp(Object.fromEntries(Object.entries(CEPS).filter(([k]) => k.startsWith(m[1])).flatMap(([k, v]) => Object.entries(v).map(([k2, v2]) => [k.slice(3) + k2, v2]))));
      return { ok: false, status: 404 };
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('acha um lugar pequeno pelo nome, perto de quem procura', async () => {
    const r = await searchLocal('arena cachoeira', { near: CG, db });
    expect(r[0]).toMatchObject({ title: 'Arena Cachoeira', icon: '🏟️', source: 'local' });
    expect(r[0].subtitle).toContain('Estádio e arena');
    expect(r[0].subtitle).toContain('Campo Grande - MS');
    expect(r.some((x) => x.title === 'Arena Beach Cachoeirinha')).toBe(false); // "cachoeirinha" não começa com "cachoeira"
    expect(calls.some((u) => u.includes('?v=teste-1'))).toBe(true);
    const parcial = await searchLocal('arena cach', { near: CG, db });
    expect(parcial.map((x) => x.title)).toEqual(['Arena Cachoeira', 'Arena Beach Cachoeirinha']);
  });

  it('acha o lugar numa cidade digitada, mesmo longe de quem procura', async () => {
    const sp = [-46.6333, -23.5505];
    const r = await searchLocal('arena cachoeira, campo grande', { near: sp, db });
    expect(r[0].title).toBe('Arena Cachoeira');
  });

  it('endereço com número vem antes de lugar com o mesmo nome', async () => {
    const r = await searchLocal('rua 10, 250', { near: CG, db });
    expect(r[0].title).toBe('Rua 10, 250');
    expect(r[0].icon).toBe('🏠');
    expect(r.filter((x) => x.title === 'Rua 10, 250').length).toBe(2);
    const sem = await searchLocal('av afonso pena 1500', { near: CG, db });
    expect(sem[0].title).toBe('Avenida Afonso Pena, 1500');
  });

  it('rua sem número e CEP', async () => {
    const r = await searchLocal('rua sem numero', { near: CG, db });
    expect(r[0]).toMatchObject({ title: 'Rua Sem Número', icon: '🛣️' });
    const c = await searchLocal('79002-073', { near: CG, db });
    expect(c[0]).toMatchObject({ title: 'Avenida Afonso Pena', icon: '📮' });
    expect(c[0].subtitle).toContain('CEP 79002-073');
  });

  it('rua com número por extenso e erros de digitação', async () => {
    const r = await searchLocal('rua 14 de julho, 150', { near: CG, db });
    expect(r[0].title).toBe('Rua Quatorze de Julho, 150');
    expect((await searchLocal('r 14 de julho 200', { near: CG, db }))[0].title).toBe('Rua Quatorze de Julho, 200');
    expect((await searchLocal('arena cachoera', { near: CG, db }))[0].title).toBe('Arena Cachoeira');
    expect((await searchLocal('arena caxoeira', { near: CG, db }))[0].title).toBe('Arena Cachoeira');
    expect((await searchLocal('mc donalds', { near: CG, db }))[0].title).toBe("McDonald's");
    expect((await searchLocal('mcdonalds', { near: CG, db }))[0].title).toBe("McDonald's");
  });

  it('busca por tipo de lugar: o mais perto primeiro, com ou sem a palavra no nome', async () => {
    const r = await searchLocal('farmacia aberta perto', { near: CG, db });
    expect(r.slice(0, 2).map((x) => x.title)).toEqual(['Drogasil', 'Farmácia Central']);
    // rodoviária: a de verdade antes da mercearia com o mesmo nome, mesmo mais longe
    const rod = await searchLocal('rodoviaria', { near: CG, db });
    expect(rod[0].title).toBe('Rodoviária de Campo Grande');
    expect(rod.some((x) => x.title === 'Mercearia Rodoviária')).toBe(true);
  });

  it('sem a base (ex.: rodando no computador) não quebra a busca', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));
    _resetLocalSearch();
    await expect(searchLocal('padaria', { near: CG, db })).rejects.toThrow();
  });
});
