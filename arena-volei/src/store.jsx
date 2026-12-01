// Estado do app + ações. Os dados ficam salvos no próprio aparelho (localStorage).
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  aplicarCancelamentoAula,
  aplicarPresenca,
  descricaoAluguel,
  expirarReservasPendentes,
  importarPedidos,
  montarVitrine,
  statusDoPedido,
  desfazerCancelamentoAula,
  estadoInicial,
  indicePagamentos,
  mensalidadesAGerar,
  normalizarEstado,
  novaReposicao
} from './lib/domain.js'
import { centavos, hoje, newId } from './lib/utils.js'
import { dadosDeExemplo } from './lib/demo.js'
import { CHAVE_PEDIDOS, CHAVE_VITRINE, gravarJSON, lerJSON } from './lib/canal-reservas.js'

const STORAGE_KEY = 'arena_volei_v2'
const CHAVE_ANTIGA = 'arena_volei_v1'
const ArenaCtx = createContext(null)

function carregar() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return normalizarEstado(JSON.parse(raw))
    // dados da versão anterior: mantém tudo e passa a usar o visual novo
    const antigo = localStorage.getItem(CHAVE_ANTIGA)
    if (antigo) {
      const obj = JSON.parse(antigo)
      if (obj.exemplo) return { ...dadosDeExemplo(), exemplo: true }
      if (obj.config?.tema === 'auto') obj.config.tema = 'dark'
      return normalizarEstado(obj)
    }
  } catch {
    /* armazenamento indisponível: segue sem dados salvos */
  }
  return import.meta.env.VITE_MODO_TESTE ? { ...dadosDeExemplo(), exemplo: true } : estadoInicial()
}


const upsert = (lista, item) => (lista.some((x) => x.id === item.id) ? lista.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [item, ...lista])

