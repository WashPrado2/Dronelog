/* =====================================================================
   AVISO DE PAGAMENTO — Webhook do Mercado Pago (/api/mp-webhook)
   O Mercado Pago chama este endereço quando um pagamento muda de
   situação. Quando o pagamento é APROVADO, a loja recebe um e-mail com
   o pedido completo (endereço, nome na arte, presente…), no endereço de
   emailPedidos do config.js (ou pelo formEndpoint, se houver um).
   Assim a dona fica sabendo mesmo se o cliente fechar a página.

   Variáveis de ambiente (as mesmas da função de pagamento):
     MP_ACCESS_TOKEN    o mesmo da função de pagamento        [obrigatória]
     MP_WEBHOOK_SECRET  recomendada: "assinatura secreta" mostrada em
                        Suas integrações → Webhooks → Configurar notificações
   ===================================================================== */
import { C, json, brl, emailEndpoint } from '../lib/loja.mjs';
import { amb } from '../lib/ambiente.mjs';

/* HMAC-SHA256 com a Web Crypto (existe na Cloudflare e no Node 20+) */
async function hmacHex(segredo, texto) {
  const enc = new TextEncoder();
  const chave = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const assinatura = new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(texto)));
  return Array.from(assinatura, (b) => b.toString(16).padStart(2, '0')).join('');
}

/* Compara sem revelar, pelo tempo de resposta, onde as assinaturas diferem */
function iguais(a, b) {
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return dif === 0;
}

async function assinaturaValida(req, dataId, secret) {
  const xs = req.headers.get('x-signature') || '';
  const partes = Object.fromEntries(xs.split(',').map((p) => p.trim().split('=')));
  if (!partes.ts || !partes.v1) return false;
  const reqId = req.headers.get('x-request-id');
  const manifesto = (dataId ? `id:${dataId};` : '') + (reqId ? `request-id:${reqId};` : '') + `ts:${partes.ts};`;
  return iguais(await hmacHex(secret, manifesto), String(partes.v1));
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const tipo = url.searchParams.get('type') || body.type || url.searchParams.get('topic');
  let id = url.searchParams.get('data.id') || (body.data && body.data.id) || '';
  id = /^[a-z0-9]+$/i.test(id) ? id.toLowerCase() : String(id);

  const secret = amb('MP_WEBHOOK_SECRET');
  if (secret && !(await assinaturaValida(req, url.searchParams.get('data.id') ? id : '', secret))) return json(401, { erro: 'Assinatura inválida.' });
  if (tipo !== 'payment' || !/^\d+$/.test(id) || !amb('MP_ACCESS_TOKEN')) return json(200, { ok: true });

  /* Nunca confia no conteúdo do aviso: consulta o pagamento direto no Mercado Pago */
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, { headers: { Authorization: `Bearer ${amb('MP_ACCESS_TOKEN')}` } }).catch(() => null);
  if (!r || !r.ok) return json(500, { erro: 'Falha ao consultar o pagamento.' }); // o Mercado Pago tenta de novo
  const p = await r.json();
  const destino = emailEndpoint();
  if (p.status !== 'approved' || !destino) return json(200, { ok: true });

  const m = p.metadata || {};
  const pedido = p.external_reference || m.pedido || '';
  const forma = p.payment_type_id === 'credit_card' ? `cartão de crédito em ${p.installments}x` : (p.payment_method_id === 'pix' ? 'Pix' : p.payment_method_id);
  const campos = {
    _subject: `Pagamento aprovado ✅ — Pedido ${pedido} · ${C.marca.nomeCompleto}`,
    _template: 'table',
    _captcha: 'false',
    Pedido: pedido,
    Pagamento: `APROVADO — ${brl(Number(p.transaction_amount) || 0)} (${forma})`,
    'ID Mercado Pago': String(p.id),
    Itens: m.itens || '-',
    Frete: m.frete || '-',
    Presente: m.presente || 'não',
    Nome: m.cliente || '-',
    WhatsApp: m.whatsapp || '-',
    'E-mail': m.email || '-',
    Entrega: m.entrega || '-'
  };
  if (m.observacoes) campos['Observações'] = m.observacoes;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email || '')) campos._replyto = m.email;

  // O serviço de e-mail confere de qual site veio o aviso: o mesmo do formulário do site
  const site = amb('URL') || url.origin;
  await fetch(destino, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: site, Referer: site + '/' },
    body: JSON.stringify(campos)
  }).catch(() => {});
  return json(200, { ok: true });
};
