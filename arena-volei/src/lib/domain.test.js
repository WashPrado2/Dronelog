import { describe, expect, it } from 'vitest'
import {
  aplicarCancelamentoAula,
  aplicarPresenca,
  aReceber,
  conflitosTurma,
  contasDoMes,
  desfazerCancelamentoAula,
  estadoInicial,
  fechamentoDoDia,
  indicePagamentos,
  migrarEstado,
  normalizarEstado,
  ocupacaoSessao,
  periodoDoPagamento,
  precoSugeridoAluguel,
  resumoFinanceiro,
  situacaoAluno,
  situacaoPagamento,
  statusReposicao,
  vencimentoDoAluno
} from './domain.js'
import { dadosDeExemplo } from './demo.js'
import { addDias, hoje, parseValor, vencimentoNaCompetencia } from './utils.js'

// 2026-12-01 é uma terça-feira
const TERCA = '2026-12-01'
const SABADO = '2026-12-05'

function base() {
  const s = estadoInicial()
  s.turmas = [{ id: 't1', nome: 'Iniciante', quadraId: 'q1', dias: [2, 4], hora: '19:00', duracao: 60, capacidade: 10, ativa: true }]
  s.alunos = [
    { id: 'a1', nome: 'Ana', status: 'ativo', turmaIds: ['t1'], valorMensalidade: 280, dataInicio: '2026-01-01' },
    { id: 'a2', nome: 'Bia', status: 'ativo', turmaIds: ['t1'], valorMensalidade: 250, dataInicio: '2026-01-01' },
    { id: 'a3', nome: 'Caio', status: 'inativo', turmaIds: ['t1'], valorMensalidade: 280 }
  ]
  return s
}

const pagamento = (alunoId, data, de, ate, valor = 280, forma = 'pix') => ({ id: `${alunoId}-${de}`, tipo: 'entrada', categoria: 'mensalidade', valor, forma, data, ref: { tipo: 'mensalidade', alunoId, de, ate, meses: 1 } })

describe('mensalidade por ciclo de 30 dias', () => {
  const { config } = estadoInicial()

  it('vence 30 dias depois do pagamento', () => {
    expect(periodoDoPagamento(config, '2026-12-02', '2026-12-02')).toEqual({ de: '2026-12-02', ate: '2027-01-01' })
  })

  it('pagou adiantado: conta a partir do vencimento, sem perder dias', () => {
    expect(periodoDoPagamento(config, '2026-12-10', '2026-12-05')).toEqual({ de: '2026-12-10', ate: '2027-01-09' })
  })

  it('pagou atrasado: novo ciclo começa no dia do pagamento (ou mantém, se configurado)', () => {
    expect(periodoDoPagamento(config, '2026-11-20', '2026-12-02')).toEqual({ de: '2026-12-02', ate: '2027-01-01' })
    const manter = { ...config, mensalidade: { ...config.mensalidade, regraAtraso: 'manter' } }
    expect(periodoDoPagamento(manter, '2026-11-20', '2026-12-02')).toEqual({ de: '2026-11-20', ate: '2026-12-20' })
  })

  it('vários meses de uma vez', () => {
    expect(periodoDoPagamento(config, '2026-12-02', '2026-12-02', 3).ate).toBe('2027-03-02')
  })

  it('situação do aluno: em dia, vence logo, vence hoje e vencida', () => {
    const aluno = { id: 'a1', status: 'ativo', valorMensalidade: 280, dataInicio: '2026-10-01' }
    const lanc = [pagamento('a1', '2026-11-01', '2026-11-01', '2026-12-01')]
    expect(vencimentoDoAluno(aluno, lanc)).toBe('2026-12-01')
    expect(situacaoAluno(aluno, lanc, config, '2026-11-10').status).toBe('em_dia')
    expect(situacaoAluno(aluno, lanc, config, '2026-11-27')).toMatchObject({ status: 'breve', dias: 4 })
    expect(situacaoAluno(aluno, lanc, config, '2026-12-01')).toMatchObject({ status: 'hoje', valorEmAberto: 280 })
    expect(situacaoAluno(aluno, lanc, config, '2026-12-08')).toMatchObject({ status: 'vencida', atraso: 7, mesesEmAberto: 1, valorEmAberto: 280 })
    expect(situacaoAluno({ ...aluno, status: 'inativo' }, lanc, config, '2026-12-08')).toMatchObject({ status: 'inativo', valorEmAberto: 0 })
  })

  it('aluno sem pagamento vence no dia em que começou; "pago até" informado vale como base', () => {
    const aluno = { id: 'a1', status: 'ativo', valorMensalidade: 280, dataInicio: TERCA }
    expect(situacaoAluno(aluno, [], config, TERCA).status).toBe('hoje')
    expect(vencimentoDoAluno({ ...aluno, pagoAte: '2026-12-20' }, [])).toBe('2026-12-20')
  })

  it('apagar o pagamento volta o vencimento', () => {
    const aluno = { id: 'a1', status: 'ativo', valorMensalidade: 280, dataInicio: '2026-10-01' }
    const p1 = pagamento('a1', '2026-10-01', '2026-10-01', '2026-10-31')
    const p2 = pagamento('a1', '2026-10-30', '2026-10-31', '2026-11-30')
    expect(vencimentoDoAluno(aluno, [p1, p2])).toBe('2026-11-30')
    expect(vencimentoDoAluno(aluno, [p1])).toBe('2026-10-31')
  })
})

