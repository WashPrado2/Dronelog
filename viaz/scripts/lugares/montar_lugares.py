#!/usr/bin/env python3
"""
Monta o índice de lugares e endereços do Brasil usado pela busca do VIAZ.

Fontes (dados abertos, baixados direto do repositório público da Overture Maps Foundation):
  - lugares (lojas, quadras, igrejas, restaurantes...): Overture Maps "places"
    (Meta, Microsoft, Foursquare e outros; licenças CDLA-Permissive-2.0 e Apache-2.0)
  - endereços com número: Overture Maps "addresses", que no Brasil vem do
    Cadastro Nacional de Endereços para Fins Estatísticos (CNEFE) do IBGE.

Saída (pasta --out):
  index.json        lista dos pedaços, categorias e créditos
  t/<chave>.bin     um pedaço do mapa (JSON comprimido com gzip), com os lugares e as ruas dele

Cada pedaço é uma célula de uma árvore de quadrados (quadtree) que cobre o Brasil:
onde há muita coisa (centro de São Paulo) os quadrados são pequenos, no interior são grandes.
O app baixa só os pedaços perto de onde a pessoa está procurando.

Uso:  python3 montar_lugares.py --out saida [--release 2026-11-18.0] [--cache pasta]
Precisa de: pip install pyarrow duckdb
"""

import argparse
import collections
import gzip
import json
import os
import re
import sys
import time
import unicodedata

import duckdb
import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as pafs
import pyarrow.parquet as pq

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from categorias import CATEGORIAS  # noqa: E402

BUCKET = 'overturemaps-us-west-2'
# quadrado que cobre o Brasil (graus): oeste, sul e lado
RAIZ_X, RAIZ_Y, RAIZ_LADO = -74.1, -34.0, 40.0
PROF_MAX = 16          # quadrado mais fino: 40° / 2^16 ≈ 70 m
PESO_MAX = 5000        # "tamanho" máximo de um pedaço (1 lugar = 1; 1 ponto de rua ≈ 0,35)
CONF_MIN = 0.3         # confiança mínima da Overture para um lugar entrar
UNID = 1e5             # coordenadas guardadas em unidades de 0,00001° (~1 m)

t0 = time.time()


def log(*a):
    print(f'[{time.time() - t0:6.0f}s]', *a, flush=True)


def ultima_release(s3):
    infos = s3.get_file_info(pafs.FileSelector(f'{BUCKET}/release/'))
    rels = sorted(i.base_name for i in infos if i.type == pafs.FileType.Directory and re.match(r'^\d{4}-\d{2}-\d{2}\.\d+$', i.base_name))
    for rel in reversed(rels):
        ok = all(s3.get_file_info(f'{BUCKET}/release/{rel}/theme={t}').type == pafs.FileType.Directory
                 for t in ('places/type=place', 'addresses/type=address'))
        if ok:
            return rel
    raise SystemExit('nenhuma release da Overture encontrada')


def baixar(s3, rel, tema, destino):
    """Baixa só o que fica no Brasil (filtro pela caixa do país, as estatísticas do parquet pulam o resto)."""
    if os.path.exists(destino):
        log('já baixado:', destino)
        return
    x0, y0, x1, y1 = -74.1, -33.8, -34.7, 5.4
    d = ds.dataset(f'{BUCKET}/release/{rel}/theme={tema}/', filesystem=s3, format='parquet')
    flt = ((pc.field('bbox', 'xmin') >= x0) & (pc.field('bbox', 'xmin') <= x1)
           & (pc.field('bbox', 'ymin') >= y0) & (pc.field('bbox', 'ymin') <= y1))
    if tema.startswith('places'):
        cols = {'name': pc.field('names', 'primary'), 'cat': pc.field('basic_category'), 'conf': pc.field('confidence'),
                'addr': pc.field('addresses'), 'x': pc.field('bbox', 'xmin'), 'y': pc.field('bbox', 'ymin'),
                'st': pc.field('operating_status')}
    else:
        flt = flt & (pc.field('country') == 'BR')
        cols = {'street': pc.field('street'), 'number': pc.field('number'), 'postcode': pc.field('postcode'),
                'lv': pc.field('address_levels'), 'x': pc.field('bbox', 'xmin'), 'y': pc.field('bbox', 'ymin')}
    tmp = destino + '.parcial'
    w, n = None, 0
    for b in d.to_batches(filter=flt, columns=cols, batch_size=500_000, fragment_readahead=8):
        if not b.num_rows:
            continue
        t = pa.Table.from_batches([b])
        if w is None:
            w = pq.ParquetWriter(tmp, t.schema, compression='zstd')
        w.write_table(t)
        n += b.num_rows
    w.close()
    os.replace(tmp, destino)
    log(f'{tema}: {n:,} registros')


