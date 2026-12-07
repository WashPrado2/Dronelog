// Alertas personalizados: editais novos que aceitam a formação do aluno, prazos de inscrição
// acabando nos concursos salvos e provas chegando. Usado no app e na notificação diária (servidor).
import { aceita, elegibilidade, nomesCursos } from "./requisitos.js";
import { diasPara } from "./abertos.js";

const MAX = 6;

/**
 * @param {object} o
 * @param {object[]} o.concursos   lista de concursos abertos (com requisitos, quando lidos)
 * @param {object} o.perfil        { cursos, nivel }
 * @param {string[]} o.salvos      ids de concursos salvos pelo aluno
 * @param {Set<string>|null} o.novos  ids considerados novos (no app: desde a última visita)
 * @param {string} o.novosDesde    no servidor: data AAAA-MM-DD a partir da qual o concurso é novo (primeiroVisto)
 * @param {object[]} o.destinos    concursos da rota do aluno ({ nome, dataProva })
 * @param {string} o.hoje
 */
export function calcularAlertas({ concursos = [], perfil = {}, salvos = [], novos = null, novosDesde = "", destinos = [], hoje }) {
  const alertas = [];
  const temPerfil = Boolean(perfil?.cursos?.length || perfil?.nivel);
  const curso = nomesCursos(perfil?.cursos)[0] || "";
  const ehNovo = (c) => (novos ? novos.has(c.id) : novosDesde ? c.primeiroVisto >= novosDesde : false);

  // 1) prova chegando (destinos da rota)
  for (const d of destinos) {
    const n = diasPara(d.dataProva, hoje);
    if (n !== null && n >= 0 && n <= 7) {
      alertas.push({ tipo: "prova", prioridade: 0, id: `prova:${d.id}`, titulo: n === 0 ? `Prova hoje: ${d.orgao}` : `Prova em ${n} ${n === 1 ? "dia" : "dias"}: ${d.orgao}`, texto: "Revise os erros e faça uma prova curta no formato da banca.", url: `#/concurso/${d.id}` });
    }
  }

  // 2) inscrições acabando nos concursos salvos
  const setSalvos = new Set(salvos);
  for (const c of concursos) {
    if (!setSalvos.has(c.id) || c.situacao !== "inscricoes_abertas" || !c.inscricoesAte) continue;
    const n = diasPara(c.inscricoesAte, hoje);
    if (n !== null && n >= 0 && n <= 3) {
      alertas.push({ tipo: "prazo", prioridade: 1, id: `prazo:${c.id}`, titulo: n === 0 ? `Último dia de inscrição: ${c.orgao}` : `Inscrições do ${c.orgao} terminam em ${n} ${n === 1 ? "dia" : "dias"}`, texto: c.nome, url: c.link, externo: true });
    }
  }

  // 3) editais novos que aceitam a formação
  if (temPerfil) {
    const novosOk = concursos.filter((c) => c.situacao !== "em_andamento" && ehNovo(c) && aceita(c, perfil, "superior"));
    for (const c of novosOk) {
      const e = elegibilidade(c, perfil);
      const pede = e.nivel === "curso";
      alertas.push({
        tipo: "novo",
        prioridade: pede ? 2 : 3,
        id: `novo:${c.id}`,
        titulo: pede ? `Novo edital pede ${curso || "o seu curso"}: ${c.orgao}` : `Novo edital aceita qualquer graduação: ${c.orgao}`,
        texto: (e.porNivel[e.nivel] || []).slice(0, 2).join(", ") || c.nome,
        url: "#/abertos",
      });
    }
  }

  return alertas.sort((a, b) => a.prioridade - b.prioridade).slice(0, MAX);
}

/** Texto da notificação do dia: o alerta mais importante, ou nada. */
export function notificacaoDoDia(alertas) {
  if (!alertas.length) return null;
  const [a, ...resto] = alertas;
  return { titulo: a.titulo, corpo: resto.length ? `${a.texto} · e mais ${resto.length} ${resto.length === 1 ? "aviso" : "avisos"} no app` : a.texto, url: a.externo ? "/#/abertos" : `/${a.url}` };
}
