// Estado do app + ações. Os dados ficam no próprio aparelho (IndexedDB, com cópia diária automática).
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  aplicarCancelamentoAula,
  aplicarPresenca,
  descricaoMensalidade,
  desfazerCancelamentoAula,
  estadoInicial,
  indicePagamentos,
  normalizarEstado,
  novaReposicao,
  periodoDoPagamento,
  destrancar,
  trancar,
  vencimentoDoAluno
} from './lib/domain.js'
import { centavos, fmtCompetenciaCurta, hoje, newId } from './lib/utils.js'
import { dadosDeExemplo } from './lib/demo.js'
import { gravarCopiaDoDia, gravarEstado, lerEstadoSalvo } from './lib/armazenamento.js'

const CHAVES_ANTIGAS = ['arena_volei_v2', 'arena_volei_v1']
const ArenaCtx = createContext(null)
const canal = (() => {
  try {
    return new BroadcastChannel('arena-volei')
  } catch {
    return null
  }
})()

async function carregar() {
  const salvo = await lerEstadoSalvo()
  if (salvo) return normalizarEstado(salvo)
  try {
    // dados de versões anteriores: converte e mantém tudo
    for (const chave of CHAVES_ANTIGAS) {
      const antigo = localStorage.getItem(chave)
      if (!antigo) continue
      const obj = JSON.parse(antigo)
      if (obj.exemplo) return { ...dadosDeExemplo(), exemplo: true }
      if (obj.config?.tema === 'auto') obj.config.tema = 'dark'
      return normalizarEstado(obj)
    }
  } catch {
    /* armazenamento indisponível */
  }
  return import.meta.env.VITE_MODO_TESTE ? { ...dadosDeExemplo(), exemplo: true } : estadoInicial()
}

const upsert = (lista, item) => (lista.some((x) => x.id === item.id) ? lista.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [item, ...lista])

/** Lançamento novo; entradas recebem número de recibo. */
function novoLancamento(s, dados) {
  const l = { id: newId(), criadoEm: new Date().toISOString(), ref: null, obs: '', ...dados, valor: centavos(dados.valor) }
  if (l.tipo === 'entrada') l.recibo = s.seqRecibo
  return { lanc: l, state: { ...s, lancamentos: [l, ...s.lancamentos], seqRecibo: l.tipo === 'entrada' ? s.seqRecibo + 1 : s.seqRecibo } }
}

