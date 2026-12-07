// Montagem e correção de simulados no formato de cada banca.
import { getBanca } from "../data/bancas.js";
import { TEXTOS } from "../data/questoes/index.js";

export function embaralhar(lista, rnd = Math.random) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const RE_ASSINALE = /,?\s*assinale a alternativa correta\.?\s*$/i;

function textoBase(q) {
  if (q.texto) return q.texto;
  if (q.tx) return TEXTOS[q.tx] || null;
  return null;
}

function maiuscula(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Uma questão de múltipla escolha pode virar item Certo/Errado se o enunciado
 * termina em ":" (a alternativa completa a frase) ou se é do tipo
 * "assinale a alternativa correta" (cada alternativa é uma afirmação). */
export function podeVirarCE(q) {
  if (typeof q.ce === "string") return true;
  if (!Array.isArray(q.o) || !q.q) return false;
  const s = q.q.trim();
  return s.endsWith(":") || RE_ASSINALE.test(s);
}

export function montarAfirmacao(q, alternativa) {
  const s = q.q.trim();
  if (s.endsWith(":")) return { contexto: null, afirmacao: `${s} ${alternativa}` };
  const ctx = s.replace(RE_ASSINALE, "").trim();
  return {
    contexto: ctx ? `${ctx}, julgue o item a seguir.` : "Julgue o item a seguir.",
    afirmacao: maiuscula(alternativa),
  };
}

export function paraItemCE(q, rnd = Math.random) {
  const base = { uid: `${q.id}:ce`, fonte: q.id, d: q.d, t: q.t, tipo: "ce", texto: textoBase(q), explicacao: q.e, origem: q.origem };
  if (typeof q.ce === "string") {
    return { ...base, contexto: null, afirmacao: q.ce, gabarito: !!q.g, correcao: null };
  }
  const usarCorreta = rnd() < 0.5;
  const alt = usarCorreta ? q.o[0] : q.o[1 + Math.floor(rnd() * (q.o.length - 1))];
  const { contexto, afirmacao } = montarAfirmacao(q, alt);
  return {
    ...base,
    contexto,
    afirmacao,
    gabarito: usarCorreta,
    correcao: usarCorreta ? null : montarAfirmacao(q, q.o[0]).afirmacao,
  };
}

export function paraItemME(q, nAlt = 5, rnd = Math.random) {
  const erradas = embaralhar(q.o.slice(1), rnd).slice(0, Math.max(1, nAlt - 1));
  const alternativas = embaralhar([q.o[0], ...erradas], rnd);
  return {
    uid: `${q.id}:me`,
    fonte: q.id,
    d: q.d,
    t: q.t,
    tipo: "me",
    texto: textoBase(q),
    enunciado: q.q,
    alternativas,
    correta: alternativas.indexOf(q.o[0]),
    explicacao: q.e,
    origem: q.origem,
  };
}

export function serveParaFormato(q, formato, nAlt = 5) {
  if (formato === "ce") return podeVirarCE(q);
  return Array.isArray(q.o) && q.o.length >= Math.min(nAlt, 4);
}

/** Distribui `total` questões entre disciplinas proporcionalmente ao peso,
 * respeitando a quantidade disponível em cada uma (maiores restos). */
export function distribuir(total, pesos, capacidade) {
  const alvo = Object.fromEntries(pesos.map((p) => [p.id, 0]));
  let restante = total;
  let ativos = pesos.filter((p) => (capacidade[p.id] || 0) > 0 && p.q > 0);
  while (restante > 0 && ativos.length) {
    const soma = ativos.reduce((s, p) => s + p.q, 0);
    const partes = ativos.map((p) => ({ id: p.id, exato: (restante * p.q) / soma }));
    let alocado = 0;
    for (const pt of partes) {
      const livre = capacidade[pt.id] - alvo[pt.id];
      const n = Math.min(livre, Math.floor(pt.exato));
      alvo[pt.id] += n;
      alocado += n;
      pt.resto = pt.exato - Math.floor(pt.exato);
    }
    restante -= alocado;
    const ordem = partes
      .filter((pt) => capacidade[pt.id] - alvo[pt.id] > 0)
      .sort((a, b) => b.resto - a.resto);
    for (const pt of ordem) {
      if (restante <= 0) break;
      alvo[pt.id] += 1;
      restante -= 1;
    }
    ativos = ativos.filter((p) => capacidade[p.id] - alvo[p.id] > 0);
  }
  return alvo;
}

/**
 * Monta um simulado.
 * @param {object} o
 * @param {object} o.concurso   concurso resolvido ({ id, nome, disciplinas: [{id,q}] })
 * @param {string} o.bancaId
 * @param {number} o.total      quantidade desejada de questões
 * @param {string[]} o.disciplinas ids das disciplinas incluídas
 * @param {Set<string>|null} o.topicos  se informado, só tópicos "disc.top" deste conjunto
 * @param {object[]} o.banco    questões disponíveis (banco do app + IA)
 * @param {"prova"|"treino"} o.modo
 * @param {boolean} o.cronometro
 */
export function montarSimulado({ concurso, bancaId, total, disciplinas, topicos = null, banco, modo = "prova", cronometro = true, rnd = Math.random }) {
  const banca = getBanca(bancaId);
  const formato = banca.formato;
  const nAlt = banca.alternativas;
  const pesos = concurso.disciplinas.filter((x) => disciplinas.includes(x.id));
  const pools = {};
  for (const p of pesos) {
    const candidatas = banco.filter(
      (q) => q.d === p.id && serveParaFormato(q, formato, nAlt) && (!topicos || topicos.has(`${q.d}.${q.t}`))
    );
    // questões da IA primeiro (mais novas), depois o banco; dentro de cada grupo, aleatório
    const ia = embaralhar(candidatas.filter((q) => q.origem === "ia"), rnd);
    const outras = embaralhar(candidatas.filter((q) => q.origem !== "ia"), rnd);
    pools[p.id] = [...ia, ...outras];
  }
  const capacidade = Object.fromEntries(Object.entries(pools).map(([k, v]) => [k, v.length]));
  const alvo = distribuir(total, pesos, capacidade);
  const itens = [];
  for (const p of pesos) {
    const escolhidas = embaralhar(pools[p.id].slice(0, alvo[p.id] || 0), rnd);
    for (const q of escolhidas) itens.push(formato === "ce" ? paraItemCE(q, rnd) : paraItemME(q, nAlt, rnd));
  }
  const disponivel = Object.values(capacidade).reduce((s, n) => s + n, 0);
  return {
    id: `sim-${Date.now().toString(36)}-${Math.floor(rnd() * 1e6).toString(36)}`,
    criadoEm: new Date().toISOString(),
    concursoId: concurso.id,
    concursoNome: concurso.nome,
    banca: banca.id,
    formato,
    nAlt,
    penalidade: banca.penalidade,
    modo,
    duracaoMin: cronometro ? Math.max(5, Math.ceil(itens.length * banca.minutosPorQuestao)) : null,
    itens,
    respostas: {},
    marcadas: {},
    inicio: Date.now(),
    atual: 0,
    pedido: total,
    disponivel,
  };
}

export function acertou(item, resposta) {
  if (resposta === undefined || resposta === null) return null;
  return item.tipo === "ce" ? resposta === item.gabarito : resposta === item.correta;
}

export function corrigir(prova, agora = Date.now()) {
  let certas = 0, erradas = 0, brancos = 0;
  const porDisciplina = {};
  const porTopico = {};
  const itens = prova.itens.map((item) => {
    const resposta = prova.respostas[item.uid];
    const r = acertou(item, resposta);
    const dk = item.d, tk = `${item.d}.${item.t}`;
    porDisciplina[dk] ??= { c: 0, e: 0, b: 0, total: 0 };
    porTopico[tk] ??= { c: 0, e: 0, b: 0, total: 0 };
    for (const alvo of [porDisciplina[dk], porTopico[tk]]) {
      alvo.total += 1;
      if (r === true) alvo.c += 1;
      else if (r === false) alvo.e += 1;
      else alvo.b += 1;
    }
    if (r === true) certas += 1;
    else if (r === false) erradas += 1;
    else brancos += 1;
    return { ...item, resposta: resposta ?? null, resultado: r };
  });
  const total = itens.length;
  const nota = prova.penalidade ? certas - erradas : certas;
  return {
    id: prova.id,
    data: new Date(agora).toISOString(),
    concursoId: prova.concursoId,
    concursoNome: prova.concursoNome,
    banca: prova.banca,
    formato: prova.formato,
    penalidade: prova.penalidade,
    modo: prova.modo,
    revisao: Boolean(prova.revisao),
    semanal: prova.semanal || null,
    total,
    certas,
    erradas,
    brancos,
    nota,
    percentual: total ? Math.round((certas / total) * 100) : 0,
    duracaoSeg: Math.round((agora - prova.inicio) / 1000),
    porDisciplina,
    porTopico,
    itens,
  };
}

/** Agrega o histórico de simulados por tópico e por disciplina. */
export function estatisticas(historico) {
  const porTopico = {};
  const porDisciplina = {};
  for (const r of historico) {
    for (const [k, v] of Object.entries(r.porTopico || {})) {
      porTopico[k] ??= { c: 0, e: 0, b: 0, total: 0 };
      for (const f of ["c", "e", "b", "total"]) porTopico[k][f] += v[f];
    }
    for (const [k, v] of Object.entries(r.porDisciplina || {})) {
      porDisciplina[k] ??= { c: 0, e: 0, b: 0, total: 0 };
      for (const f of ["c", "e", "b", "total"]) porDisciplina[k][f] += v[f];
    }
  }
  return { porTopico, porDisciplina };
}

export function taxaAcerto(s) {
  if (!s || !s.total) return null;
  return s.c / s.total;
}
