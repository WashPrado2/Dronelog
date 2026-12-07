// Regras do app de reservas: preço, horários livres, pagamento, voucher, cancelamento e eventos.
// Tudo aqui é função pura (recebe o estado e devolve o resultado), para valer igual no aparelho
// e, depois, no servidor.
import { addDias, centavos, diaDaSemana, diasNoMes, horaParaMin, isFimDeSemana, minParaHora, newId, soDigitos, somar, toISODate } from './utils.js'

export const TIPO_QUADRA = { interna: 'Interna', externa: 'Externa' }

export const STATUS = {
  aguardando: 'aguardando_pagamento', // horário guardado esperando o Pix
  confirmada: 'confirmada',
  pedido: 'pedido', // evento esperando a arena responder
  recusada: 'recusada',
  cancelada: 'cancelada',
  expirada: 'expirada' // o Pix não foi pago no prazo
}

/** Situações do horário fixo (as de Pix e cancelamento são as mesmas das reservas). */
export const FIXO = { aguardando: 'aguardando_pagamento', ativo: 'ativo', expirada: 'expirada', cancelada: 'cancelada' }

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
  // horário fixo: o mesmo horário toda semana, pago por mês, com desconto
  fixo: { ativo: true, descontoPct: 10, semanasMin: 4 },
  // dividir o valor entre os jogadores: cada um paga a sua parte pelo Pix
  dividir: { ativo: true, maxPessoas: 12 },
  // quem falta sem avisar várias vezes passa a pagar tudo na hora
  faltas: { limite: 2, dias: 90 },
  // chuva nas quadras externas: remarca sem custo ou fica com crédito
  chuva: { ativo: true },
  // desconto em horários vazios: { id, nome, dias: [0-6], de, ate, descontoPct, ativo }
  promocoes: [],
  // horário livre que começa daqui a pouco sai mais barato
  ultimaHora: { ativo: false, horas: 3, descontoPct: 15 },
  // pacotes de crédito: paga `preco` e ganha `credito` para usar em reservas
  pacotes: [
    { id: 'pc1', nome: 'Pacote 500', preco: 450, credito: 500 },
    { id: 'pc2', nome: 'Pacote 1.000', preco: 850, credito: 1000 }
  ],
  // aluguel de material e itens de evento. onde: 'todas' (qualquer reserva) ou 'evento'
  extras: [
    { id: 'bola', nome: 'Bola', preco: 10, onde: 'todas' },
    { id: 'churrasqueira', nome: 'Churrasqueira', preco: 150, onde: 'evento' },
    { id: 'mesas', nome: 'Mesas e cadeiras', preco: 80, onde: 'evento' },
    { id: 'som', nome: 'Caixa de som', preco: 50, onde: 'evento' }
  ],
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

/** Preço de tabela de uma quadra pelo tempo pedido, somando de meia em meia hora (17h–19h = 1h de dia + 1h de noite). */
export function precoCheio(config, quadraId, data, hora, duracao) {
  const q = config.quadras.find((x) => x.id === quadraId)
  if (!q) return 0
  const ini = horaParaMin(hora)
  let total = 0
  for (let m = ini; m < ini + Number(duracao); m += 30) total += precoHora(config, q.tipo, data, m) / 2
  return centavos(total)
}

/**
 * Promoção para quem começa neste horário (vale a de maior desconto).
 * Com `agora`, vale também a "última hora": horário livre que começa daqui a pouco.
 */
export function promocaoDoHorario(config, data, hora, agora = null) {
  const ini = horaParaMin(hora)
  const dia = diaDaSemana(data)
  let melhor = null
  for (const p of config.promocoes || []) {
    if (p.ativo === false || !(p.dias || []).includes(dia)) continue
    if (ini < horaParaMin(p.de) || ini >= (horaParaMin(p.ate) || 1440)) continue
    const pct = Number(p.descontoPct) || 0
    if (!melhor || pct > melhor.pct) melhor = { nome: p.nome, pct }
  }
  const u = config.ultimaHora
  if (agora != null && u?.ativo) {
    const falta = instante(data, ini) - agora
    const pct = Number(u.descontoPct) || 0
    if (falta > 0 && falta <= (Number(u.horas) || 0) * 3600000 && (!melhor || pct > melhor.pct)) melhor = { nome: 'Última hora', pct, ultimaHora: true }
  }
  return melhor && melhor.pct > 0 ? melhor : null
}

/** Preço cobrado de uma quadra: tabela com a promoção do horário, se houver. */
export function precoQuadra(config, quadraId, data, hora, duracao, agora = null) {
  const cheio = precoCheio(config, quadraId, data, hora, duracao)
  const p = promocaoDoHorario(config, data, hora, agora)
  return p ? centavos(cheio * (1 - p.pct / 100)) : cheio
}

/** Eventos: preço de tabela de todas as quadras (sem promoção; a arena pode dar valor de pacote). */
export function precoReserva(config, quadraIds, data, hora, duracao) {
  return somar(quadraIds, (id) => precoCheio(config, id, data, hora, duracao))
}

/** Extras escolhidos ([{ id, qtd }] ou [id]) com nome e preço da tabela da arena. */
export function montarExtras(config, escolhidos = []) {
  return (escolhidos || [])
    .map((e) => {
      const id = typeof e === 'string' ? e : e?.id
      const x = (config.extras || []).find((c) => c.id === id)
      return x ? { id: x.id, nome: x.nome, preco: Number(x.preco) || 0, qtd: Math.max(1, Number(e?.qtd) || 1) } : null
    })
    .filter(Boolean)
}
export const valorExtras = (extras) => centavos(somar(extras || [], (e) => Number(e.preco) * (Number(e.qtd) || 1)))

/** Valor de cada parte quando o grupo divide a reserva. */
export function valorCota(valor, pessoas) {
  return centavos(Number(valor) / Math.max(1, Math.round(Number(pessoas)) || 1))
}

export function valorSinal(valor, pct) {
  return centavos((Number(valor) * (Number(pct) || 0)) / 100)
}

// ---------- pagamentos ----------

export const pago = (r) => centavos(somar(r.pagamentos || [], (p) => p.valor))
const pagoNaForma = (r, forma) => centavos(somar((r.pagamentos || []).filter((p) => p.forma === forma), (p) => p.valor))
export const saldo = (r) => Math.max(0, centavos(Number(r.valor) - pago(r)))

