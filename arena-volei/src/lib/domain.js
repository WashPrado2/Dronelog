// Regras de negócio da arena. Funções puras (recebem o estado, devolvem dados
// ou um novo estado), para facilitar testes e uma futura troca de armazenamento.

import {
  addDias,
  centavos,
  competenciaDe,
  diaDaSemana,
  diasNoMes,
  diffDias,
  fmtCompetenciaCurta,
  fmtDataCurta,
  hoje,
  horaParaMin,
  isFimDeSemana,
  minParaHora,
  newId,
  somar,
  vencimentoNaCompetencia
} from './utils.js'
import { DEFAULT_CONFIG } from './constants.js'

export function estadoInicial() {
  return {
    versao: 1,
    config: structuredClone(DEFAULT_CONFIG),
    turmas: [],
    alunos: [],
    mensalidades: [],
    alugueis: [],
    extras: [],
    reposicoes: [],
    presencas: {},
    cancelamentos: [],
    lancamentos: []
  }
}

/** Garante que um estado salvo/importado tenha todos os campos esperados. */
export function normalizarEstado(raw) {
  const base = estadoInicial()
  if (!raw || typeof raw !== 'object') return base
  const out = { ...base, ...raw }
  out.config = {
    ...base.config,
    ...(raw.config || {}),
    precoAluguel: { ...base.config.precoAluguel, ...(raw.config?.precoAluguel || {}) },
    reposicao: { ...base.config.reposicao, ...(raw.config?.reposicao || {}) },
    contato: { ...base.config.contato, ...(raw.config?.contato || {}) },
    reservaOnline: { ...base.config.reservaOnline, ...(raw.config?.reservaOnline || {}) }
  }
  for (const k of ['turmas', 'alunos', 'mensalidades', 'alugueis', 'extras', 'reposicoes', 'cancelamentos', 'lancamentos']) {
    if (!Array.isArray(out[k])) out[k] = []
  }
  if (!out.presencas || typeof out.presencas !== 'object') out.presencas = {}
  return out
}

// ---------------------------------------------------------------------------
// Pagamentos: todo dinheiro recebido vira um lançamento no financeiro.
// Mensalidades, aluguéis e aulas avulsas/experimentais apontam para os
// lançamentos via `ref`, e o "quanto já foi pago" é sempre a soma deles.
// ---------------------------------------------------------------------------

export function indicePagamentos(lancamentos) {
  const idx = new Map()
  for (const l of lancamentos) {
    if (!l.ref?.id || l.tipo !== 'entrada') continue
    idx.set(l.ref.id, centavos((idx.get(l.ref.id) || 0) + Number(l.valor)))
  }
  return idx
}

export function situacaoPagamento(valor, pago) {
  const v = centavos(valor)
  const p = centavos(pago)
  const restante = Math.max(0, centavos(v - p))
  let status = 'pendente'
  if (v <= 0) status = 'isento'
  else if (p >= v) status = 'pago'
  else if (p > 0) status = 'parcial'
  return { valor: v, pago: p, restante, status }
}

export function situacaoMensalidade(m, idx, hojeISO) {
  const s = situacaoPagamento(m.valor, idx.get(m.id) || 0)
  let status = s.status === 'pago' || s.status === 'isento' ? 'paga' : s.status === 'parcial' ? 'parcial' : 'aberta'
  if (status !== 'paga' && m.vencimento < hojeISO) status = 'atrasada'
  return { ...s, status }
}

// ---------------------------------------------------------------------------
// Turmas, aulas e presença
// ---------------------------------------------------------------------------

export function chaveSessao(turmaId, data) {
  return `${turmaId}|${data}`
}

export function turmaOcorreEm(turma, data) {
  return !!turma.ativa && (turma.dias || []).includes(diaDaSemana(data))
}

export function cancelamentoDa(state, turmaId, data) {
  return state.cancelamentos.find((c) => c.turmaId === turmaId && c.data === data) || null
}

export function sessoesDoDia(state, data) {
  return state.turmas
    .filter((t) => turmaOcorreEm(t, data))
    .map((t) => {
      const inicio = horaParaMin(t.hora)
      return { turma: t, data, inicio, fim: inicio + Number(t.duracao || 60), cancelamento: cancelamentoDa(state, t.id, data) }
    })
    .sort((a, b) => a.inicio - b.inicio)
}

