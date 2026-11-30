// Concursos abertos: fontes oficiais (sites das bancas), formato padronizado da lista,
// normalização do que a IA extrai, mescla das fontes e conversão em trilha de estudo.
// Usado tanto no app quanto nas funções de servidor (api/).
import { MAPA_CONCURSOS } from "../data/concursos.js";
import { DISCIPLINAS } from "../data/disciplinas.js";

/** Páginas oficiais em que cada banca lista seus concursos. */
export const FONTES = [
  { id: "cebraspe", banca: "cebraspe", nome: "Cebraspe", urls: ["https://www.cebraspe.org.br/concursos/"], dominios: ["cebraspe.org.br"] },
  { id: "fgv", banca: "fgv", nome: "FGV Conhecimento", urls: ["https://conhecimento.fgv.br/concursos"], dominios: ["fgv.br"] },
  { id: "cesgranrio", banca: "cesgranrio", nome: "Cesgranrio", urls: ["https://www.cesgranrio.org.br/concursos?id=index-205112&ucat=25"], dominios: ["cesgranrio.org.br"] },
  { id: "fcc", banca: "fcc", nome: "FCC", urls: ["https://www.concursosfcc.com.br/concursos/"], dominios: ["concursosfcc.com.br"] },
  { id: "vunesp", banca: "vunesp", nome: "Vunesp", urls: ["https://www.vunesp.com.br/busca/concurso/inscricoes%20abertas", "https://www.vunesp.com.br/busca/concurso/proximo"], dominios: ["vunesp.com.br"] },
  { id: "ibfc", banca: "ibfc", nome: "IBFC", urls: ["https://ibfc.selecao.net.br/index/abertos/"], dominios: ["ibfc.org.br", "selecao.net.br"] },
  { id: "aocp", banca: "aocp", nome: "Instituto AOCP", urls: ["https://www.institutoaocp.org.br/concursos/status/inscricoes-abertas", "https://www.institutoaocp.org.br/concursos/status/em-andamento"], dominios: ["institutoaocp.org.br"] },
];
export const MAPA_FONTES = Object.fromEntries(FONTES.map((f) => [f.id, f]));

export const SITUACOES = {
  inscricoes_abertas: "Inscrições abertas",
  previsto: "Edital publicado",
  em_andamento: "Em andamento",
};
const ORDEM_SITUACAO = { inscricoes_abertas: 0, previsto: 1, em_andamento: 2 };
const ESCOLARIDADES = ["Fundamental", "Médio", "Superior", "Vários", ""];
const MAX_POR_FONTE = 150;

/** Esquema da resposta da IA ao ler a página de uma banca. */
export const SCHEMA_LISTA = {
  type: "object",
  additionalProperties: false,
  required: ["concursos"],
  properties: {
    concursos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["orgao", "nome", "cargos", "situacao", "inscricoes_ate", "vagas", "salario_maximo", "escolaridade", "uf", "link", "tipo"],
        properties: {
          orgao: { type: "string", description: "Sigla ou nome curto do órgão, como aparece na página (ex.: PC PE, TJ-PB, IBGE)." },
          nome: { type: "string", description: "Nome do concurso como a banca escreve." },
          cargos: { type: "array", items: { type: "string" }, description: "Cargos citados na página; vazio se não houver." },
          situacao: { type: "string", enum: ["inscricoes_abertas", "previsto", "em_andamento"] },
          inscricoes_ate: { type: "string", description: "Último dia de inscrição no formato AAAA-MM-DD, ou vazio se a página não informa." },
          vagas: { anyOf: [{ type: "integer" }, { type: "null" }] },
          salario_maximo: { anyOf: [{ type: "number" }, { type: "null" }], description: "Maior salário em reais, se a página informa." },
          escolaridade: { type: "string", enum: ESCOLARIDADES },
          uf: { type: "string", description: "Sigla do estado (ex.: PE), BR para nacional, ou vazio." },
          link: { type: "string", description: "Endereço completo da página do concurso, copiado de um link da página lida." },
          tipo: { type: "string", enum: ["concurso", "processo_seletivo"] },
        },
      },
    },
  },
};

