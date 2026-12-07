// A IA abre a página do concurso (e o PDF do edital) e devolve as matérias do cargo,
// associadas às matérias do app, com o número de questões e a data da prova.
// Requer ANTHROPIC_API_KEY. Opcional: APP_SENHA.
import { SCHEMA_EDITAL, instrucoesEdital, normalizarEdital } from "../src/lib/abertos.js";
import { erroParaResposta, hojeBrasilia, perguntarComWeb } from "./_concursos.js";
import { consumirCota } from "./_cota.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ erro: "Use o método POST." });
  }
  if (!process.env.ANTHROPIC_API_KEY) return res.status(501).json({ erro: "IA não configurada: defina ANTHROPIC_API_KEY na Vercel." });
  if (process.env.APP_SENHA && req.headers["x-app-senha"] !== process.env.APP_SENHA) {
    return res.status(401).json({ erro: "Senha do app inválida. Confira em Ajustes." });
  }

  let url, cargo;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const u = new URL(String(body.url || ""));
    if (u.protocol !== "https:" || String(body.url).length > 600) throw new Error();
    url = u.toString();
    cargo = String(body.cargo || "").replace(/\s+/g, " ").trim().slice(0, 120);
  } catch {
    return res.status(400).json({ erro: "Informe o endereço (https) da página ou do PDF do edital." });
  }

  const bloqueio = await consumirCota(req, "edital");
  if (bloqueio) return res.status(bloqueio.status).json({ erro: bloqueio.erro });

  try {
    const { sistema, usuario } = instrucoesEdital({ url, cargo, hoje: hojeBrasilia() });
    const json = await perguntarComWeb({ sistema, usuario, schema: SCHEMA_EDITAL, maxUsos: 5, maxConteudo: 100000, effort: "medium" });
    const edital = normalizarEdital(json);
    if (!edital.encontrou) {
      return res.status(422).json({ erro: "Não encontrei o conteúdo programático nesta página. Tente o link direto do PDF do edital." });
    }
    return res.status(200).json({ edital });
  } catch (err) {
    const { status, erro } = erroParaResposta(err);
    return res.status(status).json({ erro });
  }
}