describe('pagamentos e caixa', () => {
  it('calcula pago, parcial e pendente', () => {
    expect(situacaoPagamento(100, 0).status).toBe('pendente')
    expect(situacaoPagamento(100, 40)).toMatchObject({ status: 'parcial', restante: 60 })
    expect(situacaoPagamento(100, 100).status).toBe('pago')
    expect(situacaoPagamento(0, 0).status).toBe('isento')
  })

  it('aceita valores digitados no formato brasileiro', () => {
    expect(parseValor('1.234,56')).toBe(1234.56)
    expect(parseValor('150')).toBe(150)
  })

  it('resumo do mês com taxas de cartão e resultado', () => {
    const s = base()
    s.config.taxas = { credito: 3, debito: 1, pix: 0 }
    s.lancamentos = [
      { tipo: 'entrada', categoria: 'mensalidade', valor: 200, data: '2026-12-01', forma: 'credito' },
      { tipo: 'entrada', categoria: 'aluguel', valor: 100, data: '2026-12-02', forma: 'pix' },
      { tipo: 'saida', categoria: 'energia', valor: 50, data: '2026-12-02', forma: 'pix' },
      { tipo: 'entrada', categoria: 'loja', valor: 999, data: '2026-11-30', forma: 'pix' }
    ]
    expect(resumoFinanceiro(s.lancamentos, '2026-12', s.config)).toMatchObject({ entradas: 300, saidas: 50, taxas: 6, liquido: 294, resultado: 244 })
  })

  it('fechamento do dia separa por forma de pagamento', () => {
    const { config } = estadoInicial()
    const lanc = [
      { tipo: 'entrada', valor: 100, data: TERCA, forma: 'pix', categoria: 'aluguel' },
      { tipo: 'entrada', valor: 50, data: TERCA, forma: 'dinheiro', categoria: 'avulsa' },
      { tipo: 'entrada', valor: 70, data: TERCA, forma: 'pix', categoria: 'loja' },
      { tipo: 'saida', valor: 30, data: TERCA, forma: 'dinheiro', categoria: 'limpeza' },
      { tipo: 'entrada', valor: 999, data: SABADO, forma: 'pix', categoria: 'aluguel' }
    ]
    const f = fechamentoDoDia(lanc, TERCA, config)
    expect(f).toMatchObject({ entradas: 220, saidas: 30, saldo: 190 })
    expect(f.porForma.find((x) => x.id === 'pix').total).toBe(170)
    expect(f.lista).toHaveLength(4)
  })

  it('a receber junta mensalidades vencidas, aluguéis e aulas não pagos', () => {
    const s = base()
    const h = hoje()
    s.alunos[0].dataInicio = addDias(h, -40)
    s.alunos[1].dataInicio = h
    s.lancamentos = [
      pagamento('a1', addDias(h, -40), addDias(h, -40), addDias(h, -10)),
      pagamento('a2', h, h, addDias(h, 30), 250),
      { tipo: 'entrada', valor: 50, data: h, forma: 'pix', categoria: 'aluguel', ref: { tipo: 'aluguel', id: 'al' } }
    ]
    s.alugueis = [{ id: 'al', quadraId: 'q3', data: h, valor: 120, cliente: 'Zé', status: 'ativo' }]
    const r = aReceber(s, indicePagamentos(s.lancamentos), h)
    expect(r.mensalidades.map((x) => x.aluno.id)).toEqual(['a1'])
    expect(r.alugueis[0].s.restante).toBe(70)
    expect(r.total).toBe(350)
  })
})

describe('contas a pagar', () => {
  it('mostra a situação de cada conta no mês', () => {
    const s = base()
    s.contas = [
      { id: 'luz', descricao: 'Luz', categoria: 'energia', valor: 900, recorrente: true, diaVencimento: 10, ativa: true },
      { id: 'agua', descricao: 'Água', categoria: 'agua', valor: 200, recorrente: true, diaVencimento: 1, ativa: true },
      { id: 'rede', descricao: 'Redes', categoria: 'manutencao', valor: 600, recorrente: false, vencimento: '2026-12-03', ativa: true },
      { id: 'velha', descricao: 'Outra', categoria: 'outra_saida', valor: 10, recorrente: false, vencimento: '2026-10-03', ativa: true }
    ]
    s.lancamentos = [{ tipo: 'saida', valor: 900, data: '2026-12-01', forma: 'pix', categoria: 'energia', ref: { tipo: 'conta', id: 'luz', competencia: '2026-12' } }]
    const lista = contasDoMes(s, '2026-12', '2026-12-02')
    expect(lista.map((c) => [c.conta.id, c.status])).toEqual([
      ['agua', 'vencida'],
      ['rede', 'breve'],
      ['luz', 'paga']
    ])
  })

  it('vencimento em meses curtos', () => {
    expect(vencimentoNaCompetencia('2026-02', 31)).toBe('2026-02-28')
  })
})

