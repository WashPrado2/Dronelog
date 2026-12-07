import { describe, expect, it } from 'vitest'
import {
  FIXO, STATUS, cancelar, chuvaParaCredito, comprarPacote, contaFixo, cotasPagas, creditoDe, criarFixo, declararChuva,
  dividaCliente, dividaFixo, emAberto, encerrarFixo, entrarNaEspera, estadoVazio, exigePagamentoTotal, expirar, folgaFixo,
  formasDePagar, horariosDoDia, horariosFixos, instante, listaDeEspera, marcarFalta, pagarCompra, pagarFixo, pendencias,
  precoCheio, precoQuadra, quadraLivre, registrarPagamento, remarcar, reservar, reservarNoBalcao, rotuloStatus, saldo
} from './reservas.js'

// segunda-feira, 07/12/2026, 10:00
const SEG = '2026-12-07'
const TER = '2026-12-08'
const QUI = '2026-12-10'
const AGORA = instante(SEG, 10 * 60)
const cliente = { nome: 'Ana Souza', tel: '11988887777' }
const outro = { nome: 'Caio Lima', tel: '11955554444' }

function base(extra = {}) {
  const s = estadoVazio()
  return { ...s, ...extra, config: { ...s.config, ...(extra.config || {}) } }
}
const pagarTudo = (res, quando = AGORA) => registrarPagamento(res.estado, res.reserva.id, { valor: res.reserva.valor }, quando)

describe('promoções', () => {
  const promo = { promocoes: [{ id: 'p', nome: 'Manhã', dias: [1, 2, 3, 4, 5], de: '07:00', ate: '12:00', descontoPct: 20 }] }
  it('desconto no horário da promoção, só para quem começa dentro dele', () => {
    const { config } = base({ config: promo })
    expect(precoCheio(config, 'q1', TER, '08:00', 60)).toBe(100)
    expect(precoQuadra(config, 'q1', TER, '08:00', 60)).toBe(80)
    expect(precoQuadra(config, 'q1', TER, '12:00', 60)).toBe(100)
    expect(precoQuadra(config, 'q1', '2026-12-12', '08:00', 60)).toBe(140)
  })
  it('última hora: horário livre que começa logo sai mais barato', () => {
    const { config } = base({ config: { ultimaHora: { ativo: true, horas: 3, descontoPct: 15 } } })
    expect(precoQuadra(config, 'q3', SEG, '12:00', 60, AGORA)).toBe(68)
    expect(precoQuadra(config, 'q3', SEG, '14:00', 60, AGORA)).toBe(80)
    const h = horariosDoDia(base({ config: { ultimaHora: { ativo: true, horas: 3, descontoPct: 15 } } }), SEG, 60, { agora: AGORA }).find((x) => x.hora === '12:00')
    expect(h.promo.nome).toBe('Última hora')
    expect(h.aPartirDe).toBe(68)
  })
  it('a reserva guarda o preço com desconto e os extras', () => {
    const r = reservar(base({ config: promo }), { quadraId: 'q1', data: TER, hora: '08:00', duracao: 60, cliente, extras: ['bola'] }, AGORA)
    expect(r.reserva.valor).toBe(90)
    expect(r.reserva.extras).toEqual([{ id: 'bola', nome: 'Bola', preco: 10, qtd: 1 }])
    expect(r.reserva.promo).toContain('Manhã')
  })
})

describe('dividir entre os jogadores', () => {
  it('quem reserva paga a sua parte para confirmar; cada amigo paga a dele', () => {
    const s = base()
    expect(formasDePagar(s.config, 140, cliente.tel).map((f) => f.id)).toContain('dividir')
    expect(reservar(s, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'dividir', pessoas: 1 }, AGORA).ok).toBe(false)
    const r = reservar(s, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'dividir', pessoas: 4 }, AGORA)
    expect(r.reserva.divisao).toEqual({ pessoas: 4, cota: 35 })
    expect(r.reserva.valorAgora).toBe(35)
    let p = registrarPagamento(r.estado, r.reserva.id, { valor: 35 }, AGORA)
    expect(p.reserva.status).toBe(STATUS.confirmada)
    expect(cotasPagas(p.reserva)).toBe(1)
    p = registrarPagamento(p.estado, r.reserva.id, { valor: 35 }, AGORA)
    p = registrarPagamento(p.estado, r.reserva.id, { valor: 35 }, AGORA)
    expect(cotasPagas(p.reserva)).toBe(3)
    p = registrarPagamento(p.estado, r.reserva.id, { valor: 35 }, AGORA)
    expect(cotasPagas(p.reserva)).toBe(4)
    expect(saldo(p.reserva)).toBe(0)
  })
})

