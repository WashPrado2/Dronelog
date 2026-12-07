// Conta do aluno: ?acao=sync (GET/PUT, sincronização criptografada), premium (GET, situação da
// assinatura), assinar (POST, cria a assinatura no Mercado Pago) e webhook (avisos do Mercado Pago).
import sync from "./_conta-sync.js";
import { assinar, premium, webhook } from "./_conta-pagamento.js";

const ACOES = { sync, premium, assinar, webhook };

export default async function handler(req, res) {
  const acao = ACOES[String(req.query?.acao || "")];
  if (!acao) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({ erro: "Ação desconhecida." });
  }
  try {
    return await acao(req, res);
  } catch (e) {
    return res.status(502).json({ erro: e.message || "Falha na conta." });
  }
}