/** 'pago' | 'parcial' | 'nada' */
export function situacaoPagamento(r) {
  const p = pago(r)
  if (p >= Number(r.valor) - 0.004) return 'pago'
  return p > 0 ? 'parcial' : 'nada'
}

/** Quantas partes da divisão já foram pagas (a 1ª é de quem reservou). */
export function cotasPagas(r) {
  if (!r.divisao) return 0
  if (saldo(r) === 0) return r.divisao.pessoas
  return Math.min(r.divisao.pessoas, Math.floor((pago(r) + 0.01) / r.divisao.cota))
}

// ---------- ocupação e horários livres ----------

/** A reserva ainda segura o horário? (confirmada, ou esperando o Pix dentro do prazo) */
export function segura(r, agora = Date.now()) {
  if (r.chuva) return false
  if (r.status === STATUS.confirmada) return true
  return r.status === STATUS.aguardando && Number(r.expiraEm) > agora
}

/** Tudo que ocupa as quadras num dia: reservas, horários fixos, aulas fixas e bloqueios. */
export function ocupacoes(state, data, agora = Date.now(), ignorarId = null) {
  const out = []
  for (const r of state.reservas) {
    if (r.data !== data || r.id === ignorarId || !segura(r, agora)) continue
    const ini = horaParaMin(r.hora)
    for (const q of r.quadraIds) out.push({ quadraId: q, ini, fim: ini + Number(r.duracao), tipo: 'reserva', ref: r })
  }
  for (const f of state.fixos || []) {
    if (f.id === ignorarId || !fixoSegura(f, agora) || !ocorreEm(f, data)) continue
    const ini = horaParaMin(f.hora)
    out.push({ quadraId: f.quadraId, ini, fim: ini + Number(f.duracao), tipo: 'fixo', ref: f })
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
    const promo = promocaoDoHorario(config, data, hora, agora)
    const livres = quadras
      .filter((q) => !ocup.some((o) => o.quadraId === q.id && cruza(o, alvo)))
      .map((q) => ({ ...q, valor: precoQuadra(config, q.id, data, hora, duracao, agora), cheio: precoCheio(config, q.id, data, hora, duracao) }))
    out.push({ hora, ini, livres, promo, disponivel: livres.length >= minQuadras, aPartirDe: livres.length ? Math.min(...livres.map((q) => q.valor)) : 0 })
  }
  return out
}

/**
 * Horários para jogar toda semana: a quadra precisa estar livre nas próximas `semanasMin` semanas.
 * O preço mostrado é o de cada jogo, já com o desconto do horário fixo.
 */
export function horariosFixos(state, data, duracao, { tipo = null, agora = Date.now() } = {}) {
  const { config } = state
  const n = Math.max(1, Number(config.fixo?.semanasMin) || 4)
  const desc = Number(config.fixo?.descontoPct) || 0
  const semanas = Array.from({ length: n }, (_, i) => horariosDoDia(state, addDias(data, 7 * i), duracao, { tipo, agora }))
  return semanas[0].map((h) => {
    const livres = h.livres
      .filter((q) => semanas.every((lista) => lista.find((x) => x.hora === h.hora)?.livres.some((y) => y.id === q.id)))
      .map((q) => ({ ...q, cheio: q.cheio, valor: centavos(q.cheio * (1 - desc / 100)) }))
    return { ...h, promo: null, livres, disponivel: livres.length > 0, aPartirDe: livres.length ? Math.min(...livres.map((q) => q.valor)) : 0 }
  })
}

// ---------- clientes ----------

export const mesmoCliente = (r, tel) => soDigitos(r.cliente?.tel) === soDigitos(tel) && soDigitos(tel).length >= 10

export function clienteLiberado(config, tel) {
  const d = soDigitos(tel)
  return d.length >= 10 && (config.liberados || []).some((x) => soDigitos(x) === d)
}

/** Reservas já jogadas que ainda têm valor a pagar. */
export function emAberto(state, tel, agora = Date.now()) {
  return state.reservas.filter((r) => r.status === STATUS.confirmada && !r.chuva && mesmoCliente(r, tel) && momento(r, agora) === 'encerrada' && saldo(r) > 0)
}

/** Tudo que o cliente deve de jogos que já aconteceram (reservas e horários fixos). */
export function dividaCliente(state, tel, agora = Date.now()) {
  const reservas = emAberto(state, tel, agora)
  const fixos = (state.fixos || []).filter((f) => mesmoCliente(f, tel) && dividaFixo(state.config, f, agora) > 0)
  return { reservas, fixos, total: centavos(somar(reservas, saldo) + somar(fixos, (f) => dividaFixo(state.config, f, agora))) }
}

/** Faltas sem aviso nos últimos dias (config.faltas.dias). */
export function faltasDoCliente(state, tel, agora = Date.now()) {
  const dias = Number(state.config.faltas?.dias) || 90
  return state.reservas.filter((r) => r.faltou && mesmoCliente(r, tel) && agora - inicioMs(r) <= dias * 86400000).length
}

/** Quem passou do limite de faltas só reserva pagando tudo na hora. */
export function exigePagamentoTotal(state, tel, agora = Date.now()) {
  const limite = Number(state.config.faltas?.limite) || 0
  return limite > 0 && faltasDoCliente(state, tel, agora) >= limite
}

/**
 * Formas de pagar oferecidas ao cliente ao reservar.
 * 'dividir' vem sem valor: depende de quantas pessoas (valorCota).
 */
export function formasDePagar(config, valor, tel, { exigeTotal = false } = {}) {
  const p = config.pagamento
  const out = [{ id: 'total', valorAgora: centavos(valor) }]
  if (exigeTotal) return out
  if (p.modo === 'sinal' && Number(p.sinalPct) > 0 && Number(p.sinalPct) < 100) out.push({ id: 'sinal', valorAgora: valorSinal(valor, p.sinalPct) })
  if (config.dividir?.ativo) out.push({ id: 'dividir', valorAgora: null })
  if (p.pagarDepois && clienteLiberado(config, tel)) out.push({ id: 'depois', valorAgora: 0 })
  return out
}

// ---------- crédito do cliente (pacotes, chuva, diferenças) ----------