function criarAcoes(setState, getState, anterior) {
  const set = (fn) => setState((s) => fn(s))
  // ações que apagam algo guardam o estado anterior, para o botão "Desfazer"
  const apagando = (fn) => {
    anterior.current = getState()
    setState((s) => fn(s))
  }

  return {
    salvarConfig: (patch) => set((s) => ({ ...s, config: { ...s.config, ...patch } })),

    // Turmas -----------------------------------------------------------------
    salvarTurma: (t) => {
      const item = { ativa: true, ...t, id: t.id || newId() }
      set((s) => ({ ...s, turmas: upsert(s.turmas, item) }))
      return item.id
    },
    excluirTurma: (id) =>
      apagando((s) => ({
        ...s,
        turmas: s.turmas.filter((t) => t.id !== id),
        alunos: s.alunos.map((a) => ({ ...a, turmaIds: (a.turmaIds || []).filter((x) => x !== id) }))
      })),

    // Alunos -----------------------------------------------------------------
    salvarAluno: (a) => {
      const item = { status: 'ativo', turmaIds: [], ...a, id: a.id || newId(), valorMensalidade: centavos(a.valorMensalidade) }
      if (!a.id) item.criadoEm = new Date().toISOString()
      set((s) => {
        const antes = s.alunos.find((x) => x.id === item.id)
        // guarda quando o aluno saiu (para o relatório de alunos)
        if (item.status === 'inativo' && (!antes || antes.status !== 'inativo')) item.inativadoEm = hoje()
        if (item.status !== 'inativo') item.inativadoEm = null
        if (item.status === 'inativo') item.trancamento = null
        return { ...s, alunos: upsert(s.alunos, item) }
      })
      return item.id
    },
    trancarAluno: (id, opcoes) =>
      set((s) => ({ ...s, alunos: s.alunos.map((a) => (a.id === id ? trancar(a, s.lancamentos, opcoes) : a)) })),
    destrancarAluno: (id) => set((s) => ({ ...s, alunos: s.alunos.map((a) => (a.id === id ? destrancar(a) : a)) })),

    // Lista de espera ------------------------------------------------------------
    salvarEspera: (e) => {
      const item = { ...e, id: e.id || newId(), criadoEm: e.criadoEm || new Date().toISOString() }
      set((s) => ({ ...s, espera: upsert(s.espera, item) }))
      return item.id
    },
    tirarDaEspera: (id) => set((s) => ({ ...s, espera: s.espera.filter((e) => e.id !== id) })),
    excluirEspera: (id) => apagando((s) => ({ ...s, espera: s.espera.filter((e) => e.id !== id) })),

    excluirAluno: (id) =>
      apagando((s) => ({
        ...s,
        alunos: s.alunos.filter((a) => a.id !== id),
        reposicoes: s.reposicoes.filter((r) => r.alunoId !== id)
      })),

    // Mensalidades (ciclo de 30 dias) ---------------------------------------------
    /** Registra o pagamento e devolve o id do lançamento (para mostrar o recibo). */
    receberMensalidade: ({ alunoId, valor, forma, data, meses = 1, obs = '', extratoId }) => {
      const id = newId()
      set((s) => {
        const aluno = s.alunos.find((a) => a.id === alunoId)
        if (!aluno) return s
        const { de, ate } = periodoDoPagamento(s.config, vencimentoDoAluno(aluno, s.lancamentos), data, meses)
        return novoLancamento(s, {
          id,
          tipo: 'entrada',
          categoria: 'mensalidade',
          valor,
          forma,
          data,
          descricao: descricaoMensalidade(aluno, de, ate) + (meses > 1 ? ` (${meses} meses)` : ''),
          obs,
          extratoId,
          ref: { tipo: 'mensalidade', alunoId, de, ate, meses }
        }).state
      })
      return { id }
    },
    /** Guarda que o lembrete foi enviado (tipo: antes, hoje ou atrasado; para qual vencimento). */
    registrarLembrete: (alunoId, tipo = 'antes', vencimento = null) =>
      set((s) => ({
        ...s,
        alunos: s.alunos.map((a) => (a.id === alunoId ? { ...a, ultimoLembrete: hoje(), lembretes: [...(a.lembretes || []).slice(-30), { data: hoje(), tipo, vencimento }] } : a))
      })),

    /** Marca que a arena já procurou o aluno que está faltando (some da lista por 7 dias). */
    registrarContatoFalta: (alunoId) => set((s) => ({ ...s, alunos: s.alunos.map((a) => (a.id === alunoId ? { ...a, contatoFalta: hoje() } : a)) })),

    // Financeiro -------------------------------------------------------------
    registrarPagamento: ({ ref, valor, forma, data, categoria, descricao, extratoId }) => {
      const id = newId()
      set((s) => novoLancamento(s, { id, tipo: 'entrada', categoria, valor, forma, data: data || hoje(), descricao, ref, extratoId }).state)
      return { id }
    },
    salvarLancamento: (l) => {
      if (l.id) {
        set((s) => (s.lancamentos.some((x) => x.id === l.id) ? { ...s, lancamentos: s.lancamentos.map((x) => (x.id === l.id ? { ...x, ...l, valor: centavos(l.valor) } : x)) } : novoLancamento(s, l).state))
        return { id: l.id }
      }
      const id = newId()
      set((s) => novoLancamento(s, { ...l, id }).state)
      return { id }
    },
    excluirLancamento: (id) => apagando((s) => ({ ...s, lancamentos: s.lancamentos.filter((l) => l.id !== id) })),

    // Contas a pagar ---------------------------------------------------------
    salvarConta: (c) => {
      const item = { ativa: true, recorrente: true, ...c, id: c.id || newId(), valor: centavos(c.valor) }
      if (!c.id) item.criadoEm = new Date().toISOString()
      set((s) => ({ ...s, contas: upsert(s.contas, item) }))
      return item.id
    },
    excluirConta: (id) => apagando((s) => ({ ...s, contas: s.contas.filter((c) => c.id !== id) })),
    pagarConta: ({ contaId, competencia, valor, forma, data, extratoId }) =>
      set((s) => {
        const conta = s.contas.find((c) => c.id === contaId)
        if (!conta) return s
        return novoLancamento(s, {
          tipo: 'saida',
          categoria: conta.categoria,
          valor,
          forma,
          data,
          descricao: conta.recorrente ? `${conta.descricao} (${fmtCompetenciaCurta(competencia)})` : conta.descricao,
          extratoId,
          ref: { tipo: 'conta', id: conta.id, competencia }
        }).state
      }),

    // Professores ----------------------------------------------------------------
    salvarProfessor: (p) => {
      const item = { modo: 'aula', valorAula: 0, valorHora: 0, fixoMensal: 0, ...p, id: p.id || newId() }
      set((s) => ({ ...s, professores: upsert(s.professores, item) }))
      return item.id
    },
    excluirProfessor: (id) => apagando((s) => ({ ...s, professores: s.professores.filter((p) => p.id !== id) })),
    pagarProfessor: ({ professorId, competencia, valor, forma, data, descricao }) =>
      set((s) => novoLancamento(s, { tipo: 'saida', categoria: 'professores', valor, forma, data, descricao, ref: { tipo: 'professor', id: professorId, competencia } }).state),

    // Aluguéis de quadra (registro financeiro) --------------------------------------
    salvarAluguel: (a) => {
      const item = { status: 'ativo', ...a, id: a.id || newId(), valor: centavos(a.valor) }
      if (!a.id) item.criadoEm = new Date().toISOString()
      set((s) => ({ ...s, alugueis: upsert(s.alugueis, item) }))
      return item
    },
    cancelarAluguel: (id) => set((s) => ({ ...s, alugueis: s.alugueis.map((a) => (a.id === id ? { ...a, status: 'cancelado' } : a)) })),
    reativarAluguel: (id) => set((s) => ({ ...s, alugueis: s.alugueis.map((a) => (a.id === id ? { ...a, status: 'ativo' } : a)) })),
    excluirAluguel: (id) =>
      apagando((s) => ({ ...s, alugueis: s.alugueis.filter((a) => a.id !== id), lancamentos: s.lancamentos.filter((l) => l.ref?.id !== id) })),

    // Aulas experimentais e avulsas -------------------------------------------
    salvarExtra: (e) => {
      const item = { status: 'agendada', ...e, id: e.id || newId(), valor: centavos(e.valor) }
      if (!e.id) item.criadoEm = new Date().toISOString()
      set((s) => ({ ...s, extras: upsert(s.extras, item) }))
      return item.id
    },
    excluirExtra: (id) => apagando((s) => ({ ...s, extras: s.extras.filter((e) => e.id !== id), lancamentos: s.lancamentos.filter((l) => l.ref?.id !== id) })),

    // Presença e reposições ---------------------------------------------------
    marcarPresenca: (turmaId, data, alunoId, status) => set((s) => aplicarPresenca(s, turmaId, data, alunoId, status)),
    criarReposicao: (dados) => set((s) => ({ ...s, reposicoes: [novaReposicao(s.config, dados), ...s.reposicoes] })),
    salvarReposicao: (r) => set((s) => ({ ...s, reposicoes: upsert(s.reposicoes, r) })),
    agendarReposicao: (id, turmaId, data) =>
      set((s) => ({ ...s, reposicoes: s.reposicoes.map((r) => (r.id === id ? { ...r, status: 'agendada', reposTurmaId: turmaId, reposData: data } : r)) })),
    desagendarReposicao: (id) =>
      set((s) => ({ ...s, reposicoes: s.reposicoes.map((r) => (r.id === id ? { ...r, status: 'pendente', reposTurmaId: null, reposData: null } : r)) })),
    statusReposicao: (id, status) => set((s) => ({ ...s, reposicoes: s.reposicoes.map((r) => (r.id === id ? { ...r, status } : r)) })),
    excluirReposicao: (id) => apagando((s) => ({ ...s, reposicoes: s.reposicoes.filter((r) => r.id !== id) })),

    // Cancelamento de aula ------------------------------------------------------
    cancelarAula: (turmaId, data, motivo, gerarReposicao) => set((s) => aplicarCancelamentoAula(s, turmaId, data, motivo, gerarReposicao)),
    reativarAula: (cancelamentoId) => set((s) => desfazerCancelamentoAula(s, cancelamentoId)),

    // Dados ----------------------------------------------------------------------
    importar: (obj) => {
      anterior.current = getState()
      setState(normalizarEstado(obj))
    },
    resetar: () => {
      anterior.current = getState()
      setState(estadoInicial())
    },
    desfazer: () => {
      if (!anterior.current) return false
      setState(anterior.current)
      anterior.current = null
      return true
    },
    marcarBackup: () => set((s) => ({ ...s, ultimoBackup: hoje() })),
    carregarExemplo: () =>
      setState((s) => {
        const demo = dadosDeExemplo()
        return normalizarEstado({ ...demo, exemplo: true, config: { ...demo.config, tema: s.config.tema } })
      })
  }
}

