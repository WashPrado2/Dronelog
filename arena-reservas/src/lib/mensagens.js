// Textos prontos (WhatsApp) e Pix das reservas.
import { gerarPixCopiaECola } from './pix.js'
import { fmtBRL, fmtDiaSemanaData, primeiroNome } from './utils.js'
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
