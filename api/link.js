// VIAZ: abre um link curto de mapa (maps.app.goo.gl, goo.gl/maps, maps.apple/p) e devolve o
// endereço completo para onde ele leva, que tem a coordenada do lugar. Segue só redirecionamentos
// e só para endereços de mapas conhecidos; não lê o conteúdo das páginas.

const ALLOWED = [
  /^maps\.app\.goo\.gl$/, /^goo\.gl$/, /^g\.co$/,
  /^(www\.)?google\.[a-z.]+$/, /^maps\.google\.[a-z.]+$/, /^consent\.google\.[a-z.]+$/,
  /^maps\.apple(\.com)?$/, /^(www\.)?waze\.com$/,
];
const allowed = (url) => {
  try {
    const u = new URL(url);
    return (u.protocol === 'https:' || u.protocol === 'http:') && ALLOWED.some((r) => r.test(u.hostname.toLowerCase()));
  } catch { return false; }
};

async function resolve(url, fetchImpl = fetch) {
  let cur = url;
  for (let hop = 0; hop < 6; hop++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    let res;
    try {
      res = await fetchImpl(cur, { method: 'GET', redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (VIAZ link)', 'accept-language': 'pt-BR' } });
    } finally { clearTimeout(t); }
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      const next = new URL(loc, cur).toString();
      // página de consentimento do Google: o destino verdadeiro vem no parâmetro "continue"
      const cont = new URL(next).searchParams.get('continue');
      cur = /consent\.google/.test(next) && cont ? cont : next;
      if (!allowed(cur)) return cur; // devolve, mas não segue para fora dos mapas
      continue;
    }
    return cur;
  }
  return cur;
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const q = new URL(req.url, 'http://x').searchParams.get('u') || '';
  if (!allowed(q)) { res.statusCode = 400; res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ error: 'link não suportado' })); }
  try {
    const url = await resolve(q);
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ url }));
  } catch (e) {
    res.statusCode = 502;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: 'não consegui abrir o link' }));
  }
}

module.exports = handler;
module.exports.resolve = resolve;
module.exports.allowed = allowed;
