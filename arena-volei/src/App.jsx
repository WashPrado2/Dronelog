import { useEffect, useState } from 'react'
import { CalendarDays, House, Lock, Plus, Settings, Users, Volleyball, Wallet } from 'lucide-react'
import { ArenaProvider, useArena } from './store.jsx'
import { UiProvider, useUi } from './app-context.jsx'
import { Inicio } from './screens/Inicio.jsx'
import { Agenda } from './screens/Agenda.jsx'
import { Aulas } from './screens/Aulas.jsx'
import { Alunos } from './screens/Alunos.jsx'
import { Financeiro } from './screens/Financeiro.jsx'
import { Ajustes } from './screens/Ajustes.jsx'
import { NovoRapido } from './sheets/NovoRapido.jsx'
import logo from './assets/logo.svg'
import { emMoldura } from './lib/utils.js'
import { AcessoProvider, Bloqueio, useAcesso } from './components/Bloqueio.jsx'
import { ConfirmSheet } from './components/ui.jsx'
import { acessoAtual, apagarAcesso } from './lib/acesso.js'

// tema definido por quem hospeda a página (link de teste), para restaurar no modo automático
const temaInicial = document.documentElement.getAttribute('data-theme')

const NAV = [
  { id: 'inicio', label: 'Início', icon: House },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'aulas', label: 'Aulas', icon: Volleyball },
  { id: 'alunos', label: 'Alunos', icon: Users },
  { id: 'financeiro', label: 'Caixa', icon: Wallet }
]

const TELAS = { inicio: Inicio, agenda: Agenda, aulas: Aulas, alunos: Alunos, financeiro: Financeiro, ajustes: Ajustes }

function useTema(tema) {
  useEffect(() => {
    if (tema === 'light' || tema === 'dark') document.documentElement.setAttribute('data-theme', tema)
    else if (temaInicial) document.documentElement.setAttribute('data-theme', temaInicial)
    else document.documentElement.removeAttribute('data-theme')
  }, [tema])
}

function Janelas() {
  const { sheets, fecharSheet, toast } = useUi()
  return (
    <>
      {sheets.map((s) => (
        <div
          key={s.id + (s.v || 0)}
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fecharSheet()
          }}
        >
          {s.render()}
        </div>
      ))}
      {toast && (
        <div key={toast.id} className={`toast ${toast.tipo === 'erro' ? 'erro' : ''}`} role="status">
          {toast.msg}
        </div>
      )}
    </>
  )
}

function Arena() {
  const { state, erroSalvar, resetar } = useArena()
  const { rota, navegar, abrirSheet } = useUi()
  const { bloquear } = useAcesso()
  const Tela = TELAS[rota.tela] || Inicio

  useEffect(() => {
    document.title = state.config.nomeArena || 'Arena Vôlei'
  }, [state.config.nomeArena])

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => navegar('inicio')}>
          <img src={logo} alt="" className="brand-logo" />
          <div style={{ minWidth: 0 }}>
            <div className="brand-name ellipsis">{state.config.nomeArena}</div>
            <div className="brand-sub">Gestão da arena</div>
          </div>
        </button>
        <button className="round-btn gold" onClick={() => abrirSheet(() => <NovoRapido />)} aria-label="Novo lançamento" title="Novo lançamento">
          <Plus size={22} strokeWidth={2.6} />
        </button>
        <button className="round-btn" onClick={() => navegar('ajustes')} aria-label="Ajustes" title="Ajustes">
          <Settings size={19} />
        </button>
        <button className="round-btn" onClick={bloquear} aria-label="Bloquear o app" title="Bloquear o app">
          <Lock size={18} />
        </button>
      </header>

      {erroSalvar && (
        <div className="alert alert-danger" style={{ margin: '0 16px 10px' }}>
          {emMoldura
            ? 'Este navegador não está guardando os dados: o que você lançar some ao recarregar a página.'
            : 'Não foi possível salvar os dados neste aparelho (memória cheia ou navegação privada). Faça um backup em Ajustes.'}
        </div>
      )}

      {state.exemplo && rota.tela !== 'ajustes' && (
        <div className="alert alert-gold" style={{ margin: '0 16px 14px', alignItems: 'center' }}>
          <div className="grow">
            <b>Dados de exemplo.</b> Alunos, aulas e valores são fictícios. Mexa à vontade.
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              resetar()
              navegar('inicio')
            }}
          >
            Começar do zero
          </button>
        </div>
      )}

      <main className="content">
        <Tela key={rota.tela} />
      </main>

      <nav className="dock" aria-label="Navegação principal">
        {NAV.map((n) => {
          const Icon = n.icon
          const on = rota.tela === n.id
          return (
            <button key={n.id} className={`dock-btn ${on ? 'on' : ''}`} onClick={() => navegar(n.id)} aria-current={on ? 'page' : undefined} aria-label={n.label} title={n.label}>
              <Icon size={21} strokeWidth={on ? 2.5 : 2} />
              <span className="lbl">{n.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

function Raiz() {
  const { state, resetar } = useArena()
  const { abrirSheet, fecharTodas, navegar } = useUi()
  const [acesso, setAcesso] = useState(acessoAtual)
  const [liberado, setLiberado] = useState(false)
  useTema(state.config.tema)

  const bloquear = () => {
    fecharTodas()
    setAcesso(acessoAtual())
    setLiberado(false)
  }

  // bloqueia sozinho depois de um tempo sem uso
  useEffect(() => {
    const min = Number(acesso?.autoMin) || 0
    if (!liberado || !min) return
    let t
    const reiniciar = () => {
      clearTimeout(t)
      t = setTimeout(bloquear, min * 60000)
    }
    const eventos = ['pointerdown', 'keydown', 'scroll']
    eventos.forEach((e) => window.addEventListener(e, reiniciar, { passive: true }))
    reiniciar()
    return () => {
      clearTimeout(t)
      eventos.forEach((e) => window.removeEventListener(e, reiniciar))
    }
  }, [liberado, acesso?.autoMin]) // eslint-disable-line react-hooks/exhaustive-deps

  const esqueci = () =>
    abrirSheet(() => (
      <ConfirmSheet
        title="Esqueceu a senha?"
        message="Sem a senha não dá para abrir o app. Neste aparelho, a saída é apagar os dados e criar uma senha nova (depois você pode restaurar um backup). Quando o app estiver na nuvem, a senha poderá ser recuperada pelo e-mail."
        confirmLabel="Apagar dados e criar nova senha"
        danger
        onConfirm={() => {
          resetar()
          apagarAcesso()
          setAcesso(null)
          navegar('inicio')
        }}
      />
    ))

  return (
    <AcessoProvider value={{ bloquear, atualizarAcesso: () => setAcesso(acessoAtual()) }}>
      {liberado ? (
        <Arena />
      ) : (
        <Bloqueio
          key={acesso ? 'entrar' : 'criar'}
          modo={acesso ? 'entrar' : 'criar'}
          tamanho={acesso?.tamanho || 4}
          nomeArena={state.config.nomeArena}
          onLiberar={() => {
            setAcesso(acessoAtual())
            setLiberado(true)
          }}
          onEsqueci={esqueci}
        />
      )}
      <Janelas />
    </AcessoProvider>
  )
}

export default function App() {
  return (
    <ArenaProvider>
      <UiProvider>
        <Raiz />
      </UiProvider>
    </ArenaProvider>
  )
}
