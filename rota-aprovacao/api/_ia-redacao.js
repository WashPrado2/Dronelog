// Função de servidor (Vercel): corrige uma redação com o Claude, nos critérios da banca.
// Requer ANTHROPIC_API_KEY. Opcional: APP_SENHA.
import Anthropic from "@anthropic-ai/sdk";
import { montarPedidoRedacao, normalizarCorrecao } from "../src/lib/redacao.js";
import { consumirCota } from "./_cota.js";

// criado na primeira chamada, depois de a Vercel carregar as variáveis de ambiente
let client;
const cliente = () => (client ??= new Anthropic({ timeout: 55_000, maxRetries: 0 }));

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ erro: "Use o método POST." });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(501).json({ erro: "IA não configurada: defina ANTHROPIC_API_KEY na Vercel." });
  }
  if (process.env.APP_SENHA && req.headers["x-app-senha"] !== process.env.APP_SENHA) {
    return res.status(401).json({ erro: "Senha do app inválida. Confira em Ajustes." });
  }

  let pedido;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    pedido = montarPedidoRedacao(body);
  } catch (e) {
    return res.status(400).json({ erro: e.message || "Pedido inválido." });
  }

  const bloqueio = await consumirCota(req, "redacao");
  if (bloqueio) return res.status(bloqueio.status).json({ erro: bloqueio.erro });

  try {
    const resposta = await cliente().beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: pedido.schema } },
      system: pedido.sistema,
      messages: [{ role: "user", content: pedido.usuario }],
    });
    if (resposta.stop_reason === "refusal") {
      return res.status(422).json({ erro: "A IA não corrigiu este texto. Revise o conteúdo e tente de novo." });
    }
    if (resposta.stop_reason === "max_tokens") {
      return res.status(502).json({ erro: "A correção veio incompleta. Tente novamente." });
    }
    const texto = resposta.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return res.status(200).json({ correcao: normalizarCorrecao(JSON.parse(texto), pedido) });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return res.status(500).json({ erro: "Chave da API da Anthropic inválida." });
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ erro: "Muitas solicitações à IA. Aguarde um minuto." });
    if (err instanceof Anthropic.APIConnectionTimeoutError) return res.status(504).json({ erro: "A IA demorou demais. Tente novamente." });
    if (err instanceof Anthropic.APIConnectionError) return res.status(502).json({ erro: "Não foi possível conectar à IA." });
    if (err instanceof Anthropic.APIError) return res.status(502).json({ erro: `Erro na API da IA (${err.status ?? "?"}).` });
    if (err instanceof SyntaxError) return res.status(502).json({ erro: "A IA respondeu em um formato inesperado." });
    console.error(err);
    return res.status(500).json({ erro: "Erro inesperado ao corrigir a redação." });
  }
}
