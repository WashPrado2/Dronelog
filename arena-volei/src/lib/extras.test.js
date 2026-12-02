import { describe, expect, it } from 'vitest'
import { estadoInicial } from './domain.js'
import { lembretesDoDia, lerOFX, montarMensagem, pixDaArena, sugerirConciliacao } from './cobranca.js'
import { crc16, gerarPixCopiaECola } from './pix.js'
import { calculoProfessor, professoresSemCadastro } from './professores.js'
import { ativoEm, relatorioAlunos } from './relatorios.js'
import { dadosDeExemplo } from './demo.js'
import { addDias, fmtBRL, hoje } from './utils.js'

const H = '2026-12-02' // quarta-feira

const pag = (alunoId, data, de, ate, valor = 280) => ({ id: `${alunoId}-${de}`, tipo: 'entrada', categoria: 'mensalidade', valor, forma: 'pix', data, ref: { tipo: 'mensalidade', alunoId, de, ate, meses: 1 } })

function base() {
  const s = estadoInicial()
  s.config.nomeArena = 'Arena Teste'
  s.config.pix = { chave: 'pix@arena.com', nome: 'Arena Teste', cidade: 'Sao Paulo' }
  s.alunos = [
    { id: 'a1', nome: 'Ana Souza', telefone: '11999990001', status: 'ativo', valorMensalidade: 280, dataInicio: '2026-09-01' },
    { id: 'a2', nome: 'Bruno Lima', telefone: '11999990002', status: 'ativo', valorMensalidade: 250, dataInicio: '2026-09-01' },
    { id: 'a3', nome: 'Caio Melo', telefone: '11999990003', status: 'ativo', valorMensalidade: 280, dataInicio: '2026-09-01' },
    { id: 'a4', nome: 'Duda Reis', telefone: '', status: 'ativo', valorMensalidade: 280, dataInicio: '2026-09-01' }
  ]
  s.lancamentos = [
    pag('a1', '2026-11-05', '2026-11-05', '2026-12-05'), // vence em 3 dias
    pag('a2', '2026-11-02', '2026-11-02', '2026-12-02', 250), // vence hoje
    pag('a3', '2026-10-25', '2026-10-25', '2026-11-24'), // venceu há 8 dias
    pag('a4', '2026-10-25', '2026-10-25', '2026-11-24') // vencida, mas sem telefone
  ]
  return s
}

describe('Pix copia e cola', () => {
  it('confere com o exemplo oficial do Banco Central', () => {
    expect(crc16('123456789')).toBe('29B1')
    const codigo = gerarPixCopiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA', valor: 0 })
    expect(codigo).toBe('00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D')
  })

  it('só gera o Pix da arena com chave cadastrada', () => {
    const { config } = base()
    expect(pixDaArena(config, 280, 'X')).toContain('5406280.00')
    expect(pixDaArena({ ...config, pix: { chave: '' } }, 280)).toBeNull()
  })
})

describe('lembretes de vencimento', () => {
  it('monta a fila do dia: atrasado, vence hoje e vai vencer', () => {
    const fila = lembretesDoDia(base(), H)
    expect(fila.map((x) => [x.aluno.id, x.tipo])).toEqual([
      ['a3', 'atrasado'],
      ['a2', 'hoje'],
      ['a1', 'antes']
    ])
    expect(fila[0].mensagem).toContain('Caio')
    expect(fila[0].mensagem).toContain('24/11/2026')
    expect(fila[0].mensagem).toContain('Pix copia e cola')
  })

  it('não repete o mesmo lembrete e cobra atrasado de novo depois de N dias', () => {
    const s = base()
    s.alunos[0].lembretes = [{ data: '2026-12-01', tipo: 'antes', vencimento: '2026-12-05' }]
    s.alunos[2].lembretes = [{ data: '2026-11-30', tipo: 'atrasado', vencimento: '2026-11-24' }]
    expect(lembretesDoDia(s, H).map((x) => x.aluno.id)).toEqual(['a2']) // a3 cobrado há 2 dias, a1 já avisado
    expect(lembretesDoDia(s, '2026-12-03').map((x) => x.aluno.id)).toContain('a3') // 3 dias depois cobra de novo
  })

  it('usa o modelo de mensagem da arena', () => {
    const s = base()
    s.config.lembretes = { ...s.config.lembretes, incluirPix: false, modelos: { ...s.config.lembretes.modelos, hoje: 'Oi {nome}, hoje vence {valor}.' } }
    const aluno = s.alunos[1]
    expect(montarMensagem(s.config, 'hoje', aluno, { valorEmAberto: 250, vencimento: H, dias: 0 })).toBe(`Oi Bruno, hoje vence ${fmtBRL(250)}.`)
  })
})