describe('faltas', () => {
  it('não veio: a arena fica com o que foi pago e, com 2 faltas, só reserva pagando tudo', () => {
    const s = base({ config: { liberados: [cliente.tel] } })
    expect(marcarFalta(reservar(s, { quadraId: 'q1', data: TER, hora: '08:00', duracao: 60, cliente, forma: 'depois' }, AGORA).estado, 'x', AGORA).ok).toBe(false)
    const r1 = reservar(s, { quadraId: 'q1', data: SEG, hora: '12:00', duracao: 60, cliente, forma: 'depois' }, AGORA)
    expect(marcarFalta(r1.estado, r1.reserva.id, AGORA).ok).toBe(false) // ainda não começou
    const depois = instante(SEG, 13 * 60 + 10)
    const f1 = marcarFalta(r1.estado, r1.reserva.id, depois)
    expect(f1.reserva.faltou).toBe(true)
    expect(saldo(f1.reserva)).toBe(0)
    expect(emAberto(f1.estado, cliente.tel, depois + 3600000)).toHaveLength(0)
    expect(rotuloStatus(f1.reserva).texto).toBe('Não compareceu')
    expect(exigePagamentoTotal(f1.estado, cliente.tel, depois)).toBe(false)
    const r2 = reservar(f1.estado, { quadraId: 'q2', data: SEG, hora: '15:00', duracao: 60, cliente, forma: 'depois' }, depois)
    const t = instante(SEG, 16 * 60 + 10)
    const f2 = marcarFalta(r2.estado, r2.reserva.id, t)
    expect(exigePagamentoTotal(f2.estado, cliente.tel, t)).toBe(true)
    expect(formasDePagar(f2.estado.config, 100, cliente.tel, { exigeTotal: true }).map((f) => f.id)).toEqual(['total'])
    expect(reservar(f2.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'sinal' }, t).ok).toBe(false)
    expect(reservar(f2.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'total' }, t).ok).toBe(true)
    const desfeita = marcarFalta(f2.estado, r2.reserva.id, t, true)
    expect(desfeita.reserva.valor).toBe(100)
    expect(exigePagamentoTotal(desfeita.estado, cliente.tel, t)).toBe(false)
  })
})

describe('pacotes e crédito', () => {
  it('compra o pacote pelo Pix, usa o crédito na reserva e, se cancelar, o crédito volta', () => {
    const c = comprarPacote(base(), { pacoteId: 'pc1', cliente }, AGORA)
    expect(c.compra.status).toBe(STATUS.aguardando)
    expect(creditoDe(c.estado, cliente.tel)).toBe(0)
    const pg = pagarCompra(c.estado, c.compra.id, { valor: 450 }, AGORA)
    expect(pg.compra.status).toBe('paga')
    expect(creditoDe(pg.estado, cliente.tel)).toBe(500)
    const r = reservar(pg.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'total', usarCredito: true }, AGORA)
    expect(r.reserva.status).toBe(STATUS.confirmada)
    expect(creditoDe(r.estado, cliente.tel)).toBe(360)
    const x = cancelar(r.estado, r.reserva.id, {}, AGORA)
    expect(x.reserva.devolucao).toBeNull()
    expect(creditoDe(x.estado, cliente.tel)).toBe(500)
  })
  it('crédito parcial: o resto vai no Pix; se o Pix não cair, o crédito volta', () => {
    const c = comprarPacote(base({ config: { pacotes: [{ id: 'mini', nome: 'Mini', preco: 20, credito: 20 }] } }), { pacoteId: 'mini', cliente }, AGORA)
    const pg = pagarCompra(c.estado, c.compra.id, { valor: 20 }, AGORA)
    const r = reservar(pg.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'sinal', usarCredito: true }, AGORA)
    expect(r.reserva.status).toBe(STATUS.aguardando)
    expect(creditoDe(r.estado, cliente.tel)).toBe(0)
    const e = expirar(r.estado, AGORA + 20 * 60000)
    expect(e.reservas[0].status).toBe(STATUS.expirada)
    expect(creditoDe(e, cliente.tel)).toBe(20)
  })
  it('cancelar pedindo crédito em vez de devolução', () => {
    const r = pagarTudo(reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA))
    const x = cancelar(r.estado, r.reserva.id, { comoCredito: true }, AGORA)
    expect(x.reserva.devolucao).toBeNull()
    expect(creditoDe(x.estado, cliente.tel)).toBe(140)
  })
})

