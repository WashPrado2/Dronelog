// Função de servidor (Vercel): recebe lista de espera, NPS, uso, eventos e reportes de erro
// e repassa para uma planilha Google (Apps Script em docs/planilha-apps-script.gs).
// Requer PLANILHA_WEBHOOK_URL. Opcional: PLANILHA_SEGREDO (conferido pelo script).
import { validarRegistro } from "../src/lib/registro.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ erro: "Use o método POST." });
  }
  const url = process.env.PLANILHA_WEBHOOK_URL;
  if (!url) return res.status(501).json({ erro: "Registro não configurado: defina PLANILHA_WEBHOOK_URL na Vercel." });

  let registro;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    registro = validarRegistro(body);
  } catch (e) {
    return res.status(400).json({ erro: e.message || "Registro inválido." });
  }

  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registro, segredo: process.env.PLANILHA_SEGREDO || "", recebidoEm: new Date().toISOString() }),
      redirect: "follow",
    });
    if (r.status >= 500) return res.status(502).json({ erro: "A planilha não respondeu. Tente mais tarde." });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ erro: "Não foi possível falar com a planilha." });
  }
}
