// App de reservas: o site do cliente (reservar, pagar, voucher) e a área da arena (com senha).
import { useEffect, useState } from 'react'
import { CalendarCheck, CalendarDays, Globe, House, LogOut, PartyPopper, ScanLine, Settings, Ticket, Users, UsersRound, Wallet } from 'lucide-react'
import logo from './assets/logo.svg'
import { ReservasProvider, useReservas } from './store.jsx'
import { UiProvider, useUi } from './app-context.jsx'
import { Bloqueio } from './components/Bloqueio.jsx'
import { ConfirmSheet } from './components/ui.jsx'
import { acessoAtual, apagarAcesso } from './lib/acesso.js'
import { pendencias } from './lib/reservas.js'
import { fmtTelefone, linkWhatsApp } from './lib/utils.js'
import { Inicio } from './cliente/Inicio.jsx'
import { Reservar } from './cliente/Reservar.jsx'
import { Evento } from './cliente/Evento.jsx'
import { Minhas } from './cliente/Minhas.jsx'
import { Agenda } from './arena/Agenda.jsx'
import { Conferir } from './arena/Conferir.jsx'
import { AReceber } from './arena/Receber.jsx'
import { Grupos } from './arena/Grupos.jsx'
import { Clientes } from './arena/Clientes.jsx'
import { Ajustes } from './arena/Ajustes.jsx'

function useTema(tema, cor) {
  useEffect(() => {
    if (tema === 'light' || tema === 'dark') document.documentElement.setAttribute('data-theme', tema)
    else document.documentElement.removeAttribute('data-theme')
  }, [tema])
  useEffect(() => {
    if (cor && cor !== 'azul') document.documentElement.setAttribute('data-accent', cor)
    else document.documentElement.removeAttribute('data-accent')
  }, [cor])
}

function Janelas() {
  const { sheets, fecharSheet, toast } = useUi()
  const abertas = sheets.length
  useEffect(() => {
    if (!abertas) return
    const onKey = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) fecharSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [abertas, fecharSheet])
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
          <span>{toast.msg}</span>
        </div>
      )}
    </>
  )
}

function Marca({ sub, onClick }) {
  const { state } = useReservas()
  return (
    <button className="brand" onClick={onClick}>
      <img src={logo} alt="" className="brand-logo" />
      <div style={{ minWidth: 0 }}>
        <div className="brand-name ellipsis">{state.config.nomeArena}</div>
        <div className="brand-sub">{sub}</div>
      </div>
    </button>
  )
}

const TELAS_CLIENTE = { inicio: Inicio, reservar: Reservar, evento: Evento, minhas: Minhas }
const NAV_CLIENTE = [
  { id: 'inicio', label: 'Início', curto: 'Início', icon: House },
  { id: 'reservar', label: 'Reservar', curto: 'Reservar', icon: CalendarCheck },
  { id: 'evento', label: 'Eventos', curto: 'Eventos', icon: PartyPopper },
  { id: 'minhas', label: 'Minhas reservas', curto: 'Minhas', icon: Ticket }
]