/** Saldo de crédito do cliente, pelo WhatsApp. */
export function creditoDe(state, tel) {
  const d = soDigitos(tel)
  if (d.length < 10) return 0
  return Math.max(0, centavos(somar((state.creditos || []).filter((c) => c.tel === d), (c) => c.valor)))
}

export function extratoCredito(state, tel) {
  const d = soDigitos(tel)
  return (state.creditos || []).filter((c) => c.tel === d).sort((a, b) => b.em - a.em)
}

function lancarCredito(state, { tel, valor, motivo, ref = null }, agora) {
  const v = centavos(valor)
  const t = soDigitos(tel)
  if (!v || t.length < 10) return state
  return { ...state, creditos: [...(state.creditos || []), { id: newId(), tel: t, valor: v, motivo, ref, em: agora }] }
}

/** A arena dá ou tira crédito de um cliente. */
export function ajustarCredito(state, { tel, valor, motivo }, agora = Date.now()) {
  if (soDigitos(tel).length < 10) return { ok: false, erro: 'Cliente sem WhatsApp cadastrado.' }
  const v = centavos(valor)
  if (!v) return { ok: false, erro: 'Informe o valor.' }
  if (v < 0 && creditoDe(state, tel) + v < -0.004) return { ok: false, erro: 'O cliente não tem esse crédito.' }
  return { ok: true, estado: lancarCredito(state, { tel, valor: v, motivo: motivo || (v > 0 ? 'Crédito dado pela arena' : 'Crédito usado no balcão') }, agora) }
}

// ---------- voucher ----------

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function gerarCodigo(state, aleatorio = Math.random) {
  for (;;) {
    let c = ''
    for (let i = 0; i < 6; i++) c += LETRAS[Math.floor(aleatorio() * LETRAS.length)]
    if (![...state.reservas, ...(state.fixos || []), ...(state.compras || [])].some((r) => r.codigo === c)) return c
  }
}

export const fmtCodigo = (c) => (c ? `${c.slice(0, 3)}-${c.slice(3)}` : '')
export const limparCodigo = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

export function acharPorCodigo(state, codigo) {
  const c = limparCodigo(codigo)
  return c ? state.reservas.find((r) => r.codigo === c) || null : null
}

export function acharFixoPorCodigo(state, codigo) {
  const c = limparCodigo(codigo)
  return c ? (state.fixos || []).find((f) => f.codigo === c) || null : null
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
  const { quadraId, data, hora, duracao, cliente, forma = 'total', pessoas, extras: extrasPedidos, usarCredito = false, jogadores, obs } = pedido
  const erro = validarCliente(cliente) || validarHorario(state, pedido, agora)
  if (erro) return { ok: false, erro }
  if (!config.duracoes.includes(Number(duracao))) return { ok: false, erro: 'Duração não disponível.' }
  if (!config.quadras.some((q) => q.id === quadraId)) return { ok: false, erro: 'Quadra não encontrada.' }
  if (config.pagamento.bloquearDevedor && dividaCliente(state, cliente.tel, agora).total > 0) return { ok: false, erro: 'Há um valor em aberto de um jogo anterior. Pague para reservar de novo.', devendo: true }
  if (!quadraLivre(state, quadraId, data, hora, duracao, agora)) return { ok: false, erro: 'Esse horário acabou de ser reservado. Escolha outro.' }
  const promo = promocaoDoHorario(config, data, hora, agora)
  const valorQuadra = precoQuadra(config, quadraId, data, hora, duracao, agora)
  const extras = montarExtras(config, extrasPedidos)
  const valor = centavos(valorQuadra + valorExtras(extras))
  const exigeTotal = exigePagamentoTotal(state, cliente.tel, agora)
  const opcao = formasDePagar(config, valor, cliente.tel, { exigeTotal }).find((f) => f.id === forma)
  if (!opcao) return { ok: false, erro: exigeTotal ? 'Por causa de faltas sem aviso, esta reserva precisa ser paga inteira.' : 'Forma de pagamento não disponível.' }
  let exigido = opcao.valorAgora
  let divisao = null
  if (forma === 'dividir') {
    const n = Math.round(Number(pessoas))
    const max = Number(config.dividir?.maxPessoas) || 12
    if (!(n >= 2 && n <= max)) return { ok: false, erro: `Divida entre 2 e ${max} pessoas.` }
    divisao = { pessoas: n, cota: valorCota(valor, n) }
    exigido = divisao.cota
  }
  const tel = soDigitos(cliente.tel)
  const credito = usarCredito ? centavos(Math.min(creditoDe(state, tel), valor)) : 0
  const aguardando = credito < exigido - 0.004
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
    valorQuadra,
    extras,
    promo: promo ? `${promo.nome} (−${promo.pct}%)` : null,
    divisao,
    forma,
    valorAgora: exigido,
    pagamentos: credito > 0 ? [{ id: newId(), valor: credito, forma: 'credito', em: agora }] : [],
    status: aguardando ? STATUS.aguardando : STATUS.confirmada,
    expiraEm: aguardando ? agora + (Number(config.pagamento.prazoPixMin) || 15) * 60000 : null,
    criadoEm: agora,
    ...(aguardando ? {} : { confirmadaEm: agora }),
    origem: 'app'
  }
  // quem estava na lista de espera desse horário e conseguiu reservar sai da lista
  let estado = { ...state, reservas: [...state.reservas, reserva], espera: (state.espera || []).filter((e) => !(e.cliente.tel === tel && e.data === data && e.hora === hora)) }
  if (credito > 0) estado = lancarCredito(estado, { tel, valor: -credito, motivo: 'Usado na reserva', ref: reserva.id }, agora)
  return { ok: true, reserva, estado }
}

