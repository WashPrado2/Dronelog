// Assinatura Premium pelo Mercado Pago (assinaturas recorrentes / preapproval).
// Requer MP_ACCESS_TOKEN e o Redis. Opcional: MP_WEBHOOK_SECRET (confere a assinatura dos avisos),
// PRECO_MENSAL e PRECO_ANUAL (em reais, ex.: 19.90 e 199.00) e APP_URL (endereço público do app).
import { createHmac, timingSafeEqual } from "node:crypto";
import { redis, redisConfigurado } from "./_redis.js";
import { lerCorpo } from "./_claude.js";
import { ehPremium } from "./_cota.js";
import { MARCA } from "../src/marca.js";

const MP = "https://api.mercadopago.com";
const idValido = (id) => /^[a-f0-9]{32}$/.test(String(id || ""));

export function pagamentoConfigurado() {
  return Boolean(process.env.MP_ACCESS_TOKEN && redisConfigurado());
}

function precos() {
  const m = Number(process.env.PRECO_MENSAL || "19.90");
  const a = Number(process.env.PRECO_ANUAL || "199.00");
  return { mensal: Number.isFinite(m) && m > 0 ? m : 19.9, anual: Number.isFinite(a) && a > 0 ? a : 199 };
}

async function mp(caminho, opcoes = {}) {
  const r = await fetch(`${MP}${caminho}`, {
    ...opcoes,
    headers: { authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, "content-type": "application/json", ...(opcoes.headers || {}) },
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || `Mercado Pago respondeu ${r.status}`);
  return j;
}

export async function premium(req, res) {
  const id = String(req.query?.id || "");
  if (!idValido(id)) return res.status(400).json({ erro: "Conta inválida." });
  const bruto = redisConfigurado() ? await redis(["GET", `premium:${id}`]).catch(() => null) : null;
  const dados = bruto ? JSON.parse(bruto) : null;
  return res.status(200).json({ premium: await ehPremium(id), ate: dados?.ate || null, status: dados?.status || null, precos: precos() });
}

export async function assinar(req, res) {
  if (!pagamentoConfigurado()) return res.status(501).json({ erro: "Pagamento ainda não configurado." });
  let body;
  try {
    body = lerCorpo(req);
  } catch {
    return res.status(400).json({ erro: "Pedido inválido." });
  }
  const { id, email } = body;
  const plano = body.plano === "anual" ? "anual" : "mensal";
  if (!idValido(id)) return res.status(400).json({ erro: "Conta inválida." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || ""))) return res.status(400).json({ erro: "Informe o e-mail da sua conta do Mercado Pago." });
  const base = (process.env.APP_URL || `https://${req.headers.host}`).replace(/\/$/, "");
  const valor = precos()[plano];
  try {
    const r = await mp("/preapproval", {
      method: "POST",
      body: JSON.stringify({
        reason: `${MARCA.completo} Premium (${plano})`,
        external_reference: id,
        payer_email: String(email).trim().toLowerCase(),
        back_url: `${base}/#/planos?assinatura=retorno`,
        auto_recurring: { frequency: plano === "anual" ? 12 : 1, frequency_type: "months", transaction_amount: valor, currency_id: "BRL" },
        status: "pending",
      }),
    });
    await redis(["SET", `premium:${id}`, JSON.stringify({ status: "pendente", mpId: r.id, plano, em: new Date().toISOString() })]);
    return res.status(200).json({ url: r.init_point });
  } catch (e) {
    return res.status(502).json({ erro: `Não foi possível iniciar a assinatura: ${e.message}` });
  }
}

/** Confere o cabeçalho x-signature do Mercado Pago (manifesto id;request-id;ts). */
export function assinaturaValida({ assinatura, requestId, dataId, segredo }) {
  if (!segredo) return true;
  const partes = Object.fromEntries(String(assinatura || "").split(",").map((p) => p.trim().split("=")));
  if (!partes.ts || !partes.v1) return false;
  const manifesto = `id:${String(dataId).toLowerCase()};request-id:${requestId || ""};ts:${partes.ts};`;
  const esperado = createHmac("sha256", segredo).update(manifesto).digest("hex");
  const a = Buffer.from(esperado), b = Buffer.from(String(partes.v1));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function webhook(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!pagamentoConfigurado()) return res.status(200).json({ ok: false });
  let body = {};
  try {
    body = lerCorpo(req);
  } catch {
    /* aviso sem corpo */
  }
  const tipo = String(body.type || req.query?.type || req.query?.topic || "");
  const dataId = String(body.data?.id || req.query?.["data.id"] || req.query?.id || "");
  if (!dataId || !/preapproval/.test(tipo)) return res.status(200).json({ ok: true, ignorado: true });
  if (!assinaturaValida({ assinatura: req.headers["x-signature"], requestId: req.headers["x-request-id"], dataId, segredo: process.env.MP_WEBHOOK_SECRET })) {
    return res.status(401).json({ erro: "Assinatura do aviso inválida." });
  }
  try {
    // a situação é sempre conferida direto no Mercado Pago, com o token do app
    const a = await mp(`/preapproval/${encodeURIComponent(dataId)}`);
    const id = String(a.external_reference || "");
    if (!idValido(id)) return res.status(200).json({ ok: true, ignorado: true });
    const ativo = a.status === "authorized";
    const proximo = a.next_payment_date ? new Date(new Date(a.next_payment_date).getTime() + 5 * 86400000).toISOString() : null;
    await redis(["SET", `premium:${id}`, JSON.stringify({ status: ativo ? "ativo" : a.status === "pending" ? "pendente" : "inativo", ate: ativo ? proximo : null, mpId: a.id, em: new Date().toISOString() })]);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ erro: e.message });
  }
}