# ---------- texto ----------

def sem_acento(s):
    return unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()


def chave(s):
    return re.sub(r'[^a-z0-9]+', ' ', sem_acento(s or '').lower()).strip()


PALAVRA = re.compile(r"[A-Za-zÀ-ÿ]+")


def montar_acentos(textos):
    """Aprende como cada palavra é escrita com acento (o CNEFE vem em MAIÚSCULAS sem acento)."""
    com = collections.defaultdict(collections.Counter)
    sem = collections.Counter()
    for t in textos:
        if not t:
            continue
        for w in PALAVRA.findall(t):
            if len(w) < 3:
                continue
            k = sem_acento(w).lower()
            if k == w.lower():
                sem[k] += 1
            else:
                com[k][w.lower()] += 1
    out = {}
    for k, c in com.items():
        forma, n = c.most_common(1)[0]
        if n >= 3 and n >= sem.get(k, 0):
            out[k] = forma
    return out


MINUSCULAS = {'da', 'de', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'a', 'o', 'as', 'os', 'com', 'para', 'por', 'sem', 'à', 'ao', 'aos'}
ROMANOS = re.compile(r'^(?=[IVXLC])(C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$')


def nome_rua(rua, acentos):
    """'RUA SAO JOAO DA BOA VISTA' -> 'Rua São João da Boa Vista'."""
    ws = rua.split()
    out = []
    for i, w in enumerate(ws):
        lw = w.lower()
        if any(ch.isdigit() for ch in w):
            out.append(w.upper())
        elif ROMANOS.match(w) and len(w) <= 5 and w not in ('DI', 'CIV', 'MIX', 'LI', 'DC', 'VC'):
            out.append(w)
        elif len(w) == 1 and (i == len(ws) - 1 or w not in 'AEO'):
            out.append(w)
        elif i > 0 and lw in MINUSCULAS:
            out.append(lw)
        else:
            f = acentos.get(lw, lw)
            out.append(f[:1].upper() + f[1:])
    return ' '.join(out)


# ---------- quadtree ----------

def codigos(x, y):
    """Código de Morton (intercalando os bits de x e y) de cada ponto, na profundidade máxima."""
    n = 1 << PROF_MAX
    ix = np.clip(((x - RAIZ_X) / RAIZ_LADO * n).astype(np.int64), 0, n - 1)
    iy = np.clip(((y - RAIZ_Y) / RAIZ_LADO * n).astype(np.int64), 0, n - 1)
    c = np.zeros(len(x), dtype=np.int64)
    for b in range(PROF_MAX):
        c |= ((ix >> b) & 1) << (2 * b)
        c |= ((iy >> b) & 1) << (2 * b + 1)
    return c


def folhas(cod, peso):
    ordem = np.argsort(cod, kind='stable')
    sc = cod[ordem]
    acum = np.concatenate([[0.0], np.cumsum(peso[ordem])])
    out = []

    def soma(lo, hi):
        return acum[np.searchsorted(sc, hi)] - acum[np.searchsorted(sc, lo)]

    def rec(p, d):
        sh = 2 * (PROF_MAX - d)
        w = soma(p << sh, (p + 1) << sh)
        if w <= 0:
            return
        if w <= PESO_MAX or d == PROF_MAX:
            out.append((p, d, w))
            return
        for q in range(4):
            rec(p * 4 + q, d + 1)

    rec(0, 0)
    out.sort(key=lambda f: f[0] << (2 * (PROF_MAX - f[1])))
    return out