/** A arena lança uma reserva feita por telefone ou no balcão. */
export function reservarNoBalcao(state, { quadraId, data, hora, duracao, cliente, valor, pagoAgora = 0, forma = 'pix', obs }, agora = Date.now()) {
  if (!String(cliente?.nome || '').trim()) return { ok: false, erro: 'Informe o nome do cliente.' }
  if (!quadraLivre(state, quadraId, data, hora, duracao, agora)) return { ok: false, erro: 'A quadra está ocupada nesse horário.' }
  const total = valor === '' || valor == null ? precoQuadra(state.config, quadraId, data, hora, duracao, agora) : centavos(valor)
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

/** Marca como expirados reservas, horários fixos e pacotes cujo Pix não foi pago no prazo. Crédito usado volta. */
export function expirar(state, agora = Date.now()) {
  let mudou = false
  const voltam = []
  const vence = (x) => x.status === STATUS.aguardando && Number(x.expiraEm) <= agora && pago(x) - pagoNaForma(x, 'credito') <= 0
  const devolveCredito = (x) => {
    const c = pagoNaForma(x, 'credito')
    if (c > 0) voltam.push({ tel: x.cliente.tel, valor: c, ref: x.id })
    return { ...x, status: STATUS.expirada, pagamentos: (x.pagamentos || []).filter((p) => p.forma !== 'credito') }
  }
  const reservas = state.reservas.map((r) => (vence(r) ? ((mudou = true), devolveCredito(r)) : r))
  const fixos = (state.fixos || []).map((f) => (vence(f) ? ((mudou = true), devolveCredito(f)) : f))
  const compras = (state.compras || []).map((c) => (vence(c) ? ((mudou = true), { ...c, status: STATUS.expirada }) : c))
  if (!mudou) return state
  let estado = { ...state, reservas, fixos, compras }
  for (const v of voltam) estado = lancarCredito(estado, { tel: v.tel, valor: v.valor, motivo: 'Devolvido: Pix não pago', ref: v.ref }, agora)
  return estado
}

/** O cliente pode cancelar sozinho? (até X horas antes; pedidos e Pix pendente sempre) */
export function podeCancelar(r, config, agora = Date.now()) {
  if (r.status === STATUS.pedido || r.status === STATUS.aguardando) return true
  if (r.status !== STATUS.confirmada) return false
  return inicioMs(r) - agora >= (Number(config.cancelamentoHoras) || 0) * 3600000
}

/**
 * Cancela a reserva. O que foi pago com crédito volta como crédito; o resto a arena devolve pelo Pix,
 * ou vira crédito também se o cliente preferir (`comoCredito`).
 */
export function cancelar(state, id, { por = 'cliente', motivo = '', comoCredito = false } = {}, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return { ok: false, erro: 'Reserva não encontrada.' }
  if (por === 'cliente' && !podeCancelar(r, state.config, agora)) return { ok: false, erro: `Cancelamento pelo app só até ${state.config.cancelamentoHoras}h antes. Fale com a arena.` }
  const total = pago(r)
  const temTel = soDigitos(r.cliente?.tel).length >= 10
  const viraCredito = temTel ? (comoCredito ? total : Math.min(total, pagoNaForma(r, 'credito'))) : 0
  const devolver = centavos(total - viraCredito)
  const novo = { ...r, status: STATUS.cancelada, canceladaEm: agora, canceladaPor: por, motivo, devolucao: devolver > 0 ? { valor: devolver, feita: false } : null, ...(viraCredito > 0 ? { creditoGerado: viraCredito } : {}) }
  let estado = trocar(state, novo)
  if (viraCredito > 0) estado = lancarCredito(estado, { tel: r.cliente.tel, valor: viraCredito, motivo: 'Reserva cancelada', ref: r.id }, agora)
  return { ok: true, reserva: novo, estado }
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
  if (!r || r.status !== STATUS.confirmada || r.chuva) return { ok: false, erro: 'Só reservas confirmadas podem ser liberadas.' }
  const novo = { ...r, checkinEm: agora, faltou: false }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

/**
 * O cliente não apareceu: a arena fica com o que já foi pago e perdoa o resto; conta como falta.
 * Com `desfazer`, volta ao normal (marcou por engano).
 */
export function marcarFalta(state, id, agora = Date.now(), desfazer = false) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r || r.status !== STATUS.confirmada) return { ok: false, erro: 'Reserva não encontrada.' }
  if (desfazer) {
    if (!r.faltou) return { ok: false, erro: 'Esta reserva não está marcada como falta.' }
    const novo = { ...r, faltou: false, faltouEm: null, valor: r.valorOriginal ?? r.valor }
    return { ok: true, reserva: novo, estado: trocar(state, novo) }
  }
  if (inicioMs(r) > agora) return { ok: false, erro: 'Só dá para marcar falta depois que o horário começar.' }
  if (r.checkinEm) return { ok: false, erro: 'O cliente chegou: a quadra foi liberada.' }
  const novo = { ...r, faltou: true, faltouEm: agora, valorOriginal: r.valor, valor: pago(r) }
  return { ok: true, reserva: novo, estado: trocar(state, novo) }
}

/**
 * Remarca para outro dia/horário/quadra com a mesma duração. O cliente pode até o prazo de cancelamento
 * (com chuva, a qualquer hora). Se ficar mais barato, a diferença vira crédito; se mais caro, fica a pagar.
 */
export function remarcar(state, id, { quadraId, data, hora }, agora = Date.now(), { por = 'cliente' } = {}) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r || r.status !== STATUS.confirmada || r.tipo === 'evento' || r.faltou) return { ok: false, erro: 'Esta reserva não pode ser remarcada pelo app.' }
  if (por === 'cliente' && !r.chuva && !podeCancelar(r, state.config, agora)) return { ok: false, erro: `Remarcação pelo app só até ${state.config.cancelamentoHoras}h antes. Fale com a arena.` }
  if (r.checkinEm && !r.chuva) return { ok: false, erro: 'Esse jogo já começou.' }
  const erro = validarHorario(state, { data, hora, duracao: r.duracao }, agora)
  if (erro) return { ok: false, erro }
  if (!quadraLivre(state, quadraId, data, hora, r.duracao, agora, r.id)) return { ok: false, erro: 'Esse horário não está mais livre. Escolha outro.' }
  const promo = promocaoDoHorario(state.config, data, hora, agora)
  const valorQuadra = precoQuadra(state.config, quadraId, data, hora, r.duracao, agora)
  const valor = centavos(valorQuadra + valorExtras(r.extras))
  const sobra = centavos(pago(r) - valor)
  const temTel = soDigitos(r.cliente?.tel).length >= 10
  let novo = {
    ...r,
    quadraIds: [quadraId],
    data,
    hora,
    valor,
    valorQuadra,
    promo: promo ? `${promo.nome} (−${promo.pct}%)` : null,
    divisao: r.divisao ? { ...r.divisao, cota: valorCota(valor, r.divisao.pessoas) } : null,
    chuva: null,
    checkinEm: null,
    remarcadaDe: { data: r.data, hora: r.hora, quadraIds: r.quadraIds, em: agora, chuva: !!r.chuva }
  }
  if (sobra > 0 && temTel) novo = { ...novo, pagamentos: [...(novo.pagamentos || []), { id: newId(), valor: -sobra, forma: 'para-credito', em: agora }] }
  let estado = trocar(state, novo)
  if (sobra > 0 && temTel) estado = lancarCredito(estado, { tel: r.cliente.tel, valor: sobra, motivo: 'Diferença da remarcação', ref: r.id }, agora)
  return { ok: true, reserva: novo, estado, credito: sobra > 0 && temTel ? sobra : 0, aPagar: saldo(novo) }
}

