// Pacotes de crédito: o cliente paga menos e ganha crédito em reais para usar nas reservas.
import { useState } from 'react'
import { Gift } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Empty, Field, Sheet } from '../components/ui.jsx'
import { creditoDe, extratoCredito } from '../lib/reservas.js'
import { fmtBRL, fmtDataCurta, fmtTelefone, soDigitos, toISODate } from '../lib/utils.js'
import { PagarCompra } from './Pagamento.jsx'

export const bonusPct = (p) => Math.round(((Number(p.credito) - Number(p.preco)) / Number(p.preco)) * 100)

/** Cartão de um pacote (usado aqui, no início e na área da arena). */
export function CartaoPacote({ p, on, onClick }) {
  return (
    <button type="button" className={`pacote ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on}>
      <span className="pacote-nome">{p.nome}</span>
      <span className="pacote-credito">{fmtBRL(p.credito)}</span>
      <span className="pacote-sub">
        em crédito por <b>{fmtBRL(p.preco)}</b>
      </span>
      {bonusPct(p) > 0 && <span className="pacote-bonus">+{fmtBRL(Number(p.credito) - Number(p.preco))} de bônus</span>}
    </button>
  )
}

export function PacotesSheet() {
  const { state, cliente, setCliente, comprarPacote } = useReservas()
  const { trocarSheet, fecharSheet } = useUi()
  const { config } = state
  const pacotes = config.pacotes || []
  const [id, setId] = useState(pacotes[0]?.id)
  const [nome, setNome] = useState(cliente.nome || '')
  const [tel, setTel] = useState(cliente.tel ? fmtTelefone(cliente.tel) : '')
  const [erro, setErro] = useState('')
  const telOk = soDigitos(tel).length >= 10
  const p = pacotes.find((x) => x.id === id)

  const comprar = () => {
    setErro('')
    const c = { nome: nome.trim(), tel: soDigitos(tel) }
    const res = comprarPacote({ pacoteId: id, cliente: c })
    if (!res.ok) return setErro(res.erro)
    setCliente(c)
    trocarSheet(() => <PagarCompra id={res.compra.id} />)
  }

  return (
    <Sheet
      title="Pacotes de crédito"
      subtitle="Pague menos e use o crédito nas próximas reservas"
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" disabled={!p || !nome.trim() || !telOk} onClick={comprar}>
            {p ? `Pagar ${fmtBRL(p.preco)}` : 'Comprar'}
          </button>
        </>
      }
    >
      {pacotes.length === 0 ? (
        <Empty icon={Gift} title="A arena não está vendendo pacotes agora" />
      ) : (
        <div className="stack">
          <div className="pacotes">
            {pacotes.map((x) => (
              <CartaoPacote key={x.id} p={x} on={x.id === id} onClick={() => setId(x.id)} />
            ))}
          </div>
          <div className="grid-2">
            <Field label="Seu nome" htmlFor="pc-nome">
              <input id="pc-nome" className="input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
            </Field>
            <Field label="WhatsApp" htmlFor="pc-tel" error={tel && !telOk ? 'Com DDD' : ''} hint="O crédito fica ligado a este número.">
              <input id="pc-tel" className="input" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => setTel((t) => fmtTelefone(t))} placeholder="(11) 99999-9999" />
            </Field>
          </div>
          <ul className="small muted lista-regras">
            <li>O crédito é em reais: vale para qualquer dia, horário e quadra, inclusive horário fixo.</li>
            <li>Ao reservar, marque “Usar meu crédito”. Se não cobrir tudo, você paga só a diferença.</li>
            <li>Cancelou uma reserva paga com crédito? O valor volta para o crédito.</li>
          </ul>
          {erro && <Alert tone="danger">{erro}</Alert>}
        </div>
      )}
    </Sheet>
  )
}

export function ExtratoSheet({ tel }) {
  const { state } = useReservas()
  const { fecharSheet } = useUi()
  const lista = extratoCredito(state, tel)
  return (
    <Sheet title="Meu crédito" subtitle={`Saldo ${fmtBRL(creditoDe(state, tel))}`} onClose={() => fecharSheet()}>
      {lista.length ? (
        <div className="card list">
          {lista.map((c) => (
            <div key={c.id} className="list-item" style={{ minHeight: 0 }}>
              <div className="grow">
                <div className="small bold">{c.motivo}</div>
                <div className="tiny muted">{fmtDataCurta(toISODate(new Date(c.em)))}</div>
              </div>
              <span className={`num bold ${c.valor > 0 ? 'tone-success' : ''}`}>
                {c.valor > 0 ? '+' : '−'}
                {fmtBRL(Math.abs(c.valor))}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon={Gift} title="Nenhum crédito ainda" />
      )}
    </Sheet>
  )
}
