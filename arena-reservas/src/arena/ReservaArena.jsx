// Janela da reserva na área da arena: confirmar Pix, liberar quadra, receber restante, cobrar, cancelar.
import { useState } from 'react'
import { CalendarX, CheckCircle2, DoorOpen, MessageCircle, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet } from '../components/ui.jsx'
import { descricaoReserva, textoCobranca, textoVoucher } from '../lib/mensagens.js'
import { STATUS, TIPOS_EVENTO, fmtCodigo, momento, pago, rotuloStatus, saldo } from '../lib/reservas.js'
import { fmtBRL, fmtTelefone, linkWhatsApp, minParaHora } from '../lib/utils.js'
import { valorAPagar } from '../cliente/Pagamento.jsx'

export const FORMAS_RECEBER = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'cartao', label: 'Cartão' }
]
const nomeForma = (f) => ({ pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', balcao: 'Balcão' })[f] || f

const horaDe = (ms) => {
  const d = new Date(ms)
  return minParaHora(d.getHours() * 60 + d.getMinutes())
}

export function ReceberSheet({ id }) {
  const { state, pagar } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  const [valor, setValor] = useState(r ? valorAPagar(r) || saldo(r) : 0)
  const [forma, setForma] = useState('pix')
  const [erro, setErro] = useState('')
  if (!r) return null
  return (
    <Sheet
      title="Receber"
      subtitle={`${r.cliente.nome} · ${descricaoReserva(state.config, r)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              const res = pagar(r.id, valor, forma)
              if (!res.ok) return setErro(res.erro)
              avisar(`Recebido ${fmtBRL(valor)}`)
              fecharSheet()
            }}
          >
            Confirmar {fmtBRL(valor)}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Valor" hint={`Falta ${fmtBRL(saldo(r))} de ${fmtBRL(r.valor)}`}>
          <MoneyInput value={valor} onChange={setValor} autoFocus />
        </Field>
        <Field label="Forma">
          <Chips options={FORMAS_RECEBER} value={forma} onChange={setForma} />
        </Field>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

export function ReservaArena({ id }) {
  const { state, agora, pagar, checkin, cancelar, devolvido } = useReservas()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return null
  const { config } = state
  const st = rotuloStatus(r, agora)
  const confirmada = r.status === STATUS.confirmada
  const quando = momento(r, agora)
  const falta = saldo(r)
  const msg = falta > 0 && confirmada ? textoCobranca(config, r) : textoVoucher(config, r)
  const ativa = [STATUS.confirmada, STATUS.aguardando, STATUS.pedido].includes(r.status)

  return (
    <Sheet title={r.cliente.nome} subtitle={`${fmtCodigo(r.codigo)} · ${descricaoReserva(config, r)}`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="row wrap" style={{ gap: 6 }}>
          <Badge tone={st.tom}>{st.texto}</Badge>
          {r.checkinEm && (
            <Badge tone="info" icon={DoorOpen}>
              Liberada às {horaDe(r.checkinEm)}
            </Badge>
          )}
          {r.origem === 'balcao' && <Badge>Feita no balcão</Badge>}
        </div>

        <div className="card card-pad">
          {r.tipo === 'evento' && <KV k="Evento" v={`${TIPOS_EVENTO.find((t) => t.id === r.evento?.tipo)?.label || 'Evento'}${r.evento?.pessoas ? ` · ${r.evento.pessoas} pessoas` : ''}`} />}
          <KV k="Valor" v={fmtBRL(r.valor)} />
          <KV k="Pago" v={pago(r) > 0 ? `${fmtBRL(pago(r))} (${[...new Set(r.pagamentos.map((p) => nomeForma(p.forma)))].join(', ')})` : '—'} />
          {confirmada && <KV k="Falta" v={<span className={falta > 0 ? 'tone-warning' : ''}>{fmtBRL(falta)}</span>} />}
          {r.cliente.tel && <KV k="WhatsApp" v={fmtTelefone(r.cliente.tel)} />}
          {r.obs && <KV k="Obs." v={r.obs} />}
          {r.devolucao && <KV k="Devolver" v={r.devolucao.feita ? `${fmtBRL(r.devolucao.valor)} · feito` : fmtBRL(r.devolucao.valor)} />}
        </div>

        {r.status === STATUS.aguardando && (
          <button
            className="btn btn-primary"
            onClick={() => {
              const res = pagar(r.id, valorAPagar(r), 'pix')
              avisar(res.ok ? 'Pix confirmado' : res.erro, res.ok ? 'ok' : 'erro')
            }}
          >
            <CheckCircle2 size={16} /> Confirmar Pix recebido ({fmtBRL(valorAPagar(r))})
          </button>
        )}
        {confirmada && !r.checkinEm && quando !== 'encerrada' && (
          <button
            className="btn btn-primary"
            onClick={() => {
              checkin(r.id)
              avisar(falta > 0 ? `Quadra liberada · falta receber ${fmtBRL(falta)}` : 'Quadra liberada')
            }}
          >
            <DoorOpen size={16} /> Liberar quadra (cliente chegou)
          </button>
        )}
        <div className="grid-2">
          {confirmada && falta > 0 && (
            <button className="btn btn-secondary" onClick={() => abrirSheet(() => <ReceberSheet id={r.id} />)}>
              <Wallet size={16} /> Receber {fmtBRL(falta)}
            </button>
          )}
          {r.cliente.tel && (
            <a className="btn btn-secondary" href={linkWhatsApp(r.cliente.tel, msg)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} className="tone-success" /> {falta > 0 && confirmada ? 'Cobrar no WhatsApp' : 'WhatsApp'}
            </a>
          )}
        </div>
        {r.devolucao && !r.devolucao.feita && (
          <button
            className="btn btn-secondary"
            onClick={() => {
              devolvido(r.id)
              avisar('Devolução marcada como feita')
            }}
          >
            Já devolvi {fmtBRL(r.devolucao.valor)}
          </button>
        )}
        {ativa && quando !== 'encerrada' && (
          <button
            className="btn btn-danger-ghost btn-sm"
            style={{ alignSelf: 'center' }}
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Cancelar esta reserva?"
                  message={pago(r) > 0 ? `O horário fica livre e fica anotado devolver ${fmtBRL(pago(r))} ao cliente.` : 'O horário fica livre para outras pessoas.'}
                  confirmLabel="Cancelar reserva"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    cancelar(r.id, { por: 'arena' })
                    avisar('Reserva cancelada')
                  }}
                />
              ))
            }
          >
            <CalendarX size={15} /> Cancelar reserva
          </button>
        )}
      </div>
    </Sheet>
  )
}
