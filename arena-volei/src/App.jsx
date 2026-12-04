import { useEffect, useMemo, useState } from 'react'
import { House, Lock, Plus, Settings, Users, Volleyball, Wallet } from 'lucide-react'
import { ArenaProvider, useArena } from './store.jsx'
import { UiProvider, useUi } from './app-context.jsx'
import { Inicio } from './screens/Inicio.jsx'
import { Aulas } from './screens/Aulas.jsx'
import { Alunos } from './screens/Alunos.jsx'
import { Financeiro } from './screens/Financeiro.jsx'
import { Ajustes } from './screens/Ajustes.jsx'
import { RelatorioAlunos } from './screens/RelatorioAlunos.jsx'
import { Lancar } from './sheets/Lancar.jsx'
import { AlunoDetalhe } from './sheets/Aluno.jsx'
import logo from './assets/logo.svg'
import { emMoldura } from './lib/utils.js'
import { AcessoProvider, Bloqueio, useAcesso } from './components/Bloqueio.jsx'
import { situacaoAluno } from './lib/domain.js'
import { hoje } from './lib/utils.js'
import { ConfirmSheet } from './components/ui.jsx'
import { acessoAtual, apagarAcesso } from './lib/acesso.js'

// tema definido por quem hospeda a página (link de teste), para restaurar no modo automático
const temaInicial = document.documentElement.getAttribute('data-theme')

// Barra de baixo: sempre com o nome escrito. O botão do meio lança dinheiro que entrou ou saiu.
const NAV_ESQ = [
  { id: 'inicio', label: 'Hoje', icon: House },
  { id: 'alunos', label: 'Alunos', icon: Users }
]
const NAV_DIR = [
  { id: 'financeiro', label: 'Caixa', icon: Wallet },
  { id: 'aulas', label: 'Aulas', icon: Volleyball }
]

const TELAS = { inicio: Inicio, aulas: Aulas, alunos: Alunos, financeiro: Financeiro, ajustes: Ajustes, aluno: PaginaAluno, 'relatorio-alunos': RelatorioAlunos }
// páginas de detalhe: têm o próprio topo com botão voltar
const PAGINAS = ['aluno', 'relatorio-alunos']

function PaginaAluno() {
  const { rota } = useUi()
  return <AlunoDetalhe id={rota.params.id} pagina />
}

function useTema(tema, cor) {
  useEffect(() => {
    if (tema === 'light' || tema === 'dark') document.documentElement.setAttribute('data-theme', tema)
    else if (temaInicial) document.documentElement.setAttribute('data-theme', temaInicial)
    else document.documentElement.removeAttribute('data-theme')
  }, [tema])
  useEffect(() => {
    if (cor && cor !== 'azul') document.documentElement.setAttribute('data-accent', cor)
    else document.documentElement.removeAttribute('data-accent')
  }, [cor])
}

/** Menu lateral do computador (no celular fica escondido; a navegação é a barra de baixo). */
function MenuLateral({ ativo }) {
  const { state } = useArena()
  const { navegar, abrirSheet } = useUi()
  const { bloquear } = useAcesso()
  const h = hoje()
  const atrasados = useMemo(
    () => state.alunos.filter((a) => a.status === 'ativo' && ['vencida', 'hoje'].includes(situacaoAluno(a, state.lancamentos, state.config, h).status)).length,
    [state.alunos, state.lancamentos, state.config, h]
  )
  const Item = ({ id, label, icon: Icon, conta }) => (
    <button className={`side-item ${ativo === id ? 'on' : ''}`} onClick={() => navegar(id)} aria-current={ativo === id ? 'page' : undefined}>
      <Icon size={18} strokeWidth={ativo === id ? 2.3 : 2} />
      <span>{label}</span>
      {conta > 0 && <span className="side-conta">{conta}</span>}
    </button>
  )
  return (
    <aside className="sidebar" aria-label="Menu">
      <button className="brand" onClick={() => navegar('inicio')}>
        <img src={logo} alt="" className="brand-logo" />
        <div style={{ minWidth: 0 }}>
          <div className="brand-name ellipsis">{state.config.nomeArena}</div>
          <div className="brand-sub">Gestão da arena</div>
        </div>
      </button>
      <button className="btn btn-primary" onClick={() => abrirSheet(() => <Lancar />)}>
        <Plus size={17} strokeWidth={2.4} /> Lançar
      </button>
      <nav className="side-nav" aria-label="Navegação principal">
        <Item id="inicio" label="Hoje" icon={House} />
        <Item id="alunos" label="Alunos" icon={Users} conta={atrasados} />
        <Item id="financeiro" label="Caixa" icon={Wallet} />
        <Item id="aulas" label="Aulas" icon={Volleyball} />
      </nav>
      <div className="side-foot">
        <Item id="ajustes" label="Ajustes" icon={Settings} />
        <button className="side-item" onClick={bloquear}>
          <Lock size={18} />
          <span>Bloquear</span>
        </button>
        <div className="side-nota">Atalhos: Esc fecha a janela aberta.</div>
      </div>
    </aside>
  )
}

