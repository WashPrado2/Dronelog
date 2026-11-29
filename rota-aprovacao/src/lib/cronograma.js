// Cronograma semanal automático (ciclo de estudos).
// A partir das horas disponíveis em cada dia, monta blocos de estudo por matéria
// (na proporção do peso no edital, do que falta e dos erros), blocos de revisão e um simulado.
import { getDisciplina } from "../data/disciplinas.js";
import { ETAPAS, progressoDisciplina, topicosPriorizados } from "./plano.js";
import { distribuir, taxaAcerto } from "./simulado.js";
import { DIAS_SEMANA, dataDoDia } from "./datas.js";

export const CONFIG_PADRAO = {
  horas: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 3, 0: 0 },
  bloco: 50,
  diaSimulado: 6,
};

export function blocosPorDia(config) {
  const r = {};
  for (const d of DIAS_SEMANA) r[d.id] = Math.max(0, Math.floor(((config.horas?.[d.id] || 0) * 60) / (config.bloco || 50)));
  return r;
}

/** Etapas que ainda faltam em cada matéria, na ordem de prioridade dos assuntos. */
function filasDeEstudo(concurso, progresso, stats) {
  const filas = {};
  for (const x of topicosPriorizados(concurso, progresso, stats)) {
    const feito = progresso[`${x.d}.${x.t}`] || {};
    filas[x.d] ??= [];
    for (const e of ETAPAS) if (!feito[e.id]) filas[x.d].push({ d: x.d, t: x.t, etapa: e.id, topico: x.topico.nome });
  }
  return filas;
}

export function gerarSemana({ concurso, progresso, stats, revisoesPendentes = 0, config = CONFIG_PADRAO, segunda }) {
  const cap = blocosPorDia(config);
  const ordemDias = DIAS_SEMANA.map((d) => d.id).filter((id) => cap[id] > 0);
  const total = ordemDias.reduce((s, id) => s + cap[id], 0);
  if (!total) return { segunda, blocos: [], resumo: { total: 0, estudo: 0, revisao: 0, simulado: 0 } };

  // 1) simulado semanal
  const vagas = { ...cap };
  const simulado = total >= 6 ? 1 : 0;
  const diaSim = simulado ? (vagas[config.diaSimulado] > 0 ? config.diaSimulado : ordemDias[ordemDias.length - 1]) : null;
  if (simulado) vagas[diaSim] -= 1;

  // 2) revisões (~20% dos blocos; ao menos 1 se houver revisões pendentes)
  let revisoes = Math.round(total * 0.2);
  if (revisoesPendentes > 0) revisoes = Math.max(1, revisoes);
  revisoes = Math.min(revisoes, total - simulado);
  const diasRevisao = [];
  for (let i = 0, guarda = 0; diasRevisao.length < revisoes && guarda < 100; i++, guarda++) {
    const id = ordemDias[i % ordemDias.length];
    if (vagas[id] > 0) {
      vagas[id] -= 1;
      diasRevisao.push(id);
    }
  }

  // 3) blocos de estudo distribuídos por matéria
  const estudo = Object.values(vagas).reduce((s, n) => s + n, 0);
  const filas = filasDeEstudo(concurso, progresso, stats);
  const pesos = concurso.disciplinas.map((cd) => {
    const p = progressoDisciplina(progresso, cd.id);
    const a = taxaAcerto(stats?.porDisciplina?.[cd.id]);
    const fraqueza = a !== null && a < 0.6 ? 0.5 : 0;
    return { id: cd.id, q: Math.max(1, Math.round(cd.q * (0.4 + (1 - p)) * (1 + fraqueza) * 10)) };
  });
  const capacidade = Object.fromEntries(pesos.map((p) => [p.id, (filas[p.id] || []).length]));
  const alvo = distribuir(estudo, pesos, capacidade);
  const filasUsadas = Object.fromEntries(Object.entries(alvo).map(([d, n]) => [d, (filas[d] || []).slice(0, n)]));

  // 4) intercalar matérias ao longo da semana, sem repetir a mesma em sequência
  const blocos = [];
  let ultima = null;
  const restantes = () => Object.entries(filasUsadas).filter(([, f]) => f.length).sort((a, b) => b[1].length - a[1].length);
  for (const id of ordemDias) {
    let ordem = 0;
    const data = dataDoDia(segunda, id);
    const nRev = diasRevisao.filter((x) => x === id).length;
    for (let i = 0; i < nRev; i++) blocos.push({ id: `${data}-${ordem}`, dia: id, data, ordem: ordem++, tipo: "revisao", minutos: config.bloco });
    for (let i = 0; i < vagas[id]; i++) {
      const lista = restantes();
      if (!lista.length) break;
      const escolha = lista.find(([d]) => d !== ultima) || lista[0];
      const b = escolha[1].shift();
      ultima = escolha[0];
      blocos.push({ id: `${data}-${ordem}`, dia: id, data, ordem: ordem++, tipo: "estudo", minutos: config.bloco, ...b });
    }
    if (id === diaSim) blocos.push({ id: `${data}-${ordem}`, dia: id, data, ordem: ordem++, tipo: "simulado", minutos: config.bloco });
  }

  const porDisciplina = {};
  for (const b of blocos) if (b.tipo === "estudo") porDisciplina[b.d] = (porDisciplina[b.d] || 0) + 1;
  return {
    segunda,
    blocos,
    resumo: {
      total: blocos.length,
      estudo: blocos.filter((b) => b.tipo === "estudo").length,
      revisao: blocos.filter((b) => b.tipo === "revisao").length,
      simulado: blocos.filter((b) => b.tipo === "simulado").length,
      porDisciplina,
    },
  };
}

/** Previsão: no ritmo do cronograma, em quantas semanas o edital fica pronto. */
export function previsao({ concurso, progresso, config = CONFIG_PADRAO, diasAteProva = null }) {
  let restantes = 0;
  for (const cd of concurso.disciplinas) {
    for (const t of getDisciplina(cd.id)?.topicos || []) {
      const f = progresso[`${cd.id}.${t.id}`] || {};
      restantes += ETAPAS.filter((e) => !f[e.id]).length;
    }
  }
  const cap = blocosPorDia(config);
  const total = Object.values(cap).reduce((s, n) => s + n, 0);
  const porSemana = Math.max(0, total - (total >= 6 ? 1 : 0) - Math.round(total * 0.2));
  const semanas = porSemana ? Math.ceil(restantes / porSemana) : null;
  const semanasAteProva = diasAteProva !== null && diasAteProva >= 0 ? Math.floor(diasAteProva / 7) : null;
  return {
    restantes,
    porSemana,
    semanas,
    semanasAteProva,
    cabe: semanas === null || semanasAteProva === null ? null : semanas <= semanasAteProva,
  };
}
