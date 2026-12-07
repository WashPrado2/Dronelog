// Leitura de páginas pela IA (Claude com a ferramenta web_fetch) e armazenamento da lista de
// concursos por banca no Redis. Arquivos com "_" no início não viram rotas na Vercel.
import { ErroIA, MODELO, cliente as clienteIA, erroParaResposta, textoFinal } from "./_claude.js";
import { MAPA_FONTES, SCHEMA_LISTA, instrucoesLista, normalizarLista, mesclar, situacaoHoje } from "../src/lib/abertos.js";
import { SCHEMA_REQUISITOS, instrucoesRequisitos, normalizarRequisitos } from "../src/lib/requisitos.js";
import { redis } from "./_redis.js";
import { htmlParaTexto, impressaoDigital } from "../src/lib/textoPagina.js";

export class ErroLeitura extends ErroIA {}

/** Pergunta ao Claude, deixando que ele abra páginas com web_fetch, e devolve o JSON do esquema. */
export async function perguntarComWeb({ sistema, usuario, schema, dominios = null, maxUsos = 3, maxConteudo = 30000, effort = "low" }) {
  const ferramenta = { type: "web_fetch_20260209", name: "web_fetch", max_uses: maxUsos, max_content_tokens: maxConteudo };
  if (dominios) ferramenta.allowed_domains = dominios;
  const messages = [{ role: "user", content: usuario }];
  for (let rodada = 0; rodada < 4; rodada++) {
    const resposta = await clienteIA(270_000).beta.messages.create({
      model: MODELO,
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
    const texto = textoFinal(resposta.content);
    if (!texto.trim()) throw new ErroLeitura("A IA não devolveu a lista.");
    return JSON.parse(texto);
  }
  throw new ErroLeitura("A leitura demorou demais.", 504);
}

export { erroParaResposta };

/** Data de hoje no horário de Brasília (AAAA-MM-DD). */
export function hojeBrasilia(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Pede à IA o JSON a partir de um texto já baixado (sem ferramentas: mais barato e rápido). */
export async function perguntarComTexto({ sistema, usuario, schema, modelo = process.env.MODELO_EXTRACAO || MODELO, effort = "low" }) {
  const pedido = {
    model: modelo,
    max_tokens: 16000,
    output_config: { effort, format: { type: "json_schema", schema } },
    system: sistema,
    messages: [{ role: "user", content: usuario }],
  };
  // os modelos Haiku não têm a troca automática de modelo em caso de recusa
  const resposta = modelo.startsWith("claude-haiku")
    ? await clienteIA(270_000).messages.create(pedido)
    : await clienteIA(270_000).beta.messages.create({ ...pedido, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
  if (resposta.stop_reason === "refusal") throw new ErroLeitura("A IA não leu esta página.", 422);
  if (resposta.stop_reason === "max_tokens") throw new ErroLeitura("A leitura veio incompleta. Tente novamente.");
  const texto = textoFinal(resposta.content);
  if (!texto.trim()) throw new ErroLeitura("A IA não devolveu a lista.");
  return JSON.parse(texto);
}

/** Baixa uma página e devolve o texto com os links. Lança erro se o site bloquear ou falhar. */
export async function baixarPagina(url) {
  const r = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; RotaConcursosBot/1.0)", "accept-language": "pt-BR,pt;q=0.9", accept: "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const html = await r.text();
  return htmlParaTexto(html, r.url || url);
}

const SETE_DIAS = 7 * 86400000;

/**
 * Lista de uma banca. Primeiro o servidor baixa as páginas: se não mudaram desde a última vez,
 * reaproveita a lista sem chamar a IA. Se mudaram, a IA lê o texto. Se o site bloquear o
 * servidor (ou a página só aparece com JavaScript), a IA abre as páginas com web_fetch.
 */
/** Diários oficiais municipais (API do Querido Diário): editais de abertura publicados na última semana. */
async function coletarDiario(fonte, hoje, anterior) {
  const desde = new Date(Date.now() - SETE_DIAS).toISOString().slice(0, 10);
  const url = `${fonte.api}?${new URLSearchParams({
    querystring: '"edital de abertura" "concurso público"',
    published_since: desde,
    size: "60",
    excerpt_size: "500",
    number_of_excerpts: "2",
    sort_by: "descending_date",
  })}`;
  const r = await fetch(url, { headers: { accept: "application/json", "user-agent": "RotaConcursosBot/1.0" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new ErroLeitura(`Diários oficiais indisponíveis (HTTP ${r.status}).`);
  const j = await r.json();
  const diarios = Array.isArray(j?.gazettes) ? j.gazettes : [];
  // formato conhecido da API; se mudar, a IA recebe o JSON bruto
  const texto = diarios.length
    ? diarios.map((g) => `# ${g.territory_name || "?"}/${g.state_code || "?"} · ${g.date || ""}\nLink: [${g.url || g.txt_url || ""}]\n${(Array.isArray(g.excerpts) ? g.excerpts : []).join("\n…\n")}`).join("\n\n")
    : JSON.stringify(j).slice(0, 60000);
  const hash = await impressaoDigital(texto);
  // editais de semanas anteriores continuam enquanto a inscrição não acaba (ou por 30 dias)
  const corte = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const antigos = (anterior?.itens || []).filter((c) => (c.inscricoesAte ? c.inscricoesAte >= hoje : c.primeiroVisto >= corte));
  if (anterior?.hash === hash && anterior.itens?.length) return { itens: anterior.itens, hash, via: "sem_mudanca" };
  let novos = [];
  if (texto.trim().length > 50) {
    const json = await perguntarComTexto({ sistema: instrucoesLista(fonte, hoje, "diario"), usuario: texto.slice(0, 80000), schema: SCHEMA_LISTA });
    novos = normalizarLista(json, fonte, hoje);
  }
  const ids = new Set(novos.map((c) => c.id));
  return { itens: [...novos, ...antigos.filter((c) => !ids.has(c.id))], hash, via: "texto" };
}

export async function coletarFonte(fonte, hoje, anterior = null) {
  if (fonte.tipo === "diario") return coletarDiario(fonte, hoje, anterior);
  let textos = null;
  try {
    textos = await Promise.all(fonte.urls.map(baixarPagina));
  } catch {
    textos = null;
  }
  if (textos && textos.join("").length > 300) {
    const hash = await impressaoDigital(textos.join("\n"));
    const recente = anterior?.em && Date.now() - new Date(anterior.em).getTime() < SETE_DIAS;
    if (anterior?.hash === hash && anterior.itens?.length && recente) return { itens: anterior.itens, hash, via: "sem_mudanca" };
    const json = await perguntarComTexto({
      sistema: instrucoesLista(fonte, hoje, "texto"),
      usuario: textos.map((t, i) => `=== Página ${fonte.urls[i]} ===\n${t}`).join("\n\n"),
      schema: SCHEMA_LISTA,
    });
    const itens = normalizarLista(json, fonte, hoje);
    if (itens.length) return { itens, hash, via: "texto" };
  }
  const json = await perguntarComWeb({
    sistema: instrucoesLista(fonte, hoje),
    usuario: `Liste os concursos das páginas: ${fonte.urls.join(" ")}`,
    schema: SCHEMA_LISTA,
    dominios: fonte.dominios,
    maxUsos: fonte.urls.length + 1,
  });
  return { itens: normalizarLista(json, fonte, hoje), hash: null, via: "web_fetch" };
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
