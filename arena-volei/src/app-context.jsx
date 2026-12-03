// Contexto da interface: navegação entre telas, janelas (sheets) e avisos (toast).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { emMoldura } from './lib/utils.js'

// Dentro de outra página (link de teste) o histórico do navegador não é do app.
const usarHistorico = !emMoldura

const UiCtx = createContext(null)

export function UiProvider({ children }) {
  const [rota, setRota] = useState({ tela: 'inicio', params: {} })
  const [sheets, setSheets] = useState([])
  const [toast, setToast] = useState(null)
  const timer = useRef(null)
  const sheetsRef = useRef(sheets)
  sheetsRef.current = sheets

  /** Aviso rápido no topo. Com { desfazer: true } mostra o botão "Desfazer" por alguns segundos. */
  const avisar = useCallback((msg, tipo = 'ok', opcoes = {}) => {
    clearTimeout(timer.current)
    setToast({ msg, tipo, desfazer: !!opcoes.desfazer, id: Date.now() })
    timer.current = setTimeout(() => setToast(null), opcoes.desfazer ? 6000 : 2600)
  }, [])
  const fecharAviso = useCallback(() => setToast(null), [])

  // As janelas acompanham o histórico do navegador, para o botão "voltar" do
  // celular fechar a janela de cima em vez de sair do app.
  const fecharSheet = useCallback((n = 1) => {
    const qtd = Math.min(n, sheetsRef.current.length)
    if (!qtd) return
    if (usarHistorico && window.history.state?.sheet) window.history.go(-qtd)
    else setSheets((s) => s.slice(0, -qtd))
  }, [])

  const abrirSheet = useCallback((render) => {
    const id = Math.random().toString(36).slice(2)
    setSheets((s) => [...s, { id, render }])
    if (usarHistorico) {
      try {
        window.history.pushState({ sheet: id }, '')
      } catch {
        /* sem histórico: as janelas fecham só pelo X */
      }
    }
  }, [])

  // Substitui a janela de cima por outra (ex.: menu "+" abrindo um formulário)
  const trocarSheet = useCallback((render) => {
    setSheets((s) => (s.length ? [...s.slice(0, -1), { ...s[s.length - 1], render, v: (s[s.length - 1].v || 0) + 1 }] : s))
  }, [])

  const fecharTodas = useCallback(() => fecharSheet(sheetsRef.current.length), [fecharSheet])

  useEffect(() => {
    const onPop = (e) => {
      const topo = e.state?.sheet
      setSheets((s) => {
        if (!topo) return []
        const i = s.findIndex((x) => x.id === topo)
        return i >= 0 ? s.slice(0, i + 1) : []
      })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    document.body.style.overflow = sheets.length ? 'hidden' : ''
  }, [sheets.length])

  // Telas principais trocam a rota; páginas de detalhe (ex.: aluno) empilham e voltam.
  const pilha = useRef([])
  const navegar = useCallback((tela, params = {}) => {
    pilha.current = []
    setRota({ tela, params })
    window.scrollTo({ top: 0 })
  }, [])

  const rotaRef = useRef(rota)
  rotaRef.current = rota
  const abrirPagina = useCallback((tela, params = {}) => {
    pilha.current = [...pilha.current, { ...rotaRef.current, scroll: window.scrollY }]
    setRota({ tela, params })
    window.scrollTo({ top: 0 })
  }, [])

  const voltar = useCallback(() => {
    const anterior = pilha.current[pilha.current.length - 1]
    pilha.current = pilha.current.slice(0, -1)
    setRota(anterior || { tela: 'inicio', params: {} })
    setTimeout(() => window.scrollTo({ top: anterior?.scroll || 0 }), 0)
  }, [])

  /** Abre a página do aluno a partir de qualquer lugar (fecha as janelas abertas). */
  const abrirAluno = useCallback(
    (id) => {
      if (sheetsRef.current.length) fecharSheet(sheetsRef.current.length)
      abrirPagina('aluno', { id })
    },
    [abrirPagina, fecharSheet]
  )

  const value = useMemo(
    () => ({ rota, navegar, abrirPagina, voltar, abrirAluno, abrirSheet, trocarSheet, fecharSheet, fecharTodas, avisar, fecharAviso, sheets, toast }),
    [rota, navegar, abrirPagina, voltar, abrirAluno, abrirSheet, trocarSheet, fecharSheet, fecharTodas, avisar, fecharAviso, sheets, toast]
  )
  return <UiCtx.Provider value={value}>{children}</UiCtx.Provider>
}

export function useUi() {
  return useContext(UiCtx)
}
