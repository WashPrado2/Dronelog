// Textos prontos (WhatsApp) e Pix das reservas.
import { gerarPixCopiaECola } from './pix.js'
import { DIAS_SEMANA_LONGO, fmtBRL, fmtDiaSemanaData, fmtDuracao, primeiroNome } from './utils.js'
import { fmtCodigo, horaFim, nomesQuadras, saldo } from './reservas.js'

/** Pix copia e cola com o valor e o código da reserva (aparece no extrato da arena). */
export function pixDaReserva(config, r, valor) {
  if (!config.pix?.chave || !(Number(valor) > 0)) return null
  return gerarPixCopiaECola({ chave: config.pix.chave, nome: config.pix.nome || config.nomeArena, cidade: config.pix.cidade, valor: Number(valor), txid: 'RES' + r.codigo })
}

export function descricaoReserva(config, r) {
  return `${fmtDiaSemanaData(r.data)} · ${r.hora}–${horaFim(r)} · ${nomesQuadras(config, r.quadraIds)}`
}

export function textoVoucher(config, r) {
  const linhas = [
    `*${config.nomeArena}* — reserva confirmada`,
    descricaoReserva(config, r),
    `Código: *${fmtCodigo(r.codigo)}*`,
    saldo(r) > 0 ? `Falta pagar: ${fmtBRL(saldo(r))}` : 'Pago ✅',
    '',
    'Mostre o código na recepção para liberar a quadra.'
  ]
  if (config.endereco) linhas.push(config.endereco)
  return linhas.join('\n')
}

export function textoCobranca(config, r) {
  const falta = saldo(r)
  const pix = pixDaReserva(config, r, falta)
  const linhas = [
    `Olá, ${primeiroNome(r.cliente.nome)}! Obrigado por jogar na ${config.nomeArena}.`,
    `Ficou faltando *${fmtBRL(falta)}* da reserva de ${descricaoReserva(config, r)} (código ${fmtCodigo(r.codigo)}).`
  ]
  if (pix) linhas.push('', 'Pix copia e cola:', pix)
  linhas.push('', 'Qualquer dúvida, é só responder aqui.')
  return linhas.join('\n')
}

export function textoEvento(config, r, aprovado) {
  return aprovado
    ? `Olá, ${primeiroNome(r.cliente.nome)}! Seu evento na ${config.nomeArena} foi aprovado: ${descricaoReserva(config, r)}. Valor ${fmtBRL(r.valor)}. Para garantir, pague o sinal de ${fmtBRL(r.valorAgora)} em "Minhas reservas" (código ${fmtCodigo(r.codigo)}).`
    : `Olá, ${primeiroNome(r.cliente.nome)}! Recebemos o pedido do seu evento (${descricaoReserva(config, r)}).`
}

/** Link do Google Maps para o endereço da arena. */
export function linkMapa(config) {
  if (!config.endereco) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${config.nomeArena}, ${config.endereco}`)}`
}

/** Mensagem para o grupo: cada um paga a sua parte. */
export function textoDivisao(config, r) {
  const pix = pixDaReserva(config, r, r.divisao.cota)
  const linhas = [
    `*${config.nomeArena}* — vamos rachar a quadra 🏐`,
    descricaoReserva(config, r),
    `Total ${fmtBRL(r.valor)} ÷ ${r.divisao.pessoas} = *${fmtBRL(r.divisao.cota)} para cada um*`,
    `Código da reserva: ${fmtCodigo(r.codigo)}`
  ]
  if (pix) linhas.push('', 'Pix copia e cola da sua parte:', pix)
  return linhas.join('\n')
}

// ---------- horário fixo ----------

const DIAS_PLURAL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

export function descricaoFixo(config, f) {
  return `Toda ${DIAS_PLURAL[f.diaSemana]} · ${f.hora}–${horaFim(f)} · ${nomesQuadras(config, [f.quadraId])}`
}
export const nomeDiaFixo = (f) => `${DIAS_SEMANA_LONGO[f.diaSemana]}s`
export const duracaoFixo = (f) => fmtDuracao(f.duracao)

export function pixDoFixo(config, f, valor) {
  if (!config.pix?.chave || !(Number(valor) > 0)) return null
  return gerarPixCopiaECola({ chave: config.pix.chave, nome: config.pix.nome || config.nomeArena, cidade: config.pix.cidade, valor: Number(valor), txid: 'FIX' + f.codigo })
}

export function textoCobrancaFixo(config, f, valor, atrasado) {
  const pix = pixDoFixo(config, f, valor)
  const linhas = [
    `Olá, ${primeiroNome(f.cliente.nome)}! Aqui é da ${config.nomeArena}.`,
    atrasado
      ? `Ficou em aberto *${fmtBRL(valor)}* do seu horário fixo (${descricaoFixo(config, f)}).`
      : `A mensalidade do seu horário fixo (${descricaoFixo(config, f)}) é *${fmtBRL(valor)}*.`
  ]
  if (pix) linhas.push('', 'Pix copia e cola:', pix)
  linhas.push('', 'Qualquer dúvida, é só responder aqui.')
  return linhas.join('\n')
}

// ---------- pacotes, espera e chuva ----------

export function pixDaCompra(config, c) {
  if (!config.pix?.chave) return null
  return gerarPixCopiaECola({ chave: config.pix.chave, nome: config.pix.nome || config.nomeArena, cidade: config.pix.cidade, valor: Number(c.preco), txid: 'PAC' + c.codigo })
}

export function textoEspera(config, e) {
  return `Olá, ${primeiroNome(e.cliente.nome)}! Vagou o horário que você esperava na ${config.nomeArena}: ${fmtDiaSemanaData(e.data)} às ${e.hora} (${fmtDuracao(e.duracao)}). Reserve pelo site antes que alguém pegue. 🏐`
}

export function textoChuva(config, r) {
  return `Olá, ${primeiroNome(r.cliente.nome)}! Por causa da chuva, sua reserva de ${descricaoReserva(config, r)} não vai acontecer. Em "Minhas reservas" você remarca sem custo ou fica com o valor como crédito. 🌧️`
}
