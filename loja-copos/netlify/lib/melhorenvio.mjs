/* =====================================================================
   Cotação de frete no Melhor Envio (usada por /api/frete e /api/pagamento)
   Variáveis de ambiente: veja netlify/functions/frete.mjs
   ===================================================================== */
import { amb } from './ambiente.mjs';

const API = {
  producao: 'https://melhorenvio.com.br/api/v2/me/shipment/calculate',
  sandbox: 'https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate'
};
const digits = (v) => String(v ?? '').replace(/\D+/g, '');
const num = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

export class ErroFrete extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

/* Devolve [{ id, nome, empresa, valor, prazo: [min, max] }] do mais barato ao mais caro */
export async function cotarMelhorEnvio({ cepOrigem, cepDestino, quantidade, valorUnitario, pacote }) {
  const env = new Proxy({}, { get: (_, nome) => amb(nome) });
  if (!env.MELHOR_ENVIO_TOKEN) throw new ErroFrete(503, 'Token do Melhor Envio não configurado.');
  const from = digits(env.MELHOR_ENVIO_CEP_ORIGEM || cepOrigem);
  const to = digits(cepDestino);
  if (from.length !== 8 || to.length !== 8) throw new ErroFrete(400, 'CEP inválido.');

  const p = pacote || {};
  const payload = {
    from: { postal_code: from },
    to: { postal_code: to },
    products: [{
      id: 'copo',
      width: num(p.largura, 1, 100, 14),
      height: num(p.altura, 1, 100, 22),
      length: num(p.comprimento, 1, 100, 14),
      weight: num(p.peso, 0.01, 30, 0.8),
      insurance_value: num(valorUnitario, 0, 10000, 0),
      quantity: Math.round(num(quantidade, 1, 30, 1))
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
    throw new ErroFrete(502, 'Não foi possível falar com o Melhor Envio.');
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) throw new ErroFrete(502, `Melhor Envio respondeu ${resp.status}.`);

  const lista = await resp.json().catch(() => []);
  return (Array.isArray(lista) ? lista : [])
    .filter((s) => s && !s.error)
    .map((s) => {
      const faixa = s.custom_delivery_range || s.delivery_range || {};
      const max = Number(faixa.max || s.custom_delivery_time || s.delivery_time) || 0;
      const min = Number(faixa.min) || max;
      const empresa = (s.company && s.company.name) || '';
      return { id: s.id, nome: `${empresa} ${s.name || ''}`.trim(), empresa, valor: Number(s.custom_price || s.price) || 0, prazo: [min, max] };
    })
    .filter((o) => o.valor > 0 && o.prazo[1] > 0)
    .sort((a, b) => a.valor - b.valor);
}
