// Tela de senha do proprietário: só quem tem a senha entra no app da arena.
import { createContext, useContext, useEffect, useState } from 'react'
import { ArrowLeft, Delete, Lock } from 'lucide-react'
import logo from '../assets/logo.svg'
import { conferirSenha, criarSenha } from '../lib/acesso.js'

const AcessoCtx = createContext({ bloquear: () => {} })
export const AcessoProvider = AcessoCtx.Provider
export function useAcesso() {
  return useContext(AcessoCtx)
}

function Pontos({ total, preenchidos, erro }) {
  return (
    <div className={`pin-dots ${erro ? 'erro' : ''}`} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < preenchidos ? 'on' : ''} />
      ))}
    </div>
  )
}

function Teclado({ onDigito, onApagar, extra }) {
  return (
    <div className="pin-pad">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
        <button key={n} onClick={() => onDigito(String(n))} aria-label={String(n)}>
          {n}
        </button>
      ))}
      <span>{extra}</span>
      <button onClick={() => onDigito('0')} aria-label="0">
        0
      </button>
      <button onClick={onApagar} aria-label="Apagar" className="pin-del">
        <Delete size={22} />
      </button>
    </div>
  )
}

/**
 * modo "criar": primeira vez, define a senha (4 a 6 números).
 * modo "entrar": pede a senha para abrir.
 */
export function Bloqueio({ modo, tamanho = 4, nomeArena, onLiberar, onEsqueci, onVoltar }) {
  const [pin, setPin] = useState('')
  const [primeira, setPrimeira] = useState(null)
  const [erro, setErro] = useState('')
  const [tentativas, setTentativas] = useState(0)
  const [esperaAte, setEsperaAte] = useState(0)
  const [, tique] = useState(0)
  const [conferindo, setConferindo] = useState(false)
  const esperando = esperaAte > Date.now()

  useEffect(() => {
    if (!esperando) return
    const t = setInterval(() => tique((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [esperando])

  // teclado físico também funciona
  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) digitar(e.key)
      else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1))
      else if (e.key === 'Enter' && modo === 'criar') continuar()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const maxDigitos = modo === 'entrar' ? tamanho : 6

  const entrar = async (valor) => {
    setConferindo(true)
    const ok = await conferirSenha(valor)
    setConferindo(false)
    if (ok) return onLiberar()
    const n = tentativas + 1
    setTentativas(n)
    setPin('')
    if (n >= 5) {
      setEsperaAte(Date.now() + 30000)
      setTentativas(0)
      setErro('Muitas tentativas. Aguarde 30 segundos.')
    } else setErro('Senha incorreta.')
  }

  const digitar = (d) => {
    if (esperando || conferindo) return
    setErro('')
    setPin((p) => {
      if (p.length >= maxDigitos) return p
      const novo = p + d
      if (modo === 'entrar' && novo.length === tamanho) setTimeout(() => entrar(novo), 120)
      return novo
    })
  }

  const continuar = async () => {
    if (pin.length < 4) return setErro('Use de 4 a 6 números.')
    if (!primeira) {
      setPrimeira(pin)
      setPin('')
      return
    }
    if (pin !== primeira) {
      setErro('As senhas não conferem. Digite de novo.')
      setPrimeira(null)
      setPin('')
      return
    }
    await criarSenha(pin)
    onLiberar()
  }

  const titulo = modo === 'entrar' ? 'Área da arena' : primeira ? 'Confirme a senha' : 'Crie a senha da arena'
  const sub =
    modo === 'entrar'
      ? 'Digite a senha para ver a agenda, conferir vouchers e receber.'
      : primeira
        ? 'Digite a mesma senha mais uma vez.'
        : 'Só a equipe da arena entra aqui. No computador, dá para digitar os números no teclado.'

  return (
    <div className="lock">
      <div className="lock-inner">
        {onVoltar && (
          <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginBottom: 6 }} onClick={onVoltar}>
            <ArrowLeft size={15} /> Voltar para as reservas
          </button>
        )}
        <img src={logo} alt="" className="lock-logo" />
        <div className="eyebrow" style={{ marginTop: 18 }}>
          {nomeArena}
        </div>
        <h1 className="lock-title">{titulo}</h1>
        <p className="lock-sub">{sub}</p>
        <Pontos total={modo === 'entrar' ? tamanho : Math.max(4, Math.min(6, pin.length + (pin.length < 6 ? 1 : 0)))} preenchidos={pin.length} erro={!!erro} />
        <div className="lock-msg" role="alert">
          {esperando ? `Muitas tentativas. Aguarde ${Math.ceil((esperaAte - Date.now()) / 1000)}s.` : erro}
        </div>
        <Teclado
          onDigito={digitar}
          onApagar={() => setPin((p) => p.slice(0, -1))}
          extra={
            modo === 'entrar' ? (
              <button className="pin-link" onClick={onEsqueci}>
                Esqueci
              </button>
            ) : null
          }
        />
        {modo === 'criar' && (
          <button className="btn btn-primary btn-block" style={{ marginTop: 18 }} onClick={continuar} disabled={pin.length < 4}>
            {primeira ? 'Salvar senha' : 'Continuar'}
          </button>
        )}
        <div className="lock-foot">
          <Lock size={13} /> Área exclusiva da equipe da arena
        </div>
      </div>
    </div>
  )
}
