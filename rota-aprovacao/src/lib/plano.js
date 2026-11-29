// Plano de estudos: progresso por tópico e recomendação do que estudar primeiro.
import { getDisciplina } from "../data/disciplinas.js";
import { taxaAcerto } from "./simulado.js";

export const ETAPAS = [
  { id: "aula", rotulo: "Assistir à aula", feito: "Aula assistida" },
  { id: "leitura", rotulo: "Ler a lei e o resumo", feito: "Leitura feita" },
  { id: "questoes", rotulo: "Resolver questões", feito: "Questões feitas" },
];

export function chaveTopico(d, t) {
  return `${d}.${t}`;
}

export function progressoTopico(progresso, d, t) {
  const p = progresso[chaveTopico(d, t)] || {};
  const feitas = ETAPAS.filter((e) => p[e.id]).length;
  return feitas / ETAPAS.length;
}

export function progressoDisciplina(progresso, discId) {
  const disc = getDisciplina(discId);
  if (!disc) return 0;
  const soma = disc.topicos.reduce((s, t) => s + progressoTopico(progresso, discId, t.id), 0);
  return soma / disc.topicos.length;
}

export function progressoConcurso(progresso, concurso) {
  const total = concurso.disciplinas.reduce((s, d) => s + d.q, 0) || 1;
  return concurso.disciplinas.reduce((s, d) => s + progressoDisciplina(progresso, d.id) * d.q, 0) / total;
}

/**
 * Lista todos os tópicos do concurso com uma nota de prioridade.
 * Quanto maior a prioridade, mais cedo o tópico deve ser estudado:
 *  - disciplinas com mais questões na prova pesam mais;
 *  - tópicos ainda não estudados sobem;
 *  - tópicos com baixo acerto nos simulados sobem.
 */
export function topicosPriorizados(concurso, progresso, stats) {
  const totalQ = concurso.disciplinas.reduce((s, d) => s + d.q, 0) || 1;
  const lista = [];
  for (const cd of concurso.disciplinas) {
    const disc = getDisciplina(cd.id);
    if (!disc) continue;
    const peso = cd.q / totalQ;
    for (const t of disc.topicos) {
      const p = progressoTopico(progresso, cd.id, t.id);
      const s = stats?.porTopico?.[chaveTopico(cd.id, t.id)];
      const acerto = s && s.total >= 2 ? taxaAcerto(s) : null;
      const fatorDesempenho = acerto === null ? 0.5 : 1 - acerto;
      const prioridade = peso * (0.6 * (1 - p) + 0.4 * fatorDesempenho);
      let motivo;
      if (acerto !== null && acerto < 0.6) motivo = `Acerto de ${Math.round(acerto * 100)}% nos simulados`;
      else if (p === 0) motivo = cd.q >= 15 ? `Matéria com peso alto (≈${cd.q} questões)` : "Ainda não estudado";
      else if (p < 1) motivo = "Estudo iniciado — continue";
      else if (acerto !== null) motivo = `Revisão — acerto de ${Math.round(acerto * 100)}%`;
      else motivo = "Concluído — faça questões para fixar";
      lista.push({ d: cd.id, t: t.id, disciplina: disc, topico: t, progresso: p, acerto, prioridade, motivo, pesoQ: cd.q });
    }
  }
  return lista.sort((a, b) => b.prioridade - a.prioridade);
}

export function diasAte(dataISO) {
  if (!dataISO) return null;
  const alvo = new Date(dataISO + "T00:00:00");
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((alvo - hoje) / 86400000);
}
