import { describe, expect, it } from 'vitest'
import {
  aplicarCancelamentoAula,
  aplicarPresenca,
  aReceberNoMes,
  conflitosQuadra,
  conflitosTurma,
  desfazerCancelamentoAula,
  estadoInicial,
  indicePagamentos,
  mensalidadesAGerar,
  ocupacaoSessao,
  precoSugeridoAluguel,
  resumoFinanceiro,
  situacaoMensalidade,
  situacaoPagamento,
  statusReposicao
} from './domain.js'
import { aluguelOcupa, crc16, expirarReservasPendentes, gerarPixCopiaECola, horariosDisponiveis, valorCobradoOnline } from './domain.js'
import { dadosDeExemplo } from './demo.js'
import { addDias, parseValor, vencimentoNaCompetencia } from './utils.js'

// 2026-12-01 é uma terça-feira
const TERCA = '2026-12-01'
const SABADO = '2026-12-05'

function base() {
  const s = estadoInicial()
  s.turmas = [{ id: 't1', nome: 'Iniciante', quadraId: 'q1', dias: [2, 4], hora: '19:00', duracao: 60, capacidade: 10, ativa: true }]
  s.alunos = [
    { id: 'a1', nome: 'Ana', status: 'ativo', turmaIds: ['t1'], valorMensalidade: 280, diaVencimento: 10, dataInicio: '2026-01-01' },
    { id: 'a2', nome: 'Bia', status: 'ativo', turmaIds: ['t1'], valorMensalidade: 250, diaVencimento: 31, dataInicio: '2026-01-01' },
    { id: 'a3', nome: 'Caio', status: 'inativo', turmaIds: ['t1'], valorMensalidade: 280, diaVencimento: 10 }
  ]
  return s
}

describe('pagamentos', () => {
  it('calcula pago, parcial e pendente', () => {
    expect(situacaoPagamento(100, 0).status).toBe('pendente')
    expect(situacaoPagamento(100, 40)).toMatchObject({ status: 'parcial', restante: 60 })
    expect(situacaoPagamento(100, 100).status).toBe('pago')
    expect(situacaoPagamento(0, 0).status).toBe('isento')
  })

  it('mensalidade vencida e não paga fica atrasada', () => {
    const m = { id: 'm1', valor: 280, vencimento: '2026-11-10' }
    const idx = indicePagamentos([{ tipo: 'entrada', valor: 100, ref: { id: 'm1' } }])
    expect(situacaoMensalidade(m, idx, TERCA)).toMatchObject({ status: 'atrasada', restante: 180 })
    expect(situacaoMensalidade(m, idx, '2026-11-05').status).toBe('parcial')
  })

  it('aceita valores digitados no formato brasileiro', () => {
    expect(parseValor('1.234,56')).toBe(1234.56)
    expect(parseValor('150')).toBe(150)
    expect(parseValor('99.9')).toBe(99.9)
  })
})

describe('mensalidades', () => {
  it('gera só para alunos ativos e não duplica', () => {
    const s = base()
    const novas = mensalidadesAGerar(s, '2026-02')
    expect(novas.map((m) => m.alunoId)).toEqual(['a1', 'a2'])
    expect(novas.find((m) => m.alunoId === 'a2').vencimento).toBe('2026-02-28') // dia 31 em fevereiro
    expect(mensalidadesAGerar({ ...s, mensalidades: novas }, '2026-02')).toHaveLength(0)
  })

  it('ajusta vencimento em meses curtos', () => {
    expect(vencimentoNaCompetencia('2026-04', 31)).toBe('2026-04-30')
  })
})

