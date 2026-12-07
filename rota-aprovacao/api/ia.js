// Recursos com IA (Claude): ?acao=questoes (questões inéditas), redacao (correção) e tutor (dúvidas).
// Um só arquivo para caber no limite de funções do plano gratuito da Vercel.
import questoes from "./_ia-questoes.js";
import redacao from "./_ia-redacao.js";
import tutor from "./_ia-tutor.js";

const ACOES = { questoes, redacao, tutor };

export default async function handler(req, res) {
  const acao = ACOES[String(req.query?.acao || "")];
  if (!acao) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({ erro: "Ação desconhecida. Use ?acao=questoes, redacao ou tutor." });
  }
  return acao(req, res);
}