def nome_folha(p, d):
    return ''.join(str((p >> (2 * (d - 1 - i))) & 3) for i in range(d)) or 'r'


def origem_folha(p, d):
    ix = iy = 0
    for i in range(d):
        q = (p >> (2 * (d - 1 - i))) & 3
        ix = ix * 2 + (q & 1)
        iy = iy * 2 + (q >> 1)
    lado = RAIZ_LADO / (1 << d)
    return RAIZ_X + ix * lado, RAIZ_Y + iy * lado


# ---------- principal ----------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--release')
    ap.add_argument('--cache', default='.cache-lugares')
    ap.add_argument('--municipios', default=os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'municipios.json'))
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2')
    rel = a.release or ultima_release(s3)
    log('release da Overture:', rel)
    f_lug = os.path.join(a.cache, f'lugares-{rel}.parquet')
    f_end = os.path.join(a.cache, f'enderecos-{rel}.parquet')
    baixar(s3, rel, 'places/type=place', f_lug)
    baixar(s3, rel, 'addresses/type=address', f_end)

    con = duckdb.connect(os.path.join(a.cache, 'trabalho.duckdb'))
    con.execute("SET enable_progress_bar=false; SET preserve_insertion_order=false")
    con.execute(f"SET memory_limit='{os.environ.get('LUGARES_MEMORIA', '10GB')}'")

    # municípios do IBGE: nome oficial (com acento) para cada cidade
    mun = json.load(open(a.municipios, encoding='utf-8'))['dados']
    nome_mun = {}
    for _ibge, nome, uf, *_ in mun:
        nome_mun[(chave(nome), uf)] = nome
    ufs = {uf for _i, _n, uf, *_ in mun}

    # ----- lugares -----
    con.execute(f"""
      CREATE OR REPLACE TABLE p AS
      SELECT * EXCLUDE rn FROM (
        SELECT trim(name) AS name, coalesce(cat, '') AS cat, conf, x, y,
               trim(addr[1].freeform) AS ender, trim(addr[1].locality) AS loc,
               upper(replace(coalesce(addr[1].region, ''), 'BR-', '')) AS uf,
               row_number() OVER (PARTITION BY lower(strip_accents(trim(name))), round(x * 1000), round(y * 1000) ORDER BY conf DESC) AS rn
        FROM read_parquet('{f_lug}') src
        -- muitos lugares no mesmo ponto "redondo" (ex.: -47.9, -15.8) = endereço desconhecido, posto no centro da cidade
        LEFT JOIN (SELECT x AS cx, y AS cy, count(*) AS nmesmo FROM read_parquet('{f_lug}') GROUP BY x, y HAVING count(*) >= 8) m
          ON src.x = m.cx AND src.y = m.cy
        WHERE addr[1].country = 'BR' AND conf >= {CONF_MIN} AND name IS NOT NULL AND length(trim(name)) >= 2
          AND coalesce(st, '') <> 'permanently_closed'
          AND NOT (m.nmesmo IS NOT NULL AND abs(x * 1e4 - round(x * 1e4)) < 0.05 AND abs(y * 1e4 - round(y * 1e4)) < 0.05)
      ) WHERE rn = 1""")
    def tabela_arrow(sql):
        rel_ = con.sql(sql)
        for nome in ('to_arrow_table', 'fetch_arrow_table', 'arrow'):
            if hasattr(rel_, nome):
                return getattr(rel_, nome)()
        raise RuntimeError('versão do duckdb sem saída para Arrow')

    # colunas de texto repetido (cidade, rua) viram números + tabela de nomes: cabe na memória do GitHub
    def dic(col):
        d = col.combine_chunks().dictionary_encode()
        return d.indices.to_numpy(zero_copy_only=False), d.dictionary.to_pylist()

    tp = tabela_arrow("SELECT name, coalesce(cat, '') AS cat, conf, x, y, coalesce(ender, '') AS ender, "
                      "coalesce(loc, '') || '|' || uf AS lu FROM p")
    n_lug = tp.num_rows
    log(f'lugares: {n_lug:,}')
    p_nome, p_ender = tp['name'].combine_chunks(), tp['ender'].combine_chunks()
    p_cat_i, p_cat_v = dic(tp['cat'])
    p_lu_i, p_lu_v = dic(tp['lu'])
    p_conf = tp['conf'].to_numpy()
    px, py = tp['x'].to_numpy().astype(np.float64), tp['y'].to_numpy().astype(np.float64)
    del tp

    def textos():
        for arr in (p_nome, p_ender):
            for k0 in range(0, len(arr), 500_000):
                yield from arr.slice(k0, 500_000).to_pylist()
        for _i, n, *_ in mun:
            yield n

    acentos = montar_acentos(textos())
    log(f'palavras com acento aprendidas: {len(acentos):,}')

    # ----- endereços: um ponto a cada 40 números de cada trecho de rua (cidade + rua + CEP) -----
    con.execute(f"""
      CREATE OR REPLACE TABLE e AS
      SELECT lv[1].value AS uf, lv[2].value AS cidade, upper(trim(street)) AS rua,
             TRY_CAST(regexp_extract(number, '^\\s*(\\d{{1,5}})', 1) AS INTEGER) AS num,
             TRY_CAST(regexp_replace(coalesce(postcode, ''), '[^0-9]', '', 'g') AS INTEGER) AS cep, x, y
      FROM read_parquet('{f_end}')
      WHERE street IS NOT NULL AND length(trim(street)) > 3
        AND upper(street) NOT LIKE '%SEM DENOMINA%' AND upper(street) NOT LIKE '%SEM NOME%' AND upper(street) NOT LIKE '%NAO IDENTIFICAD%'""")
    con.execute("""
      CREATE OR REPLACE TABLE en AS
      SELECT uf, cidade, rua, cep, num, avg(x) AS x, avg(y) AS y FROM e WHERE num > 0 GROUP BY ALL""")
    con.execute("""
      CREATE OR REPLACE TABLE pts AS
      SELECT uf, cidade, rua, cep, num, x, y FROM (
        SELECT *, row_number() OVER (PARTITION BY uf, cidade, rua, cep, num // 40 ORDER BY num) AS rn,
               max(num) OVER (PARTITION BY uf, cidade, rua, cep) AS mx
        FROM en) WHERE rn = 1 OR num = mx
      UNION ALL
      -- ruas sem nenhum número: um ponto a cada ~200 m, para achar a rua
      SELECT e.uf, e.cidade, e.rua, e.cep, 0 AS num, avg(e.x), avg(e.y) FROM e
      ANTI JOIN (SELECT DISTINCT uf, cidade, rua, cep FROM en) s
        ON e.uf IS NOT DISTINCT FROM s.uf AND e.cidade IS NOT DISTINCT FROM s.cidade AND e.rua = s.rua AND e.cep IS NOT DISTINCT FROM s.cep
      WHERE coalesce(e.num, 0) = 0
      GROUP BY e.uf, e.cidade, e.rua, e.cep, floor(e.x / 0.002), floor(e.y / 0.002)""")
    # já em ordem de cidade, rua, CEP e número: dentro de cada pedaço a ordem se mantém
    te = tabela_arrow("SELECT coalesce(cidade, '') || '|' || coalesce(uf, '') AS cu, rua, coalesce(cep, 0) AS cep, num, x, y "
                      "FROM pts ORDER BY cu, rua, cep, num")
    n_pts = te.num_rows
    e_cu_i, e_cu_v = dic(te['cu'])
    e_rua_i, e_rua_v = dic(te['rua'])
    e_cep, e_num = te['cep'].to_numpy(), te['num'].to_numpy()
    ex, ey = te['x'].to_numpy().astype(np.float64), te['y'].to_numpy().astype(np.float64)
    del te
    # devolve a memória do DuckDB antes de montar os pedaços
    con.close()
    con = duckdb.connect(os.path.join(a.cache, 'trabalho.duckdb'))
    con.execute("SET enable_progress_bar=false; SET preserve_insertion_order=false")
    con.execute(f"SET memory_limit='{os.environ.get('LUGARES_MEMORIA', '10GB')}'")
    log(f'pontos de rua: {n_pts:,}')

    # ----- divide o Brasil em pedaços -----
    cp, ce = codigos(px, py), codigos(ex, ey)
    lista = folhas(np.concatenate([cp, ce]), np.concatenate([np.ones(len(cp)), np.full(len(ce), 0.35)]))
    inicio = np.array([p << (2 * (PROF_MAX - d)) for p, d, _w in lista], dtype=np.int64)
    fp = np.searchsorted(inicio, cp, side='right') - 1
    fe = np.searchsorted(inicio, ce, side='right') - 1
    del cp, ce
    log(f'pedaços: {len(lista):,}')

    cats = list(CATEGORIAS.keys())
    cat_i = {c: i for i, c in enumerate(cats)}
    desconhecidas = collections.Counter()
    p_cat_idx = []
    n_por_cat = np.bincount(p_cat_i, minlength=len(p_cat_v))
    for i_c, c in enumerate(p_cat_v):
        if c not in cat_i:
            desconhecidas[c] += int(n_por_cat[i_c])
        p_cat_idx.append(cat_i.get(c, 0))

    def cidade(loc, uf):
        if not isinstance(loc, str) or not loc:
            return None
        uf = uf if uf in ufs else ''
        if uf and (chave(loc), uf) in nome_mun:
            return nome_mun[(chave(loc), uf)], uf
        return loc, uf

    def cidade_lu(lu):
        loc, _, uf = lu.rpartition('|')
        return cidade(loc, uf)

    p_cid = [cidade_lu(v) for v in p_lu_v]
    e_cid = [cidade_lu(v) for v in e_cu_v]
    e_rua_nome = {}

    def enderecocurto(e, nome, cid):
        if not e:
            return ''
        e = re.sub(r'\s+', ' ', e).strip(' ,-')
        if cid:
            e = re.sub(r'[,\-–]\s*' + re.escape(cid[0]) + r'.*$', '', e, flags=re.I).strip(' ,-')
        if chave(e) == chave(nome):
            return ''
        return e[:70]

    os.makedirs(os.path.join(a.out, 't'), exist_ok=True)
    ordem_p = np.argsort(fp, kind='stable')
    ordem_e = np.argsort(fe, kind='stable')
    lim_p = np.searchsorted(fp[ordem_p], np.arange(len(lista) + 1))
    lim_e = np.searchsorted(fe[ordem_e], np.arange(len(lista) + 1))
    del fp, fe
    indice = {}
    total_bytes = 0
    for k, (p, d, _w) in enumerate(lista):
        ox, oy = origem_folha(p, d)
        locs, loc_i = [], {}

        def li(c):
            if c is None:
                return -1
            if c not in loc_i:
                loc_i[c] = len(locs)
                locs.append(list(c))
            return loc_i[c]

        lugares = []
        sl = ordem_p[lim_p[k]:lim_p[k + 1]]
        if len(sl):
            idx_arrow = pa.array(sl)
            for nome, ender, ci, lu, conf, x, y in zip(p_nome.take(idx_arrow).to_pylist(), p_ender.take(idx_arrow).to_pylist(),
                                                     p_cat_i[sl].tolist(), p_lu_i[sl].tolist(), p_conf[sl].tolist(),
                                                     px[sl].tolist(), py[sl].tolist()):
                nome = re.sub(r'\s+', ' ', nome)[:80]
                cid = p_cid[lu]
                lugares.append([nome, p_cat_idx[ci], int(round((x - ox) * UNID)), int(round((y - oy) * UNID)), li(cid),
                                min(9, int(conf * 10)), enderecocurto(ender, nome, cid)])
        ruas = []
        atual, seg, ult = None, None, None
        sl = ordem_e[lim_e[k]:lim_e[k + 1]]
        for cu, ru, cep, n, xf, yf in zip(e_cu_i[sl].tolist(), e_rua_i[sl].tolist(), e_cep[sl].tolist(), e_num[sl].tolist(),
                                          ex[sl].tolist(), ey[sl].tolist()):
            x, y = int(round((xf - ox) * UNID)), int(round((yf - oy) * UNID))
            rk = (cu, ru, cep)
            if rk != atual:
                atual = rk
                rua = e_rua_nome.get(ru)
                if rua is None:
                    rua = e_rua_nome[ru] = nome_rua(e_rua_v[ru], acentos)
                seg = [rua, li(e_cid[cu]), cep, [n, x, y]]
                ruas.append(seg)
            else:
                seg[3] += [n - ult[0], x - ult[1], y - ult[2]]
            ult = (n, x, y)
        corpo = json.dumps({'o': [round(ox, 6), round(oy, 6)], 'l': locs, 'p': lugares, 's': ruas},
                           ensure_ascii=False, separators=(',', ':')).encode('utf-8')
        dado = gzip.compress(corpo, 9, mtime=0)
        nome = nome_folha(p, d)
        with open(os.path.join(a.out, 't', nome + '.bin'), 'wb') as f:
            f.write(dado)
        total_bytes += len(dado)
        indice[nome] = [len(lugares), len(ruas), round(len(dado) / 1024)]
        if k % 500 == 0:
            log(f'pedaço {k}/{len(lista)}')

    # ----- CEPs: um ponto por CEP, para achar "79002-000" em qualquer lugar do Brasil -----
    con.execute("""
      CREATE OR REPLACE TABLE ceps AS
      SELECT cep, avg(x) AS x, avg(y) AS y, count(DISTINCT rua) AS nr, mode(rua) AS rua, mode(cidade) AS cidade, mode(uf) AS uf
      FROM e WHERE cep BETWEEN 1000000 AND 99999999 GROUP BY cep""")
    por_prefixo = collections.defaultdict(dict)
    for cep, x, y, nr, rua, cid, uf in con.execute("SELECT cep, x, y, nr, rua, cidade, uf FROM ceps ORDER BY cep").fetchall():
        s = f'{cep:08d}'
        c = cidade(cid, uf) or ('', '')
        # CEP de uma rua só (nas cidades grandes) ou da cidade inteira (nas pequenas)
        por_prefixo[s[:3]][s[3:]] = [int(round(x * UNID)), int(round(y * UNID)), nome_rua(rua, acentos) if nr <= 3 and rua else '', c[0], c[1]]
    os.makedirs(os.path.join(a.out, 'c'), exist_ok=True)
    for pre, d in por_prefixo.items():
        with open(os.path.join(a.out, 'c', pre + '.bin'), 'wb') as f:
            f.write(gzip.compress(json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9, mtime=0))
    log(f'CEPs: {sum(len(d) for d in por_prefixo.values()):,} em {len(por_prefixo)} arquivos')

    if desconhecidas:
        log('categorias sem tradução:', desconhecidas.most_common(20))
    meta = {
        # versão desta montagem (vai no endereço dos pedaços: o celular não mistura pedaços de montagens diferentes)
        'v': f"{rel}-{time.strftime('%Y%m%d%H%M', time.gmtime())}",
        'overture': rel,
        'gerado': time.strftime('%Y-%m-%d'),
        'raiz': [RAIZ_X, RAIZ_Y, RAIZ_LADO],
        'unid': UNID,
        'cats': [list(CATEGORIAS[c]) for c in cats],
        'fonte': 'Lugares: Overture Maps Foundation (CDLA-Permissive-2.0 e Apache-2.0). Endereços: IBGE, CNEFE (via Overture Maps e OpenAddresses).',
        't': indice,
    }
    with open(os.path.join(a.out, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    tam = sorted(v[2] for v in indice.values())
    rel_txt = (f'release {rel}\nlugares {n_lug:,}\npontos de rua {n_pts:,}\npedaços {len(lista):,}\n'
               f'tamanho total {total_bytes / 1e6:.1f} MB\npedaço médio {np.mean(tam):.0f} KB, mediana {np.median(tam):.0f} KB, '
               f'maior {tam[-1]} KB\ntempo {time.time() - t0:.0f} s\n')
    with open(os.path.join(a.out, 'relatorio.txt'), 'w', encoding='utf-8') as f:
        f.write(rel_txt)
    log(rel_txt)


if __name__ == '__main__':
    main()