export function instrucoesLista(fonte, hoje) {
  return [
    `Você organiza a lista de concursos públicos de um app de estudos. Hoje é ${hoje}.`,
    `Leia com a ferramenta web_fetch as páginas oficiais da banca ${fonte.nome}: ${fonte.urls.join(" e ")}.`,
    "Devolva os concursos públicos e processos seletivos para cargos e empregos que a página mostra com inscrições abertas, com edital recém-publicado ou em andamento.",
    "Não inclua vestibulares, residências, cursos, exames de certificação ou de suficiência, chamadas internas (para servidores, bancas examinadoras ou fiscais de prova), nem concursos encerrados ou só com resultado final.",
    "Use apenas o que está escrito nas páginas lidas. Não invente datas, vagas, salários nem cargos: deixe vazio ou null quando a página não informa.",
    "O link de cada concurso deve ser copiado de um link presente na página. Se o concurso aparece mais de uma vez, liste uma vez só.",
  ].join("\n");
}

function texto(v, max) {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function slugDoLink(url) {
  const u = new URL(url);
  const caminho = (u.pathname + (u.search || "")).replace(/\/+$/, "").replace(/\/index\.html?$/i, "");
  return caminho.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(-80) || "inicio";
}

function linkValido(link, fonte) {
  try {
    const u = new URL(link);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase();
    if (!fonte.dominios.some((d) => host === d || host.endsWith(`.${d}`))) return null;
    u.protocol = "https:";
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

function dataValida(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return "";
  const d = new Date(`${s}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : s;
}

/** Valida e limpa a lista que a IA extraiu da página de uma banca. */
export function normalizarLista(json, fonte, hoje) {
  const lista = Array.isArray(json?.concursos) ? json.concursos : [];
  const vistos = new Set();
  const saida = [];
  for (const c of lista) {
    const link = linkValido(c?.link, fonte);
    const orgao = texto(c?.orgao, 80);
    const nome = texto(c?.nome, 200);
    if (!link || !(orgao || nome) || !ORDEM_SITUACAO.hasOwnProperty(c?.situacao)) continue;
    const id = `${fonte.id}:${slugDoLink(link)}`;
    if (vistos.has(id)) continue;
    vistos.add(id);
    const vagas = Number.isInteger(c?.vagas) && c.vagas > 0 && c.vagas < 1_000_000 ? c.vagas : null;
    const salario = typeof c?.salario_maximo === "number" && c.salario_maximo > 0 && c.salario_maximo < 200_000 ? Math.round(c.salario_maximo * 100) / 100 : null;
    const uf = texto(c?.uf, 2).toUpperCase();
    let inscricoesAte = dataValida(c?.inscricoes_ate);
    let situacao = c.situacao;
    // inscrição com prazo vencido passa para "em andamento"
    if (situacao === "inscricoes_abertas" && inscricoesAte && inscricoesAte < hoje) situacao = "em_andamento";
    saida.push({
      id,
      fonte: fonte.id,
      banca: fonte.banca,
      orgao: orgao || nome.slice(0, 80),
      nome: nome || orgao,
      cargos: (Array.isArray(c?.cargos) ? c.cargos : []).map((x) => texto(x, 100)).filter(Boolean).slice(0, 12),
      situacao,
      inscricoesAte,
      vagas,
      salario,
      escolaridade: ESCOLARIDADES.includes(c?.escolaridade) ? c.escolaridade : "",
      uf: /^[A-Z]{2}$/.test(uf) ? uf : "",
      link,
      tipo: c?.tipo === "processo_seletivo" ? "processo_seletivo" : "concurso",
      primeiroVisto: hoje,
    });
    if (saida.length >= MAX_POR_FONTE) break;
  }
  return saida;
}

/** Mantém a data em que cada concurso apareceu pela primeira vez (para marcar os novos). */
export function preservarPrimeiroVisto(novos, antigos = []) {
  const mapa = new Map(antigos.map((a) => [a.id, a.primeiroVisto]));
  return novos.map((n) => (mapa.get(n.id) ? { ...n, primeiroVisto: mapa.get(n.id) } : n));
}

export function ordenar(lista) {
  return [...lista].sort((a, b) => {
    const s = ORDEM_SITUACAO[a.situacao] - ORDEM_SITUACAO[b.situacao];
    if (s) return s;
    if (a.inscricoesAte !== b.inscricoesAte) {
      if (!a.inscricoesAte) return 1;
      if (!b.inscricoesAte) return -1;
      return a.inscricoesAte < b.inscricoesAte ? -1 : 1;
    }
    return (b.vagas || 0) - (a.vagas || 0);
  });
}

/** Junta as listas guardadas por fonte: { fonteId: { em, itens, erro } }. */
export function mesclar(porFonte) {
  const itens = [];
  const fontes = [];
  for (const f of FONTES) {
    const r = porFonte[f.id];
    fontes.push({ id: f.id, nome: f.nome, ok: !!r && !r.erro, total: r?.itens?.length || 0, em: r?.em || null, erro: r?.erro || null });
    if (r?.itens) itens.push(...r.itens);
  }
  const datas = fontes.map((f) => f.em).filter(Boolean).sort();
  return { atualizadoEm: datas[datas.length - 1] || null, fontes, concursos: ordenar(itens) };
}

// ---------- Do edital à trilha de estudo ----------

const AREAS = [
  { area: "Bancária", re: /\b(banco|caixa|banese|banestes|banrisul|bnb|basa|brb|bndes|banpar[aá])\b/i, base: "bb-escriturario" },
  { area: "Previdenciária", re: /\b(inss|previd[eê]ncia|funpresp|alprev|iprev|amazonprev|rioprev)\b/i, base: "inss-tecnico" },
  { area: "Fiscal", re: /\b(sefaz|receita|auditor|fiscal|tcu|tce|tcm|tc|cgu|cge|cgm|controladoria|tribunal de contas|fazenda|tributos)\b/i, base: "receita-analista" },
  { area: "Policial", re: /\b(pc|pm|cbm|cbmerj|pf|prf|pol[ií]cia|bombeiro|seap|penal|penitenci[aá]ri[ao]|guarda|per[ií]cia|delegado|investigador|soldado|escriv[aã]o|militar)\b/i, base: "pf-agente" },
  { area: "Tribunais", re: /\b(tj|tjdft|trt|trf|tre|tst|stj|stf|tribunal de justi[cç]a|tribunal regional|justi[cç]a|defensoria|dpe|dpu|mpu|mpe|mp|minist[eé]rio p[uú]blico|not[aá]rios|cart[oó]rio|juiz|magistratura|procuradoria|procurador|pge|pgm)\b/i, base: "tribunais-tecnico" },
];

const ADMINISTRATIVA = [
  { id: "portugues", q: 15 },
  { id: "rlm", q: 10 },
  { id: "informatica", q: 10 },
  { id: "constitucional", q: 10 },
  { id: "administrativo", q: 10 },
  { id: "administracao", q: 5 },
  { id: "etica", q: 5 },
  { id: "arquivologia", q: 5 },
];

export function inferirArea(item) {
  const alvo = `${item.orgao} ${item.nome} ${(item.cargos || []).join(" ")}`;
  for (const a of AREAS) if (a.re.test(alvo)) return a;
  return { area: "Administrativa", base: null };
}

/** Concursos do catálogo que já têm trilha pronta. */
const CORRESPONDENCIAS = [
  [/\binss\b/i, "inss-tecnico"],
  [/banco do brasil|\bbb\b/i, "bb-escriturario"],
  [/caixa econ[oô]mica|\bcaixa\b/i, "caixa-tecnico"],
  [/pol[ií]cia federal|^\s*pf\b/i, "pf-agente"],
  [/rodovi[aá]ria federal|\bprf\b/i, "prf-policial"],
  [/\bcorreios\b/i, "correios-carteiro"],
  [/receita federal|\brfb\b/i, "receita-analista"],
  [/\btj[ -]?sp\b|tribunal de justi[cç]a (do estado )?de s[aã]o paulo/i, "tjsp-escrevente"],
];

export function correspondenciaCatalogo(item) {
  const alvo = `${item.orgao} ${item.nome}`;
  for (const [re, id] of CORRESPONDENCIAS) if (re.test(alvo) && MAPA_CONCURSOS[id]) return id;
  return null;
}

/** Dados para criar um destino sob medida a partir de um concurso aberto. */
export function paraDestino(item, cargoEscolhido = "") {
  const { area, base } = inferirArea(item);
  const disciplinas = base && MAPA_CONCURSOS[base] ? MAPA_CONCURSOS[base].disciplinas.map((d) => ({ ...d })) : ADMINISTRATIVA.map((d) => ({ ...d }));
  const cargo = cargoEscolhido || (item.cargos?.length === 1 ? item.cargos[0] : item.cargos?.length ? `${item.cargos[0]} e outros` : item.nome);
  return {
    orgao: item.orgao,
    cargo: texto(cargo, 120),
    banca: item.banca,
    area,
    escolaridade: item.escolaridade === "Vários" ? "" : item.escolaridade,
    disciplinas,
    editalUrl: item.link,
    abertoId: item.id,
    ultimoEdital: SITUACOES[item.situacao],
  };
}

export function filtrar(lista, { busca = "", banca = "", uf = "", situacao = "", area = "" } = {}) {
  const termos = busca.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).filter(Boolean);
  return lista.filter((c) => {
    if (banca && c.banca !== banca) return false;
    if (uf && c.uf !== uf) return false;
    if (situacao && c.situacao !== situacao) return false;
    if (area && inferirArea(c).area !== area) return false;
    if (!termos.length) return true;
    const alvo = `${c.orgao} ${c.nome} ${c.cargos.join(" ")} ${c.uf}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return termos.every((t) => alvo.includes(t));
  });
}

/** Situação de hoje: prazo de inscrição vencido vira "em andamento". */
export function situacaoHoje(item, hoje) {
  return item.situacao === "inscricoes_abertas" && item.inscricoesAte && item.inscricoesAte < hoje ? "em_andamento" : item.situacao;
}

export function diasPara(dataISO, hoje) {
  if (!dataISO) return null;
  return Math.round((new Date(`${dataISO}T12:00:00Z`) - new Date(`${hoje}T12:00:00Z`)) / 86400000);
}

// ---------- Leitura do edital pela IA ----------

export const IDS_DISCIPLINAS = DISCIPLINAS.map((d) => d.id);

export const SCHEMA_EDITAL = {
  type: "object",
  additionalProperties: false,
  required: ["encontrou_edital", "orgao", "cargo", "data_prova", "inscricoes_ate", "escolaridade", "disciplinas", "materias_fora_do_app", "observacoes"],
  properties: {
    encontrou_edital: { type: "boolean", description: "true se conseguiu ler o edital ou o conteúdo programático." },
    orgao: { type: "string" },
    cargo: { type: "string", description: "Cargo cujas matérias foram listadas." },
    data_prova: { type: "string", description: "Data da prova objetiva no formato AAAA-MM-DD, ou vazio." },
    inscricoes_ate: { type: "string", description: "Último dia de inscrição no formato AAAA-MM-DD, ou vazio." },
    escolaridade: { type: "string", enum: ESCOLARIDADES },
    disciplinas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "questoes"],
        properties: {
          id: { type: "string", enum: IDS_DISCIPLINAS },
          questoes: { type: "integer", description: "Número de questões ou itens da matéria na prova objetiva (estime se o edital só der o total)." },
        },
      },
    },
    materias_fora_do_app: { type: "array", items: { type: "string" }, description: "Matérias do edital que não correspondem a nenhuma da lista." },
    observacoes: { type: "string", description: "Uma ou duas frases úteis ao candidato (ex.: prova discursiva, TAF)." },
  },
};

