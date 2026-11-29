// Registro de atividade diária, sequência de dias e meta.
// Estado: { [AAAA-MM-DD]: { questoes, etapas, revisoes, provas } }
import { somarDias } from "./datas.js";

const CAMPOS = ["questoes", "etapas", "revisoes", "provas"];
const DIAS_GUARDADOS = 400;

export function registrar(atividade, campo, qtd, hoje) {
  if (!CAMPOS.includes(campo) || !qtd) return atividade;
  const dia = { questoes: 0, etapas: 0, revisoes: 0, provas: 0, ...(atividade[hoje] || {}) };
  dia[campo] += qtd;
  const novo = { ...atividade, [hoje]: dia };
  const dias = Object.keys(novo).sort();
  if (dias.length > DIAS_GUARDADOS) for (const d of dias.slice(0, dias.length - DIAS_GUARDADOS)) delete novo[d];
  return novo;
}

export function totalDoDia(dia) {
  if (!dia) return 0;
  return CAMPOS.reduce((s, c) => s + (dia[c] || 0), 0);
}

/** Dias seguidos com estudo. Se hoje ainda não teve estudo, a sequência de ontem continua valendo. */
export function sequencia(atividade, hoje) {
  const hojeFeito = totalDoDia(atividade[hoje]) > 0;
  let dia = hojeFeito ? hoje : somarDias(hoje, -1);
  let n = 0;
  while (totalDoDia(atividade[dia]) > 0) {
    n += 1;
    dia = somarDias(dia, -1);
  }
  return { dias: n, hojeFeito };
}

export function recorde(atividade) {
  const dias = Object.keys(atividade).filter((d) => totalDoDia(atividade[d]) > 0).sort();
  let melhor = 0, atual = 0, anterior = null;
  for (const d of dias) {
    atual = anterior && somarDias(anterior, 1) === d ? atual + 1 : 1;
    melhor = Math.max(melhor, atual);
    anterior = d;
  }
  return melhor;
}

/** Meta diária em questões respondidas. */
export function metaDoDia(atividade, meta, hoje) {
  const feito = atividade[hoje]?.questoes || 0;
  const alvo = Math.max(1, meta || 20);
  return { feito, alvo, pct: Math.min(1, feito / alvo), cumprida: feito >= alvo };
}

/** Últimos `n` dias (do mais antigo ao mais recente), para o calendário de atividade. */
export function ultimosDias(atividade, n, hoje) {
  const lista = [];
  for (let i = n - 1; i >= 0; i--) {
    const dia = somarDias(hoje, -i);
    lista.push({ dia, total: totalDoDia(atividade[dia]), questoes: atividade[dia]?.questoes || 0 });
  }
  return lista;
}
