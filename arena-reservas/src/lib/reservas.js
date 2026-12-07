// Regras do app de reservas: preço, horários livres, pagamento, voucher, cancelamento e eventos.
// Tudo aqui é função pura (recebe o estado e devolve o resultado), para valer igual no aparelho
// e, depois, no servidor.
import { centavos, diaDaSemana, horaParaMin, isFimDeSemana, minParaHora, newId, soDigitos, somar } from './utils.js'

export const TIPO_QUADRA = { interna: 'Interna', externa: 'Externa' }

export const STATUS = {
  aguardando: 'aguardando_pagamento', // horário guardado esperando o Pix
  confirmada: 'confirmada',
  pedido: 'pedido', // evento esperando a arena responder
  recusada: 'recusada',
  cancelada: 'cancelada',
  expirada: 'expirada' // o Pix não foi pago no prazo
}

export const TIPOS_EVENTO = [
  { id: 'confraternizacao', label: 'Confraternização' },
  { id: 'aniversario', label: 'Aniversário' },
  { id: 'torneio', label: 'Torneio entre amigos' },
  { id: 'empresa', label: 'Evento de empresa' },
  { id: 'outro', label: 'Outro' }
]

export const CONFIG_PADRAO = {
  nomeArena: 'Arena Pé na Areia',
  endereco: '',
  whatsapp: '',
  abertura: '07:00',
  fechamento: '23:00',
  intervalo: 60, // começa de hora em hora (ou de 30 em 30)
  quadras: [
    { id: 'q1', nome: 'Quadra 1', tipo: 'interna' },
    { id: 'q2', nome: 'Quadra 2', tipo: 'interna' },
    { id: 'q3', nome: 'Quadra 3', tipo: 'externa' },
    { id: 'q4', nome: 'Quadra 4', tipo: 'externa' }
  ],
  // preço por hora
  precos: {
    interna: { dia: 100, noite: 140, fimDeSemana: 140 },
    externa: { dia: 80, noite: 110, fimDeSemana: 110 }
  },
  inicioNoite: '18:00',
  duracoes: [60, 120, 180, 240],
  diasAFrente: 21,
  antecedenciaMin: 60, // minutos antes do horário em que ainda dá para reservar
  pagamento: {
    modo: 'sinal', // 'total' (paga tudo ao reservar) ou 'sinal' (cliente escolhe sinal ou total)
    sinalPct: 50,
    prazoPixMin: 15, // tempo que o horário fica guardado esperando o Pix
    pagarDepois: true, // clientes liberados podem reservar sem pagar antes
    bloquearDevedor: true // quem tem valor em aberto só reserva de novo depois de pagar
  },
  cancelamentoHoras: 24,
  pix: { chave: '', nome: '', cidade: '' },
  liberados: [], // WhatsApp (só números) de clientes que podem pagar depois do jogo
  aulasFixas: [], // { id, nome, dias: [0-6], hora, duracao, quadraIds }
  evento: { minHoras: 2, maxHoras: 8, sinalPct: 50, prazoSinalHoras: 24, diasAFrente: 120 },
  tema: 'light',
  corDestaque: 'azul'
}

// ---------- datas e horários ----------

const fechamentoMin = (config) => {
  const f = horaParaMin(config.fechamento)
  return f === 0 ? 1440 : f
}

/** Instante (ms) de uma data AAAA-MM-DD e minuto do dia, no fuso do aparelho. */
export function instante(data, minuto) {
  const [y, m, d] = data.split('-').map(Number)
  return new Date(y, m - 1, d, Math.floor(minuto / 60), minuto % 60).getTime()
}

export const inicioMs = (r) => instante(r.data, horaParaMin(r.hora))
export const fimMs = (r) => inicioMs(r) + Number(r.duracao) * 60000
export const horaFim = (r) => minParaHora(horaParaMin(r.hora) + Number(r.duracao))

