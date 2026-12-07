/* =====================================================================
   FUNÇÃO DE FRETE (Netlify Functions) — cotação real pelo Melhor Envio
   O site chama /api/frete (veja netlify.toml). O token fica guardado
   com segurança nas variáveis de ambiente da Netlify, nunca no site.

   Variáveis de ambiente (Netlify → Site configuration → Environment variables):
     MELHOR_ENVIO_TOKEN      token gerado no painel do Melhor Envio
                             (Integrações → Permissões de acesso), com a
                             permissão "shipping-calculate"           [obrigatória]
     MELHOR_ENVIO_EMAIL      e-mail de contato técnico (exigido pela API) [obrigatória]
     MELHOR_ENVIO_CEP_ORIGEM CEP de onde os copos saem (senão usa o config.js)
     MELHOR_ENVIO_AMBIENTE   'sandbox' para testes; vazio = produção
     MELHOR_ENVIO_SERVICOS   opcional: ids dos serviços, ex. '1,2,3,4,17'
     MELHOR_ENVIO_APP        opcional: nome da aplicação (padrão 'Loja')
   ===================================================================== */
const API = {
  producao: 'https://melhorenvio.com.br/api/v2/me/shipment/calculate',
  sandbox: 'https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate'
};

const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const digits = (v) => String(v ?? '').replace(/\D+/g, '');
const num = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

export default async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  const env = process.env;
  if (!env.MELHOR_ENVIO_TOKEN) return json(503, { erro: 'Token do Melhor Envio não configurado.' });

  let body;
  try { body = await req.json(); } catch { return json(400, { erro: 'Requisição inválida.' }); }

  const from = digits(env.MELHOR_ENVIO_CEP_ORIGEM || body.cepOrigem);
  const to = digits(body.cepDestino);
  if (from.length !== 8 || to.length !== 8) return json(400, { erro: 'CEP inválido.' });

  const p = body.pacote || {};
  const payload = {
    from: { postal_code: from },
    to: { postal_code: to },
    products: [{
      id: 'copo',
      width: num(p.largura, 1, 100, 14),
      height: num(p.altura, 1, 100, 22),
      length: num(p.comprimento, 1, 100, 14),
      weight: num(p.peso, 0.01, 30, 0.8),
      insurance_value: num(body.valorUnitario, 0, 10000, 0),
      quantity: Math.round(num(body.quantidade, 1, 30, 1))
    }],
    options: { receipt: false, own_hand: false }
  };
  if (env.MELHOR_ENVIO_SERVICOS) payload.services = env.MELHOR_ENVIO_SERVICOS;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let resp;
  try {
    resp = await fetch(env.MELHOR_ENVIO_AMBIENTE === 'sandbox' ? API.sandbox : API.producao, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.MELHOR_ENVIO_TOKEN}`,
        'User-Agent': `${env.MELHOR_ENVIO_APP || 'Loja'} (${env.MELHOR_ENVIO_EMAIL || 'contato'})`
      },
      body: JSON.stringify(payload)
    });
  } catch {
    return json(502, { erro: 'Não foi possível falar com o Melhor Envio.' });
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) return json(502, { erro: `Melhor Envio respondeu ${resp.status}.` });

  const lista = await resp.json().catch(() => []);
  const opcoes = (Array.isArray(lista) ? lista : [])
    .filter((s) => s && !s.error)
    .map((s) => {
      const faixa = s.custom_delivery_range || s.delivery_range || {};
      const max = Number(faixa.max || s.custom_delivery_time || s.delivery_time) || 0;
      const min = Number(faixa.min) || max;
      const empresa = (s.company && s.company.name) || '';
      return {
        id: s.id,
        nome: `${empresa} ${s.name || ''}`.trim(),
        empresa,
        valor: Number(s.custom_price || s.price) || 0,
        prazo: [min, max]
      };
    })
    .filter((o) => o.valor > 0 && o.prazo[1] > 0)
    .sort((a, b) => a.valor - b.valor);

  return json(200, { opcoes });
};