function ClienteShell({ onArena }) {
  const { state } = useReservas()
  const { rota, navegar } = useUi()
  const { config } = state
  const Tela = TELAS_CLIENTE[rota.tela] || Inicio
  const ativo = TELAS_CLIENTE[rota.tela] ? rota.tela : 'inicio'
  return (
    <div className="app cliente">
      <header className="topbar">
        <Marca sub="Reserva de quadras" onClick={() => navegar('inicio')} />
        <nav className="topnav" aria-label="Menu">
          {NAV_CLIENTE.map((n) => (
            <button key={n.id} className={ativo === n.id ? 'on' : ''} onClick={() => navegar(n.id)} aria-current={ativo === n.id ? 'page' : undefined}>
              {n.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="content">
        {state.exemplo && ativo === 'inicio' && (
          <div className="demo-nota" style={{ marginBottom: 16 }}>
            <b>Demonstração com dados de exemplo.</b> As reservas ficam só neste aparelho. A área da arena fica no rodapé da página.
          </div>
        )}
        <Tela key={rota.tela + JSON.stringify(rota.params || {})} />
        <footer className="rodape">
          <span>
            {config.nomeArena}
            {config.whatsapp && (
              <>
                {' · '}
                <a href={linkWhatsApp(config.whatsapp, 'Olá! Tenho uma dúvida sobre reservas.')} target="_blank" rel="noreferrer">
                  WhatsApp {fmtTelefone(config.whatsapp)}
                </a>
              </>
            )}
          </span>
          <button className="link-discreto" onClick={onArena}>
            Área da arena
          </button>
        </footer>
      </main>
      <nav className="tabbar" aria-label="Navegação principal">
        <div className="tabbar-inner" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {NAV_CLIENTE.map((n) => (
            <button key={n.id} className={`tab-btn ${ativo === n.id ? 'on' : ''}`} onClick={() => navegar(n.id)} aria-current={ativo === n.id ? 'page' : undefined}>
              <n.icon size={22} strokeWidth={ativo === n.id ? 2.3 : 2} />
              <span>{n.curto}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

const TELAS_ARENA = { agenda: Agenda, conferir: Conferir, receber: AReceber, grupos: Grupos, eventos: Grupos, clientes: Clientes, ajustes: Ajustes }

function ArenaShell({ onSair }) {
  const { state, agora } = useReservas()
  const { rota, navegar } = useUi()
  const pend = pendencias(state, agora)
  const Tela = TELAS_ARENA[rota.tela] || Agenda
  const ativo = rota.tela === 'eventos' ? 'grupos' : TELAS_ARENA[rota.tela] ? rota.tela : 'agenda'
  const nav = [
    { id: 'agenda', label: 'Agenda', curto: 'Agenda', icon: CalendarDays },
    { id: 'conferir', label: 'Conferir voucher', curto: 'Voucher', icon: ScanLine },
    { id: 'receber', label: 'A receber', curto: 'Receber', icon: Wallet, conta: pend.naoPagaram.length + pend.fixosDevendo.length + pend.devolucoes.length },
    { id: 'grupos', label: 'Fixos e eventos', curto: 'Grupos', icon: UsersRound, conta: pend.pedidos.length + pend.espera.length },
    { id: 'clientes', label: 'Clientes', curto: 'Clientes', icon: Users }
  ]
  const ajustes = { id: 'ajustes', label: 'Ajustes', icon: Settings }
  return (
    <div className="app com-menu">
      <aside className="sidebar" aria-label="Menu">
        <Marca sub="Área da arena" onClick={() => navegar('agenda')} />
        <nav className="side-nav" aria-label="Navegação principal" style={{ marginTop: 8 }}>
          {nav.map((n) => (
            <button key={n.id} className={`side-item ${ativo === n.id ? 'on' : ''}`} onClick={() => navegar(n.id)} aria-current={ativo === n.id ? 'page' : undefined}>
              <n.icon size={18} strokeWidth={ativo === n.id ? 2.3 : 2} />
              <span>{n.label}</span>
              {n.conta > 0 && <span className="side-conta">{n.conta}</span>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <button className={`side-item ${ativo === 'ajustes' ? 'on' : ''}`} onClick={() => navegar('ajustes')} aria-current={ativo === 'ajustes' ? 'page' : undefined}>
            <ajustes.icon size={18} />
            <span>{ajustes.label}</span>
          </button>
          <button className="side-item" onClick={() => onSair(false)}>
            <Globe size={18} />
            <span>Ver site de reservas</span>
          </button>
          <button className="side-item" onClick={() => onSair(true)}>
            <LogOut size={18} />
            <span>Sair</span>
          </button>
          <div className="side-nota">Atalhos: Esc fecha a janela aberta.</div>
        </div>
      </aside>
      <header className="topbar">
        <Marca sub="Área da arena" onClick={() => navegar('agenda')} />
        <div className="row" style={{ gap: 8 }}>
          <button className={`round-btn ${ativo === 'ajustes' ? 'on' : ''}`} onClick={() => navegar('ajustes')} aria-label="Ajustes" title="Ajustes">
            <Settings size={18} />
          </button>
          <button className="round-btn" onClick={() => onSair(true)} aria-label="Sair da área da arena" title="Sair">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="content">
        <Tela key={rota.tela + JSON.stringify(rota.params || {})} />
      </main>
      <nav className="tabbar" aria-label="Navegação principal">
        <div className="tabbar-inner">
          {nav.map((n) => (
            <button key={n.id} className={`tab-btn ${ativo === n.id ? 'on' : ''}`} onClick={() => navegar(n.id)} aria-current={ativo === n.id ? 'page' : undefined} style={{ position: 'relative' }}>
              <n.icon size={22} strokeWidth={ativo === n.id ? 2.3 : 2} />
              <span>{n.curto}</span>
              {n.conta > 0 && <span className="tab-conta">{n.conta}</span>}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

function Raiz() {
  const { state } = useReservas()
  const { navegar, fecharTodas, abrirSheet } = useUi()
  useTema(state.config.tema, state.config.corDestaque)
  const [modo, setModo] = useState(() => (window.location.hash === '#arena' ? 'senha' : 'cliente'))
  const [, refazer] = useState(0)
  // a sessão da arena fica aberta nesta aba enquanto ela não sair
  const [liberado, setLiberado] = useState(false)

  const irParaArena = () => {
    fecharTodas()
    if (liberado) {
      setModo('arena')
      navegar('agenda')
    } else setModo('senha')
  }
  const sair = (bloquear) => {
    fecharTodas()
    if (bloquear) setLiberado(false)
    setModo('cliente')
    navegar('inicio')
  }

  if (modo === 'senha') {
    const acesso = acessoAtual()
    return (
      <>
      <Bloqueio
        key={acesso ? 'entrar' : 'criar'}
        modo={acesso ? 'entrar' : 'criar'}
        tamanho={acesso?.tamanho || 4}
        nomeArena={state.config.nomeArena}
        onLiberar={() => {
          setLiberado(true)
          setModo('arena')
          navegar('agenda')
        }}
        onEsqueci={() =>
          abrirSheet(() => (
            <ConfirmSheet
              title="Criar uma senha nova?"
              message="Na versão final, a senha é recuperada pelo e-mail da arena. Nesta demonstração, é só criar outra."
              confirmLabel="Criar senha nova"
              onConfirm={() => {
                apagarAcesso()
                refazer((x) => x + 1)
              }}
            />
          ))
        }
        onVoltar={() => setModo('cliente')}
      />
      <Janelas />
      </>
    )
  }

  return (
    <>
      {modo === 'arena' ? <ArenaShell onSair={sair} /> : <ClienteShell onArena={irParaArena} />}
      <Janelas />
    </>
  )
}

export default function App() {
  return (
    <ReservasProvider>
      <UiProvider>
        <Raiz />
      </UiProvider>
    </ReservasProvider>
  )
}
