// Dados de exemplo, montados em volta da data de hoje, para apresentar o app.
import { addDias, diaDaSemana, hoje, horaParaMin, newId } from './utils.js'
import { CONFIG_PADRAO, STATUS, gerarCodigo, instante, normalizarEstado, precoReserva, valorSinal } from './reservas.js'

export const TEL_LIBERADO_DEMO = '11912345678'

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
    ]
  }
  const estado = { versao: 1, exemplo: true, config, reservas: [], bloqueios: [] }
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

  return normalizarEstado(estado)
}
