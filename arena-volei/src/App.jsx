import { useEffect } from 'react'
import { CalendarDays, House, Plus, Settings, Users, Volleyball, Wallet } from 'lucide-react'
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

// tema definido por quem hospeda a página (link de teste), para restaurar no modo automático
const temaInicial = document.documentElement.getAttribute('data-theme')

const NAV = [
  { id: 'inicio', label: 'Início', icon: House },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'aulas', label: 'Aulas', icon: Volleyball },
  { id: 'alunos', label: 'Alunos', icon: Users },
  { id: 'financeiro', label: 'Financeiro', icon: Wallet }
]

const TELAS = { inicio: Inicio, agenda: Agenda, aulas: Aulas, alunos: Alunos, financeiro: Financeiro, ajustes: Ajustes }

function Shell() {
  const { state, erroSalvar, resetar } = useArena()
  const { rota, navegar, sheets, fecharSheet, abrirSheet, toast } = useUi()
  const Tela = TELAS[rota.tela] || Inicio

  useEffect(() => {
    const tema = state.config.tema
    if (tema === 'light' || tema === 'dark') document.documentElement.setAttribute('data-theme', tema)
    else if (temaInicial) document.documentElement.setAttribute('data-theme', temaInicial)
    else document.documentElement.removeAttribute('data-theme')
  }, [state.config.tema])

  useEffect(() => {
    document.title = state.config.nomeArena || 'Arena Vôlei'
  }, [state.config.nomeArena])

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => navegar('inicio')}>
          <img src={logo} alt="" className="brand-logo" />
          <div style={{ minWidth: 0 }}>
            <div className="brand-name ellipsis">{state.config.nomeArena}</div>
            <div className="brand-sub">Gestão da arena</div>
          </div>
        </button>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <NovoRapido />)} aria-label="Novo lançamento">
            <Plus size={18} strokeWidth={2.6} /> Novo
          </button>
          <button className={`icon-btn ${rota.tela === 'ajustes' ? '' : 'plain'}`} onClick={() => navegar('ajustes')} aria-label="Ajustes">
            <Settings size={20} />
          </button>
        </div>
      </header>

      {erroSalvar && (
        <div className="alert alert-danger" style={{ margin: '0 16px 8px' }}>
          {emMoldura
            ? 'Este navegador não está guardando os dados: o que você lançar some ao recarregar a página.'
            : 'Não foi possível salvar os dados neste aparelho (memória cheia ou navegação privada). Faça um backup em Ajustes.'}
        </div>
      )}

      {state.exemplo && rota.tela !== 'ajustes' && (
        <div className="alert alert-info" style={{ margin: '0 16px 12px', alignItems: 'center' }}>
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

      <nav className="bottomnav" aria-label="Navegação principal">
        <div className="bottomnav-inner">
          {NAV.map((n) => {
            const Icon = n.icon
            const on = rota.tela === n.id
            return (
              <button key={n.id} className={`navbtn ${on ? 'on' : ''}`} onClick={() => navegar(n.id)} aria-current={on ? 'page' : undefined}>
                <Icon size={22} strokeWidth={on ? 2.4 : 2} />
                {n.label}
              </button>
            )
          })}
        </div>
      </nav>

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
    </div>
  )
}

export default function App() {
  return (
    <ArenaProvider>
      <UiProvider>
        <Shell />
      </UiProvider>
    </ArenaProvider>
  )
}