function criarAcoes(setState, getState) {
  const set = (fn) => setState((s) => fn(s))

  return {
    salvarConfig: (patch) => set((s) => ({ ...s, config: { ...s.config, ...patch } })),

    // Turmas -----------------------------------------------------------------
    salvarTurma: (t) => {
      const item = { ativa: true, ...t, id: t.id || newId() }
      set((s) => ({ ...s, turmas: upsert(s.turmas, item) }))
      return item.id
    },
    excluirTurma: (id) =>
      set((s) => ({
        ...s,
        turmas: s.turmas.filter((t) => t.id !== id),
        alunos: s.alunos.map((a) => ({ ...a, turmaIds: (a.turmaIds || []).filter((x) => x !== id) }))
      })),

    // Alunos -----------------------------------------------------------------
    salvarAluno: (a, { gerarMensalidadeComp } = {}) => {
      const item = { status: 'ativo', turmaIds: [], ...a, id: a.id || newId(), valorMensalidade: centavos(a.valorMensalidade) }
      if (!a.id) item.criadoEm = new Date().toISOString()
      set((s) => {
        let next = { ...s, alunos: upsert(s.alunos, item) }
        if (gerarMensalidadeComp) {
          const novas = mensalidadesAGerar(next, gerarMensalidadeComp).filter((m) => m.alunoId === item.id)
          next = { ...next, mensalidades: [...novas, ...next.mensalidades] }
        }
        return next
      })
      return item.id
    },
    excluirAluno: (id) =>
      set((s) => ({
        ...s,
        alunos: s.alunos.filter((a) => a.id !== id),
        mensalidades: s.mensalidades.filter((m) => m.alunoId !== id),
        reposicoes: s.reposicoes.filter((r) => r.alunoId !== id)
      })),

    // Mensalidades -----------------------------------------------------------
    gerarMensalidades: (comp) => {
      const novas = mensalidadesAGerar(getState(), comp)
      if (novas.length) set((s) => ({ ...s, mensalidades: [...novas, ...s.mensalidades] }))
      return novas.length
    },
    salvarMensalidade: (m) => set((s) => ({ ...s, mensalidades: upsert(s.mensalidades, { ...m, id: m.id || newId(), valor: centavos(m.valor) }) })),
    excluirMensalidade: (id) =>
      set((s) => ({ ...s, mensalidades: s.mensalidades.filter((m) => m.id !== id), lancamentos: s.lancamentos.filter((l) => l.ref?.id !== id) })),

    // Financeiro -------------------------------------------------------------
    registrarPagamento: ({ ref, valor, forma, data, categoria, descricao }) =>
      set((s) => ({
        ...s,
        lancamentos: [
          { id: newId(), tipo: 'entrada', categoria, valor: centavos(valor), forma, data: data || hoje(), descricao, ref, criadoEm: new Date().toISOString() },
          ...s.lancamentos
        ]
      })),
    salvarLancamento: (l) => {
      const item = { ...l, id: l.id || newId(), valor: centavos(l.valor) }
      if (!l.id) item.criadoEm = new Date().toISOString()
      set((s) => ({ ...s, lancamentos: upsert(s.lancamentos, item) }))
    },
    excluirLancamento: (id) => set((s) => ({ ...s, lancamentos: s.lancamentos.filter((l) => l.id !== id) })),

    // Aluguéis ---------------------------------------------------------------
    salvarAlugueis: (lista) =>
      set((s) => {
        let alugueis = s.alugueis
        for (const a of lista) {
          const item = { status: 'ativo', ...a, id: a.id || newId(), valor: centavos(a.valor) }
          if (!a.id) item.criadoEm = new Date().toISOString()
          alugueis = upsert(alugueis, item)
        }
        return { ...s, alugueis }
      }),
    cancelarAluguel: (id) => set((s) => ({ ...s, alugueis: s.alugueis.map((a) => (a.id === id ? { ...a, status: 'cancelado' } : a)) })),
    reativarAluguel: (id) => set((s) => ({ ...s, alugueis: s.alugueis.map((a) => (a.id === id ? { ...a, status: 'ativo' } : a)) })),
    excluirAluguel: (id) =>
      set((s) => ({ ...s, alugueis: s.alugueis.filter((a) => a.id !== id), lancamentos: s.lancamentos.filter((l) => l.ref?.id !== id) })),

    // Reservas feitas pelo cliente na página pública ---------------------------
    criarReservaOnline: ({ quadraId, data, hora, duracao, cliente, telefone, valor, valorCobrado, metodo }) => {
      const s0 = getState()
      const id = newId()
      const prazo = Number(s0.config.reservaOnline.prazoPagamentoMin) || 15
      const item = {
        id,
        quadraId,
        data,
        hora,
        duracao,
        cliente: cliente.trim(),
        telefone,
        valor: centavos(valor),
        status: 'aguardando',
        origem: 'online',
        obs: '',
        criadoEm: new Date().toISOString(),
        online: { metodo, valorCobrado: centavos(valorCobrado), expiraEm: Date.now() + prazo * 60000, txid: 'RES' + id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-12) }
      }
      set((s) => ({ ...s, alugueis: [item, ...s.alugueis] }))
      return item
    },
    /** Cliente disse que já pagou o Pix: segura o horário por mais 2h até a arena conferir. */
    clienteInformouPagamento: (id) =>
      set((s) => ({
        ...s,
        alugueis: s.alugueis.map((a) => (a.id === id && a.status === 'aguardando' ? { ...a, online: { ...a.online, informouPagamento: true, expiraEm: Date.now() + 2 * 3600000 } } : a))
      })),
    confirmarPagamentoOnline: (id, forma) =>
      set((s) => {
        const a = s.alugueis.find((x) => x.id === id)
        if (!a || a.status !== 'aguardando') return s
        const lanc = {
          id: newId(),
          tipo: 'entrada',
          categoria: 'aluguel',
          valor: centavos(a.online?.valorCobrado ?? a.valor),
          forma: forma || a.online?.metodo || 'pix',
          data: hoje(),
          descricao: descricaoAluguel(a, s.config) + ' (online)',
          ref: { tipo: 'aluguel', id: a.id },
          criadoEm: new Date().toISOString()
        }
        return {
          ...s,
          lancamentos: [lanc, ...s.lancamentos],
          alugueis: s.alugueis.map((x) => (x.id === id ? { ...x, status: 'ativo', online: { ...x.online, pagoEm: new Date().toISOString() } } : x))
        }
      }),

    // Aulas experimentais e avulsas -------------------------------------------
    salvarExtra: (e) => {
      const item = { status: 'agendada', ...e, id: e.id || newId(), valor: centavos(e.valor) }
      if (!e.id) item.criadoEm = new Date().toISOString()
      set((s) => ({ ...s, extras: upsert(s.extras, item) }))
      return item.id
    },
    excluirExtra: (id) => set((s) => ({ ...s, extras: s.extras.filter((e) => e.id !== id), lancamentos: s.lancamentos.filter((l) => l.ref?.id !== id) })),

    // Presença e reposições ---------------------------------------------------
    marcarPresenca: (turmaId, data, alunoId, status) => set((s) => aplicarPresenca(s, turmaId, data, alunoId, status)),
    criarReposicao: (dados) => set((s) => ({ ...s, reposicoes: [novaReposicao(s.config, dados), ...s.reposicoes] })),
    salvarReposicao: (r) => set((s) => ({ ...s, reposicoes: upsert(s.reposicoes, r) })),
    agendarReposicao: (id, turmaId, data) =>
      set((s) => ({ ...s, reposicoes: s.reposicoes.map((r) => (r.id === id ? { ...r, status: 'agendada', reposTurmaId: turmaId, reposData: data } : r)) })),
    desagendarReposicao: (id) =>
      set((s) => ({ ...s, reposicoes: s.reposicoes.map((r) => (r.id === id ? { ...r, status: 'pendente', reposTurmaId: null, reposData: null } : r)) })),
    statusReposicao: (id, status) => set((s) => ({ ...s, reposicoes: s.reposicoes.map((r) => (r.id === id ? { ...r, status } : r)) })),
    excluirReposicao: (id) => set((s) => ({ ...s, reposicoes: s.reposicoes.filter((r) => r.id !== id) })),

    // Cancelamento de aula ------------------------------------------------------
    cancelarAula: (turmaId, data, motivo, gerarReposicao) => set((s) => aplicarCancelamentoAula(s, turmaId, data, motivo, gerarReposicao)),
    reativarAula: (cancelamentoId) => set((s) => desfazerCancelamentoAula(s, cancelamentoId)),

    // Dados ----------------------------------------------------------------------
    importar: (obj) => setState(normalizarEstado(obj)),
    resetar: () => setState(estadoInicial()),
    carregarExemplo: () =>
      setState((s) => {
        const demo = dadosDeExemplo()
        return normalizarEstado({ ...demo, exemplo: true, config: { ...demo.config, tema: s.config.tema } })
      })
  }
}