/** 'futura' | 'agora' (em andamento) | 'encerrada' */
export function momento(r, agora = Date.now()) {
  if (agora < inicioMs(r)) return 'futura'
  if (agora < fimMs(r)) return 'agora'
  return 'encerrada'
}

// ---------- preço ----------

export function precoHora(config, tipo, data, minuto) {
  const t = config.precos[tipo] || config.precos.interna
  if (isFimDeSemana(data)) return Number(t.fimDeSemana) || 0
  return minuto >= horaParaMin(config.inicioNoite) ? Number(t.noite) || 0 : Number(t.dia) || 0
}

/** Preço de uma quadra pelo tempo pedido, somando de meia em meia hora (17h–19h = 1h de dia + 1h de noite). */
export function precoQuadra(config, quadraId, data, hora, duracao) {
  const q = config.quadras.find((x) => x.id === quadraId)
  if (!q) return 0
  const ini = horaParaMin(hora)
  let total = 0
  for (let m = ini; m < ini + Number(duracao); m += 30) total += precoHora(config, q.tipo, data, m) / 2
  return centavos(total)
}

export function precoReserva(config, quadraIds, data, hora, duracao) {
  return somar(quadraIds, (id) => precoQuadra(config, id, data, hora, duracao))
}

export function valorSinal(valor, pct) {
  return centavos((Number(valor) * (Number(pct) || 0)) / 100)
}

// ---------- pagamentos ----------

export const pago = (r) => somar(r.pagamentos || [], (p) => p.valor)
export const saldo = (r) => Math.max(0, centavos(Number(r.valor) - pago(r)))

/** 'pago' | 'parcial' | 'nada' */
export function situacaoPagamento(r) {
  const p = pago(r)
  if (p >= Number(r.valor) - 0.004) return 'pago'
  return p > 0 ? 'parcial' : 'nada'
}

// ---------- ocupação e horários livres ----------

/** A reserva ainda segura o horário? (confirmada, ou esperando o Pix dentro do prazo) */
export function segura(r, agora = Date.now()) {
  if (r.status === STATUS.confirmada) return true
  return r.status === STATUS.aguardando && Number(r.expiraEm) > agora
}

/** Tudo que ocupa as quadras num dia: reservas, aulas fixas e bloqueios. */
export function ocupacoes(state, data, agora = Date.now(), ignorarId = null) {
  const out = []
  for (const r of state.reservas) {
    if (r.data !== data || r.id === ignorarId || !segura(r, agora)) continue
    const ini = horaParaMin(r.hora)
    for (const q of r.quadraIds) out.push({ quadraId: q, ini, fim: ini + Number(r.duracao), tipo: 'reserva', ref: r })
  }
  const dia = diaDaSemana(data)
  for (const a of state.config.aulasFixas || []) {
    if (!(a.dias || []).includes(dia)) continue
    const ini = horaParaMin(a.hora)
    for (const q of a.quadraIds || []) out.push({ quadraId: q, ini, fim: ini + Number(a.duracao), tipo: 'aula', ref: a })
  }
  for (const b of state.bloqueios || []) {
    if (b.data !== data) continue
    const ini = horaParaMin(b.hora)
    for (const q of b.quadraIds || []) out.push({ quadraId: q, ini, fim: ini + Number(b.duracao), tipo: 'bloqueio', ref: b })
  }
  return out
}

const cruza = (a, b) => a.ini < b.fim && b.ini < a.fim

export function quadraLivre(state, quadraId, data, hora, duracao, agora = Date.now(), ignorarId = null) {
  const ini = horaParaMin(hora)
  const alvo = { ini, fim: ini + Number(duracao) }
  return !ocupacoes(state, data, agora, ignorarId).some((o) => o.quadraId === quadraId && cruza(o, alvo))
}

/**
 * Horários de início do dia para a duração pedida. Cada um traz as quadras livres (com preço).
 * `tipo` filtra interna/externa; `minQuadras` exige várias quadras livres juntas (eventos).
 */