export function ArenaProvider({ children }) {
  const [state, setState] = useState(null) // null enquanto carrega
  const [erroSalvar, setErroSalvar] = useState(false)
  const ref = useRef(state)
  ref.current = state
  const anterior = useRef(null)
  const deFora = useRef(false)
  const idAba = useRef(newId())
  const ultimoSalvo = useRef(null)
  const diaDaCopia = useRef(null)

  // Cópia automática do dia: guarda como os dados estavam antes da primeira mudança do dia
  const copiaDoDia = (base) => {
    const dia = hoje()
    if (diaDaCopia.current === dia || !base || !(base.alunos.length || base.lancamentos.length)) return
    diaDaCopia.current = dia
    gravarCopiaDoDia(base, dia)
  }

  // Carrega os dados e guarda a cópia automática do dia
  useEffect(() => {
    let vivo = true
    carregar().then((inicial) => {
      if (!vivo) return
      ultimoSalvo.current = inicial
      setState(inicial)
      copiaDoDia(inicial)
    })
    return () => {
      vivo = false
    }
  }, [])

  // Salva (com um pequeno atraso para juntar várias mudanças) e avisa as outras abas
  useEffect(() => {
    if (!state) return
    if (deFora.current) {
      deFora.current = false
      return
    }
    const t = setTimeout(async () => {
      copiaDoDia(ultimoSalvo.current?.alunos.length || ultimoSalvo.current?.lancamentos.length ? ultimoSalvo.current : state)
      const onde = await gravarEstado(state)
      if (onde) ultimoSalvo.current = state
      setErroSalvar(onde === null)
      if (onde && canal) canal.postMessage({ tipo: 'salvo', aba: idAba.current })
    }, 250)
    return () => clearTimeout(t)
  }, [state])

  // Ao fechar/esconder o app, grava na hora
  useEffect(() => {
    const salvarAgora = () => ref.current && gravarEstado(ref.current)
    const onVis = () => document.visibilityState === 'hidden' && salvarAgora()
    window.addEventListener('pagehide', salvarAgora)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('pagehide', salvarAgora)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // Outra aba do mesmo aparelho salvou: recarrega
  useEffect(() => {
    if (!canal) return
    const onMsg = async (e) => {
      if (e.data?.tipo !== 'salvo' || e.data.aba === idAba.current) return
      const salvo = await lerEstadoSalvo()
      if (salvo) {
        deFora.current = true
        setState(normalizarEstado(salvo))
      }
    }
    canal.addEventListener('message', onMsg)
    return () => canal.removeEventListener('message', onMsg)
  }, [])

  const acoes = useMemo(() => criarAcoes(setState, () => ref.current, anterior), [])
  const idx = useMemo(() => (state ? indicePagamentos(state.lancamentos) : new Map()), [state?.lancamentos])
  const value = useMemo(() => ({ state, idx, erroSalvar, ...acoes }), [state, idx, erroSalvar, acoes])

  if (!state)
    return (
      <div className="splash" role="status">
        <div className="splash-ponto" />
        <span>Abrindo a arena...</span>
      </div>
    )
  return <ArenaCtx.Provider value={value}>{children}</ArenaCtx.Provider>
}

export function useArena() {
  return useContext(ArenaCtx)
}
