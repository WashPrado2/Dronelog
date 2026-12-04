// Regras de negócio da arena. Funções puras (recebem o estado, devolvem dados
// ou um novo estado), para facilitar testes e uma futura troca de armazenamento.

import {
  addDias,
  centavos,
  competenciaDe,
  diaDaSemana,
  diffDias,
  fmtDataCurta,
  hoje,
  horaParaMin,
  isFimDeSemana,
  newId,
  somar,
  vencimentoNaCompetencia
} from './utils.js'
import { DEFAULT_CONFIG } from './constants.js'

export const VERSAO_DADOS = 3

export function estadoInicial() {
  return {
    versao: VERSAO_DADOS,
    config: structuredClone(DEFAULT_CONFIG),
    turmas: [],
    alunos: [],
    alugueis: [],
    extras: [],
    reposicoes: [],
    presencas: {},
    cancelamentos: [],
    lancamentos: [],
    contas: [],
    professores: [],
    espera: [],
    seqRecibo: 1
  }
}

/** Garante que um estado salvo/importado tenha todos os campos esperados. */
export function normalizarEstado(raw) {
  const base = estadoInicial()
  if (!raw || typeof raw !== 'object') return base
  if ((raw.versao || 1) < VERSAO_DADOS) raw = migrarEstado(raw)
  const out = { ...base, ...raw }
  const cfg = { ...(raw.config || {}) }
  delete cfg.contato
  delete cfg.reservaOnline
  delete cfg.diaVencimentoPadrao
  // visual novo (claro e limpo): quem ainda estava no tema escuro antigo passa para o claro uma vez
  if (!(Number(cfg.visual) >= 2)) {
    if (cfg.tema === 'dark' || !cfg.tema) cfg.tema = 'light'
    cfg.visual = 2
  }
  out.config = {
    ...base.config,
    ...cfg,
    precoAluguel: { ...base.config.precoAluguel, ...(cfg.precoAluguel || {}) },
    reposicao: { ...base.config.reposicao, ...(cfg.reposicao || {}) },
    mensalidade: { ...base.config.mensalidade, ...(cfg.mensalidade || {}) },
    taxas: { ...base.config.taxas, ...(cfg.taxas || {}) },
    pix: { ...base.config.pix, ...(cfg.pix || {}) },
    lembretes: { ...base.config.lembretes, ...(cfg.lembretes || {}), modelos: { ...base.config.lembretes.modelos, ...(cfg.lembretes?.modelos || {}) } },
    professores: { ...base.config.professores, ...(cfg.professores || {}) }
  }
  for (const k of ['turmas', 'alunos', 'alugueis', 'extras', 'reposicoes', 'cancelamentos', 'lancamentos', 'contas', 'professores', 'espera']) {
    if (!Array.isArray(out[k])) out[k] = []
  }
  if (!out.presencas || typeof out.presencas !== 'object') out.presencas = {}
  if (!(Number(out.seqRecibo) >= 1)) out.seqRecibo = out.lancamentos.reduce((m, l) => Math.max(m, Number(l.recibo) || 0), 0) + 1
  out.versao = VERSAO_DADOS
  return out
}

/**
 * Converte dados das versões anteriores: mensalidades por mês do calendário viram
 * pagamentos de ciclo (30 dias) e reservas online deixam de existir.
 */
export function migrarEstado(raw) {
  const out = { ...raw }
  const antigas = Array.isArray(raw.mensalidades) ? raw.mensalidades : []
  out.lancamentos = (raw.lancamentos || []).map((l) => {
    if (l.ref?.tipo !== 'mensalidade' || l.ref.alunoId) return l
    const m = antigas.find((x) => x.id === l.ref.id)
    if (!m) return { ...l, ref: null }
    return { ...l, ref: { tipo: 'mensalidade', alunoId: m.alunoId, de: m.vencimento, ate: addDias(m.vencimento, 30), meses: 1 } }
  })
  out.alugueis = (raw.alugueis || []).filter((a) => a.status !== 'aguardando').map(({ online, origem, grupoId, ...a }) => a)
  delete out.mensalidades
  out.versao = VERSAO_DADOS
  return out
}

// ---------------------------------------------------------------------------
// Pagamentos de aluguéis e aulas avulsas: o "quanto já foi pago" é sempre a
// soma dos lançamentos que apontam para eles (ref.id).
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

// ---------------------------------------------------------------------------
// Mensalidades por ciclo: cada pagamento vale 30 dias (configurável).
// O vencimento do aluno é o fim do último período pago.
// ---------------------------------------------------------------------------