export function horariosDoDia(state, data, duracao, { tipo = null, agora = Date.now(), minQuadras = 1 } = {}) {
  const { config } = state
  const abre = horaParaMin(config.abertura)
  const fecha = fechamentoMin(config)
  const passo = Number(config.intervalo) || 60
  const limite = agora + (Number(config.antecedenciaMin) || 0) * 60000
  const ocup = ocupacoes(state, data, agora)
  const quadras = config.quadras.filter((q) => !tipo || q.tipo === tipo)
  const out = []
  for (let ini = abre; ini + Number(duracao) <= fecha; ini += passo) {
    if (instante(data, ini) < limite) continue
    const alvo = { ini, fim: ini + Number(duracao) }
    const hora = minParaHora(ini)
    const livres = quadras
      .filter((q) => !ocup.some((o) => o.quadraId === q.id && cruza(o, alvo)))
      .map((q) => ({ ...q, valor: precoQuadra(config, q.id, data, hora, duracao) }))
    out.push({ hora, ini, livres, disponivel: livres.length >= minQuadras, aPartirDe: livres.length ? Math.min(...livres.map((q) => q.valor)) : 0 })
  }
  return out
}

// ---------- clientes ----------

export const mesmoCliente = (r, tel) => soDigitos(r.cliente?.tel) === soDigitos(tel) && soDigitos(tel).length >= 10

export function clienteLiberado(config, tel) {
  const d = soDigitos(tel)
  return d.length >= 10 && (config.liberados || []).some((x) => soDigitos(x) === d)
}

/** Reservas já jogadas que ainda têm valor a pagar. */
export function emAberto(state, tel, agora = Date.now()) {
  return state.reservas.filter((r) => r.status === STATUS.confirmada && mesmoCliente(r, tel) && momento(r, agora) === 'encerrada' && saldo(r) > 0)
}

/** Formas de pagar oferecidas ao cliente ao reservar. */
export function formasDePagar(config, valor, tel) {
  const p = config.pagamento
  const out = [{ id: 'total', valorAgora: centavos(valor) }]
  if (p.modo === 'sinal' && Number(p.sinalPct) > 0 && Number(p.sinalPct) < 100) out.push({ id: 'sinal', valorAgora: valorSinal(valor, p.sinalPct) })
  if (p.pagarDepois && clienteLiberado(config, tel)) out.push({ id: 'depois', valorAgora: 0 })
  return out
}

// ---------- voucher ----------

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function gerarCodigo(state, aleatorio = Math.random) {
  for (;;) {
    let c = ''
    for (let i = 0; i < 6; i++) c += LETRAS[Math.floor(aleatorio() * LETRAS.length)]
    if (!state.reservas.some((r) => r.codigo === c)) return c
  }
}

export const fmtCodigo = (c) => (c ? `${c.slice(0, 3)}-${c.slice(3)}` : '')
export const limparCodigo = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

export function acharPorCodigo(state, codigo) {
  const c = limparCodigo(codigo)
  return c ? state.reservas.find((r) => r.codigo === c) || null : null
}

// ---------- criar e mudar reservas ----------

function validarCliente(cliente) {
  if (!String(cliente?.nome || '').trim()) return 'Informe seu nome.'
  if (soDigitos(cliente?.tel).length < 10) return 'Informe seu WhatsApp com DDD.'
  return null
}

function validarHorario(state, { data, hora, duracao }, agora, diasAFrente = state.config.diasAFrente) {
  const { config } = state
  const ini = horaParaMin(hora)
  if (!data || !hora || !(Number(duracao) > 0)) return 'Escolha dia, horário e duração.'
  if (ini < horaParaMin(config.abertura) || ini + Number(duracao) > fechamentoMin(config)) return 'Fora do horário de funcionamento.'
  if (instante(data, ini) < agora + (Number(config.antecedenciaMin) || 0) * 60000) return 'Esse horário já passou ou está muito em cima da hora.'
  const ultimo = agora + (Number(diasAFrente) || 0) * 86400000 + 86400000
  if (instante(data, ini) > ultimo) return `Dá para reservar com até ${diasAFrente} dias de antecedência.`
  return null
}

