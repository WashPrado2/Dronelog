// Estado do app (reservas, bloqueios e ajustes). No protótipo fica guardado neste aparelho;
// na versão final, o mesmo estado mora no servidor e todos (clientes e arena) veem igual.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { estadoDeExemplo } from './lib/demo.js'
import * as R from './lib/reservas.js'

const CHAVE = 'arena_reservas_v1'
const CHAVE_CLIENTE = 'arena_reservas_cliente'

function ler(chave) {
  try {
    const raw = localStorage.getItem(chave)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
    return true
  } catch {
    return false
  }
}

const Ctx = createContext(null)

export function ReservasProvider({ children }) {
  const [state, setState] = useState(() => {
    const salvo = ler(CHAVE)
    return salvo ? R.normalizarEstado(salvo) : estadoDeExemplo()
  })
  const [cliente, setClienteState] = useState(() => ler(CHAVE_CLIENTE) || { nome: '', tel: '' })
  const [agora, setAgora] = useState(Date.now())
  const ref = useRef(state)
  ref.current = state

  useEffect(() => {
    gravar(CHAVE, state)
  }, [state])

  // relógio: libera horários de Pix não pago e atualiza contagens
  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now()
      setAgora(n)
      setState((s) => R.expirar(s, n))
    }, 15000)
    return () => clearInterval(t)
  }, [])

  // outra aba do mesmo aparelho mudou os dados (ex.: cliente numa aba, arena na outra)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === CHAVE && e.newValue) {
        try {
          setState(R.normalizarEstado(JSON.parse(e.newValue)))
        } catch {
          /* ignora */
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  /** Roda uma regra ({ ok, estado, erro }) e guarda o novo estado se deu certo. */
  const aplicar = useCallback((fn) => {
    const n = Date.now()
    const res = fn(R.expirar(ref.current, n), n)
    if (res?.ok && res.estado) {
      ref.current = res.estado
      setState(res.estado)
    }
    setAgora(n)
    return res
  }, [])

  const setCliente = useCallback((c) => {
    setClienteState(c)
    gravar(CHAVE_CLIENTE, c)
  }, [])

  const acoes = useMemo(
    () => ({
      reservar: (p) => aplicar((s, n) => R.reservar(s, p, n)),
      reservarNoBalcao: (p) => aplicar((s, n) => R.reservarNoBalcao(s, p, n)),
      pagar: (id, valor, forma) => aplicar((s, n) => R.registrarPagamento(s, id, { valor, forma }, n)),
      cancelar: (id, opcoes) => aplicar((s, n) => R.cancelar(s, id, opcoes, n)),
      devolvido: (id) => aplicar((s, n) => R.marcarDevolucao(s, id, n)),
      checkin: (id) => aplicar((s, n) => R.fazerCheckin(s, id, n)),
      pedirEvento: (p) => aplicar((s, n) => R.pedirEvento(s, p, n)),
      aprovarEvento: (id, p) => aplicar((s, n) => R.aprovarEvento(s, id, p, n)),
      recusarEvento: (id, motivo) => aplicar((s, n) => R.recusarEvento(s, id, motivo, n)),
      bloquear: (p) => aplicar((s, n) => R.bloquear(s, p, n)),
      desbloquear: (id) => aplicar((s) => R.desbloquear(s, id)),
      salvarConfig: (mudancas) => aplicar((s) => ({ ok: true, estado: { ...s, config: { ...s.config, ...mudancas } } })),
      carregarExemplo: () => aplicar(() => ({ ok: true, estado: estadoDeExemplo() })),
      zerar: () => aplicar((s) => ({ ok: true, estado: { ...R.estadoVazio(), config: { ...s.config, liberados: [], aulasFixas: s.config.aulasFixas } } }))
    }),
    [aplicar]
  )

  const value = useMemo(() => ({ state, agora, cliente, setCliente, ...acoes }), [state, agora, cliente, setCliente, acoes])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useReservas() {
  return useContext(Ctx)
}
