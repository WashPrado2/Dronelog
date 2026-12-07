import { describe, expect, it } from 'vitest'
import {
  STATUS, acharPorCodigo, aprovarEvento, bloquear, cancelar, emAberto, estadoVazio, expirar, fazerCheckin, fmtCodigo,
  formasDePagar, horariosDoDia, instante, pago, pedirEvento, podeCancelar, precoQuadra, precoReserva, quadraLivre,
  recusarEvento, registrarPagamento, reservar, reservarNoBalcao, resumoDoDia, saldo, situacaoPagamento
} from './reservas.js'

// segunda-feira, 07/12/2026, 10:00
const SEG = '2026-12-07'
const TER = '2026-12-08'
const SAB = '2026-12-12'
const AGORA = instante(SEG, 10 * 60)
const cliente = { nome: 'Ana Souza', tel: '(11) 98888-7777' }

function base(extra = {}) {
  const s = estadoVazio()
  return { ...s, ...extra, config: { ...s.config, ...(extra.config || {}) } }
}

describe('preço', () => {
  const { config } = base()
  it('cobra por hora conforme quadra, dia e noite', () => {
    expect(precoQuadra(config, 'q1', TER, '08:00', 60)).toBe(100)
    expect(precoQuadra(config, 'q3', TER, '08:00', 120)).toBe(160)
    expect(precoQuadra(config, 'q1', TER, '19:00', 60)).toBe(140)
  })
  it('soma dia e noite quando a reserva atravessa as 18h', () => {
    expect(precoQuadra(config, 'q1', TER, '17:00', 120)).toBe(240)
    expect(precoQuadra(config, 'q1', TER, '17:30', 60)).toBe(120)
  })
  it('fim de semana tem preço próprio o dia todo', () => {
    expect(precoQuadra(config, 'q1', SAB, '08:00', 180)).toBe(420)
  })
  it('evento soma as quadras', () => {
    expect(precoReserva(config, ['q1', 'q3'], TER, '08:00', 60)).toBe(180)
  })
})

describe('horários livres', () => {
  it('não oferece horário que já passou nem em cima da hora', () => {
    const h = horariosDoDia(base(), SEG, 60, { agora: AGORA })
    expect(h[0].hora).toBe('11:00')
    expect(h.at(-1).hora).toBe('22:00')
  })
  it('a duração precisa caber antes de fechar', () => {
    const h = horariosDoDia(base(), TER, 240, { agora: AGORA })
    expect(h.at(-1).hora).toBe('19:00')
  })
  it('aulas fixas e bloqueios ocupam a quadra', () => {
    const s = base({ config: { aulasFixas: [{ id: 'a', nome: 'Turma', dias: [2], hora: '19:00', duracao: 60, quadraIds: ['q1'] }] } })
    const b = bloquear(s, { quadraIds: ['q2'], data: TER, hora: '18:00', duracao: 120, motivo: 'Manutenção' }, AGORA).estado
    const h = horariosDoDia(b, TER, 60, { agora: AGORA }).find((x) => x.hora === '19:00')
    expect(h.livres.map((q) => q.id)).toEqual(['q3', 'q4'])
    expect(quadraLivre(b, 'q1', SEG, '19:00', 60, AGORA)).toBe(true) // segunda não tem aula
  })
  it('filtra por tipo e exige várias quadras juntas', () => {
    const h = horariosDoDia(base(), TER, 60, { agora: AGORA, tipo: 'externa' })[0]
    expect(h.livres.map((q) => q.id)).toEqual(['q3', 'q4'])
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '08:00', duracao: 60, cliente }, AGORA).estado
    expect(horariosDoDia(r, TER, 60, { agora: AGORA, minQuadras: 4 }).find((x) => x.hora === '08:00').disponivel).toBe(false)
  })
})