describe('presença e reposição', () => {
  it('falta gera crédito de reposição e desmarcar remove', () => {
    let s = aplicarPresenca(base(), 't1', TERCA, 'a1', 'F')
    expect(s.reposicoes).toHaveLength(1)
    expect(s.reposicoes[0]).toMatchObject({ alunoId: 'a1', status: 'pendente', validade: addDias(TERCA, 30) })
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'F')
    expect(s.reposicoes).toHaveLength(1)
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'P')
    expect(s.reposicoes).toHaveLength(0)
  })

  it('falta avisada libera vaga na aula', () => {
    let s = base()
    expect(ocupacaoSessao(s, s.turmas[0], TERCA)).toMatchObject({ matriculados: 2, total: 2, vagas: 8 })
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'F')
    expect(ocupacaoSessao(s, s.turmas[0], TERCA)).toMatchObject({ faltas: 1, total: 1, vagas: 9 })
  })

  it('crédito vencido aparece como expirado', () => {
    expect(statusReposicao({ status: 'pendente', validade: '2026-11-30' }, TERCA)).toBe('expirada')
    expect(statusReposicao({ status: 'agendada', validade: '2026-11-30' }, TERCA)).toBe('agendada')
  })

  it('cancelar aula gera reposição para a turma e desfazer remove', () => {
    let s = aplicarCancelamentoAula(base(), 't1', TERCA, 'Chuva', true)
    expect(s.reposicoes.map((r) => r.alunoId).sort()).toEqual(['a1', 'a2'])
    s = desfazerCancelamentoAula(s, s.cancelamentos[0].id)
    expect(s.cancelamentos).toHaveLength(0)
    expect(s.reposicoes).toHaveLength(0)
  })

  it('detecta turmas no mesmo horário e quadra', () => {
    const s = base()
    expect(conflitosTurma(s, { id: 'n', quadraId: 'q1', dias: [4], hora: '19:30', duracao: 60 })).toHaveLength(1)
    expect(conflitosTurma(s, { id: 'n', quadraId: 'q1', dias: [5], hora: '19:30', duracao: 60 })).toHaveLength(0)
  })
})

describe('aluguel de quadra', () => {
  it('preço sugerido usa a tabela de fim de semana e a duração', () => {
    const { config } = estadoInicial()
    expect(precoSugeridoAluguel(config, 'q1', TERCA, 60)).toBe(config.precoAluguel.interna.semana)
    expect(precoSugeridoAluguel(config, 'q3', SABADO, 90)).toBe(config.precoAluguel.externa.fimDeSemana * 1.5)
  })
})

describe('dados', () => {
  it('converte mensalidades da versão anterior em pagamentos de ciclo', () => {
    const antigo = {
      versao: 1,
      config: { reservaOnline: { ativa: true }, contato: {} },
      alunos: [{ id: 'a1', nome: 'Ana', status: 'ativo', valorMensalidade: 280 }],
      mensalidades: [{ id: 'm1', alunoId: 'a1', competencia: '2026-11', valor: 280, vencimento: '2026-11-10' }],
      lancamentos: [{ id: 'l1', tipo: 'entrada', valor: 280, data: '2026-11-09', forma: 'pix', ref: { tipo: 'mensalidade', id: 'm1' } }],
      alugueis: [{ id: 'x', status: 'aguardando' }, { id: 'y', status: 'ativo', online: {}, origem: 'online' }]
    }
    const s = normalizarEstado(antigo)
    expect(s.lancamentos[0].ref).toEqual({ tipo: 'mensalidade', alunoId: 'a1', de: '2026-11-10', ate: '2026-12-10', meses: 1 })
    expect(s.alugueis).toEqual([{ id: 'y', status: 'ativo' }])
    expect(s.config.reservaOnline).toBeUndefined()
    expect(s.mensalidades).toBeUndefined()
    expect(s.seqRecibo).toBe(1)
    expect(migrarEstado(antigo).versao).toBe(3)
  })

  it('dados de exemplo têm alunos em todas as situações', () => {
    const s = dadosDeExemplo()
    const h = hoje()
    const st = s.alunos.map((a) => situacaoAluno(a, s.lancamentos, s.config, h).status)
    for (const x of ['em_dia', 'breve', 'hoje', 'vencida', 'inativo']) expect(st).toContain(x)
    const recibos = s.lancamentos.filter((l) => l.tipo === 'entrada').map((l) => l.recibo)
    expect(new Set(recibos).size).toBe(recibos.length)
  })
})
