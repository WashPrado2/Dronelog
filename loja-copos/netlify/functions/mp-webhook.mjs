/* =====================================================================
   AVISO DE PAGAMENTO — Webhook do Mercado Pago (/api/mp-webhook)
   O Mercado Pago chama este endereço quando um pagamento muda de
   situação. Quando o pagamento é APROVADO, a loja recebe um e-mail com
   o pedido completo (endereço, nome na arte, presente…), pelo mesmo
   formulário do Formspree configurado em formEndpoint no config.js.
   Assim a dona fica sabendo mesmo se o cliente fechar a página.

   Variáveis de ambiente:
     MP_ACCESS_TOKEN    o mesmo da função de pagamento        [obrigatória]
     MP_WEBHOOK_SECRET  recomendada: "assinatura secreta" mostrada em
                        Suas integrações → Webhooks → Configurar notificações
   ===================================================================== */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { C, json, brl } from '../lib/loja.mjs';

function assinaturaValida(req, dataId, secret) {
  const xs = req.headers.get('x-signature') || '';
  const partes = Object.fromEntries(xs.split(',').map((p) => p.trim().split('=')));
  if (!partes.ts || !partes.v1) return false;
  const reqId = req.headers.get('x-request-id');
  const manifesto = (dataId ? `id:${dataId};` : '') + (reqId ? `request-id:${reqId};` : '') + `ts:${partes.ts};`;
  const esperado = createHmac('sha256', secret).update(manifesto).digest('hex');
  const a = Buffer.from(esperado), b = Buffer.from(String(partes.v1));
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const tipo = url.searchParams.get('type') || body.type || url.searchParams.get('topic');
  let id = url.searchParams.get('data.id') || (body.data && body.data.id) || '';
  id = /^[a-z0-9]+$/i.test(id) ? id.toLowerCase() : String(id);

  const secret = process.env.MP_WEBHOOK_SECRET;
  if (secret && !assinaturaValida(req, url.searchParams.get('data.id') ? id : '', secret)) return json(401, { erro: 'Assinatura inválida.' });
  if (tipo !== 'payment' || !/^\d+$/.test(id) || !process.env.MP_ACCESS_TOKEN) return json(200, { ok: true });

  /* Nunca confia no conteúdo do aviso: consulta o pagamento direto no Mercado Pago */
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } }).catch(() => null);
  if (!r || !r.ok) return json(500, { erro: 'Falha ao consultar o pagamento.' }); // o Mercado Pago tenta de novo
  const p = await r.json();
  if (p.status !== 'approved' || !C.formEndpoint) return json(200, { ok: true });

  const m = p.metadata || {};
  const forma = p.payment_type_id === 'credit_card' ? `cartão de crédito em ${p.installments}x` : (p.payment_method_id === 'pix' ? 'Pix' : p.payment_method_id);
  const mensagem = [
    `PAGAMENTO APROVADO ✅ — Pedido ${p.external_reference || m.pedido || ''}`,
    `Valor: ${brl(Number(p.transaction_amount) || 0)} (${forma}) · ID Mercado Pago ${p.id}`,
    '',
    `Itens: ${m.itens || '-'}`,
    `Frete: ${m.frete || '-'}`,
    `Presente: ${m.presente || 'não'}`,
    '',
    `Cliente: ${m.cliente || '-'} · WhatsApp ${m.whatsapp || '-'}${m.email ? ' · ' + m.email : ''}`,
    `Entrega: ${m.entrega || '-'}`,
    m.observacoes ? `Observações: ${m.observacoes}` : null
  ].filter((x) => x !== null).join('\n');

  await fetch(C.formEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: `Pagamento aprovado — Pedido ${p.external_reference || ''}`, mensagem, pagamento_id: String(p.id), pedido: p.external_reference || '' })
  }).catch(() => {});
  return json(200, { ok: true });
};