export function ArenaProvider({ children }) {
  const [state, setState] = useState(carregar)
  const [erroSalvar, setErroSalvar] = useState(false)
  const ref = useRef(state)
  ref.current = state

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      setErroSalvar(false)
    } catch {
      setErroSalvar(true)
    }
  }, [state])

  const acoes = useMemo(() => criarAcoes(setState, () => ref.current), [])

  // Libera horários de reservas online que não foram pagas no prazo
  useEffect(() => {
    const tick = () => setState((s) => expirarReservasPendentes(s))
    tick()
    const t = setInterval(tick, 30000)
    return () => clearInterval(t)
  }, [])

  // Publica a vitrine (só horários ocupados, preços e regras) para a página de reservas
  useEffect(() => {
    gravarJSON(CHAVE_VITRINE, montarVitrine(state))
  }, [state.alugueis, state.turmas, state.cancelamentos, state.config])

  // Traz os pedidos feitos pelos clientes e devolve a eles a situação de cada um
  useEffect(() => {
    const sincronizar = () => {
      const pedidos = lerJSON(CHAVE_PEDIDOS, [])
      if (!Array.isArray(pedidos) || !pedidos.length) return
      const { respostas } = importarPedidos(ref.current, pedidos)
      setState((s) => importarPedidos(s, pedidos).state)
      if (Object.keys(respostas).length) gravarJSON(CHAVE_PEDIDOS, pedidos.map((p) => (respostas[p.id] ? { ...p, status: respostas[p.id] } : p)))
    }
    sincronizar()
    const t = setInterval(sincronizar, 5000)
    const onStorage = (e) => e.key === CHAVE_PEDIDOS && sincronizar()
    window.addEventListener('storage', onStorage)
    return () => {
      clearInterval(t)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  useEffect(() => {
    const pedidos = lerJSON(CHAVE_PEDIDOS, [])
    if (!Array.isArray(pedidos) || !pedidos.length) return
    let mudou = false
    const novos = pedidos.map((p) => {
      const st = statusDoPedido(state.alugueis.find((a) => a.id === p.id))
      if (st && st !== p.status && p.status !== 'recusada') {
        mudou = true
        return { ...p, status: st }
      }
      return p
    })
    if (mudou) gravarJSON(CHAVE_PEDIDOS, novos)
  }, [state.alugueis])

  // Mantém abas/janelas do mesmo navegador sincronizadas (ex.: página de reserva aberta noutra aba)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return
      try {
        setState(normalizarEstado(JSON.parse(e.newValue)))
      } catch {
        /* ignora */
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const idx = useMemo(() => indicePagamentos(state.lancamentos), [state.lancamentos])
  const value = useMemo(() => ({ state, idx, erroSalvar, ...acoes }), [state, idx, erroSalvar, acoes])

  return <ArenaCtx.Provider value={value}>{children}</ArenaCtx.Provider>
}

export function useArena() {
  return useContext(ArenaCtx)
}