describe('extrato do banco', () => {
  const OFX = `OFXHEADER:100
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261202100000[-3:BRT]<TRNAMT>280.00<FITID>T1<MEMO>PIX RECEBIDO - CAIO MELO
</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261202<TRNAMT>250,00<FITID>T2<MEMO>Pix recebido Bruno Lima</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261202<TRNAMT>-900.00<FITID>T3<MEMO>PAGAMENTO CONTA LUZ ENEL</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261202<TRNAMT>77.00<FITID>T4<MEMO>PIX RECEBIDO FULANO</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`

  it('lê os movimentos do arquivo OFX', () => {
    const t = lerOFX(OFX)
    expect(t).toHaveLength(4)
    expect(t[0]).toMatchObject({ id: 'T1', data: '2026-12-02', valor: 280, forma: 'pix' })
    expect(t[1].valor).toBe(250)
    expect(t[2].valor).toBe(-900)
  })

  it('sugere a mensalidade certa pelo valor e pelo nome, e a conta pelo valor', () => {
    const s = base()
    s.contas = [{ id: 'luz', descricao: 'Conta de luz', categoria: 'energia', valor: 900, recorrente: true, diaVencimento: 10, ativa: true }]
    const r = sugerirConciliacao(s, lerOFX(OFX), H)
    expect(r[0].sugestao).toMatchObject({ tipo: 'mensalidade', id: 'a3', meses: 1 }) // 280 bate com Ana, Caio e Duda; o nome decide
    expect(r[1].sugestao).toMatchObject({ tipo: 'mensalidade', id: 'a2' })
    expect(r[2].sugestao).toMatchObject({ tipo: 'conta', id: 'luz', competencia: '2026-12' })
    expect(r[3].sugestao).toBeNull()
  })

  it('não traz de novo o que já foi lançado', () => {
    const s = base()
    s.lancamentos.push({ id: 'x', tipo: 'entrada', valor: 280, data: H, extratoId: 'T1' })
    expect(sugerirConciliacao(s, lerOFX(OFX), H).map((x) => x.t.id)).toEqual(['T2', 'T3', 'T4'])
  })
})

describe('professores', () => {
  function comTurmas() {
    const s = estadoInicial()
    s.turmas = [
      { id: 't1', nome: 'Iniciante', professor: 'Prof. Carla', quadraId: 'q1', dias: [2, 4], hora: '19:00', duracao: 60, capacidade: 10, ativa: true },
      { id: 't2', nome: 'Avançado', professor: 'prof. carla', quadraId: 'q2', dias: [1], hora: '20:00', duracao: 90, capacidade: 10, ativa: true }
    ]
    s.professores = [{ id: 'p1', nome: 'Prof. Carla', modo: 'aula', valorAula: 60, fixoMensal: 100 }]
    return s
  }

  it('conta as aulas dadas no mês até hoje e calcula o valor', () => {
    const s = comTurmas()
    s.cancelamentos = [{ id: 'c', turmaId: 't1', data: '2026-11-03', motivo: 'Chuva' }]
    // novembro/2026: 4 terças + 4 quintas (t1) e 5 segundas (t2) = 13 aulas; 1 cancelada
    const r = calculoProfessor(s, s.professores[0], '2026-11', H)
    expect(r.dadas).toBe(12)
    expect(r.canceladas).toBe(1)
    expect(r.total).toBe(12 * 60 + 100)
    // por hora: 8 aulas de 1h (uma cancelada = 7h) + 5 de 1h30 (7,5h)
    const porHora = calculoProfessor(s, { ...s.professores[0], modo: 'hora', valorHora: 50, fixoMensal: 0 }, '2026-11', H)
    expect(porHora.horas).toBe(14.5)
    expect(porHora.total).toBe(725)
  })

  it('pode contar só as aulas com chamada feita', () => {
    const s = comTurmas()
    s.config.professores = { contar: 'com_chamada' }
    s.presencas = { 't1|2026-11-05': { a1: 'P' } }
    expect(calculoProfessor(s, s.professores[0], '2026-11', H).dadas).toBe(1)
  })

  it('aponta professores das turmas que ainda não têm cadastro', () => {
    const s = comTurmas()
    s.turmas.push({ id: 't3', nome: 'Kids', professor: 'Prof. Bia', dias: [6], hora: '09:00', ativa: true })
    expect(professoresSemCadastro(s)).toEqual(['Prof. Bia'])
  })
})

describe('relatório de alunos', () => {
  it('conta ativos, novos e saídas do mês', () => {
    const s = estadoInicial()
    s.alunos = [
      { id: '1', nome: 'A', status: 'ativo', dataInicio: '2026-06-01', valorMensalidade: 200 },
      { id: '2', nome: 'B', status: 'ativo', dataInicio: '2026-11-10', valorMensalidade: 300, nascimento: '1990-11-20' },
      { id: '3', nome: 'C', status: 'inativo', dataInicio: '2026-05-01', inativadoEm: '2026-11-15', valorMensalidade: 200 },
      { id: '4', nome: 'D', status: 'inativo', dataInicio: '2026-05-01', inativadoEm: '2026-09-01', valorMensalidade: 200 }
    ]
    expect(ativoEm(s.alunos[2], '2026-11-14')).toBe(true)
    expect(ativoEm(s.alunos[2], '2026-11-30')).toBe(false)
    const r = relatorioAlunos(s, '2026-11', H)
    expect(r.ativos).toBe(2)
    expect(r.ativosInicio).toBe(2) // A e C no fim de outubro
    expect(r.novos.map((a) => a.id)).toEqual(['2'])
    expect(r.saidas.map((a) => a.id)).toEqual(['3'])
    expect(r.aniversariantes.map((a) => a.id)).toEqual(['2']) // B faz aniversário em novembro
    expect(r.evolucao.at(-1)).toEqual({ comp: '2026-11', ativos: 2 })
  })

  it('funciona com os dados de exemplo', () => {
    const s = dadosDeExemplo()
    const r = relatorioAlunos(s, hoje().slice(0, 7))
    expect(r.ativos).toBeGreaterThan(10)
    expect(r.evolucao).toHaveLength(6)
    expect(lembretesDoDia(s).length).toBeGreaterThan(0)
    expect(addDias(hoje(), 0)).toBe(hoje())
  })
})