/**
 * Cliente reserva uma quadra. `forma`: 'total' | 'sinal' | 'depois'.
 * Devolve { ok, estado, reserva } ou { ok: false, erro }.
 */
export function reservar(state, pedido, agora = Date.now()) {
  const { config } = state
  const { quadraId, data, hora, duracao, cliente, forma = 'total', jogadores, obs } = pedido
  const erro = validarCliente(cliente) || validarHorario(state, pedido, agora)
  if (erro) return { ok: false, erro }
  if (!config.duracoes.includes(Number(duracao))) return { ok: false, erro: 'Duração não disponível.' }
  if (!config.quadras.some((q) => q.id === quadraId)) return { ok: false, erro: 'Quadra não encontrada.' }
  if (config.pagamento.bloquearDevedor && emAberto(state, cliente.tel, agora).length) return { ok: false, erro: 'Há um valor em aberto de uma reserva anterior. Pague para reservar de novo.', devendo: true }
  if (!quadraLivre(state, quadraId, data, hora, duracao, agora)) return { ok: false, erro: 'Esse horário acabou de ser reservado. Escolha outro.' }
  const valor = precoQuadra(config, quadraId, data, hora, duracao)
  const opcao = formasDePagar(config, valor, cliente.tel).find((f) => f.id === forma)
  if (!opcao) return { ok: false, erro: 'Forma de pagamento não disponível.' }
  const aguardando = opcao.valorAgora > 0
  const reserva = {
    id: newId(),
    codigo: gerarCodigo(state),
    tipo: 'avulsa',
    quadraIds: [quadraId],
    data,
    hora,
    duracao: Number(duracao),
    cliente: { nome: cliente.nome.trim(), tel: soDigitos(cliente.tel) },
    jogadores: Number(jogadores) || null,
    obs: obs || '',
    valor,
    forma,
    valorAgora: opcao.valorAgora,
    pagamentos: [],
    status: aguardando ? STATUS.aguardando : STATUS.confirmada,
    expiraEm: aguardando ? agora + (Number(config.pagamento.prazoPixMin) || 15) * 60000 : null,
    criadoEm: agora,
    origem: 'app'
  }
  return { ok: true, reserva, estado: { ...state, reservas: [...state.reservas, reserva] } }
}

/** A arena lança uma reserva feita por telefone ou no balcão. */
export function reservarNoBalcao(state, { quadraId, data, hora, duracao, cliente, valor, pagoAgora = 0, forma = 'pix', obs }, agora = Date.now()) {
  if (!String(cliente?.nome || '').trim()) return { ok: false, erro: 'Informe o nome do cliente.' }
  if (!quadraLivre(state, quadraId, data, hora, duracao, agora)) return { ok: false, erro: 'A quadra está ocupada nesse horário.' }
  const total = valor === '' || valor == null ? precoQuadra(state.config, quadraId, data, hora, duracao) : centavos(valor)
  const reserva = {
    id: newId(),
    codigo: gerarCodigo(state),
    tipo: 'avulsa',
    quadraIds: [quadraId],
    data,
    hora,
    duracao: Number(duracao),
    cliente: { nome: cliente.nome.trim(), tel: soDigitos(cliente.tel) },
    obs: obs || '',
    valor: total,
    forma: Number(pagoAgora) > 0 ? 'balcao' : 'depois',
    valorAgora: 0,
    pagamentos: Number(pagoAgora) > 0 ? [{ id: newId(), valor: centavos(Math.min(pagoAgora, total)), forma, em: agora }] : [],
    status: STATUS.confirmada,
    expiraEm: null,
    criadoEm: agora,
    origem: 'balcao'
  }
  return { ok: true, reserva, estado: { ...state, reservas: [...state.reservas, reserva] } }
}

