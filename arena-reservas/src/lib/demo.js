// Dados de exemplo, montados em volta da data de hoje, para apresentar o app.
import { addDias, diaDaSemana, diasNoMes, hoje, horaParaMin, newId } from './utils.js'
import { CONFIG_PADRAO, FIXO, STATUS, devidoFixo, gerarCodigo, instante, montarExtras, normalizarEstado, precoReserva, valorCota, valorExtras, valorSinal } from './reservas.js'

export const TEL_LIBERADO_DEMO = '11912345678'
export const TEL_CREDITO_DEMO = '11976543210' // tem crédito de pacote
export const TEL_FALTAS_DEMO = '11947776655' // faltou 2 vezes: paga tudo na hora

export function estadoDeExemplo(agora = Date.now()) {
  const h = hoje()
  const config = {
    ...CONFIG_PADRAO,
    endereco: 'Av. Beira-Mar, 1200 — Centro',
    whatsapp: '11999990000',
    pix: { chave: 'pix@arenapenaareia.com.br', nome: 'Arena Pe na Areia', cidade: 'Sao Paulo' },
    liberados: [TEL_LIBERADO_DEMO, '11987654321'],
    aulasFixas: [
      { id: 'a1', nome: 'Aula · Intermediário', dias: [1, 3], hora: '19:00', duracao: 60, quadraIds: ['q1'] },
      { id: 'a2', nome: 'Aula · Avançado', dias: [1, 3, 5], hora: '20:00', duracao: 60, quadraIds: ['q2'] },
      { id: 'a3', nome: 'Aula · Iniciante manhã', dias: [2, 4], hora: '07:00', duracao: 60, quadraIds: ['q1'] },
      { id: 'a4', nome: 'Aula · Iniciante noite', dias: [2, 4], hora: '19:00', duracao: 60, quadraIds: ['q2'] },
      { id: 'a5', nome: 'Aula · Kids', dias: [6], hora: '09:00', duracao: 60, quadraIds: ['q3'] }
    ],
    promocoes: [{ id: 'pr1', nome: 'Manhã de semana', dias: [1, 2, 3, 4, 5], de: '07:00', ate: '12:00', descontoPct: 20, ativo: true }],
    ultimaHora: { ativo: true, horas: 3, descontoPct: 15 }
  }
  const estado = { versao: 1, exemplo: true, config, reservas: [], bloqueios: [], fixos: [], creditos: [], compras: [], espera: [], chuvas: [] }
  const add = (d, hora, duracao, quadraIds, nome, tel, { pagoPct = 100, tipo = 'avulsa', status = STATUS.confirmada, forma, checkin, evento, cancelada } = {}) => {
    const valor = precoReserva(config, quadraIds, d, hora, duracao)
    const valorPago = Math.round(valor * pagoPct) / 100
    const criadoEm = instante(d, horaParaMin(hora)) - 3 * 86400000
    const r = {
      id: newId(),
      codigo: gerarCodigo(estado),
      tipo,
      quadraIds,
      data: d,
      hora,
      duracao,
      cliente: { nome, tel },
      valor,
      forma: forma || (pagoPct >= 100 ? 'total' : pagoPct > 0 ? 'sinal' : 'depois'),
      valorAgora: pagoPct >= 100 ? valor : pagoPct > 0 ? valorPago : 0,
      pagamentos: valorPago > 0 ? [{ id: newId(), valor: valorPago, forma: 'pix', em: criadoEm + 120000 }] : [],
      status,
      expiraEm: null,
      criadoEm,
      origem: 'app',
      ...(evento ? { evento } : {}),
      ...(checkin ? { checkinEm: instante(d, horaParaMin(hora)) - 600000 } : {}),
      ...(cancelada ? { canceladaEm: criadoEm + 86400000, canceladaPor: 'cliente', devolucao: { valor: valorPago, feita: false } } : {})
    }
    estado.reservas.push(r)
    return r
  }
  const ontem = addDias(h, -1)
  const amanha = addDias(h, 1)
  const depois = addDias(h, 2)
  // próximo sábado (ou o de daqui a uma semana, se hoje for sábado)
  const sabado = addDias(h, ((6 - diaDaSemana(h) + 7) % 7) || 7)

  // ontem: um grupo jogou e ainda não pagou o restante; outro pagou tudo
  add(ontem, '20:00', 120, ['q3'], 'Rafael Souza', '11987654321', { pagoPct: 0, checkin: true })
  add(ontem, '18:00', 60, ['q4'], 'Juliana Prado', '11976543210', { checkin: true })
  // hoje
  add(h, '08:00', 120, ['q4'], 'Tiago · Empresa X', '11965432109', { checkin: true })
  add(h, '12:00', 60, ['q3'], 'Lucas e amigos', '11954321098', { pagoPct: 50 })
  add(h, '17:00', 120, ['q1'], 'Beatriz Antunes', '11943210987', { pagoPct: 50 })
  add(h, '18:00', 60, ['q3'], 'Fernanda Lopes', '11932109876')
  add(h, '21:00', 120, ['q4'], 'Diego Lima', '11921098765', { pagoPct: 50 })
  add(h, '21:00', 60, ['q1'], 'Paulo Henrique', TEL_LIBERADO_DEMO, { pagoPct: 0 })
  // próximos dias
  add(amanha, '18:00', 120, ['q3'], 'Marina Costa', '11910987654', { pagoPct: 50 })
  add(amanha, '20:00', 60, ['q4'], 'Caio Prates', '11909876543')
  add(amanha, '21:00', 120, ['q1'], 'Vôlei dos Amigos', '11998765432', { pagoPct: 50 })
  add(depois, '19:00', 60, ['q3'], 'Letícia Moura', '11987651234')
  add(depois, '20:00', 120, ['q4'], 'Bruno Alves', '11976541234', { pagoPct: 0, status: STATUS.cancelada, cancelada: true, forma: 'sinal' })
  // cancelada com devolução a fazer
  const canc = estado.reservas[estado.reservas.length - 1]
  canc.pagamentos = [{ id: newId(), valor: valorSinal(canc.valor, 50), forma: 'pix', em: canc.criadoEm }]
  canc.devolucao = { valor: valorSinal(canc.valor, 50), feita: false }

  // sábado: confraternização confirmada (sinal pago) e um pedido esperando resposta
  add(sabado, '13:00', 240, ['q1', 'q2'], 'Renata · Studio Fit', '11965439876', { tipo: 'evento', pagoPct: 50, evento: { tipo: 'confraternizacao', pessoas: 28 } })
  const pedido = add(sabado, '14:00', 180, ['q3', 'q4'], 'Carolina Mendes', '11954329876', { tipo: 'evento', pagoPct: 0, status: STATUS.pedido, evento: { tipo: 'aniversario', pessoas: 20 }, forma: 'sinal' })
  pedido.criadoEm = agora - 2 * 3600000
  pedido.obs = 'Queremos chegar 30 min antes para arrumar a mesa do bolo.'
  // extras: churrasqueira e mesas no evento, bola numa reserva
  const comExtras = (r, ids, pct) => {
    r.extras = montarExtras(config, ids)
    r.valorQuadra = r.valor
    r.valor = r.valor + valorExtras(r.extras)
    if (pct != null) r.pagamentos = [{ id: newId(), valor: valorSinal(r.valor, pct), forma: 'pix', em: r.criadoEm + 120000 }]
  }
  comExtras(estado.reservas.find((r) => r.cliente.nome.startsWith('Renata')), ['churrasqueira', 'mesas'], 50)
  comExtras(pedido, ['churrasqueira'])
  comExtras(estado.reservas.find((r) => r.cliente.nome === 'Marina Costa'), ['bola'], 50)

  // grupo que dividiu a quadra: 2 de 4 já pagaram a sua parte
  const div = add(amanha, '18:00', 60, ['q4'], 'Gabriel Rocha', '11963217654', { pagoPct: 0, forma: 'dividir' })
  div.divisao = { pessoas: 4, cota: valorCota(div.valor, 4) }
  div.valorAgora = div.divisao.cota
  div.pagamentos = [1, 2].map((i) => ({ id: newId(), valor: div.divisao.cota, forma: 'pix', em: div.criadoEm + i * 600000 }))
  // amanhã às 21h as duas internas estão ocupadas: alguém entrou na lista de espera
  add(amanha, '21:00', 120, ['q2'], 'Henrique Dias', '11952223344', { pagoPct: 50 })
  const espera = (d, hora, duracao, tipo, nome, tel, horasAtras) =>
    estado.espera.push({ id: newId(), data: d, hora, duracao, tipo, cliente: { nome, tel }, criadoEm: agora - horasAtras * 3600000, avisadoEm: null })
  espera(amanha, '21:00', 60, 'interna', 'Camila Freitas', '11958887766', 5)
  // o cancelamento do Bruno liberou a quadra externa: quem esperava pode ser avisado
  espera(depois, '20:00', 120, 'externa', 'Sofia Martins', '11941112233', 26)

  // pacote de crédito: Juliana comprou o de R$ 500 (pagou R$ 450) e já usou numa reserva
  const comp = { id: newId(), codigo: gerarCodigo(estado), pacoteId: 'pc1', nome: 'Pacote 500', preco: 450, credito: 500, cliente: { nome: 'Juliana Prado', tel: TEL_CREDITO_DEMO }, pagamentos: [{ id: newId(), valor: 450, forma: 'pix', em: agora - 10 * 86400000 }], status: 'paga', pagaEm: agora - 10 * 86400000, expiraEm: null, criadoEm: agora - 10 * 86400000, origem: 'app' }
  estado.compras.push(comp)
  const jul = estado.reservas.find((r) => r.cliente.tel === TEL_CREDITO_DEMO)
  jul.pagamentos = [{ id: newId(), valor: jul.valor, forma: 'credito', em: jul.criadoEm }]
  estado.creditos.push({ id: newId(), tel: TEL_CREDITO_DEMO, valor: 500, motivo: 'Pacote 500', ref: comp.id, em: comp.pagaEm })
  estado.creditos.push({ id: newId(), tel: TEL_CREDITO_DEMO, valor: -jul.valor, motivo: 'Usado na reserva', ref: jul.id, em: jul.criadoEm })

  // faltou duas vezes sem avisar: agora só reserva pagando tudo
  for (const d of [addDias(h, -4), addDias(h, -11)]) {
    const r = add(d, '07:00', 60, ['q4'], 'Vinícius Melo', TEL_FALTAS_DEMO, { pagoPct: 50 })
    r.faltou = true
    r.faltouEm = instante(d, horaParaMin('07:30'))
    r.valorOriginal = r.valor
    r.valor = r.pagamentos[0].valor
  }

  // horários fixos (toda semana, pago por mês)
  const comp0 = h.slice(0, 7)
  const fimMes = `${comp0}-${String(diasNoMes(comp0)).padStart(2, '0')}`
  const fixo = (diaRef, hora, duracao, quadraId, nome, tel, semanasAtras) => {
    const inicio = addDias(diaRef, -7 * semanasAtras)
    const f = { id: newId(), codigo: gerarCodigo(estado), quadraId, diaSemana: diaDaSemana(diaRef), hora, duracao, inicio, fim: null, descontoPct: config.fixo?.descontoPct ?? 10, excecoes: [], checkins: {}, cliente: { nome, tel }, pagamentos: [], status: FIXO.ativo, expiraEm: null, valorAgora: 0, criadoEm: instante(inicio, 0) - 86400000, origem: 'app' }
    estado.fixos.push(f)
    return f
  }
  // André: toda semana neste dia, 19h às 21h na Quadra 3, mês pago
  const andre = fixo(h, '19:00', 120, 'q3', 'André Ribeiro', '11981234567', 3)
  andre.pagamentos = [{ id: newId(), valor: devidoFixo(config, andre, fimMes), forma: 'pix', em: instante(andre.inicio, 0) }]
  // Marcos: deve o último jogo
  const marcos = fixo(addDias(h, 3), '20:00', 60, 'q4', 'Marcos Vieira', '11970001234', 3)
  marcos.pagamentos = [{ id: newId(), valor: devidoFixo(config, marcos, addDias(h, -11)), forma: 'pix', em: instante(marcos.inicio, 0) }]

  return normalizarEstado(estado)
}
