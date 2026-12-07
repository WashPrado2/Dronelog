// Cliente da IA (Claude) e tradução de erros, usados por todas as funções com IA.
import Anthropic from "@anthropic-ai/sdk";

const clientes = new Map();
/** Cliente criado na primeira chamada (depois de a Vercel carregar as variáveis de ambiente). */
export function cliente(timeout = 55_000) {
  if (!clientes.has(timeout)) clientes.set(timeout, new Anthropic({ timeout, maxRetries: timeout > 60_000 ? 1 : 0 }));
  return clientes.get(timeout);
}

export const MODELO = "claude-opus-5-5";

export class ErroIA extends Error {
  constructor(mensagem, status = 502) {
    super(mensagem);
    this.status = status;
  }
}

export function erroParaResposta(err) {
  if (err instanceof ErroIA) return { status: err.status, erro: err.message };
  if (err instanceof Anthropic.AuthenticationError) return { status: 500, erro: "Chave da API da Anthropic inválida." };
  if (err instanceof Anthropic.RateLimitError) return { status: 429, erro: "Muitas solicitações à IA. Aguarde um minuto." };
  if (err instanceof Anthropic.APIConnectionTimeoutError) return { status: 504, erro: "A IA demorou demais. Tente novamente." };
  if (err instanceof Anthropic.APIConnectionError) return { status: 502, erro: "Não foi possível conectar à IA." };
  if (err instanceof Anthropic.APIError) return { status: 502, erro: `Erro na API da IA (${err.status ?? "?"}).` };
  if (err instanceof SyntaxError) return { status: 502, erro: "A IA respondeu em um formato inesperado." };
  console.error(err);
  return { status: 500, erro: "Erro inesperado." };
}

/** Texto final da resposta: os blocos de texto depois da última ferramenta usada. */
export function textoFinal(conteudo) {
  let inicio = 0;
  conteudo.forEach((b, i) => {
    if (b.type !== "text") inicio = i + 1;
  });
  return conteudo.slice(inicio).filter((b) => b.type === "text").map((b) => b.text).join("");
}

export function lerCorpo(req) {
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  return req.body || {};
}