describe('presença e reposição', () => {
  it('falta gera crédito de reposição e desmarcar remove', () => {
    let s = aplicarPresenca(base(), 't1', TERCA, 'a1', 'F')
    expect(s.reposicoes).toHaveLength(1)
    expect(s.reposicoes[0]).toMatchObject({ alunoId: 'a1', status: 'pendente', validade: addDias(TERCA, 30) })
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'F')
    expect(s.reposicoes).toHaveLength(1) // não duplica
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'P')
    expect(s.reposicoes).toHaveLength(0)
  })

  it('não remove reposição que já foi agendada', () => {
    let s = aplicarPresenca(base(), 't1', TERCA, 'a1', 'F')
    s = { ...s, reposicoes: s.reposicoes.map((r) => ({ ...r, status: 'agendada' })) }
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'P')
    expect(s.reposicoes).toHaveLength(1)
  })

  it('falta avisada libera vaga na aula', () => {
    let s = base()
    const t = s.turmas[0]
    expect(ocupacaoSessao(s, t, TERCA)).toMatchObject({ matriculados: 2, total: 2, vagas: 8 })
    s = aplicarPresenca(s, 't1', TERCA, 'a1', 'F')
    expect(ocupacaoSessao(s, t, TERCA)).toMatchObject({ faltas: 1, total: 1, vagas: 9 })
  })

  it('crédito vencido aparece como expirado', () => {
    expect(statusReposicao({ status: 'pendente', validade: '2026-11-30' }, TERCA)).toBe('expirada')
    expect(statusReposicao({ status: 'agendada', validade: '2026-11-30' }, TERCA)).toBe('agendada')
  })

  it('cancelar aula gera reposição para a turma e desfazer remove', () => {
    let s = aplicarCancelamentoAula(base(), 't1', TERCA, 'Chuva', true)
    expect(s.cancelamentos).toHaveLength(1)
    expect(s.reposicoes.map((r) => r.alunoId).sort()).toEqual(['a1', 'a2'])
    s = desfazerCancelamentoAula(s, s.cancelamentos[0].id)
    expect(s.cancelamentos).toHaveLength(0)
    expect(s.reposicoes).toHaveLength(0)
  })
})

describe('quadras', () => {
  it('detecta conflito com aula e com outro aluguel', () => {
    const s = base()
    s.alugueis = [{ id: 'x', quadraId: 'q2', data: TERCA, hora: '18:00', duracao: 120, cliente: 'Zé', status: 'ativo' }]
    expect(conflitosQuadra(s, { quadraId: 'q1', data: TERCA, inicio: 18 * 60 + 30, fim: 19 * 60 + 30 })[0].tipo).toBe('aula')
    expect(conflitosQuadra(s, { quadraId: 'q1', data: TERCA, inicio: 18 * 60, fim: 19 * 60 })).toHaveLength(0) // termina quando a aula começa
    expect(conflitosQuadra(s, { quadraId: 'q2', data: TERCA, inicio: 19 * 60, fim: 20 * 60 })[0].tipo).toBe('aluguel')
    expect(conflitosQuadra(s, { quadraId: 'q2', data: TERCA, inicio: 19 * 60, fim: 20 * 60, ignorarAluguelId: 'x' })).toHaveLength(0)
  })

  it('aula cancelada libera a quadra', () => {
    const s = aplicarCancelamentoAula(base(), 't1', TERCA, 'Feriado', false)
    expect(conflitosQuadra(s, { quadraId: 'q1', data: TERCA, inicio: 19 * 60, fim: 20 * 60 })).toHaveLength(0)
  })

  it('detecta turmas sobrepostas na mesma quadra', () => {
    const s = base()
    expect(conflitosTurma(s, { id: 'n', quadraId: 'q1', dias: [4], hora: '19:30', duracao: 60 })).toHaveLength(1)
    expect(conflitosTurma(s, { id: 'n', quadraId: 'q1', dias: [5], hora: '19:30', duracao: 60 })).toHaveLength(0)
  })

  it('preço sugerido usa tabela de fim de semana e duração', () => {
    const { config } = estadoInicial()
    expect(precoSugeridoAluguel(config, 'q1', TERCA, 60)).toBe(config.precoAluguel.interna.semana)
    expect(precoSugeridoAluguel(config, 'q3', SABADO, 90)).toBe(config.precoAluguel.externa.fimDeSemana * 1.5)
  })
})

