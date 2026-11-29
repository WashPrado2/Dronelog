// Revisão espaçada: o que você erra volta em 1, 7 e 30 dias.
// Estado: { [chave]: { tipo: "q"|"t", id, d, t, n, proxima, acertos, erros, criado } }
//   tipo "q" = questão (chave "q:<id da questão>"), tipo "t" = assunto (chave "t:<d>.<t>")
//   n = quantas revisões já foram vencidas (0, 1, 2); ao vencer a 3ª, sai da fila.
import { somarDias } from "./datas.js";

export const INTERVALOS = [1, 7, 30];

export function chaveQuestao(id) {
  return `q:${id}`;
}

export function chaveTopico(d, t) {
  return `t:${d}.${t}`;
}

/** Errou (ou deixou em branco): volta amanhã e recomeça a escada. */
export function agendarErro(estado, { id, d, t }, hoje) {
  const k = chaveQuestao(id);
  const atual = estado[k];
  return {
    ...estado,
    [k]: {
      tipo: "q", id, d, t, n: 0,
      proxima: somarDias(hoje, INTERVALOS[0]),
      acertos: atual?.acertos || 0,
      erros: (atual?.erros || 0) + 1,
      criado: atual?.criado || hoje,
    },
  };
}

/** Acertou um item que estava para revisão hoje (ou atrasado): sobe um degrau. */
export function registrarAcerto(estado, chave, hoje) {
  const item = estado[chave];
  if (!item || item.proxima > hoje) return estado;
  const n = item.n + 1;
  const novo = { ...estado };
  if (n >= INTERVALOS.length) delete novo[chave];
  else novo[chave] = { ...item, n, proxima: somarDias(hoje, INTERVALOS[n]), acertos: item.acertos + 1 };
  return novo;
}

/** Aplica o resultado de uma prova: erros entram na fila; acertos de itens vencidos avançam. */
export function aplicarResultado(estado, resultado, hoje) {
  let e = estado;
  for (const item of resultado.itens || []) {
    const id = item.fonte;
    if (!id) continue;
    if (item.resultado === true) e = registrarAcerto(e, chaveQuestao(id), hoje);
    else e = agendarErro(e, { id, d: item.d, t: item.t }, hoje);
  }
  return e;
}

/** Assunto concluído: entra na escada de revisões (se ainda não estiver). */
export function agendarTopico(estado, d, t, hoje) {
  const k = chaveTopico(d, t);
  if (estado[k]) return estado;
  return { ...estado, [k]: { tipo: "t", id: `${d}.${t}`, d, t, n: 0, proxima: somarDias(hoje, INTERVALOS[0]), acertos: 0, erros: 0, criado: hoje } };
}

export function revisarTopico(estado, d, t, hoje) {
  return registrarAcerto(estado, chaveTopico(d, t), hoje);
}

export function pendentes(estado, hoje) {
  return Object.entries(estado)
    .filter(([, v]) => v.proxima <= hoje)
    .map(([k, v]) => ({ chave: k, ...v }))
    .sort((a, b) => (a.proxima < b.proxima ? -1 : a.proxima > b.proxima ? 1 : 0));
}

/** Quantas revisões vencem em cada um dos próximos `dias` dias. */
export function agenda(estado, hoje, dias = 7) {
  const lista = [];
  for (let i = 0; i < dias; i++) {
    const dia = somarDias(hoje, i);
    lista.push({ dia, total: Object.values(estado).filter((v) => (i === 0 ? v.proxima <= dia : v.proxima === dia)).length });
  }
  return lista;
}