// Índice de pagamentos por aluno, refeito só quando a lista de lançamentos muda
const cacheMensalidades = new WeakMap()
function indiceMensalidades(lancamentos) {
  let idx = cacheMensalidades.get(lancamentos)
  if (idx) return idx
  idx = new Map()
  for (const l of lancamentos) {
    if (l.tipo !== 'entrada' || l.ref?.tipo !== 'mensalidade') continue
    const lista = idx.get(l.ref.alunoId)
    if (lista) lista.push(l)
    else idx.set(l.ref.alunoId, [l])
  }
  for (const lista of idx.values()) lista.sort((a, b) => (b.ref.ate || '').localeCompare(a.ref.ate || '') || (b.data || '').localeCompare(a.data || ''))
  cacheMensalidades.set(lancamentos, idx)
  return idx
}

export function pagamentosDoAluno(lancamentos, alunoId) {
  return indiceMensalidades(lancamentos).get(alunoId) || []
}

export function vencimentoDoAluno(aluno, lancamentos) {
  let venc = aluno.pagoAte || aluno.dataInicio || hoje()
  for (const p of pagamentosDoAluno(lancamentos, aluno.id)) if (p.ref.ate > venc) venc = p.ref.ate
  return venc
}

/**
 * Período coberto por um pagamento. Pagou em dia ou adiantado: o novo período começa no
 * vencimento atual (ninguém perde dias). Pagou atrasado: começa no dia do pagamento
 * (ou mantém o ciclo original, se a arena preferir).
 */
export function periodoDoPagamento(config, vencAtual, dataPagamento, meses = 1) {
  const ciclo = Number(config.mensalidade?.cicloDias) || 30
  const atrasado = dataPagamento > vencAtual
  const de = atrasado && config.mensalidade?.regraAtraso !== 'manter' ? dataPagamento : vencAtual
  return { de, ate: addDias(de, ciclo * Math.max(1, Number(meses) || 1)) }
}

/** Situação da mensalidade de um aluno: em_dia, breve (vence em poucos dias), hoje, vencida ou inativo. */
export function situacaoAluno(aluno, lancamentos, config, hojeISO = hoje()) {
  const vencimento = vencimentoDoAluno(aluno, lancamentos)
  const dias = diffDias(hojeISO, vencimento)
  const ciclo = Number(config.mensalidade?.cicloDias) || 30
  const aviso = Number(config.mensalidade?.avisoDias ?? 5)
  let status = 'em_dia'
  if (aluno.status === 'trancado') status = 'trancado'
  else if (aluno.status !== 'ativo') status = 'inativo'
  else if (dias < 0) status = 'vencida'
  else if (dias === 0) status = 'hoje'
  else if (dias <= aviso) status = 'breve'
  const atraso = Math.max(0, -dias)
  let mesesEmAberto = 0
  if (status === 'vencida' || status === 'hoje') mesesEmAberto = config.mensalidade?.regraAtraso === 'manter' ? Math.floor(atraso / ciclo) + 1 : 1
  const pagamentos = pagamentosDoAluno(lancamentos, aluno.id)
  return {
    vencimento,
    dias,
    atraso,
    status,
    mesesEmAberto,
    valorEmAberto: centavos(mesesEmAberto * Number(aluno.valorMensalidade || 0)),
    ultimoPagamento: pagamentos[0] || null,
    pagamentos,
    trancamento: aluno.status === 'trancado' ? aluno.trancamento || null : null
  }
}

// ---------------------------------------------------------------------------
// Trancamento de matrícula: o aluno pausa, os dias já pagos ficam guardados
// ---------------------------------------------------------------------------

/** Dias de mensalidade já pagos que ainda não foram usados (guardados no trancamento). */
export function diasAGuardar(aluno, lancamentos, hojeISO = hoje()) {
  return Math.max(0, diffDias(hojeISO, vencimentoDoAluno(aluno, lancamentos)))
}

export function trancar(aluno, lancamentos, { ate = null, motivo = '' } = {}, hojeISO = hoje()) {
  return {
    ...aluno,
    status: 'trancado',
    trancamento: { desde: hojeISO, ate: ate || null, motivo: motivo || '', dias: diasAGuardar(aluno, lancamentos, hojeISO) }
  }
}

