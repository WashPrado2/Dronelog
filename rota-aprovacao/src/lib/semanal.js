// Simulado da semana: a mesma prova para todos que estudam para o mesmo concurso e banca,
// montada com sorteio "semeado" (mesma semente, mesmas questões) e só com questões do banco do app.
import { montarSimulado } from "./simulado.js";
import { segundaDaSemana } from "./datas.js";

export const TAMANHO_SEMANAL = 20;

function hashTexto(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rndSemeado(semente) {
  let a = hashTexto(String(semente));
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function chaveSemanal(concurso) {
  return `${concurso.id}:${concurso.banca}`.replace(/[^a-z0-9:_-]/gi, "_").slice(0, 120);
}

export function montarSemanal({ concurso, banco, hoje }) {
  const semana = segundaDaSemana(hoje);
  const chave = chaveSemanal(concurso);
  const doApp = banco.filter((q) => q.origem === "banco");
  const prova = montarSimulado({
    concurso,
    bancaId: concurso.banca,
    total: TAMANHO_SEMANAL,
    disciplinas: concurso.disciplinas.map((d) => d.id),
    banco: doApp,
    modo: "prova",
    cronometro: true,
    rnd: rndSemeado(`${semana}|${chave}`),
  });
  return { ...prova, semanal: { semana, chave } };
}