describe('reservar e pagar', () => {
  it('reserva fica guardada esperando o Pix e confirma quando paga', () => {
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 120, cliente, forma: 'total' }, AGORA)
    expect(r.ok).toBe(true)
    expect(r.reserva.status).toBe(STATUS.aguardando)
    expect(r.reserva.valor).toBe(280)
    expect(r.reserva.codigo).toMatch(/^[A-Z2-9]{6}$/)
    expect(quadraLivre(r.estado, 'q1', TER, '20:00', 60, AGORA)).toBe(false)
    const p = registrarPagamento(r.estado, r.reserva.id, { valor: 280 }, AGORA + 60000)
    expect(p.reserva.status).toBe(STATUS.confirmada)
    expect(situacaoPagamento(p.reserva)).toBe('pago')
    expect(acharPorCodigo(p.estado, fmtCodigo(r.reserva.codigo).toLowerCase()).id).toBe(r.reserva.id)
  })
  it('com sinal, confirma pagando a metade e fica o resto para depois', () => {
    const r = reservar(base(), { quadraId: 'q3', data: TER, hora: '08:00', duracao: 60, cliente, forma: 'sinal' }, AGORA)
    expect(r.reserva.valorAgora).toBe(40)
    const p = registrarPagamento(r.estado, r.reserva.id, { valor: 40 }, AGORA)
    expect(p.reserva.status).toBe(STATUS.confirmada)
    expect(saldo(p.reserva)).toBe(40)
    expect(situacaoPagamento(p.reserva)).toBe('parcial')
  })
  it('não deixa reservar horário ocupado', () => {
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA)
    const r2 = reservar(r.estado, { quadraId: 'q1', data: TER, hora: '18:00', duracao: 120, cliente: { nome: 'Bia', tel: '11977776666' } }, AGORA)
    expect(r2.ok).toBe(false)
  })
  it('libera o horário quando o Pix não é pago no prazo', () => {
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA)
    const depois = AGORA + 16 * 60000
    expect(quadraLivre(r.estado, 'q1', TER, '19:00', 60, depois)).toBe(true)
    const e = expirar(r.estado, depois)
    expect(e.reservas[0].status).toBe(STATUS.expirada)
    // pagou atrasado e o horário continua livre: confirma
    expect(registrarPagamento(e, r.reserva.id, { valor: 140 }, depois).reserva.status).toBe(STATUS.confirmada)
  })
  it('pagou atrasado mas outro cliente pegou o horário: não confirma', () => {
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA)
    const depois = AGORA + 20 * 60000
    const outro = reservar(r.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente: { nome: 'Caio', tel: '11955554444' }, forma: 'total' }, depois)
    expect(outro.ok).toBe(true)
    expect(registrarPagamento(outro.estado, r.reserva.id, { valor: 140 }, depois).ok).toBe(false)
  })
  it('valida nome, WhatsApp, duração e antecedência', () => {
    expect(reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente: { nome: '', tel: '11999998888' } }, AGORA).ok).toBe(false)
    expect(reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente: { nome: 'X', tel: '9999' } }, AGORA).ok).toBe(false)
    expect(reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 90, cliente }, AGORA).ok).toBe(false)
    expect(reservar(base(), { quadraId: 'q1', data: SEG, hora: '10:00', duracao: 60, cliente }, AGORA).ok).toBe(false)
    expect(reservar(base(), { quadraId: 'q1', data: '2027-02-01', hora: '10:00', duracao: 60, cliente }, AGORA).ok).toBe(false)
  })
})

describe('pagar depois do jogo', () => {
  it('só aparece para clientes liberados pela arena', () => {
    const s = base({ config: { liberados: ['11988887777'] } })
    expect(formasDePagar(s.config, 100, cliente.tel).map((f) => f.id)).toEqual(['total', 'sinal', 'dividir', 'depois'])
    expect(formasDePagar(s.config, 100, '11900000000').map((f) => f.id)).toEqual(['total', 'sinal', 'dividir'])
    const r = reservar(s, { quadraId: 'q1', data: TER, hora: '08:00', duracao: 60, cliente, forma: 'depois' }, AGORA)
    expect(r.reserva.status).toBe(STATUS.confirmada)
    expect(reservar(s, { quadraId: 'q2', data: TER, hora: '08:00', duracao: 60, cliente: { nome: 'Z', tel: '11900000000' }, forma: 'depois' }, AGORA).ok).toBe(false)
  })
  it('quem jogou e não pagou só reserva de novo depois de pagar', () => {
    const s = base({ config: { liberados: ['11988887777'] } })
    const r = reservar(s, { quadraId: 'q1', data: SEG, hora: '12:00', duracao: 60, cliente, forma: 'depois' }, AGORA)
    const depoisDoJogo = instante(SEG, 14 * 60)
    expect(emAberto(r.estado, cliente.tel, depoisDoJogo)).toHaveLength(1)
    const nova = reservar(r.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'total' }, depoisDoJogo)
    expect(nova.ok).toBe(false)
    expect(nova.devendo).toBe(true)
    const pagou = registrarPagamento(r.estado, r.reserva.id, { valor: 100, forma: 'pix' }, depoisDoJogo)
    expect(emAberto(pagou.estado, cliente.tel, depoisDoJogo)).toHaveLength(0)
    expect(reservar(pagou.estado, { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente, forma: 'total' }, depoisDoJogo).ok).toBe(true)
  })
})

