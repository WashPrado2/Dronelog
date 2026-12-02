// Pagamento dos professores: quantas aulas cada um deu no mês e quanto receber.
import { alunosDaTurma, chaveSessao, sessoesDoDia } from './domain.js'
import { addDias, centavos, diasNoMes, hoje, normalizar } from './utils.js'

export function mesmoProfessor(nomeTurma, professor) {
  return !!nomeTurma && normalizar(nomeTurma).trim() === normalizar(professor.nome).trim()
}

/** Aulas do professor no mês (até hoje): data, turma, duração, se foi cancelada e se teve chamada. */
export function aulasDoProfessor(state, professor, comp, hojeISO = hoje()) {
  const out = []
  const ultimo = `${comp}-${String(diasNoMes(comp)).padStart(2, '0')}`
  for (let data = `${comp}-01`; data <= ultimo && data <= hojeISO; data = addDias(data, 1)) {
    for (const s of sessoesDoDia(state, data)) {
      if (!mesmoProfessor(s.turma.professor, professor)) continue
      const marc = state.presencas[chaveSessao(s.turma.id, data)] || {}
      out.push({
        data,
        turma: s.turma,
        duracao: Number(s.turma.duracao) || 60,
        cancelada: !!s.cancelamento,
        chamada: Object.keys(marc).length > 0,
        alunos: alunosDaTurma(state, s.turma.id, data).length
      })
    }
  }
  return out
}

/** Quanto pagar ao professor no mês, conforme o jeito combinado (por aula ou por hora, mais fixo). */
export function calculoProfessor(state, professor, comp, hojeISO = hoje()) {
  const aulas = aulasDoProfessor(state, professor, comp, hojeISO)
  const soComChamada = state.config.professores?.contar === 'com_chamada'
  const dadas = aulas.filter((a) => !a.cancelada && (!soComChamada || a.chamada))
  const horas = dadas.reduce((s, a) => s + a.duracao / 60, 0)
  const valorAulas = professor.modo === 'hora' ? horas * (Number(professor.valorHora) || 0) : dadas.length * (Number(professor.valorAula) || 0)
  const fixo = Number(professor.fixoMensal) || 0
  const pagamento = state.lancamentos.find((l) => l.tipo === 'saida' && l.ref?.tipo === 'professor' && l.ref.id === professor.id && l.ref.competencia === comp) || null
  return {
    aulas,
    dadas: dadas.length,
    canceladas: aulas.filter((a) => a.cancelada).length,
    semChamada: aulas.filter((a) => !a.cancelada && !a.chamada).length,
    horas: Math.round(horas * 10) / 10,
    valorAulas: centavos(valorAulas),
    fixo: centavos(fixo),
    total: centavos(valorAulas + fixo),
    pagamento
  }
}

/** Professores que aparecem nas turmas mas ainda não têm cadastro de pagamento. */
export function professoresSemCadastro(state) {
  const nomes = [...new Set(state.turmas.map((t) => (t.professor || '').trim()).filter(Boolean))]
  return nomes.filter((n) => !state.professores.some((p) => mesmoProfessor(n, p)))
}