/** Volta às aulas: o vencimento passa a ser hoje + os dias que estavam guardados. */
export function destrancar(aluno, hojeISO = hoje()) {
  const t = aluno.trancamento || { desde: hojeISO, dias: 0 }
  return {
    ...aluno,
    status: 'ativo',
    pagoAte: addDias(hojeISO, Number(t.dias) || 0),
    trancamento: null,
    trancamentos: [...(aluno.trancamentos || []), { desde: t.desde, ate: hojeISO, dias: Number(t.dias) || 0, motivo: t.motivo || '' }]
  }
}

/** Alunos trancados cuja volta prevista já chegou. */
export function voltasDeTrancamento(state, hojeISO = hoje()) {
  return state.alunos.filter((a) => a.status === 'trancado' && a.trancamento?.ate && a.trancamento.ate <= hojeISO)
}

// ---------------------------------------------------------------------------
// Lista de espera por turma
// ---------------------------------------------------------------------------

export function esperaDaTurma(state, turmaId) {
  return (state.espera || []).filter((e) => e.turmaId === turmaId).sort((a, b) => (a.criadoEm || '').localeCompare(b.criadoEm || ''))
}

/** Turmas ativas com vaga e gente esperando. */
export function turmasComVagaEEspera(state) {
  return state.turmas
    .filter((t) => t.ativa)
    .map((t) => {
      const fila = esperaDaTurma(state, t.id)
      const vagas = Number(t.capacidade) ? Number(t.capacidade) - alunosDaTurma(state, t.id).length : Infinity
      return { turma: t, fila, vagas }
    })
    .filter((x) => x.fila.length > 0 && x.vagas > 0)
}

export function descricaoMensalidade(aluno, de, ate) {
  return `Mensalidade ${fmtDataCurta(de)} a ${fmtDataCurta(addDias(ate, -1))} — ${aluno?.nome || 'aluno'}`
}

// ---------------------------------------------------------------------------
// Contas a pagar (despesas fixas com vencimento)
// ---------------------------------------------------------------------------

export function vencimentoDaConta(conta, comp) {
  if (conta.recorrente) return vencimentoNaCompetencia(comp, conta.diaVencimento || 10)
  return conta.vencimento && competenciaDe(conta.vencimento) === comp ? conta.vencimento : null
}

export function pagamentoDaConta(lancamentos, contaId, comp) {
  return lancamentos.find((l) => l.tipo === 'saida' && l.ref?.tipo === 'conta' && l.ref.id === contaId && l.ref.competencia === comp) || null
}

/** Contas do mês com a situação de cada uma (paga, vencida, vence hoje, vence logo, aberta). */
export function contasDoMes(state, comp, hojeISO = hoje(), avisoDias = 5) {
  const out = []
  for (const conta of state.contas) {
    if (!conta.ativa) continue
    if (conta.recorrente && conta.inicio && conta.inicio > comp) continue
    const vencimento = vencimentoDaConta(conta, comp)
    if (!vencimento) continue
    const pagamento = pagamentoDaConta(state.lancamentos, conta.id, comp)
    const dias = diffDias(hojeISO, vencimento)
    let status = 'aberta'
    if (pagamento) status = 'paga'
    else if (dias < 0) status = 'vencida'
    else if (dias === 0) status = 'hoje'
    else if (dias <= avisoDias) status = 'breve'
    out.push({ conta, competencia: comp, vencimento, pagamento, dias, status })
  }
  return out.sort((a, b) => a.vencimento.localeCompare(b.vencimento))
}

// ---------------------------------------------------------------------------
// Aulas, presença, reposições e cancelamentos
// ---------------------------------------------------------------------------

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