// ---------- chuva ----------

/**
 * Choveu nas quadras externas: as reservas desse período ficam livres para remarcar sem custo
 * (ou virar crédito) e os horários fixos ganham folga, que vira desconto no mês.
 */
export function declararChuva(state, { data, de, ate, quadraIds }, agora = Date.now()) {
  if (!quadraIds?.length) return { ok: false, erro: 'Escolha as quadras.' }
  const alvo = { ini: horaParaMin(de), fim: horaParaMin(ate) || 1440 }
  if (alvo.fim <= alvo.ini) return { ok: false, erro: 'O fim precisa ser depois do início.' }
  let afetadas = 0
  const reservas = state.reservas.map((r) => {
    if (r.data !== data || r.chuva || r.faltou || r.status !== STATUS.confirmada || !r.quadraIds.some((q) => quadraIds.includes(q))) return r
    const ini = horaParaMin(r.hora)
    if (!cruza({ ini, fim: ini + Number(r.duracao) }, alvo)) return r
    afetadas++
    return { ...r, chuva: { em: agora } }
  })
  const fixos = (state.fixos || []).map((f) => {
    if (!quadraIds.includes(f.quadraId) || !fixoSegura(f, agora) || !ocorreEm(f, data)) return f
    const ini = horaParaMin(f.hora)
    if (!cruza({ ini, fim: ini + Number(f.duracao) }, alvo)) return f
    afetadas++
    return { ...f, excecoes: [...(f.excecoes || []), { data, motivo: 'chuva', em: agora }] }
  })
  const chuvas = [...(state.chuvas || []), { id: newId(), data, de, ate, quadraIds, em: agora, afetadas }]
  return { ok: true, afetadas, estado: { ...state, reservas, fixos, chuvas } }
}

/** Com chuva, o cliente prefere ficar com o valor pago como crédito. */
export function chuvaParaCredito(state, id, agora = Date.now()) {
  const r = state.reservas.find((x) => x.id === id)
  if (!r?.chuva || r.status !== STATUS.confirmada) return { ok: false, erro: 'Reserva não encontrada.' }
  const total = pago(r)
  const temTel = soDigitos(r.cliente?.tel).length >= 10
  const novo = { ...r, status: STATUS.cancelada, canceladaEm: agora, canceladaPor: 'chuva', motivo: 'Chuva', devolucao: total > 0 && !temTel ? { valor: total, feita: false } : null, ...(temTel && total > 0 ? { creditoGerado: total } : {}) }
  let estado = trocar(state, novo)
  if (temTel && total > 0) estado = lancarCredito(estado, { tel: r.cliente.tel, valor: total, motivo: 'Chuva', ref: r.id }, agora)
  return { ok: true, reserva: novo, estado, credito: temTel ? total : 0 }
}

// ---------- eventos ----------

/** Escolhe as primeiras quadras livres juntas (preferindo as internas). */
export function sugerirQuadras(state, data, hora, duracao, qtd, agora = Date.now(), ignorarId = null) {
  const livres = state.config.quadras.filter((q) => quadraLivre(state, q.id, data, hora, duracao, agora, ignorarId))
  return livres.length >= qtd ? livres.slice(0, qtd).map((q) => q.id) : null
}