export function instrucoesEdital({ url, cargo, hoje }) {
  const nomes = DISCIPLINAS.map((d) => `${d.id} = ${d.nome}`).join("; ");
  return {
    sistema: [
      "Você lê editais de concursos públicos brasileiros para um app de estudos.",
      "Use a ferramenta web_fetch para abrir a página indicada e, se ela trouxer o link do edital (PDF), abra o edital.",
      "Encontre o conteúdo programático e o quadro de provas do cargo pedido (ou do principal cargo, se nenhum for pedido).",
      `Associe cada matéria do edital a uma destas matérias do app: ${nomes}.`,
      "Use só o que está no edital. Datas no formato AAAA-MM-DD. Deixe vazio o que o edital não informa.",
    ].join("\n"),
    usuario: `Hoje é ${hoje}. Página do concurso: ${url}\nCargo: ${cargo || "(o principal)"}`,
  };
}

export function normalizarEdital(json) {
  const porId = new Map();
  for (const d of Array.isArray(json?.disciplinas) ? json.disciplinas : []) {
    if (!IDS_DISCIPLINAS.includes(d?.id)) continue;
    const q = Number.isInteger(d.questoes) && d.questoes > 0 && d.questoes < 500 ? d.questoes : 5;
    porId.set(d.id, (porId.get(d.id) || 0) + q);
  }
  return {
    encontrou: json?.encontrou_edital === true && porId.size > 0,
    orgao: texto(json?.orgao, 120),
    cargo: texto(json?.cargo, 160),
    dataProva: dataValida(json?.data_prova),
    inscricoesAte: dataValida(json?.inscricoes_ate),
    escolaridade: ESCOLARIDADES.includes(json?.escolaridade) && json.escolaridade !== "Vários" ? json.escolaridade : "",
    disciplinas: [...porId].map(([id, q]) => ({ id, q })).sort((a, b) => b.q - a.q),
    foraDoApp: (Array.isArray(json?.materias_fora_do_app) ? json.materias_fora_do_app : []).map((x) => texto(x, 80)).filter(Boolean).slice(0, 15),
    observacoes: texto(json?.observacoes, 400),
  };
}

