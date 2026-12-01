// O que a página pública consegue fazer. Nada além disto:
//  1. ler a vitrine (quadras, preços, regras e horários ocupados, sem nomes);
//  2. criar um pedido de reserva;
//  3. acompanhar o próprio pedido e avisar que pagou.
// Quando o servidor existir, estas funções passam a chamar a API pública dele.
import { CHAVE_PEDIDOS, CHAVE_VITRINE, gravarJSON, lerJSON } from '../lib/canal-reservas.js'
import { newId } from '../lib/utils.js'
import { horariosLivres, precoQuadra, valorAgora } from './disponibilidade.js'
import { vitrineDeExemplo } from './exemplo.js'

export const modoTeste = !!import.meta.env.VITE_MODO_TESTE
let vitrineTeste = null

export function carregarVitrine() {
  const v = lerJSON(CHAVE_VITRINE, null)
  if (v?.arena) return v
  if (modoTeste) return (vitrineTeste ||= vitrineDeExemplo())
  return null
}

export function lerPedidos() {
  const lista = lerJSON(CHAVE_PEDIDOS, [])
  return Array.isArray(lista) ? lista : []
}

let pedidosMemoria = null // quando o navegador não deixa gravar (ex.: aba anônima)
function pedidos() {
  return pedidosMemoria || lerPedidos()
}
function salvar(lista) {
  if (!gravarJSON(CHAVE_PEDIDOS, lista)) pedidosMemoria = lista
}

export function listarPedidos() {
  return pedidos()
}

/** Cria o pedido se o horário ainda estiver livre. Retorna o pedido ou um erro. */
export function criarPedido({ data, hora, duracao, quadraId, cliente, telefone, metodo }) {
  const vitrine = carregarVitrine()
  if (!vitrine?.arena?.reservas?.ativa) return { erro: 'Reservas online indisponíveis no momento.' }
  const atuais = pedidos()
  const livre = horariosLivres(vitrine, atuais, data, duracao).find((x) => x.hora === hora)?.quadras.some((q) => q.id === quadraId)
  if (!livre) return { erro: 'Esse horário acabou de ser reservado por outra pessoa. Escolha outro, por favor.' }
  const valor = precoQuadra(vitrine.arena, quadraId, data, duracao)
  const id = newId()
  const prazo = Number(vitrine.arena.reservas.prazoPagamentoMin) || 15
  const pedido = {
    id,
    quadraId,
    data,
    hora,
    duracao,
    cliente: cliente.trim(),
    telefone,
    metodo,
    valor,
    valorCobrado: valorAgora(vitrine.arena, valor),
    txid: 'RES' + id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-12),
    criadoEm: new Date().toISOString(),
    expiraEm: Date.now() + prazo * 60000,
    status: 'aguardando',
    informouPagamento: false
  }
  // guarda só pedidos recentes
  const corte = Date.now() - 30 * 86400000
  salvar([pedido, ...atuais.filter((p) => new Date(p.criadoEm).getTime() > corte)])
  return { pedido }
}

/** Cliente avisou que já fez o Pix: o horário fica separado por mais 2h até a arena conferir. */
export function informarPagamento(id) {
  salvar(pedidos().map((p) => (p.id === id && p.status === 'aguardando' ? { ...p, informouPagamento: true, expiraEm: Date.now() + 2 * 3600000 } : p)))
}

/** Só no link de teste: simula o aviso de "pagamento aprovado" que viria do banco/Mercado Pago. */
export function simularAprovacao(id) {
  if (!modoTeste) return
  salvar(pedidos().map((p) => (p.id === id ? { ...p, status: 'confirmada' } : p)))
}