export function pedirEvento(state, pedido, agora = Date.now()) {
  const { config } = state
  const { data, hora, duracao, qtdQuadras, cliente, pessoas, tipoEvento, obs, extras: extrasPedidos } = pedido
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
    extras: montarExtras(config, extrasPedidos),
    valor: centavos(precoReserva(config, quadraIds, data, hora, duracao) + valorExtras(montarExtras(config, extrasPedidos))),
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
  const total = valor === '' || valor == null ? centavos(precoReserva(state.config, qs, r.data, r.hora, r.duracao) + valorExtras(r.extras)) : centavos(valor)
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
      return r.canceladaPor === 'chuva' ? { texto: 'Choveu · virou crédito', tom: 'neutral' } : { texto: 'Cancelada', tom: 'neutral' }
    case STATUS.expirada:
      return { texto: 'Não paga no prazo', tom: 'neutral' }
    default: {
      if (r.chuva) return { texto: 'Choveu · remarque sem custo', tom: 'warning' }
      if (r.faltou) return { texto: 'Não compareceu', tom: 'neutral' }
      const s = situacaoPagamento(r)
      if (s === 'pago') return { texto: 'Confirmada · paga', tom: 'success' }
      if (r.divisao) return { texto: `Confirmada · ${cotasPagas(r)} de ${r.divisao.pessoas} pagaram`, tom: 'success' }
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
  const doDia = state.reservas.filter((r) => r.data === data && r.status === STATUS.confirmada && !r.chuva)
  const fixosDia = (state.fixos || []).filter((f) => fixoSegura(f, agora) && ocorreEm(f, data))
  const abre = horaParaMin(state.config.abertura)
  const capacidade = ((fechamentoMin(state.config) - abre) / 60) * state.config.quadras.length
  const horas = somar(doDia, (r) => (Number(r.duracao) / 60) * r.quadraIds.length) + somar(fixosDia, (f) => Number(f.duracao) / 60)
  return {
    reservas: doDia.length,
    fixos: fixosDia.length,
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
      fixo: { ...CONFIG_PADRAO.fixo, ...(c.fixo || {}) },
      dividir: { ...CONFIG_PADRAO.dividir, ...(c.dividir || {}) },
      faltas: { ...CONFIG_PADRAO.faltas, ...(c.faltas || {}) },
      chuva: { ...CONFIG_PADRAO.chuva, ...(c.chuva || {}) },
      ultimaHora: { ...CONFIG_PADRAO.ultimaHora, ...(c.ultimaHora || {}) },
      promocoes: Array.isArray(c.promocoes) ? c.promocoes : CONFIG_PADRAO.promocoes,
      pacotes: Array.isArray(c.pacotes) ? c.pacotes : CONFIG_PADRAO.pacotes,
      extras: Array.isArray(c.extras) ? c.extras : CONFIG_PADRAO.extras,
      pix: { ...CONFIG_PADRAO.pix, ...(c.pix || {}) },
      quadras: c.quadras?.length ? c.quadras : CONFIG_PADRAO.quadras,
      duracoes: c.duracoes?.length ? c.duracoes : CONFIG_PADRAO.duracoes,
      liberados: c.liberados || [],
      aulasFixas: c.aulasFixas || []
    },
    reservas: Array.isArray(raw?.reservas) ? raw.reservas : [],
    bloqueios: Array.isArray(raw?.bloqueios) ? raw.bloqueios : [],
    fixos: Array.isArray(raw?.fixos) ? raw.fixos : [],
    creditos: Array.isArray(raw?.creditos) ? raw.creditos : [],
    compras: Array.isArray(raw?.compras) ? raw.compras : [],
    espera: Array.isArray(raw?.espera) ? raw.espera : [],
    chuvas: Array.isArray(raw?.chuvas) ? raw.chuvas : []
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
    naoPagaram: rs.filter((r) => r.status === STATUS.confirmada && !r.chuva && momento(r, agora) === 'encerrada' && saldo(r) > 0).sort(porInicio),
    fixosDevendo: (state.fixos || []).filter((f) => dividaFixo(state.config, f, agora) > 0),
    devolucoes: rs.filter((r) => r.devolucao && !r.devolucao.feita).sort(porInicio),
    aguardandoPix: rs.filter((r) => r.status === STATUS.aguardando && segura(r, agora)).sort(porInicio),
    fixosAguardando: (state.fixos || []).filter((f) => f.status === STATUS.aguardando && fixoSegura(f, agora)),
    comprasAguardando: (state.compras || []).filter((c) => c.status === STATUS.aguardando && Number(c.expiraEm) > agora),
    pedidos: rs.filter((r) => r.status === STATUS.pedido).sort(porInicio),
    espera: listaDeEspera(state, agora).filter((e) => e.vagaQuadraId),
    chuva: rs.filter((r) => r.status === STATUS.confirmada && r.chuva).sort(porInicio)
  }
}

// ---------- horário fixo (mensal) ----------

/** O horário fixo tem jogo nesta data? (sem as folgas) */
export function ocorreEm(f, data) {
  return diaDaSemana(data) === Number(f.diaSemana) && data >= f.inicio && (!f.fim || data <= f.fim) && !(f.excecoes || []).some((e) => e.data === data)
}

/** Datas dos jogos do horário fixo entre duas datas (inclusive), sem as folgas. */
export function datasDoFixo(f, de, ate) {
  const out = []
  let d = de > f.inicio ? de : f.inicio
  d = addDias(d, (Number(f.diaSemana) - diaDaSemana(d) + 7) % 7)
  const fim = f.fim && f.fim < ate ? f.fim : ate
  for (; d <= fim; d = addDias(d, 7)) if (!(f.excecoes || []).some((e) => e.data === d)) out.push(d)
  return out
}

/** Segura o horário? (ativo, ou esperando o Pix do primeiro mês dentro do prazo) */
export function fixoSegura(f, agora = Date.now()) {
  if (f.status === FIXO.ativo) return true
  return f.status === FIXO.aguardando && Number(f.expiraEm) > agora
}

/** Valor de um jogo do horário fixo (tabela com o desconto do fixo). */
export function precoFixoDia(config, f, data) {
  return centavos(precoCheio(config, f.quadraId, data, f.hora, f.duracao) * (1 - (Number(f.descontoPct) || 0) / 100))
}

const ultimoDia = (comp) => `${comp}-${String(diasNoMes(comp)).padStart(2, '0')}`
const terminouJogo = (f, d, agora) => instante(d, horaParaMin(f.hora)) + Number(f.duracao) * 60000 <= agora

/** Soma dos jogos do início até a data (inclusive). */
export function devidoFixo(config, f, ate) {
  return centavos(somar(datasDoFixo(f, f.inicio, ate), (d) => precoFixoDia(config, f, d)))
}

/** Jogos do horário fixo que já aconteceram e não foram pagos. */
export function dividaFixo(config, f, agora = Date.now()) {
  if (f.status !== FIXO.ativo) return 0
  const jogados = datasDoFixo(f, f.inicio, toISODate(new Date(agora))).filter((d) => terminouJogo(f, d, agora))
  return Math.max(0, centavos(somar(jogados, (d) => precoFixoDia(config, f, d)) - pago(f)))
}

/**
 * Conta do mês (AAAA-MM): jogos, valor do mês e quanto falta pagar até o fim do mês.
 * Folga e chuva tiram o jogo da conta; o que já estava pago vira crédito para os próximos jogos.
 */
export function contaFixo(config, f, comp, agora = Date.now()) {
  const fim = ultimoDia(comp)
  const jogos = datasDoFixo(f, `${comp}-01`, fim)
  const devidoAteFim = devidoFixo(config, f, fim)
  const pg = pago(f)
  return {
    comp,
    jogos,
    valorMes: centavos(somar(jogos, (d) => precoFixoDia(config, f, d))),
    aPagar: Math.max(0, centavos(devidoAteFim - pg)),
    credito: Math.max(0, centavos(pg - devidoAteFim)),
    divida: dividaFixo(config, f, agora)
  }
}

/** Próximo jogo (data) a partir de agora, ou null. */
export function proximoJogoFixo(f, agora = Date.now()) {
  const h = toISODate(new Date(agora))
  return datasDoFixo(f, h, addDias(h, 370)).find((d) => !terminouJogo(f, d, agora)) || null
}

const trocarFixo = (state, f) => ({ ...state, fixos: (state.fixos || []).map((x) => (x.id === f.id ? f : x)) })
const dataCurta = (iso) => iso.split('-').reverse().slice(0, 2).join('/')

/**
 * Cliente (ou a arena, no balcão) pede o mesmo horário toda semana. A quadra precisa estar livre nas
 * próximas `semanasMin` semanas. Pelo app, paga o primeiro mês pelo Pix para garantir.
 */