export function sobrepoe(aIni, aFim, bIni, bFim) {
  return aIni < bFim && bIni < aFim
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

export function descricaoAluguel(a, config) {
  const q = config.quadras.find((x) => x.id === a.quadraId)
  return `Aluguel ${q?.nome || 'quadra'} ${fmtDataCurta(a.data)}${a.hora ? ' ' + a.hora : ''} — ${a.cliente || 'cliente'}`
}

export function descricaoExtra(e) {
  return `Aula ${e.tipo === 'experimental' ? 'experimental' : 'avulsa'} ${fmtDataCurta(e.data)} — ${e.nome}`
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

/** Taxa estimada da maquininha/banco sobre uma entrada. */
export function taxaDe(config, forma, valor) {
  const pct = Number(config.taxas?.[forma]) || 0
  return centavos((Number(valor) * pct) / 100)
}

export function resumoLancamentos(lista, config) {
  const ent = lista.filter((l) => l.tipo === 'entrada')
  const sai = lista.filter((l) => l.tipo === 'saida')
  const entradas = somar(ent, (l) => l.valor)
  const saidas = somar(sai, (l) => l.valor)
  const taxas = config ? somar(ent, (l) => taxaDe(config, l.forma, l.valor)) : 0
  const porForma = agrupar(ent, 'forma').map((f) => ({ ...f, taxa: config ? somar(ent.filter((l) => l.forma === f.id), (l) => taxaDe(config, l.forma, l.valor)) : 0 }))
  return {
    entradas,
    saidas,
    saldo: centavos(entradas - saidas),
    taxas,
    liquido: centavos(entradas - taxas),
    resultado: centavos(entradas - taxas - saidas),
    porCategoriaEntrada: agrupar(ent, 'categoria'),
    porCategoriaSaida: agrupar(sai, 'categoria'),
    porForma,
    porFormaSaida: agrupar(sai, 'forma'),
    quantidade: lista.length
  }
}

export function resumoFinanceiro(lancamentos, comp, config) {
  return resumoLancamentos(lancamentosDoMes(lancamentos, comp), config)
}

/** Fechamento do caixa de um dia: o que entrou e saiu, por forma de pagamento. */
export function fechamentoDoDia(lancamentos, data, config) {
  const lista = lancamentos.filter((l) => l.data === data)
  return { ...resumoLancamentos(lista, config), lista }
}

/** Tudo que está em aberto hoje: mensalidades vencidas, aluguéis e aulas não pagos. */
export function aReceber(state, idx, hojeISO = hoje()) {
  const mensalidades = state.alunos
    .map((a) => ({ aluno: a, s: situacaoAluno(a, state.lancamentos, state.config, hojeISO) }))
    .filter((x) => x.s.valorEmAberto > 0)
    .sort((a, b) => b.s.atraso - a.s.atraso)
  const alugueis = state.alugueis
    .filter((a) => a.status !== 'cancelado')
    .map((a) => ({ a, s: situacaoPagamento(a.valor, idx.get(a.id) || 0) }))
    .filter((x) => x.s.restante > 0)
    .sort((x, y) => x.a.data.localeCompare(y.a.data))
  const extras = state.extras
    .filter((e) => e.status !== 'cancelada' && e.data <= hojeISO)
    .map((e) => ({ e, s: situacaoPagamento(e.valor, idx.get(e.id) || 0) }))
    .filter((x) => x.s.restante > 0)
  const total = centavos(somar(mensalidades, (x) => x.s.valorEmAberto) + somar(alugueis, (x) => x.s.restante) + somar(extras, (x) => x.s.restante))
  return { mensalidades, alugueis, extras, total }
}

/** Receita mensal esperada com as mensalidades dos alunos ativos. */
export function receitaMensalPrevista(state) {
  const ciclo = Number(state.config.mensalidade?.cicloDias) || 30
  return centavos(somar(state.alunos.filter((a) => a.status === 'ativo'), (a) => (Number(a.valorMensalidade) || 0) * (30 / ciclo)))
}

// ---------------------------------------------------------------------------
// Retenção: alunos que pararam de vir (antes de cancelarem)
// ---------------------------------------------------------------------------

/**
 * Alunos ativos cujas últimas 3 chamadas foram falta (olhando os últimos 60 dias).
 * Quem já foi procurado nos últimos 7 dias não aparece de novo.
 */
export function alunosSumidos(state, hojeISO = hoje(), minimoFaltas = 3) {
  const desde = addDias(hojeISO, -60)
  const porAluno = new Map()
  for (const [chave, marc] of Object.entries(state.presencas || {})) {
    const data = chave.split('|')[1]
    if (!data || data < desde || data > hojeISO) continue
    for (const [alunoId, v] of Object.entries(marc)) {
      if (v !== 'P' && v !== 'F') continue
      if (!porAluno.has(alunoId)) porAluno.set(alunoId, [])
      porAluno.get(alunoId).push({ data, v })
    }
  }
  const out = []
  for (const a of state.alunos) {
    if (a.status !== 'ativo') continue
    if (a.contatoFalta && diffDias(a.contatoFalta, hojeISO) < 7) continue
    const lista = (porAluno.get(a.id) || []).sort((x, y) => y.data.localeCompare(x.data))
    let seguidas = 0
    while (seguidas < lista.length && lista[seguidas].v === 'F') seguidas++
    if (seguidas < minimoFaltas) continue
    const ultimaPresenca = lista.find((x) => x.v === 'P')?.data || null
    out.push({ aluno: a, faltasSeguidas: seguidas, ultimaPresenca, ultimaFalta: lista[0].data })
  }
  return out.sort((x, y) => y.faltasSeguidas - x.faltasSeguidas)
}
