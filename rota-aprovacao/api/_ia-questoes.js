// Função de servidor (Vercel): gera questões inéditas no estilo da banca usando o Claude.
// Requer a variável de ambiente ANTHROPIC_API_KEY. Opcional: APP_SENHA (protege o uso).
import Anthropic from "@anthropic-ai/sdk";
import { montarPedido, normalizarResposta } from "../src/lib/promptIA.js";
import { consumirCota } from "./_cota.js";

// Sem novas tentativas e com limite de tempo abaixo do limite da função (60 s).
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
    pedido = montarPedido(body);
  } catch (e) {
    return res.status(400).json({ erro: e.message || "Pedido inválido." });
  }

  const bloqueio = await consumirCota(req, "questoes", pedido.quantidade);
  if (bloqueio) return res.status(bloqueio.status).json({ erro: bloqueio.erro });

  try {
    const resposta = await cliente().beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: pedido.schema },
      },
      system: pedido.system,
      messages: [{ role: "user", content: pedido.usuario }],
    });

    if (resposta.stop_reason === "refusal") {
      return res.status(422).json({ erro: "A IA não gerou estas questões. Tente outro tópico." });
    }
    if (resposta.stop_reason === "max_tokens") {
      return res.status(502).json({ erro: "A resposta da IA veio incompleta. Peça menos questões." });
    }
    const texto = resposta.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
    const questoes = normalizarResposta(JSON.parse(texto), pedido);
    if (!questoes.length) {
      return res.status(502).json({ erro: "A IA não retornou questões válidas. Tente novamente." });
    }
    return res.status(200).json({ questoes });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return res.status(500).json({ erro: "Chave da API da Anthropic inválida." });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ erro: "Muitas solicitações à IA. Aguarde um minuto e tente de novo." });
    }
    if (err instanceof Anthropic.APIConnectionTimeoutError) {
      return res.status(504).json({ erro: "A IA demorou demais. Tente com menos questões." });
    }
    if (err instanceof Anthropic.APIConnectionError) {
      return res.status(502).json({ erro: "Não foi possível conectar à IA." });
    }
    if (err instanceof Anthropic.APIError) {
      return res.status(502).json({ erro: `Erro na API da IA (${err.status ?? "?"}).` });
    }
    if (err instanceof SyntaxError) {
      return res.status(502).json({ erro: "A IA respondeu em um formato inesperado. Tente novamente." });
    }
    console.error(err);
    return res.status(500).json({ erro: "Erro inesperado ao gerar questões." });
  }
}