export function proximasDatasDaTurma(turma, aPartirDe, quantidade = 8, limiteDias = 120) {
  const datas = []
  if (!turma?.dias?.length) return datas
  for (let i = 0; i <= limiteDias && datas.length < quantidade; i++) {
    const d = addDias(aPartirDe, i)
    if (turma.dias.includes(diaDaSemana(d))) datas.push(d)
  }
  return datas
}

/** Alunos ativos matriculados na turma (e que já tinham começado na data, se informada). */
export function alunosDaTurma(state, turmaId, data) {
  return state.alunos
    .filter((a) => a.status === 'ativo' && (a.turmaIds || []).includes(turmaId) && (!data || !a.dataInicio || a.dataInicio <= data))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export function convidadosDaSessao(state, turmaId, data) {
  return {
    reposicoes: state.reposicoes.filter(
      (r) => r.reposTurmaId === turmaId && r.reposData === data && ['agendada', 'realizada', 'perdida'].includes(r.status)
    ),
    extras: state.extras.filter((e) => e.turmaId === turmaId && e.data === data && e.status !== 'cancelada')
  }
}

/** Quantos vão estar na aula. Aluno com falta marcada libera a vaga (para reposição, por exemplo). */
export function ocupacaoSessao(state, turma, data) {
  const alunos = alunosDaTurma(state, turma.id, data)
  const marc = state.presencas[chaveSessao(turma.id, data)] || {}
  const faltas = alunos.filter((a) => marc[a.id] === 'F').length
  const { reposicoes, extras } = convidadosDaSessao(state, turma.id, data)
  const total = alunos.length - faltas + reposicoes.length + extras.length
  const capacidade = Number(turma.capacidade) || 0
  return { matriculados: alunos.length, faltas, reposicoes: reposicoes.length, extras: extras.length, total, capacidade, vagas: capacidade ? capacidade - total : Infinity }
}

export function presencaDe(state, turmaId, data, alunoId) {
  return state.presencas[chaveSessao(turmaId, data)]?.[alunoId] || null
}

export function aulasPorSemana(state, turmaIds) {
  return (turmaIds || []).reduce((s, id) => s + (state.turmas.find((t) => t.id === id)?.dias?.length || 0), 0)
}

/**
 * Marca presença ('P'), falta ('F') ou limpa (null) de um aluno matriculado.
 * Ao marcar falta, gera automaticamente um crédito de reposição (se configurado).
 * Ao desmarcar a falta, remove o crédito automático que ainda não foi usado.
 */
export function aplicarPresenca(state, turmaId, data, alunoId, status) {
  const chave = chaveSessao(turmaId, data)
  const sessao = { ...(state.presencas[chave] || {}) }
  if (status) sessao[alunoId] = status
  else delete sessao[alunoId]
  const presencas = { ...state.presencas, [chave]: sessao }

  const ehDestaFalta = (r) => r.auto && r.alunoId === alunoId && r.faltaTurmaId === turmaId && r.faltaData === data && r.motivo === 'falta'
  let reposicoes = state.reposicoes
  const existente = reposicoes.find(ehDestaFalta)

  if (status === 'F') {
    if (!existente && state.config.reposicao.gerarAoMarcarFalta && !cancelamentoDa(state, turmaId, data)) {
      reposicoes = [novaReposicao(state.config, { alunoId, motivo: 'falta', faltaData: data, faltaTurmaId: turmaId, auto: true }), ...reposicoes]
    }
  } else if (existente && existente.status === 'pendente') {
    reposicoes = reposicoes.filter((r) => r.id !== existente.id)
  }
  return { ...state, presencas, reposicoes }
}

// ---------------------------------------------------------------------------
// Reposições
// ---------------------------------------------------------------------------

export function novaReposicao(config, dados) {
  const base = dados.faltaData || hoje()
  return {
    id: newId(),
    alunoId: dados.alunoId,
    motivo: dados.motivo || 'falta',
    faltaData: dados.faltaData || null,
    faltaTurmaId: dados.faltaTurmaId || null,
    validade: dados.validade || addDias(base, Number(config.reposicao.validadeDias) || 30),
    status: 'pendente',
    reposData: null,
    reposTurmaId: null,
    cancelamentoId: dados.cancelamentoId || null,
    auto: !!dados.auto,
    obs: dados.obs || '',
    criadoEm: new Date().toISOString()
  }
}

/** Status para exibir: crédito pendente vencido aparece como "expirada". */
export function statusReposicao(r, hojeISO) {
  if (r.status === 'pendente' && r.validade && r.validade < hojeISO) return 'expirada'
  return r.status
}

export function reposicoesUsadasNoMes(state, alunoId, comp, ignorarId) {
  return state.reposicoes.filter(
    (r) => r.alunoId === alunoId && r.id !== ignorarId && r.reposData && competenciaDe(r.reposData) === comp && ['agendada', 'realizada'].includes(r.status)
  ).length
}

/** Aulas (sessões) disponíveis para agendar uma reposição, de `de` até `ate`. */
export function sessoesDisponiveis(state, de, ate, maxDias = 45) {
  const out = []
  const total = Math.min(maxDias, Math.max(0, diffDias(de, ate)))
  for (let i = 0; i <= total; i++) {
    const data = addDias(de, i)
    if (data > ate) break
    for (const s of sessoesDoDia(state, data)) {
      if (s.cancelamento) continue
      out.push({ ...s, ocupacao: ocupacaoSessao(state, s.turma, data) })
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Cancelamento de aula (chuva, feriado...)
// ---------------------------------------------------------------------------

export function aplicarCancelamentoAula(state, turmaId, data, motivo, gerarReposicao) {
  if (cancelamentoDa(state, turmaId, data)) return state
  const canc = { id: newId(), turmaId, data, motivo: motivo || '' }
  let reposicoes = state.reposicoes.map((r) =>
    // quem tinha reposição marcada nesta aula volta a ter o crédito pendente
    r.reposTurmaId === turmaId && r.reposData === data && r.status === 'agendada' ? { ...r, status: 'pendente', reposData: null, reposTurmaId: null } : r
  )
  if (gerarReposicao) {
    const novos = alunosDaTurma(state, turmaId, data).map((a) =>
      novaReposicao(state.config, { alunoId: a.id, motivo: 'aula_cancelada', faltaData: data, faltaTurmaId: turmaId, cancelamentoId: canc.id })
    )
    reposicoes = [...novos, ...reposicoes]
  }
  return { ...state, cancelamentos: [...state.cancelamentos, canc], reposicoes }
}

export function desfazerCancelamentoAula(state, cancelamentoId) {
  return {
    ...state,
    cancelamentos: state.cancelamentos.filter((c) => c.id !== cancelamentoId),
    reposicoes: state.reposicoes.filter((r) => !(r.cancelamentoId === cancelamentoId && r.status === 'pendente'))
  }
}

// ---------------------------------------------------------------------------
// Quadras: conflitos de horário e preço sugerido
// ---------------------------------------------------------------------------

export function sobrepoe(aIni, aFim, bIni, bFim) {
  return aIni < bFim && bIni < aFim
}

/** Aluguel que segura a quadra: ativo, ou reserva online esperando pagamento dentro do prazo. */
export function aluguelOcupa(a, agora = Date.now()) {
  if (a.status === 'cancelado') return false
  if (a.status === 'aguardando' && a.online?.expiraEm && a.online.expiraEm <= agora) return false
  return true
}

/** Lista o que já ocupa a quadra no intervalo (aluguéis ativos e aulas não canceladas). */
export function conflitosQuadra(state, { quadraId, data, inicio, fim, ignorarAluguelId, agora }) {
  const out = []
  for (const a of state.alugueis) {
    if (!aluguelOcupa(a, agora) || a.id === ignorarAluguelId || a.quadraId !== quadraId || a.data !== data) continue
    const ai = horaParaMin(a.hora)
    if (sobrepoe(inicio, fim, ai, ai + Number(a.duracao))) out.push({ tipo: 'aluguel', item: a, texto: `Aluguel ${a.hora}–${minParaHora(ai + Number(a.duracao))} (${a.cliente})` })
  }
  for (const s of sessoesDoDia(state, data)) {
    if (s.cancelamento || s.turma.quadraId !== quadraId) continue
    if (sobrepoe(inicio, fim, s.inicio, s.fim)) out.push({ tipo: 'aula', item: s.turma, texto: `Aula ${s.turma.nome} ${minParaHora(s.inicio)}–${minParaHora(s.fim)}` })
  }
  return out
}

/** Outras turmas na mesma quadra, em dia comum e horário sobreposto. */
export function conflitosTurma(state, turma) {
  const ini = horaParaMin(turma.hora)
  const fim = ini + Number(turma.duracao || 60)
  return state.turmas.filter((t) => {
    if (t.id === turma.id || !t.ativa || t.quadraId !== turma.quadraId) return false
    if (!(t.dias || []).some((d) => (turma.dias || []).includes(d))) return false
    const ti = horaParaMin(t.hora)
    return sobrepoe(ini, fim, ti, ti + Number(t.duracao || 60))
  })
}

export function precoSugeridoAluguel(config, quadraId, data, duracaoMin) {
  const quadra = config.quadras.find((q) => q.id === quadraId)
  if (!quadra || !data) return 0
  const tabela = config.precoAluguel[quadra.tipo] || config.precoAluguel.interna
  const porHora = isFimDeSemana(data) ? tabela.fimDeSemana : tabela.semana
  return centavos((Number(porHora) || 0) * (Number(duracaoMin) || 60) / 60)
}

// ---------------------------------------------------------------------------
// Mensalidades
// ---------------------------------------------------------------------------

/** Mensalidades que faltam ser geradas na competência para alunos ativos. */
export function mensalidadesAGerar(state, comp) {
  const fimDoMes = `${comp}-${String(diasNoMes(comp)).padStart(2, '0')}`
  return state.alunos
    .filter((a) => a.status === 'ativo' && (!a.dataInicio || a.dataInicio <= fimDoMes))
    .filter((a) => !state.mensalidades.some((m) => m.alunoId === a.id && m.competencia === comp))
    .map((a) => ({
      id: newId(),
      alunoId: a.id,
      competencia: comp,
      valor: centavos(a.valorMensalidade),
      vencimento: vencimentoNaCompetencia(comp, a.diaVencimento || state.config.diaVencimentoPadrao),
      obs: ''
    }))
}

// ---------------------------------------------------------------------------
// Financeiro
// ---------------------------------------------------------------------------

export function lancamentosDoMes(lancamentos, comp) {
  return lancamentos.filter((l) => l.data && competenciaDe(l.data) === comp)
}

function agrupar(lista, chave) {
  const m = new Map()
  for (const l of lista) m.set(l[chave], centavos((m.get(l[chave]) || 0) + Number(l.valor)))
  return [...m.entries()].map(([id, total]) => ({ id, total })).sort((a, b) => b.total - a.total)
}

export function resumoFinanceiro(lancamentos, comp) {
  const doMes = lancamentosDoMes(lancamentos, comp)
  const ent = doMes.filter((l) => l.tipo === 'entrada')
  const sai = doMes.filter((l) => l.tipo === 'saida')
  const entradas = somar(ent, (l) => l.valor)
  const saidas = somar(sai, (l) => l.valor)
  return {
    entradas,
    saidas,
    saldo: centavos(entradas - saidas),
    porCategoriaEntrada: agrupar(ent, 'categoria'),
    porCategoriaSaida: agrupar(sai, 'categoria'),
    porForma: agrupar(ent, 'forma'),
    quantidade: doMes.length
  }
}

/** Valores ainda não recebidos, referentes a coisas da competência. */
export function aReceberNoMes(state, comp, idx, hojeISO) {
  const mens = state.mensalidades
    .filter((m) => m.competencia === comp)
    .map((m) => ({ m, s: situacaoMensalidade(m, idx, hojeISO) }))
    .filter(({ s }) => s.restante > 0)
  const alug = state.alugueis
    .filter((a) => a.status === 'ativo' && competenciaDe(a.data) === comp)
    .map((a) => ({ a, s: situacaoPagamento(a.valor, idx.get(a.id) || 0) }))
    .filter(({ s }) => s.restante > 0)
  const ext = state.extras
    .filter((e) => e.status !== 'cancelada' && competenciaDe(e.data) === comp)
    .map((e) => ({ e, s: situacaoPagamento(e.valor, idx.get(e.id) || 0) }))
    .filter(({ s }) => s.restante > 0)
  return {
    mensalidades: { qtd: mens.length, total: somar(mens, (x) => x.s.restante), atrasadas: mens.filter((x) => x.s.status === 'atrasada').length },
    alugueis: { qtd: alug.length, total: somar(alug, (x) => x.s.restante) },
    extras: { qtd: ext.length, total: somar(ext, (x) => x.s.restante) },
    total: centavos(somar(mens, (x) => x.s.restante) + somar(alug, (x) => x.s.restante) + somar(ext, (x) => x.s.restante))
  }
}

// Descrições automáticas dos lançamentos ligados a algo
export function descricaoMensalidade(m, aluno) {
  return `Mensalidade ${fmtCompetenciaCurta(m.competencia)} — ${aluno?.nome || 'aluno'}`
}

export function descricaoAluguel(a, config) {
  const q = config.quadras.find((x) => x.id === a.quadraId)
  return `Aluguel ${q?.nome || 'quadra'} ${fmtDataCurta(a.data)} ${a.hora} — ${a.cliente}`
}

export function descricaoExtra(e) {
  return `Aula ${e.tipo === 'experimental' ? 'experimental' : 'avulsa'} ${fmtDataCurta(e.data)} — ${e.nome}`
}

// ---------------------------------------------------------------------------
// Reservas online (página pública)
// ---------------------------------------------------------------------------

/** Marca como canceladas as reservas online cujo prazo de pagamento acabou. */
export function expirarReservasPendentes(state, agora = Date.now()) {
  let mudou = false
  const alugueis = state.alugueis.map((a) => {
    if (a.status === 'aguardando' && a.online?.expiraEm && a.online.expiraEm <= agora) {
      mudou = true
      return { ...a, status: 'cancelado', obs: [a.obs, 'Pagamento online não concluído no prazo'].filter(Boolean).join(' · ') }
    }
    return a
  })
  return mudou ? { ...state, alugueis } : state
}

/** Quanto o cliente paga na hora de reservar (total ou sinal). */
export function valorCobradoOnline(config, valor) {
  const r = config.reservaOnline
  if (r.cobranca === 'sinal') return centavos((Number(valor) * (Number(r.sinalPct) || 0)) / 100)
  return centavos(valor)
}

/**
 * Horários disponíveis para o cliente num dia: para cada início (de 30 em 30 min),
 * as quadras livres durante toda a duração escolhida.
 */
export function horariosDisponiveis(state, data, duracao, agora = Date.now()) {
  const { config } = state
  const r = config.reservaOnline
  const abre = horaParaMin(config.abertura)
  const fecha = horaParaMin(config.fechamento)
  const limite = agora + (Number(r.antecedenciaMinHoras) || 0) * 3600000
  const out = []
  for (let ini = abre; ini + duracao <= fecha; ini += 30) {
    const [y, m, d] = data.split('-').map(Number)
    const quando = new Date(y, m - 1, d, Math.floor(ini / 60), ini % 60).getTime()
    if (quando < limite) continue
    const livres = config.quadras.filter((q) => conflitosQuadra(state, { quadraId: q.id, data, inicio: ini, fim: ini + duracao, agora }).length === 0)
    if (livres.length) out.push({ hora: minParaHora(ini), inicio: ini, quadras: livres.map((q) => ({ ...q, valor: precoSugeridoAluguel(config, q.id, data, duracao) })) })
  }
  return out
}

// Pix "copia e cola" (BR Code estático, padrão EMV do Banco Central)
function campo(id, valor) {
  return id + String(valor.length).padStart(2, '0') + valor
}

export function crc16(texto) {
  let crc = 0xffff
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

const semAcento = (s, max) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, '')
    .trim()
    .slice(0, max)

export function gerarPixCopiaECola({ chave, nome, cidade, valor, txid }) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', String(chave).trim())
  const id = (String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25)) || '***'
  let payload =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    (Number(valor) > 0 ? campo('54', Number(valor).toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', semAcento(nome, 25) || 'ARENA') +
    campo('60', semAcento(cidade, 15) || 'BRASIL') +
    campo('62', campo('05', id))
  payload += '6304'
  return payload + crc16(payload)
}