/** Registra um pagamento. Se completar o valor exigido na reserva, ela fica confirmada. */
export function registrarPagamento(state, id, { valor, forma = 'pix' }, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return { ok: false, erro: 'Reserva não encontrada.' }
  if (![STATUS.aguardando, STATUS.confirmada, STATUS.expirada].includes(r.status)) return { ok: false, erro: 'Esta reserva não aceita pagamento.' }
  const v = centavos(Math.min(Number(valor) || 0, saldo(r)))
  if (!(v > 0)) return { ok: false, erro: 'Nada a pagar.' }
  if (r.status === STATUS.expirada || (r.status === STATUS.aguardando && !segura(r, agora))) {
    // prazo do Pix acabou: só confirma se a quadra ainda estiver livre
    const livre = r.quadraIds.every((q) => quadraLivre(state, q, r.data, r.hora, r.duracao, agora, r.id))
    if (!livre) return { ok: false, erro: 'O prazo acabou e o horário foi para outra pessoa. A arena devolve o valor.' }
  }
  const pagamentos = [...(r.pagamentos || []), { id: newId(), valor: v, forma, em: agora }]
  let novo = { ...r, pagamentos }
  if (r.status !== STATUS.confirmada && pago(novo) >= Number(r.valorAgora) - 0.004) novo = { ...novo, status: STATUS.confirmada, expiraEm: null, confirmadaEm: agora }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

/** Marca como expiradas as reservas cujo Pix não foi pago no prazo. */
export function expirar(state, agora = Date.now()) {
  let mudou = false
  const reservas = state.reservas.map((r) => {
    if (r.status === STATUS.aguardando && Number(r.expiraEm) <= agora && pago(r) === 0) {
      mudou = true
      return { ...r, status: STATUS.expirada }
    }
    return r
  })
  return mudou ? { ...state, reservas } : state
}

/** O cliente pode cancelar sozinho? (até X horas antes; pedidos e Pix pendente sempre) */
export function podeCancelar(r, config, agora = Date.now()) {
  if (r.status === STATUS.pedido || r.status === STATUS.aguardando) return true
  if (r.status !== STATUS.confirmada) return false
  return inicioMs(r) - agora >= (Number(config.cancelamentoHoras) || 0) * 3600000
}

export function cancelar(state, id, { por = 'cliente', motivo = '' } = {}, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return { ok: false, erro: 'Reserva não encontrada.' }
  if (por === 'cliente' && !podeCancelar(r, state.config, agora)) return { ok: false, erro: `Cancelamento pelo app só até ${state.config.cancelamentoHoras}h antes. Fale com a arena.` }
  const devolver = pago(r)
  const novo = { ...r, status: STATUS.cancelada, canceladaEm: agora, canceladaPor: por, motivo, devolucao: devolver > 0 ? { valor: devolver, feita: false } : null }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

export function marcarDevolucao(state, id, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r?.devolucao) return { ok: false, erro: 'Nada a devolver.' }
  const novo = { ...r, devolucao: { ...r.devolucao, feita: true, em: agora } }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

/** Cliente chegou: libera a quadra. */
export function fazerCheckin(state, id, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r || r.status !== STATUS.confirmada) return { ok: false, erro: 'Só reservas confirmadas podem ser liberadas.' }
  const novo = { ...r, checkinEm: agora }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

// ---------- eventos ----------

/** Escolhe as primeiras quadras livres juntas (preferindo as internas). */
export function sugerirQuadras(state, data, hora, duracao, qtd, agora = Date.now(), ignorarId = null) {
  const livres = state.config.quadras.filter((q) => quadraLivre(state, q.id, data, hora, duracao, agora, ignorarId))
  return livres.length >= qtd ? livres.slice(0, qtd).map((q) => q.id) : null
}

export function pedirEvento(state, pedido, agora = Date.now()) {
  const { config } = state
  const { data, hora, duracao, qtdQuadras, cliente, pessoas, tipoEvento, obs } = pedido
  const erro = validarCliente(cliente) || validarHorario(state, pedido, agora, config.evento.diasAFrente)
  if (erro) return { ok: false, erro }
  const horas = Number(duracao) / 60
  if (horas < config.evento.minHoras || horas > config.evento.maxHoras) return { ok: false, erro: `Eventos de ${config.evento.minHoras}h a ${config.evento.maxHoras}h.` }
  const quadraIds = sugerirQuadras(state, data, hora, duracao, Number(qtdQuadras) || 1, agora)
  if (!quadraIds) return { ok: false, erro: 'Não há quadras livres suficientes nesse horário. Tente outro horário ou menos quadras.' }
  const reserva = {
    id: newId(),
    codigo: gerarCodigo(state),
    tipo: 'evento',
    quadraIds,
    data,
    hora,
    duracao: Number(duracao),
    cliente: { nome: cliente.nome.trim(), tel: soDigitos(cliente.tel) },
    evento: { tipo: tipoEvento || 'confraternizacao', pessoas: Number(pessoas) || null },
    obs: obs || '',
    valor: precoReserva(config, quadraIds, data, hora, duracao),
    forma: 'sinal',
    valorAgora: 0,
    pagamentos: [],
    status: STATUS.pedido,
    expiraEm: null,
    criadoEm: agora,
    origem: 'app'
  }
  return { ok: true, reserva, estado: { ...state, reservas: [...state.reservas, reserva] } }
}

/** A arena aprova o evento (pode ajustar quadras e valor). O cliente paga o sinal para confirmar. */
export function aprovarEvento(state, id, { quadraIds, valor } = {}, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r || r.status !== STATUS.pedido) return { ok: false, erro: 'Pedido não encontrado.' }
  const qs = quadraIds?.length ? quadraIds : r.quadraIds
  if (!qs.every((q) => quadraLivre(state, q, r.data, r.hora, r.duracao, agora, r.id))) return { ok: false, erro: 'Alguma quadra já foi ocupada nesse horário. Escolha outras.' }
  const total = valor === '' || valor == null ? precoReserva(state.config, qs, r.data, r.hora, r.duracao) : centavos(valor)
  const ev = state.config.evento
  const novo = {
    ...r,
    quadraIds: qs,
    valor: total,
    valorAgora: valorSinal(total, ev.sinalPct),
    status: STATUS.aguardando,
    expiraEm: agora + (Number(ev.prazoSinalHoras) || 24) * 3600000,
    aprovadoEm: agora
  }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

export function recusarEvento(state, id, motivo = '', agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r || r.status !== STATUS.pedido) return { ok: false, erro: 'Pedido não encontrado.' }
  const novo = { ...r, status: STATUS.recusada, motivo, recusadoEm: agora }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

// ---------- bloqueios ----------

export function bloquear(state, { quadraIds, data, hora, duracao, motivo }, agora = Date.now()) {
  if (!quadraIds?.length) return { ok: false, erro: 'Escolha a quadra.' }
  const ocupada = quadraIds.find((q) => !quadraLivre(state, q, data, hora, duracao, agora))
  if (ocupada) return { ok: false, erro: 'Já existe reserva nesse horário. Cancele ou remarque antes de bloquear.' }
  const b = { id: newId(), quadraIds, data, hora, duracao: Number(duracao), motivo: motivo || 'Bloqueado' }
  return { ok: true, estado: { ...state, bloqueios: [...(state.bloqueios || []), b] } }
}

export function desbloquear(state, id) {
  return { ok: true, estado: { ...state, bloqueios: (state.bloqueios || []).filter((b) => b.id !== id) } }
}

// ---------- resumos ----------

export function rotuloStatus(r, agora = Date.now()) {
  switch (r.status) {
    case STATUS.pedido:
      return { texto: 'Aguardando a arena', tom: 'info' }
    case STATUS.aguardando:
      return segura(r, agora) ? { texto: r.tipo === 'evento' ? 'Aprovado: pague o sinal' : 'Aguardando pagamento', tom: 'warning' } : { texto: 'Prazo do Pix acabou', tom: 'danger' }
    case STATUS.recusada:
      return { texto: 'Recusado pela arena', tom: 'danger' }
    case STATUS.cancelada:
      return { texto: 'Cancelada', tom: 'neutral' }
    case STATUS.expirada:
      return { texto: 'Não paga no prazo', tom: 'neutral' }
    default: {
      const s = situacaoPagamento(r)
      if (s === 'pago') return { texto: 'Confirmada · paga', tom: 'success' }
      if (s === 'parcial') return { texto: 'Confirmada · sinal pago', tom: 'success' }
      return { texto: 'Confirmada · pagar no local', tom: 'success' }
    }
  }
}

export function nomesQuadras(config, ids) {
  return ids.map((id) => config.quadras.find((q) => q.id === id)?.nome || id).join(', ')
}

/** Resumo de um dia para o painel da arena. */
export function resumoDoDia(state, data, agora = Date.now()) {
  const doDia = state.reservas.filter((r) => r.data === data && r.status === STATUS.confirmada)
  const abre = horaParaMin(state.config.abertura)
  const capacidade = ((fechamentoMin(state.config) - abre) / 60) * state.config.quadras.length
  const horas = somar(doDia, (r) => (Number(r.duracao) / 60) * r.quadraIds.length)
  return {
    reservas: doDia.length,
    horas,
    ocupacao: capacidade ? Math.round((horas / capacidade) * 100) : 0,
    valor: somar(doDia, (r) => r.valor),
    recebido: somar(doDia, pago),
    aReceber: somar(doDia, saldo)
  }
}

export function trocar(state, r) {
  return { ...state, reservas: state.reservas.map((x) => (x.id === r.id ? r : x)) }
}

/** Junta a configuração salva com os padrões (para versões novas não quebrarem dados antigos). */
export function normalizarEstado(raw) {
  const c = raw?.config || {}
  return {
    versao: 1,
    exemplo: !!raw?.exemplo,
    config: {
      ...CONFIG_PADRAO,
      ...c,
      precos: {
        interna: { ...CONFIG_PADRAO.precos.interna, ...(c.precos?.interna || {}) },
        externa: { ...CONFIG_PADRAO.precos.externa, ...(c.precos?.externa || {}) }
      },
      pagamento: { ...CONFIG_PADRAO.pagamento, ...(c.pagamento || {}) },
      evento: { ...CONFIG_PADRAO.evento, ...(c.evento || {}) },
      pix: { ...CONFIG_PADRAO.pix, ...(c.pix || {}) },
      quadras: c.quadras?.length ? c.quadras : CONFIG_PADRAO.quadras,
      duracoes: c.duracoes?.length ? c.duracoes : CONFIG_PADRAO.duracoes,
      liberados: c.liberados || [],
      aulasFixas: c.aulasFixas || []
    },
    reservas: Array.isArray(raw?.reservas) ? raw.reservas : [],
    bloqueios: Array.isArray(raw?.bloqueios) ? raw.bloqueios : []
  }
}

export function estadoVazio() {
  return normalizarEstado({})
}

/** O que a arena precisa resolver: quem jogou e não pagou, devoluções, Pix esperando e pedidos de evento. */
export function pendencias(state, agora = Date.now()) {
  const rs = state.reservas
  const porInicio = (a, b) => inicioMs(a) - inicioMs(b)
  return {
    naoPagaram: rs.filter((r) => r.status === STATUS.confirmada && momento(r, agora) === 'encerrada' && saldo(r) > 0).sort(porInicio),
    devolucoes: rs.filter((r) => r.devolucao && !r.devolucao.feita).sort(porInicio),
    aguardandoPix: rs.filter((r) => r.status === STATUS.aguardando && segura(r, agora)).sort(porInicio),
    pedidos: rs.filter((r) => r.status === STATUS.pedido).sort(porInicio)
  }
}