function Janelas() {
  const { sheets, fecharSheet, toast, fecharAviso, avisar } = useUi()
  const { desfazer } = useArena()
  const abertas = sheets.length
  // Esc fecha a janela de cima (útil no computador da recepção)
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
        <div key={toast.id} className={`toast ${toast.tipo === 'erro' ? 'erro' : ''} ${toast.desfazer ? 'com-acao' : ''}`} role="status">
          <span>{toast.msg}</span>
          {toast.desfazer && (
            <button
              className="toast-acao"
              onClick={() => {
                fecharAviso()
                if (desfazer()) avisar('Desfeito')
              }}
            >
              Desfazer
            </button>
          )}
        </div>
      )}
    </>
  )
}

function Arena() {
  const { state, erroSalvar, resetar } = useArena()
  const { rota, navegar, abrirSheet } = useUi()
  const Tela = TELAS[rota.tela] || Inicio
  const ehPagina = PAGINAS.includes(rota.tela)
  const ativo = ehPagina ? 'alunos' : rota.tela

  useEffect(() => {
    document.title = state.config.nomeArena || 'Arena Vôlei'
  }, [state.config.nomeArena])

  const BotaoNav = ({ n }) => {
    const Icon = n.icon
    const on = ativo === n.id
    return (
      <button className={`tab-btn ${on ? 'on' : ''}`} onClick={() => navegar(n.id)} aria-current={on ? 'page' : undefined}>
        <Icon size={22} strokeWidth={on ? 2.5 : 2} />
        <span>{n.label}</span>
      </button>
    )
  }

  return (
    <div className="app">
      <MenuLateral ativo={ativo} />
      {!ehPagina && (
        <header className="topbar">
          <button className="brand" onClick={() => navegar('inicio')}>
            <img src={logo} alt="" className="brand-logo" />
            <div style={{ minWidth: 0 }}>
              <div className="brand-name ellipsis">{state.config.nomeArena}</div>
              <div className="brand-sub">Gestão da arena</div>
            </div>
          </button>
          <button className={`round-btn ${rota.tela === 'ajustes' ? 'gold' : ''}`} onClick={() => navegar('ajustes')} aria-label="Ajustes" title="Ajustes">
            <Settings size={19} />
          </button>
        </header>
      )}

      {erroSalvar && (
        <div className="alert alert-danger" style={{ margin: '0 16px 10px' }}>
          {emMoldura
            ? 'Este navegador não está guardando os dados: o que você lançar some ao recarregar a página.'
            : 'Não foi possível salvar os dados neste aparelho (memória cheia ou navegação privada). Faça um backup em Ajustes.'}
        </div>
      )}

      {state.exemplo && rota.tela === 'inicio' && (
        <div className="alert alert-gold" style={{ margin: '0 16px 14px', alignItems: 'center' }}>
          <div className="grow">
            <b>Dados de exemplo.</b> Mexa à vontade, nada aqui é real.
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

      <main className={ehPagina ? '' : 'content'}>
        <Tela key={rota.tela + (rota.params.id || '')} />
      </main>

      <nav className="tabbar" aria-label="Navegação principal">
        <div className="tabbar-inner">
          {NAV_ESQ.map((n) => (
            <BotaoNav key={n.id} n={n} />
          ))}
          <button className="tab-lancar" onClick={() => abrirSheet(() => <Lancar />)} aria-label="Lançar entrada ou saída">
            <span className="tab-lancar-btn">
              <Plus size={26} strokeWidth={2.6} />
            </span>
            <span>Lançar</span>
          </button>
          {NAV_DIR.map((n) => (
            <BotaoNav key={n.id} n={n} />
          ))}
        </div>
      </nav>
    </div>
  )
}

function Raiz() {
  const { state, resetar } = useArena()
  const { abrirSheet, fecharTodas, navegar } = useUi()
  const [acesso, setAcesso] = useState(acessoAtual)
  const [liberado, setLiberado] = useState(false)
  useTema(state.config.tema, state.config.corDestaque)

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
