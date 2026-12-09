/* =====================================================================
   PAGAMENTO NO SITE — Mercado Pago (Checkout Pro)
   O site chama /api/pagamento (veja netlify.toml):
     GET  ?ping=1   → diz se o pagamento online está configurado
     POST (pedido)  → recalcula o pedido e devolve o link de pagamento
     GET  ?id=123   → confere no Mercado Pago a situação de um pagamento

   Variáveis de ambiente (Cloudflare Pages → Settings → Variables and Secrets,
   ou Netlify → Project configuration → Environment variables):
     MP_ACCESS_TOKEN   Access Token de PRODUÇÃO da aplicação no Mercado Pago
                       (Suas integrações → aplicação → Credenciais).
                       Para testar, use o Access Token de teste.   [obrigatória]
     MP_WEBHOOK_SECRET opcional: assinatura secreta dos Webhooks (veja mp-webhook.mjs)
   ===================================================================== */
import { C, json, modoLabel, digits, brl } from '../lib/loja.mjs';
import { calcularPedido, ErroPedido } from '../lib/pedido.mjs';
import { amb } from '../lib/ambiente.mjs';

const MP = 'https://api.mercadopago.com';
const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

async function mp(path, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(MP + path, {
      ...opts,
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${amb('MP_ACCESS_TOKEN')}`, 'Content-Type': 'application/json', ...(opts.headers || {}) }
    });
    const body = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, body };
  } catch (e) {
    console.error('Sem resposta do Mercado Pago', e && e.message);
    return { ok: false, status: 0, body: {} }; // sem conexão ou demorou demais
  } finally {
    clearTimeout(timer);
  }
}

/* Situação de um pagamento (para a página de confirmação) */
async function consultar(id) {
  if (!/^\d{1,20}$/.test(id)) return json(400, { erro: 'Pagamento inválido.' });
  const r = await mp(`/v1/payments/${id}`);
  if (!r.ok) return json(r.status === 404 ? 404 : 502, { erro: 'Não foi possível consultar o pagamento.' });
  const p = r.body;
  return json(200, {
    status: p.status, detalhe: p.status_detail, valor: p.transaction_amount,
    metodo: p.payment_method_id, tipo: p.payment_type_id, parcelas: p.installments,
    codigo: p.external_reference, aprovadoEm: p.date_approved
  });
}

/* Cria a preferência de pagamento com os valores recalculados */
async function criar(req) {
  let body;
  try { body = await req.json(); } catch { return json(400, { erro: 'Requisição inválida.' }); }

  let ped;
  try {
    ped = await calcularPedido(body);
  } catch (e) {
    if (e instanceof ErroPedido) return json(e.status, { erro: e.codigo, mensagem: e.message });
    throw e;
  }

  const origem = new URL(req.url).origin;
  const https = origem.startsWith('https://');
  const codigo = /^[A-Z0-9-]{6,40}$/.test(body.codigo || '') ? body.codigo : 'ORB-' + Date.now().toString(36).toUpperCase();
  const cli = body.cliente || {};
  const MPc = C.mercadoPago || {};

  const items = ped.linhas.map((l) => ({
    id: `${l.p.id}-${l.modo}`,
    title: texto(`${l.p.nome} — ${modoLabel(l.modo)}`, 250),
    description: l.nome ? texto(`Nome na arte: ${l.nome}`, 250) : texto(l.p.resumo || l.p.nome, 250),
    picture_url: https && l.p.imagens && l.p.imagens[0] ? `${origem}/${l.p.imagens[0]}` : undefined,
    category_id: 'home',
    quantity: l.qtd,
    currency_id: 'BRL',
    unit_price: l.unitFinal
  }));
  if (ped.valorPresente > 0) items.push({ id: 'presente', title: 'Embalagem para presente', quantity: 1, currency_id: 'BRL', unit_price: ped.valorPresente });
  if (ped.entrega.valor > 0) items.push({ id: 'frete', title: texto(`Frete — ${ped.entrega.nome}`, 250), quantity: 1, currency_id: 'BRL', unit_price: ped.entrega.valor });

  const nome = texto(cli.nome, 80).split(/\s+/);
  const tel = digits(cli.whatsapp);
  const email = texto(cli.email, 120);
  const payer = {
    name: nome[0] || undefined,
    surname: nome.slice(1).join(' ') || undefined,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : undefined,
    phone: tel.length >= 10 ? { area_code: tel.slice(0, 2), number: tel.slice(2) } : undefined
  };
  if (ped.entrega.tipo === 'envio') {
    const numero = parseInt(digits(cli.numero), 10);
    payer.address = { zip_code: digits(body.cep), street_name: texto(cli.rua, 120), street_number: Number.isFinite(numero) ? numero : undefined };
  }

  const excluidos = ped.comDescontoPix
    ? ['credit_card', 'debit_card', 'prepaid_card', 'ticket', 'atm']      // pediu Pix com desconto: só Pix
    : (MPc.boleto ? [] : ['ticket', 'atm']);
  const endereco = ped.entrega.tipo === 'envio'
    ? `${texto(cli.rua, 120)}, ${texto(cli.numero, 20)}${cli.complemento ? ' (' + texto(cli.complemento, 60) + ')' : ''} — ${texto(cli.bairro, 80)} — ${texto(cli.cidade, 80)}/${texto(cli.uf, 2).toUpperCase()} — CEP ${digits(body.cep)}`
    : 'Retirada';

  const pref = {
    items,
    payer,
    external_reference: codigo,
    statement_descriptor: texto(MPc.nomeNaFatura || C.marca.nome, 13).toUpperCase().replace(/[^A-Z0-9 ]/g, '') || undefined,
    payment_methods: {
      installments: Math.min(36, Math.max(1, Math.round(+MPc.parcelas || 12))),
      excluded_payment_types: excluidos.map((id) => ({ id }))
    },
    binary_mode: false,
    metadata: {
      pedido: codigo,
      cliente: texto(cli.nome, 80),
      whatsapp: texto(cli.whatsapp, 20),
      email: payer.email || '',
      entrega: endereco,
      frete: ped.entrega.texto,
      itens: ped.linhas.map((l) => `${l.qtd}x ${l.p.nome} — ${modoLabel(l.modo)}${l.nome ? ` — nome: ${l.nome}` : ''}`).join(' | '),
      presente: ped.presente ? `sim${body.cartao ? ` — cartão: ${texto(body.cartao, 220)}` : ''}` : 'não',
      observacoes: texto(body.obs, 600),
      total: ped.total
    }
  };
  if (https) {
    const volta = `${origem}/pedido.html`;
    pref.back_urls = { success: volta, pending: volta, failure: volta };
    pref.auto_return = 'approved';
    pref.notification_url = `${origem}/api/mp-webhook`;
  }

  const r = await mp('/checkout/preferences', { method: 'POST', body: JSON.stringify(pref) });
  if (!r.ok || !r.body.init_point) {
    console.error('Mercado Pago recusou a preferência', r.status, JSON.stringify(r.body).slice(0, 500));
    return json(502, { erro: 'mp', mensagem: 'O Mercado Pago não respondeu agora. Tente de novo em instantes.' });
  }
  return json(200, {
    url: r.body.init_point, codigo, total: ped.total, subtotal: ped.subtotal, desconto: ped.desconto,
    frete: ped.entrega.valor, presente: ped.valorPresente, resumoFrete: ped.entrega.texto, totalTexto: brl(ped.total)
  });
}

export default async (req) => {
  const ativo = !!amb('MP_ACCESS_TOKEN') && (C.mercadoPago || {}).ativo !== false;
  const url = new URL(req.url);
  if (req.method === 'GET') {
    if (url.searchParams.has('ping')) return json(200, { ativo });
    if (!ativo) return json(503, { erro: 'Pagamento online não configurado.' });
    return consultar(url.searchParams.get('id') || '');
  }
  if (req.method !== 'POST') return json(405, { erro: 'Método não permitido.' });
  if (!ativo) return json(503, { erro: 'off', mensagem: 'Pagamento online não configurado.' });
  try {
    return await criar(req);
  } catch (e) {
    console.error(e);
    return json(500, { erro: 'interno', mensagem: 'Algo deu errado. Tente de novo em instantes.' });
  }
};

