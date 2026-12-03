// Relatório de alunos: crescimento, saídas, inadimplência, presença e aniversariantes.
import { alunosDaTurma, lancamentosDoMes, situacaoAluno } from './domain.js'
import { addMeses, centavos, diasNoMes, hoje, somar } from './utils.js'

const fimDoMes = (comp) => `${comp}-${String(diasNoMes(comp)).padStart(2, '0')}`

/** Aluno era ativo nesta data? (já tinha começado e ainda não tinha saído) */
export function ativoEm(aluno, data) {
  if (!aluno.dataInicio || aluno.dataInicio > data) return false
  if (aluno.status === 'ativo' || aluno.status === 'trancado') return true
  return !!aluno.inativadoEm && aluno.inativadoEm > data
}

export function relatorioAlunos(state, comp, hojeISO = hoje()) {
  const ref = fimDoMes(comp) < hojeISO ? fimDoMes(comp) : hojeISO
  const inicio = `${comp}-01`
  const ativos = state.alunos.filter((a) => ativoEm(a, ref))
  const ativosInicio = state.alunos.filter((a) => ativoEm(a, fimDoMes(addMeses(comp, -1))))
  const novos = state.alunos.filter((a) => a.dataInicio && a.dataInicio >= inicio && a.dataInicio <= fimDoMes(comp))
  const saidas = state.alunos.filter((a) => a.inativadoEm && a.inativadoEm >= inicio && a.inativadoEm <= fimDoMes(comp))

  // inadimplência de hoje
  const situacoes = state.alunos.filter((a) => a.status === 'ativo').map((a) => ({ a, s: situacaoAluno(a, state.lancamentos, state.config, hojeISO) }))
  const atrasados = situacoes.filter((x) => x.s.status === 'vencida')

  // presença nas chamadas do mês
  let presentes = 0
  let faltas = 0
  for (const [chave, marc] of Object.entries(state.presencas)) {
    const data = chave.split('|')[1]
    if (data < inicio || data > fimDoMes(comp)) continue
    for (const v of Object.values(marc)) {
      if (v === 'P') presentes++
      else if (v === 'F') faltas++
    }
  }

  // aulas experimentais do mês
  const exp = state.extras.filter((e) => e.tipo === 'experimental' && e.status !== 'cancelada' && e.data >= inicio && e.data <= fimDoMes(comp))

  const receita = somar(lancamentosDoMes(state.lancamentos, comp).filter((l) => l.tipo === 'entrada' && l.categoria === 'mensalidade'), (l) => l.valor)
  const mes = Number(comp.slice(5, 7))
  const aniversariantes = state.alunos
    .filter((a) => a.status === 'ativo' && a.nascimento && Number(a.nascimento.slice(5, 7)) === mes)
    .sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)))

  const turmas = state.turmas
    .filter((t) => t.ativa)
    .map((t) => ({ turma: t, alunos: alunosDaTurma(state, t.id, ref).length, vagas: Number(t.capacidade) || 0 }))
    .sort((a, b) => b.alunos / (b.vagas || 1) - a.alunos / (a.vagas || 1))

  const porPlano = state.config.planos
    .map((p) => ({ plano: p, alunos: ativos.filter((a) => a.planoId === p.id).length }))
    .concat([{ plano: { id: '', nome: 'Personalizado' }, alunos: ativos.filter((a) => !state.config.planos.some((p) => p.id === a.planoId)).length }])
    .filter((x) => x.alunos > 0)

  const evolucao = Array.from({ length: 6 }, (_, i) => {
    const c = addMeses(comp, i - 5)
    const d = fimDoMes(c) < hojeISO ? fimDoMes(c) : hojeISO
    return { comp: c, ativos: state.alunos.filter((a) => ativoEm(a, d)).length }
  })

  return {
    ativos: ativos.length,
    trancados: state.alunos.filter((a) => a.status === 'trancado').length,
    ativosInicio: ativosInicio.length,
    novos,
    saidas,
    atrasados,
    valorAtrasado: centavos(somar(atrasados, (x) => x.s.valorEmAberto)),
    inadimplencia: situacoes.length ? Math.round((atrasados.length / situacoes.length) * 100) : 0,
    presenca: presentes + faltas ? Math.round((presentes / (presentes + faltas)) * 100) : null,
    presentes,
    faltas,
    experimentais: { total: exp.length, vieram: exp.filter((e) => e.status === 'compareceu').length, matricularam: exp.filter((e) => e.alunoId).length },
    receita,
    ticketMedio: ativos.length ? centavos(somar(ativos, (a) => a.valorMensalidade) / ativos.length) : 0,
    aniversariantes,
    turmas,
    porPlano,
    evolucao
  }
}