describe('cancelar, check-in e balcão', () => {
  it('cliente cancela até 24h antes e o valor pago fica para devolver', () => {
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA)
    const p = registrarPagamento(r.estado, r.reserva.id, { valor: 140 }, AGORA)
    expect(podeCancelar(p.reserva, p.estado.config, AGORA)).toBe(true)
    expect(podeCancelar(p.reserva, p.estado.config, instante(TER, 9 * 60))).toBe(false)
    const c = cancelar(p.estado, r.reserva.id, {}, AGORA)
    expect(c.reserva.status).toBe(STATUS.cancelada)
    expect(c.reserva.devolucao).toEqual({ valor: 140, feita: false })
    expect(quadraLivre(c.estado, 'q1', TER, '19:00', 60, AGORA)).toBe(true)
    expect(cancelar(p.estado, r.reserva.id, {}, instante(TER, 9 * 60)).ok).toBe(false)
    expect(cancelar(p.estado, r.reserva.id, { por: 'arena' }, instante(TER, 9 * 60)).ok).toBe(true)
  })
  it('check-in só de reserva confirmada', () => {
    const r = reservar(base(), { quadraId: 'q1', data: TER, hora: '19:00', duracao: 60, cliente }, AGORA)
    expect(fazerCheckin(r.estado, r.reserva.id, AGORA).ok).toBe(false)
    const p = registrarPagamento(r.estado, r.reserva.id, { valor: 140 }, AGORA)
    expect(fazerCheckin(p.estado, r.reserva.id, AGORA).reserva.checkinEm).toBe(AGORA)
  })
  it('reserva no balcão entra confirmada, com ou sem pagamento', () => {
    const r = reservarNoBalcao(base(), { quadraId: 'q2', data: TER, hora: '20:00', duracao: 60, cliente: { nome: 'Grupo do Zé', tel: '' }, pagoAgora: 50, forma: 'dinheiro' }, AGORA)
    expect(r.reserva.status).toBe(STATUS.confirmada)
    expect(pago(r.reserva)).toBe(50)
    expect(saldo(r.reserva)).toBe(90)
    expect(resumoDoDia(r.estado, TER, AGORA)).toMatchObject({ reservas: 1, recebido: 50, aReceber: 90 })
  })
})

describe('eventos', () => {
  it('pedido não segura o horário até a arena aprovar; aprovado, paga o sinal', () => {
    const e = pedirEvento(base(), { data: SAB, hora: '14:00', duracao: 240, qtdQuadras: 3, cliente, pessoas: 30, tipoEvento: 'confraternizacao' }, AGORA)
    expect(e.ok).toBe(true)
    expect(e.reserva.quadraIds).toEqual(['q1', 'q2', 'q3'])
    expect(e.reserva.valor).toBe(4 * 140 * 2 + 4 * 110)
    expect(quadraLivre(e.estado, 'q1', SAB, '14:00', 60, AGORA)).toBe(true)
    const a = aprovarEvento(e.estado, e.reserva.id, { valor: 1200 }, AGORA)
    expect(a.reserva.status).toBe(STATUS.aguardando)
    expect(a.reserva.valorAgora).toBe(600)
    expect(quadraLivre(a.estado, 'q1', SAB, '14:00', 60, AGORA + 3600000)).toBe(false)
    const p = registrarPagamento(a.estado, e.reserva.id, { valor: 600 }, AGORA + 3600000)
    expect(p.reserva.status).toBe(STATUS.confirmada)
  })
  it('recusa e limites de duração e quadras', () => {
    const e = pedirEvento(base(), { data: SAB, hora: '14:00', duracao: 180, qtdQuadras: 2, cliente }, AGORA)
    expect(recusarEvento(e.estado, e.reserva.id, 'Data já reservada', AGORA).reserva.status).toBe(STATUS.recusada)
    expect(pedirEvento(base(), { data: SAB, hora: '14:00', duracao: 60, qtdQuadras: 2, cliente }, AGORA).ok).toBe(false)
    const cheio = reservar(base(), { quadraId: 'q1', data: SAB, hora: '14:00', duracao: 60, cliente }, AGORA).estado
    expect(pedirEvento(cheio, { data: SAB, hora: '14:00', duracao: 180, qtdQuadras: 4, cliente }, AGORA).ok).toBe(false)
  })
})
