import { describe, expect, it } from 'vitest'
import { destrancar, estadoInicial, normalizarEstado, situacaoAluno, trancar, turmasComVagaEEspera, vencimentoDoAluno, voltasDeTrancamento } from './domain.js'
import { lembretesDoDia } from './cobranca.js'
import { ativoEm } from './relatorios.js'
import { cpfValido, emailValido, fmtCPF } from './utils.js'

const pag = (alunoId, data, de, ate) => ({ id: `${alunoId}-${de}`, tipo: 'entrada', categoria: 'mensalidade', valor: 280, forma: 'pix', data, ref: { tipo: 'mensalidade', alunoId, de, ate, meses: 1 } })

describe('ficha do aluno', () => {
  it('valida CPF pelos dígitos verificadores', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
    expect(cpfValido('529.982.247-24')).toBe(false)
    expect(cpfValido('111.111.111-11')).toBe(false)
    expect(cpfValido('123')).toBe(false)
    expect(fmtCPF('52998224725')).toBe('529.982.247-25')
  })
  it('valida e-mail', () => {
    expect(emailValido('ana@arena.com.br')).toBe(true)
    expect(emailValido('ana@arena')).toBe(false)
    expect(emailValido('ana arena.com')).toBe(false)
  })
})

describe('trancamento de matrícula', () => {
  const s = estadoInicial()
  const aluno = { id: 'a1', nome: 'Ana', telefone: '11999990001', status: 'ativo', valorMensalidade: 280, dataInicio: '2026-10-01', turmaIds: [] }
  s.alunos = [aluno]
  s.lancamentos = [pag('a1', '2026-11-20', '2026-11-20', '2026-12-20')]

  it('guarda os dias que faltavam e tira o aluno das cobranças', () => {
    const t = trancar(aluno, s.lancamentos, { ate: '2027-01-10', motivo: 'Viagem' }, '2026-12-05')
    expect(t.status).toBe('trancado')
    expect(t.trancamento).toEqual({ desde: '2026-12-05', ate: '2027-01-10', motivo: 'Viagem', dias: 15 })
    expect(situacaoAluno(t, s.lancamentos, s.config, '2026-12-30').status).toBe('trancado')
    expect(lembretesDoDia({ ...s, alunos: [t] }, '2026-12-20')).toHaveLength(0)
    expect(ativoEm(t, '2026-12-25')).toBe(true)
    expect(voltasDeTrancamento({ ...s, alunos: [t] }, '2027-01-09')).toHaveLength(0)
    expect(voltasDeTrancamento({ ...s, alunos: [t] }, '2027-01-10')).toHaveLength(1)
  })

  it('ao destrancar, o vencimento é hoje + os dias guardados', () => {
    const t = trancar(aluno, s.lancamentos, {}, '2026-12-05')
    const d = destrancar(t, '2027-01-12')
    expect(d.status).toBe('ativo')
    expect(d.trancamento).toBeNull()
    expect(vencimentoDoAluno(d, s.lancamentos)).toBe('2027-01-27')
    expect(d.trancamentos).toEqual([{ desde: '2026-12-05', ate: '2027-01-12', dias: 15, motivo: '' }])
    expect(situacaoAluno(d, s.lancamentos, s.config, '2027-01-12').status).toBe('em_dia')
  })

  it('aluno atrasado tranca sem dias guardados e volta vencendo no dia', () => {
    const t = trancar(aluno, s.lancamentos, {}, '2026-12-28')
    expect(t.trancamento.dias).toBe(0)
    const d = destrancar(t, '2027-02-01')
    expect(situacaoAluno(d, s.lancamentos, s.config, '2027-02-01').status).toBe('hoje')
  })
})

describe('lista de espera', () => {
  it('avisa só quando a turma tem vaga e alguém esperando', () => {
    const s = normalizarEstado({ config: estadoInicial().config })
    expect(s.espera).toEqual([])
    s.turmas = [{ id: 't1', nome: 'Noite', dias: [1], hora: '19:00', duracao: 60, capacidade: 2, ativa: true }]
    s.alunos = [
      { id: 'a1', nome: 'Ana', status: 'ativo', turmaIds: ['t1'] },
      { id: 'a2', nome: 'Bia', status: 'ativo', turmaIds: ['t1'] }
    ]
    s.espera = [{ id: 'e1', turmaId: 't1', nome: 'Caio', criadoEm: '2026-12-01T10:00:00Z' }]
    expect(turmasComVagaEEspera(s)).toHaveLength(0)
    s.alunos[1].status = 'trancado' // trancado não ocupa a vaga
    const r = turmasComVagaEEspera(s)
    expect(r).toHaveLength(1)
    expect(r[0].vagas).toBe(1)
    expect(r[0].fila.map((e) => e.nome)).toEqual(['Caio'])
  })
})

describe('alunos faltando', () => {
  it('lista quem faltou as 3 últimas chamadas e some por 7 dias depois do contato', async () => {
    const { alunosSumidos } = await import('./domain.js')
    const s = estadoInicial()
    s.alunos = [
      { id: 'a1', nome: 'Ana', status: 'ativo', turmaIds: ['t1'], telefone: '11999990001' },
      { id: 'a2', nome: 'Bia', status: 'ativo', turmaIds: ['t1'] },
      { id: 'a3', nome: 'Caio', status: 'trancado', turmaIds: ['t1'] }
    ]
    s.presencas = {
      't1|2026-11-23': { a1: 'P', a2: 'F', a3: 'F' },
      't1|2026-11-25': { a1: 'F', a2: 'F', a3: 'F' },
      't1|2026-11-30': { a1: 'F', a2: 'P', a3: 'F' },
      't1|2026-12-02': { a1: 'F', a2: 'F', a3: 'F' }
    }
    const r = alunosSumidos(s, '2026-12-03')
    expect(r.map((x) => x.aluno.id)).toEqual(['a1'])
    expect(r[0].faltasSeguidas).toBe(3)
    expect(r[0].ultimaPresenca).toBe('2026-11-23')
    s.alunos[0].contatoFalta = '2026-12-01'
    expect(alunosSumidos(s, '2026-12-03')).toHaveLength(0)
    expect(alunosSumidos(s, '2026-12-08')).toHaveLength(1)
  })
})