describe('financeiro', () => {
  it('resume entradas, saídas e a receber do mês', () => {
    const s = base()
    s.mensalidades = mensalidadesAGerar(s, '2026-12')
    s.alugueis = [{ id: 'al', quadraId: 'q3', data: SABADO, hora: '08:00', duracao: 60, cliente: 'Zé', valor: 120, status: 'ativo' }]
    s.lancamentos = [
      { tipo: 'entrada', categoria: 'aluguel', valor: 50, data: '2026-12-01', forma: 'pix', ref: { id: 'al' } },
      { tipo: 'saida', categoria: 'energia', valor: 30, data: '2026-12-02', forma: 'pix' },
      { tipo: 'entrada', categoria: 'loja', valor: 999, data: '2026-11-30', forma: 'pix' }
    ]
    const r = resumoFinanceiro(s.lancamentos, '2026-12')
    expect(r).toMatchObject({ entradas: 50, saidas: 30, saldo: 20 })
    const ar = aReceberNoMes(s, '2026-12', indicePagamentos(s.lancamentos), TERCA)
    expect(ar.alugueis).toMatchObject({ qtd: 1, total: 70 })
    expect(ar.mensalidades.total).toBe(530)
  })
})

describe('dados de exemplo', () => {
  it('são montados sem conflitos de quadra', () => {
    const s = dadosDeExemplo()
    expect(s.alunos.length).toBeGreaterThan(10)
    for (const a of s.alugueis) {
      const [hh, mm] = a.hora.split(':').map(Number)
      const ini = hh * 60 + mm
      expect(conflitosQuadra(s, { quadraId: a.quadraId, data: a.data, inicio: ini, fim: ini + a.duracao, ignorarAluguelId: a.id })).toEqual([])
    }
  })
})

describe('reservas online', () => {
  it('reserva aguardando pagamento segura a quadra só até o prazo', () => {
    const a = { status: 'aguardando', online: { expiraEm: 1000 } }
    expect(aluguelOcupa(a, 999)).toBe(true)
    expect(aluguelOcupa(a, 1000)).toBe(false)
    const s = { ...base(), alugueis: [{ id: 'r', ...a, quadraId: 'q1', data: SABADO, hora: '08:00', duracao: 60, cliente: 'X' }] }
    const exp = expirarReservasPendentes(s, 2000)
    expect(exp.alugueis[0].status).toBe('cancelado')
    expect(expirarReservasPendentes(s, 10)).toBe(s) // nada mudou
  })

  it('lista horários livres respeitando aulas, aluguéis e antecedência', () => {
    const s = base()
    s.config.reservaOnline.antecedenciaMinHoras = 0
    s.alugueis = [{ id: 'x', quadraId: 'q1', data: TERCA, hora: '08:00', duracao: 60, cliente: 'Zé', status: 'ativo' }]
    const agora = new Date(2026, 11, 1, 7, 0).getTime()
    const lista = horariosDisponiveis(s, TERCA, 60, agora)
    expect(lista[0].hora).toBe('07:00')
    const oito = lista.find((h) => h.hora === '08:00')
    expect(oito.quadras.map((q) => q.id)).toEqual(['q2', 'q3', 'q4'])
    const dezenove = lista.find((h) => h.hora === '19:00') // aula da turma t1 na q1
    expect(dezenove.quadras.some((q) => q.id === 'q1')).toBe(false)
    expect(horariosDisponiveis(s, TERCA, 60, new Date(2026, 11, 1, 22, 30).getTime())).toEqual([])
  })

  it('cobra sinal quando configurado', () => {
    const { config } = base()
    expect(valorCobradoOnline(config, 150)).toBe(150)
    config.reservaOnline.cobranca = 'sinal'
    config.reservaOnline.sinalPct = 50
    expect(valorCobradoOnline(config, 150)).toBe(75)
  })
})

describe('pix copia e cola', () => {
  it('CRC16 confere com o valor de referência', () => {
    expect(crc16('123456789')).toBe('29B1')
  })

  it('gera o BR Code no formato do Banco Central', () => {
    const codigo = gerarPixCopiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA', valor: 0 })
    expect(codigo).toBe('00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D')
    const comValor = gerarPixCopiaECola({ chave: 'arena@exemplo.com', nome: 'Arena Pé na Areia', cidade: 'São Paulo', valor: 150, txid: 'RES-123' })
    expect(comValor).toContain('5406150.00')
    expect(comValor).toContain('5917Arena Pe na Areia')
    expect(comValor).toContain('6009Sao Paulo')
    expect(comValor).toContain('62100506RES123')
    expect(comValor.slice(-4)).toBe(crc16(comValor.slice(0, -4)))
  })
})