export function criarFixo(state, { quadraId, data, hora, duracao, cliente, usarCredito = false }, agora = Date.now(), { origem = 'app', pagoAgora = 0, forma = 'pix' } = {}) {
  const { config } = state
  const app = origem === 'app'
  if (app && !config.fixo?.ativo) return { ok: false, erro: 'A arena não está oferecendo horário fixo.' }
  const erro = (app ? validarCliente(cliente) : String(cliente?.nome || '').trim() ? null : 'Informe o nome do cliente.') || validarHorario(state, { data, hora, duracao }, agora)
  if (erro) return { ok: false, erro }
  if (!config.quadras.some((q) => q.id === quadraId)) return { ok: false, erro: 'Quadra não encontrada.' }
  if (app && config.pagamento.bloquearDevedor && dividaCliente(state, cliente.tel, agora).total > 0) return { ok: false, erro: 'Há um valor em aberto de um jogo anterior. Pague para reservar de novo.', devendo: true }
  const n = Math.max(1, Number(config.fixo?.semanasMin) || 4)
  for (let i = 0; i < n; i++) {
    const d = addDias(data, 7 * i)
    if (!quadraLivre(state, quadraId, d, hora, duracao, agora)) return { ok: false, erro: `A quadra já está ocupada no dia ${dataCurta(d)}. Escolha outro horário.` }
  }
  const tel = soDigitos(cliente.tel)
  const f = {
    id: newId(),
    codigo: gerarCodigo(state),
    quadraId,
    diaSemana: diaDaSemana(data),
    hora,
    duracao: Number(duracao),
    inicio: data,
    fim: null,
    descontoPct: Number(config.fixo?.descontoPct) || 0,
    excecoes: [],
    checkins: {},
    cliente: { nome: cliente.nome.trim(), tel },
    pagamentos: [],
    status: FIXO.ativo,
    expiraEm: null,
    valorAgora: 0,
    criadoEm: agora,
    origem
  }
  let estado = state
  if (app) {
    const primeiroMes = contaFixo(config, f, data.slice(0, 7), agora).valorMes
    const credito = usarCredito ? centavos(Math.min(creditoDe(state, tel), primeiroMes)) : 0
    f.valorAgora = primeiroMes
    if (credito > 0) {
      f.pagamentos.push({ id: newId(), valor: credito, forma: 'credito', em: agora })
      estado = lancarCredito(estado, { tel, valor: -credito, motivo: 'Usado no horário fixo', ref: f.id }, agora)
    }
    if (credito < primeiroMes - 0.004) {
      f.status = FIXO.aguardando
      f.expiraEm = agora + (Number(config.pagamento.prazoPixMin) || 15) * 60000
    }
  } else if (Number(pagoAgora) > 0) f.pagamentos.push({ id: newId(), valor: centavos(pagoAgora), forma, em: agora })
  return { ok: true, fixo: f, estado: { ...estado, fixos: [...(estado.fixos || []), f] } }
}

/** Pagamento do horário fixo (primeiro mês, mensalidade ou atrasado). */
export function pagarFixo(state, id, { valor, forma = 'pix' }, agora = Date.now()) {
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f || ![FIXO.aguardando, FIXO.ativo, STATUS.expirada].includes(f.status)) return { ok: false, erro: 'Horário fixo não encontrado.' }
  const v = centavos(Number(valor) || 0)
  if (!(v > 0)) return { ok: false, erro: 'Informe o valor.' }
  if (f.status !== FIXO.ativo && !fixoSegura(f, agora)) {
    const n = Math.max(1, Number(state.config.fixo?.semanasMin) || 4)
    const de = proximoJogoFixo(f, agora) || f.inicio
    for (let i = 0; i < n; i++) {
      if (!quadraLivre(state, f.quadraId, addDias(de, 7 * i), f.hora, f.duracao, agora, f.id)) return { ok: false, erro: 'O prazo acabou e o horário foi para outra pessoa. A arena devolve o valor.' }
    }
  }
  let novo = { ...f, pagamentos: [...(f.pagamentos || []), { id: newId(), valor: v, forma, em: agora }] }
  if (novo.status !== FIXO.ativo && pago(novo) >= Number(novo.valorAgora) - 0.004) novo = { ...novo, status: FIXO.ativo, expiraEm: null, confirmadoEm: agora }
  return { ok: true, fixo: novo, estado: trocarFixo(state, novo) }
}

/** Folga numa semana (o grupo não vai jogar). O horário fica livre e sai da conta do mês. */
export function folgaFixo(state, id, data, { motivo = 'folga', por = 'cliente' } = {}, agora = Date.now()) {
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f || !fixoSegura(f, agora)) return { ok: false, erro: 'Horário fixo não encontrado.' }
  if (!ocorreEm(f, data)) return { ok: false, erro: 'Não há jogo nessa data.' }
  if (terminouJogo(f, data, agora)) return { ok: false, erro: 'Esse jogo já aconteceu.' }
  const h = Number(state.config.cancelamentoHoras) || 0
  if (por === 'cliente' && instante(data, horaParaMin(f.hora)) - agora < h * 3600000) return { ok: false, erro: `Avise a folga com pelo menos ${h}h de antecedência.` }
  const novo = { ...f, excecoes: [...(f.excecoes || []), { data, motivo, em: agora }] }
  return { ok: true, fixo: novo, estado: trocarFixo(state, novo) }
}

/**
 * Encerra o horário fixo: no fim do mês (padrão) ou já (`quando: 'agora'`).
 * Se pagou jogos que não vai mais jogar, a diferença vira crédito.
 */
