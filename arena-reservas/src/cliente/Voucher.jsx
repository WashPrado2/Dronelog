// Voucher da reserva: código + QR para mostrar na recepção, situação do pagamento e ações.
import { useState } from 'react'
import { CalendarX, Check, Copy, MessageCircle, PartyPopper, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, ConfirmSheet, KV, Sheet } from '../components/ui.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { textoVoucher } from '../lib/mensagens.js'
import { STATUS, TIPOS_EVENTO, fmtCodigo, horaFim, momento, nomesQuadras, pago, podeCancelar, rotuloStatus, saldo } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, diaDaSemana, fmtBRL, fmtData, linkWhatsApp, minParaHora } from '../lib/utils.js'
import { PagarPix, valorAPagar } from './Pagamento.jsx'

export function VoucherCartao({ r, config }) {
  const st = rotuloStatus(r)
  const confirmada = r.status === STATUS.confirmada
  const evento = r.tipo === 'evento'
  return (
    <div className="voucher">
      <div className="voucher-topo">
        <Badge tone={st.tom}>{st.texto}</Badge>
        <div className="small muted">{config.nomeArena}</div>
        {confirmada ? (
          <>
            <QrCode texto={`RESERVA ${r.codigo}`} rotulo={`QR Code da reserva ${fmtCodigo(r.codigo)}`} />
            <div className="voucher-codigo">{fmtCodigo(r.codigo)}</div>
            <div className="small muted">{r.checkinEm ? `Quadra liberada às ${minParaHora(new Date(r.checkinEm).getHours() * 60 + new Date(r.checkinEm).getMinutes())}` : 'Mostre este código na recepção para liberar a quadra.'}</div>
          </>
        ) : (
          <>
            <div className="voucher-codigo" style={{ fontSize: 22 }}>
              {fmtCodigo(r.codigo)}
            </div>
            <div className="small muted">
              {r.status === STATUS.pedido
                ? 'A arena vai conferir as quadras e o valor e responder pelo WhatsApp.'
                : r.status === STATUS.aguardando
                  ? 'O voucher fica pronto assim que o pagamento for confirmado.'
                  : 'Esta reserva não está mais valendo.'}
            </div>
          </>
        )}
      </div>
      <div className="voucher-corte" />
      <div className="voucher-dados">
        {evento && <KV k="Evento" v={`${TIPOS_EVENTO.find((t) => t.id === r.evento?.tipo)?.label || 'Evento'}${r.evento?.pessoas ? ` · ${r.evento.pessoas} pessoas` : ''}`} />}
        <KV k="Dia" v={`${DIAS_SEMANA_LONGO[diaDaSemana(r.data)]}, ${fmtData(r.data)}`} />
        <KV k="Horário" v={`${r.hora} às ${horaFim(r)}`} />
        <KV k={r.quadraIds.length > 1 ? 'Quadras' : 'Quadra'} v={nomesQuadras(config, r.quadraIds)} />
        <KV k="Nome" v={r.cliente.nome} />
        <KV k={r.status === STATUS.pedido ? 'Valor estimado' : 'Valor'} v={fmtBRL(r.valor)} />
        {pago(r) > 0 && <KV k="Pago" v={<span className="tone-success">{fmtBRL(pago(r))}</span>} />}
        {confirmada && saldo(r) > 0 && <KV k="Falta pagar" v={<span className="tone-warning">{fmtBRL(saldo(r))}</span>} />}
        {r.devolucao && <KV k="Devolução" v={r.devolucao.feita ? `${fmtBRL(r.devolucao.valor)} devolvido` : `${fmtBRL(r.devolucao.valor)} (a arena devolve pelo Pix)`} />}
        {r.motivo && <KV k="Motivo" v={r.motivo} />}
      </div>
    </div>
  )
}

export function VoucherSheet({ id, novo }) {
  const { state, agora, cancelar } = useReservas()
  const { abrirSheet, trocarSheet, fecharSheet, avisar } = useUi()
  const [copiado, setCopiado] = useState(false)
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return null
  const { config } = state
  const confirmada = r.status === STATUS.confirmada
  const aPagar = valorAPagar(r)
  const futura = momento(r, agora) !== 'encerrada'
  const cancelavel = futura && podeCancelar(r, config, agora)
  const textoWhats = textoVoucher(config, r)

  return (
    <Sheet title={novo ? (confirmada ? 'Reserva confirmada!' : 'Pedido enviado!') : 'Sua reserva'} subtitle={novo && confirmada ? 'Guarde o código: ele também fica em Minhas reservas.' : undefined} onClose={() => fecharSheet()}>
      <div className="stack">
        <VoucherCartao r={r} config={config} />

        {(r.status === STATUS.aguardando || r.status === STATUS.expirada || (confirmada && aPagar > 0)) && (
          <button className="btn btn-primary" onClick={() => trocarSheet(() => <PagarPix id={r.id} />)}>
            <Wallet size={16} /> {confirmada ? `Pagar o restante (${fmtBRL(aPagar)})` : `Pagar ${fmtBRL(aPagar)} com Pix`}
          </button>
        )}
        {r.status === STATUS.pedido && (
          <Alert tone="info">
            <PartyPopper size={15} style={{ verticalAlign: -2 }} /> Quando a arena aprovar, aparece aqui o valor do sinal para garantir a data.
          </Alert>
        )}

        {confirmada && (
          <div className="grid-2">
            <a className="btn btn-secondary" href={linkWhatsApp('', textoWhats) || `https://wa.me/?text=${encodeURIComponent(textoWhats)}`} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> Enviar ao grupo
            </a>
            <button
              className="btn btn-secondary"
              onClick={() => {
                try {
                  navigator.clipboard.writeText(fmtCodigo(r.codigo)).then(() => setCopiado(true), () => setCopiado(false))
                } catch {
                  setCopiado(false)
                }
              }}
            >
              {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiado' : 'Copiar código'}
            </button>
          </div>
        )}

        {cancelavel && [STATUS.confirmada, STATUS.aguardando, STATUS.pedido].includes(r.status) && (
          <button
            className="btn btn-danger-ghost btn-sm"
            style={{ alignSelf: 'center' }}
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title={r.status === STATUS.pedido ? 'Cancelar o pedido?' : 'Cancelar a reserva?'}
                  message={pago(r) > 0 ? `O horário fica livre para outras pessoas e a arena devolve ${fmtBRL(pago(r))} pelo Pix.` : 'O horário fica livre para outras pessoas.'}
                  confirmLabel="Cancelar reserva"
                  danger
                  onConfirm={() => {
                    const res = cancelar(r.id, { por: 'cliente' })
                    avisar(res.ok ? 'Reserva cancelada' : res.erro, res.ok ? 'ok' : 'erro')
                  }}
                />
              ))
            }
          >
            <CalendarX size={15} /> {r.status === STATUS.pedido ? 'Cancelar pedido' : 'Cancelar reserva'}
          </button>
        )}
        {confirmada && futura && !cancelavel && (
          <div className="tiny muted center">
            Cancelamento pelo app até {config.cancelamentoHoras}h antes. Para mudar agora, fale com a arena
            {config.whatsapp ? (
              <>
                {' '}
                pelo{' '}
                <a href={linkWhatsApp(config.whatsapp, `Olá! Sobre a reserva ${fmtCodigo(r.codigo)}`)} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
              </>
            ) : null}
            .
          </div>
        )}
      </div>
    </Sheet>
  )
}