describe('chuva e remarcação', () => {
  it('chuva libera o horário; o cliente remarca sem custo ou fica com crédito', () => {
    const r = pagarTudo(reservar(base(), { quadraId: 'q3', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA))
    const c = declararChuva(r.estado, { data: TER, de: '18:00', ate: '23:00', quadraIds: ['q3', 'q4'] }, instante(TER, 18 * 60))
    expect(c.afetadas).toBe(1)
    const rc = c.estado.reservas[0]
    expect(rc.chuva).toBeTruthy()
    expect(rotuloStatus(rc).tom).toBe('warning')
    expect(quadraLivre(c.estado, 'q3', TER, '19:00', 60, instante(TER, 18 * 60))).toBe(true)
    // remarca mesmo depois do prazo de cancelamento
    const m = remarcar(c.estado, rc.id, { quadraId: 'q3', data: QUI, hora: '19:00' }, instante(TER, 18 * 60))
    expect(m.ok).toBe(true)
    expect(m.reserva.chuva).toBeNull()
    expect(saldo(m.reserva)).toBe(0)
    // ou vira crédito
    const cr = chuvaParaCredito(c.estado, rc.id, instante(TER, 18 * 60))
    expect(cr.reserva.status).toBe(STATUS.cancelada)
    expect(creditoDe(cr.estado, cliente.tel)).toBe(110)
  })
  it('remarcar para um horário mais barato gera crédito; fora do prazo, só com a arena', () => {
    const r = pagarTudo(reservar(base(), { quadraId: 'q3', data: QUI, hora: '19:00', duracao: 60, cliente }, AGORA))
    const m = remarcar(r.estado, r.reserva.id, { quadraId: 'q3', data: QUI, hora: '08:00' }, AGORA)
    expect(m.reserva.valor).toBe(80)
    expect(m.credito).toBe(30)
    expect(creditoDe(m.estado, cliente.tel)).toBe(30)
    expect(saldo(m.reserva)).toBe(0)
    const tarde = instante(QUI, 9 * 60)
    expect(remarcar(r.estado, r.reserva.id, { quadraId: 'q4', data: QUI, hora: '21:00' }, tarde).ok).toBe(false)
    expect(remarcar(r.estado, r.reserva.id, { quadraId: 'q4', data: QUI, hora: '21:00' }, tarde, { por: 'arena' }).ok).toBe(true)
  })
})

describe('horário fixo', () => {
  const pedido = { quadraId: 'q2', data: TER, hora: '20:00', duracao: 60, cliente }
  it('segura o horário toda semana e cobra o mês com desconto', () => {
    const f = criarFixo(base(), pedido, AGORA)
    expect(f.ok).toBe(true)
    expect(f.fixo.status).toBe(FIXO.aguardando)
    expect(f.fixo.valorAgora).toBe(4 * 126) // 08, 15, 22 e 29/12, R$ 140 com 10%
    expect(quadraLivre(f.estado, 'q2', '2026-12-22', '20:00', 60, AGORA)).toBe(false)
    expect(quadraLivre(f.estado, 'q2', '2026-12-23', '20:00', 60, AGORA)).toBe(true)
    const p = pagarFixo(f.estado, f.fixo.id, { valor: 504 }, AGORA)
    expect(p.fixo.status).toBe(FIXO.ativo)
    expect(contaFixo(p.estado.config, p.fixo, '2026-12', AGORA).aPagar).toBe(0)
    expect(contaFixo(p.estado.config, p.fixo, '2027-01', AGORA)).toMatchObject({ jogos: ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'], aPagar: 504 })
    // outro cliente não consegue esse horário fixo
    const h = horariosFixos(p.estado, '2026-12-15', 60, { agora: AGORA }).find((x) => x.hora === '20:00')
    expect(h.livres.map((q) => q.id)).not.toContain('q2')
    expect(h.livres[0].valor).toBe(126)
  })
  it('folga libera a semana e vira crédito no mês seguinte; atrasado bloqueia nova reserva', () => {
    const f = criarFixo(base(), pedido, AGORA)
    const p = pagarFixo(f.estado, f.fixo.id, { valor: 504 }, AGORA)
    expect(folgaFixo(p.estado, f.fixo.id, '2026-12-16', {}, AGORA).ok).toBe(false)
    const fo = folgaFixo(p.estado, f.fixo.id, '2026-12-15', {}, AGORA)
    expect(quadraLivre(fo.estado, 'q2', '2026-12-15', '20:00', 60, AGORA)).toBe(true)
    expect(contaFixo(fo.estado.config, fo.fixo, '2026-12', AGORA).credito).toBe(126)
    expect(contaFixo(fo.estado.config, fo.fixo, '2027-01', AGORA).aPagar).toBe(378)
    const jan13 = instante('2027-01-13', 10 * 60)
    expect(dividaFixo(fo.estado.config, fo.fixo, instante('2027-01-06', 10 * 60))).toBe(0)
    expect(dividaFixo(fo.estado.config, fo.fixo, jan13)).toBe(126)
    expect(dividaCliente(fo.estado, cliente.tel, jan13).total).toBe(126)
    expect(reservar(fo.estado, { quadraId: 'q1', data: '2027-01-14', hora: '19:00', duracao: 60, cliente }, jan13).devendo).toBe(true)
    expect(pendencias(fo.estado, jan13).fixosDevendo).toHaveLength(1)
  })
  it('não cria se alguma das próximas semanas estiver ocupada; Pix não pago libera', () => {
    const ocupado = reservarNoBalcao(base(), { quadraId: 'q2', data: '2026-12-22', hora: '20:00', duracao: 60, cliente: outro }, AGORA).estado
    const f = criarFixo(ocupado, pedido, AGORA)
    expect(f.ok).toBe(false)
    expect(f.erro).toContain('22/12')
    const g = criarFixo(base(), pedido, AGORA)
    const e = expirar(g.estado, AGORA + 20 * 60000)
    expect(e.fixos[0].status).toBe(STATUS.expirada)
    expect(quadraLivre(e, 'q2', TER, '20:00', 60, AGORA + 20 * 60000)).toBe(true)
  })
  it('encerrar no fim do mês devolve como crédito o que foi pago a mais', () => {
    const f = criarFixo(base(), pedido, AGORA)
    const p = pagarFixo(f.estado, f.fixo.id, { valor: 1008 }, AGORA) // pagou dezembro e janeiro
    const enc = encerrarFixo(p.estado, f.fixo.id, { quando: 'mes' }, AGORA)
    expect(enc.fixo.fim).toBe('2026-12-31')
    expect(enc.credito).toBe(504)
    expect(creditoDe(enc.estado, cliente.tel)).toBe(504)
    expect(quadraLivre(enc.estado, 'q2', '2027-01-05', '20:00', 60, AGORA)).toBe(true)
  })
  it('chuva no horário fixo vira folga (desconto no mês)', () => {
    const f = criarFixo(base({ config: { quadras: [{ id: 'q2', nome: 'Quadra 2', tipo: 'externa' }] } }), pedido, AGORA)
    const p = pagarFixo(f.estado, f.fixo.id, { valor: f.fixo.valorAgora }, AGORA)
    const c = declararChuva(p.estado, { data: TER, de: '19:00', ate: '23:00', quadraIds: ['q2'] }, instante(TER, 19 * 60))
    expect(c.afetadas).toBe(1)
    expect(c.estado.fixos[0].excecoes[0]).toMatchObject({ data: TER, motivo: 'chuva' })
  })
})

describe('lista de espera', () => {
  it('entra só em horário lotado e aparece para a arena quando vaga', () => {
    let s = base()
    const ids = []
    for (const q of ['q1', 'q2', 'q3', 'q4']) {
      const r = reservarNoBalcao(s, { quadraId: q, data: TER, hora: '20:00', duracao: 60, cliente: { nome: 'Grupo ' + q, tel: '' } }, AGORA)
      s = r.estado
      ids.push(r.reserva.id)
    }
    expect(entrarNaEspera(base(), { data: TER, hora: '20:00', duracao: 60, cliente }, AGORA).ok).toBe(false)
    const e = entrarNaEspera(s, { data: TER, hora: '20:00', duracao: 60, cliente }, AGORA)
    expect(e.ok).toBe(true)
    expect(entrarNaEspera(e.estado, { data: TER, hora: '20:00', duracao: 60, cliente }, AGORA).ok).toBe(false)
    expect(listaDeEspera(e.estado, AGORA)[0].vagaQuadraId).toBeNull()
    const c = cancelar(e.estado, ids[2], { por: 'arena' }, AGORA)
    expect(listaDeEspera(c.estado, AGORA)[0].vagaQuadraId).toBe('q3')
    expect(pendencias(c.estado, AGORA).espera).toHaveLength(1)
    const r = reservar(c.estado, { quadraId: 'q3', data: TER, hora: '20:00', duracao: 60, cliente }, AGORA)
    expect(r.estado.espera).toHaveLength(0)
  })
})