export function encerrarFixo(state, id, { quando = 'mes' } = {}, agora = Date.now()) {
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f) return { ok: false, erro: 'Horário fixo não encontrado.' }
  const h = toISODate(new Date(agora))
  if (f.status !== FIXO.ativo) {
    const novo = { ...f, status: STATUS.cancelada, canceladoEm: agora }
    return { ok: true, fixo: novo, estado: trocarFixo(state, novo) }
  }
  let fim = quando === 'agora' ? (ocorreEm(f, h) && instante(h, horaParaMin(f.hora)) <= agora ? h : addDias(h, -1)) : ultimoDia(h.slice(0, 7))
  if (f.fim && f.fim < fim) fim = f.fim
  let novo = { ...f, fim, encerradoEm: agora }
  const sobra = centavos(pago(novo) - devidoFixo(state.config, novo, fim))
  let estado = trocarFixo(state, novo)
  if (sobra > 0 && soDigitos(f.cliente?.tel).length >= 10) {
    novo = { ...novo, pagamentos: [...novo.pagamentos, { id: newId(), valor: -sobra, forma: 'para-credito', em: agora }] }
    estado = lancarCredito(trocarFixo(state, novo), { tel: f.cliente.tel, valor: sobra, motivo: 'Horário fixo encerrado', ref: f.id }, agora)
  }
  return { ok: true, fixo: novo, estado, credito: Math.max(0, sobra) }
}

export function checkinFixo(state, id, data, agora = Date.now()) {
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f || f.status !== FIXO.ativo || !ocorreEm(f, data)) return { ok: false, erro: 'Não há jogo desse horário fixo hoje.' }
  const novo = { ...f, checkins: { ...(f.checkins || {}), [data]: agora } }
  return { ok: true, fixo: novo, estado: trocarFixo(state, novo) }
}

export function rotuloFixo(f, agora = Date.now()) {
  if (f.status === FIXO.aguardando) return fixoSegura(f, agora) ? { texto: 'Aguardando pagamento', tom: 'warning' } : { texto: 'Prazo do Pix acabou', tom: 'danger' }
  if (f.status === STATUS.expirada) return { texto: 'Não pago no prazo', tom: 'neutral' }
  if (f.status === STATUS.cancelada) return { texto: 'Cancelado', tom: 'neutral' }
  const h = toISODate(new Date(agora))
  if (f.fim && f.fim < h) return { texto: 'Encerrado', tom: 'neutral' }
  if (f.fim) return { texto: `Ativo até ${dataCurta(f.fim)}`, tom: 'success' }
  return { texto: 'Ativo', tom: 'success' }
}

// ---------- lista de espera ----------

/** Entra na fila de um horário lotado. Quando vagar, a arena avisa (na versão final, automático). */
export function entrarNaEspera(state, { data, hora, duracao, tipo = null, cliente }, agora = Date.now()) {
  const erro = validarCliente(cliente) || validarHorario(state, { data, hora, duracao }, agora)
  if (erro) return { ok: false, erro }
  const tel = soDigitos(cliente.tel)
  if ((state.espera || []).some((e) => e.cliente.tel === tel && e.data === data && e.hora === hora)) return { ok: false, erro: 'Você já está na lista de espera desse horário.' }
  const livre = state.config.quadras.some((q) => (!tipo || q.tipo === tipo) && quadraLivre(state, q.id, data, hora, duracao, agora))
  if (livre) return { ok: false, erro: 'Esse horário tem quadra livre: dá para reservar agora.' }
  const e = { id: newId(), data, hora, duracao: Number(duracao), tipo: tipo || null, cliente: { nome: cliente.nome.trim(), tel }, criadoEm: agora, avisadoEm: null }
  return { ok: true, espera: e, estado: { ...state, espera: [...(state.espera || []), e] } }
}

/** Fila de espera ainda valendo, com a quadra que vagou (vagaQuadraId) quando houver. */
export function listaDeEspera(state, agora = Date.now()) {
  return (state.espera || [])
    .filter((e) => instante(e.data, horaParaMin(e.hora)) > agora)
    .map((e) => ({ ...e, vagaQuadraId: state.config.quadras.find((q) => (!e.tipo || q.tipo === e.tipo) && quadraLivre(state, q.id, e.data, e.hora, e.duracao, agora))?.id || null }))
    .sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora) || a.criadoEm - b.criadoEm)
}

export function sairDaEspera(state, id) {
  return { ok: true, estado: { ...state, espera: (state.espera || []).filter((e) => e.id !== id) } }
}

export function avisarEspera(state, id, agora = Date.now()) {
  return { ok: true, estado: { ...state, espera: (state.espera || []).map((e) => (e.id === id ? { ...e, avisadoEm: agora } : e)) } }
}

// ---------- pacotes de crédito ----------

/** Cliente compra um pacote pelo Pix (no balcão, já entra pago). Pago, o crédito cai na conta dele. */
export function comprarPacote(state, { pacoteId, cliente }, agora = Date.now(), { origem = 'app', forma = 'pix' } = {}) {
  const p = (state.config.pacotes || []).find((x) => x.id === pacoteId)
  if (!p) return { ok: false, erro: 'Pacote não encontrado.' }
  const erro = validarCliente(cliente)
  if (erro) return { ok: false, erro }
  const c = {
    id: newId(),
    codigo: gerarCodigo(state),
    pacoteId: p.id,
    nome: p.nome,
    preco: centavos(p.preco),
    credito: centavos(p.credito),
    cliente: { nome: cliente.nome.trim(), tel: soDigitos(cliente.tel) },
    pagamentos: [],
    status: STATUS.aguardando,
    expiraEm: agora + (Number(state.config.pagamento.prazoPixMin) || 15) * 60000,
    criadoEm: agora,
    origem
  }
  const estado = { ...state, compras: [...(state.compras || []), c] }
  if (origem === 'balcao') return pagarCompra(estado, c.id, { valor: c.preco, forma }, agora)
  return { ok: true, compra: c, estado }
}

export function pagarCompra(state, id, { valor, forma = 'pix' }, agora = Date.now()) {
  const c = (state.compras || []).find((x) => x.id === id)
  if (!c || c.status === 'paga') return { ok: false, erro: 'Compra não encontrada ou já paga.' }
  const v = centavos(Math.min(Number(valor) || 0, c.preco - pago(c)))
  if (!(v > 0)) return { ok: false, erro: 'Nada a pagar.' }
  let novo = { ...c, pagamentos: [...c.pagamentos, { id: newId(), valor: v, forma, em: agora }] }
  const quitou = pago(novo) >= c.preco - 0.004
  if (quitou) novo = { ...novo, status: 'paga', pagaEm: agora, expiraEm: null }
  let estado = { ...state, compras: state.compras.map((x) => (x.id === id ? novo : x)) }
  if (quitou) estado = lancarCredito(estado, { tel: c.cliente.tel, valor: c.credito, motivo: c.nome, ref: c.id }, agora)
  return { ok: true, compra: novo, estado }
}
