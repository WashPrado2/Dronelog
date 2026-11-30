// Leitura de páginas pela IA (Claude com a ferramenta web_fetch) e armazenamento da lista de
// concursos por banca no Redis. Arquivos com "_" no início não viram rotas na Vercel.
import Anthropic from "@anthropic-ai/sdk";
import { MAPA_FONTES, SCHEMA_LISTA, instrucoesLista, normalizarLista, mesclar, situacaoHoje } from "../src/lib/abertos.js";
import { SCHEMA_REQUISITOS, instrucoesRequisitos, normalizarRequisitos } from "../src/lib/requisitos.js";
import { redis } from "./_redis.js";

// criado na primeira chamada, depois de a Vercel carregar as variáveis de ambiente
let client;
const cliente = () => (client ??= new Anthropic({ timeout: 270_000, maxRetries: 1 }));

export class ErroLeitura extends Error {
  constructor(mensagem, status = 502) {
    super(mensagem);
    this.status = status;
  }
}

/** Pergunta ao Claude, deixando que ele abra páginas com web_fetch, e devolve o JSON do esquema. */
export async function perguntarComWeb({ sistema, usuario, schema, dominios = null, maxUsos = 3, maxConteudo = 30000, effort = "low" }) {
  const ferramenta = { type: "web_fetch_20260209", name: "web_fetch", max_uses: maxUsos, max_content_tokens: maxConteudo };
  if (dominios) ferramenta.allowed_domains = dominios;
  const messages = [{ role: "user", content: usuario }];
  for (let rodada = 0; rodada < 4; rodada++) {
    const resposta = await cliente().beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort, format: { type: "json_schema", schema } },
      system: sistema,
      tools: [ferramenta],
      messages,
    });
    // a ferramenta do servidor atingiu o limite de passos: devolve a resposta para continuar
    if (resposta.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: resposta.content });
      continue;
    }
    if (resposta.stop_reason === "refusal") throw new ErroLeitura("A IA não leu esta página.", 422);
    if (resposta.stop_reason === "max_tokens") throw new ErroLeitura("A leitura veio incompleta. Tente novamente.");
    // o JSON final vem nos blocos de texto depois da última leitura de página
    const blocos = resposta.content;
    let inicio = 0;
    blocos.forEach((b, i) => {
      if (b.type !== "text") inicio = i + 1;
    });
    const texto = blocos.slice(inicio).filter((b) => b.type === "text").map((b) => b.text).join("");
    if (!texto.trim()) throw new ErroLeitura("A IA não devolveu a lista.");
    return JSON.parse(texto);
  }
  throw new ErroLeitura("A leitura demorou demais.", 504);
}

/** Traduz um erro da IA em status HTTP e mensagem para o app. */
export function erroParaResposta(err) {
  if (err instanceof ErroLeitura) return { status: err.status, erro: err.message };
  if (err instanceof Anthropic.AuthenticationError) return { status: 500, erro: "Chave da API da Anthropic inválida." };
  if (err instanceof Anthropic.RateLimitError) return { status: 429, erro: "Muitas solicitações à IA. Aguarde um minuto." };
  if (err instanceof Anthropic.APIConnectionTimeoutError) return { status: 504, erro: "A IA demorou demais. Tente novamente." };
  if (err instanceof Anthropic.APIConnectionError) return { status: 502, erro: "Não foi possível conectar à IA." };
  if (err instanceof Anthropic.APIError) return { status: 502, erro: `Erro na API da IA (${err.status ?? "?"}).` };
  if (err instanceof SyntaxError) return { status: 502, erro: "A IA respondeu em um formato inesperado." };
  console.error(err);
  return { status: 500, erro: "Erro inesperado." };
}

/** Data de hoje no horário de Brasília (AAAA-MM-DD). */
export function hojeBrasilia(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

export async function coletarFonte(fonte, hoje) {
  const json = await perguntarComWeb({
    sistema: instrucoesLista(fonte, hoje),
    usuario: `Liste os concursos das páginas: ${fonte.urls.join(" ")}`,
    schema: SCHEMA_LISTA,
    dominios: fonte.dominios,
    maxUsos: fonte.urls.length + 1,
  });
  return normalizarLista(json, fonte, hoje);
}

/** A IA lê o edital do concurso e devolve os cargos com os requisitos de formação. */
export async function lerRequisitos(item) {
  const json = await perguntarComWeb({
    sistema: instrucoesRequisitos(),
    usuario: `Concurso: ${item.orgao} - ${item.nome}\nPágina oficial: ${item.link}`,
    schema: SCHEMA_REQUISITOS,
    maxUsos: 4,
    maxConteudo: 40000,
  });
  return normalizarRequisitos(json);
}

const chave = (id) => `abertos:fonte:${id}`;
const chaveReq = (id) => `abertos:req:${id}`;

export async function lerRequisitosGuardados(ids) {
  if (!ids.length) return {};
  const valores = await redis(["MGET", ...ids.map(chaveReq)]);
  const saida = {};
  ids.forEach((id, i) => {
    try {
      if (valores?.[i]) saida[id] = JSON.parse(valores[i]);
    } catch {
      /* ignora */
    }
  });
  return saida;
}

export async function salvarRequisitos(id, dados) {
  await redis(["SET", chaveReq(id), JSON.stringify(dados)]);
}

export async function lerFontes(ids) {
  const valores = await redis(["MGET", ...ids.map(chave)]);
  const saida = {};
  ids.forEach((id, i) => {
    try {
      if (valores?.[i]) saida[id] = JSON.parse(valores[i]);
    } catch {
      /* valor corrompido: ignora */
    }
  });
  return saida;
}

export async function salvarFonte(id, dados) {
  await redis(["SET", chave(id), JSON.stringify(dados)]);
}

/** Lista pronta para o app: todas as fontes, com a situação do dia. */
export async function listaAtual(hoje, { comRequisitos = true } = {}) {
  const porFonte = await lerFontes(Object.keys(MAPA_FONTES));
  const m = mesclar(porFonte);
  const reqs = comRequisitos ? await lerRequisitosGuardados(m.concursos.map((c) => c.id)) : {};
  return {
    ...m,
    concursos: m.concursos.map((c) => {
      const r = reqs[c.id];
      return { ...c, situacao: situacaoHoje(c, hoje), ...(r?.cargos?.length ? { requisitos: { em: r.em, fonte: "edital", cargos: r.cargos } } : {}) };
    }),
  };
}
