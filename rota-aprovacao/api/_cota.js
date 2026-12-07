// Limites do plano grátis para os recursos com IA. Só valem com COBRANCA_ATIVA=1 e o Redis configurado.
// Quem é Premium (assinatura ativa no Mercado Pago, guardada pela conta) não tem limite.
import { redis, redisConfigurado } from "./_redis.js";
import { LIMITES } from "../src/lib/planos.js";

export { LIMITES };

export function idConta(req) {
  const c = String(req.headers["x-conta"] || "");
  return /^[a-f0-9]{32}$/.test(c) ? c : "";
}

function quem(req) {
  const conta = idConta(req);
  if (conta) return `c:${conta}`;
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  return `ip:${ip}`;
}

function periodo(p, agora = new Date()) {
  const d = agora.toISOString().slice(0, 10);
  if (p === "dia") return d;
  if (p === "mes") return d.slice(0, 7);
  const segunda = new Date(agora);
  segunda.setUTCDate(segunda.getUTCDate() - ((segunda.getUTCDay() + 6) % 7));
  return `s${segunda.toISOString().slice(0, 10)}`;
}

export async function ehPremium(conta) {
  if (!conta || !redisConfigurado()) return false;
  const bruto = await redis(["GET", `premium:${conta}`]).catch(() => null);
  if (!bruto) return false;
  try {
    const p = JSON.parse(bruto);
    return p.status === "ativo" && (!p.ate || new Date(p.ate) > new Date());
  } catch {
    return false;
  }
}

/** Consome `qtd` da cota. Devolve null se pode seguir, ou { status, erro } para responder. */
export async function consumirCota(req, tipo, qtd = 1) {
  if (process.env.COBRANCA_ATIVA !== "1" || !redisConfigurado()) return null;
  const limite = LIMITES[tipo];
  if (!limite) return null;
  if (await ehPremium(idConta(req))) return null;
  const chave = `cota:${tipo}:${quem(req)}:${periodo(limite.periodo)}`;
  try {
    const usado = await redis(["INCRBY", chave, String(qtd)]);
    if (usado === qtd) await redis(["EXPIRE", chave, String(40 * 86400)]);
    if (usado > limite.qtd) {
      const quando = { dia: "hoje", semana: "nesta semana", mes: "neste mês" }[limite.periodo];
      return { status: 402, erro: `Você usou o limite grátis de ${limite.nome} ${quando} (${limite.qtd}). Assine o Premium para usar sem limite.` };
    }
  } catch {
    /* sem Redis no momento: não bloqueia */
  }
  return null;
}
