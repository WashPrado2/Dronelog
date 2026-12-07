// Voucher da reserva: código + QR para mostrar na recepção, situação do pagamento e ações.
import { useState } from 'react'
import { CalendarClock, CalendarX, Check, CloudRain, Copy, MapPin, MessageCircle, PartyPopper, Users, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, KV, Sheet } from '../components/ui.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { linkMapa, textoDivisao, textoVoucher } from '../lib/mensagens.js'
import { STATUS, TIPOS_EVENTO, cotasPagas, fmtCodigo, horaFim, momento, nomesQuadras, pago, podeCancelar, rotuloStatus, saldo } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, centavos, diaDaSemana, fmtBRL, fmtData, fmtDataCurta, linkWhatsApp, minParaHora, somar } from '../lib/utils.js'
import { PagarPix, valorAPagar } from './Pagamento.jsx'

const linkGrupo = (texto) => `https://wa.me/?text=${encodeURIComponent(texto)}`

export function VoucherCartao({ r, config }) {
  const st = rotuloStatus(r)
  const confirmada = r.status === STATUS.confirmada
  const valida = confirmada && !r.chuva && !r.faltou
  const evento = r.tipo === 'evento'
  const pagoCredito = somar((r.pagamentos || []).filter((p) => p.forma === 'credito'), (p) => p.valor)
  return (
    <div className="voucher">
      <div className="voucher-topo">
        <Badge tone={st.tom}>{st.texto}</Badge>
        <div className="small muted">{config.nomeArena}</div>
        {valida ? (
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
                  : r.chuva
                    ? 'Choveu neste horário. Remarque sem custo ou fique com o crédito.'
                    : r.faltou
                      ? 'O cliente não compareceu a este jogo.'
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
        {r.remarcadaDe && <KV k="Remarcada de" v={`${fmtDataCurta(r.remarcadaDe.data)} às ${r.remarcadaDe.hora}`} />}
        {(r.extras || []).length > 0 && <KV k="Extras" v={r.extras.map((x) => x.nome).join(', ')} />}
        <KV k={r.status === STATUS.pedido ? 'Valor estimado' : 'Valor'} v={fmtBRL(r.valor)} />
        {r.promo && <KV k="Promoção" v={<span className="tone-success">{r.promo}</span>} />}
        {pago(r) > 0 && <KV k="Pago" v={<span className="tone-success">{fmtBRL(pago(r))}{pagoCredito > 0 ? ` (${fmtBRL(pagoCredito)} de crédito)` : ''}</span>} />}
        {confirmada && saldo(r) > 0 && !r.chuva && <KV k="Falta pagar" v={<span className="tone-warning">{fmtBRL(saldo(r))}</span>} />}
        {r.creditoGerado > 0 && <KV k="Virou crédito" v={fmtBRL(r.creditoGerado)} />}
        {r.devolucao && <KV k="Devolução" v={r.devolucao.feita ? `${fmtBRL(r.devolucao.valor)} devolvido` : `${fmtBRL(r.devolucao.valor)} (a arena devolve pelo Pix)`} />}
        {r.motivo && <KV k="Motivo" v={r.motivo} />}
      </div>
    </div>
  )
}

/** Quem já pagou a sua parte (reserva dividida). */
function Cotas({ r, config, onPix }) {
  const pagas = cotasPagas(r)
  const n = r.divisao.pessoas
  return (
    <div className="card card-pad stack-sm">
      <div className="row-between">
        <span className="bold row" style={{ gap: 6 }}>
          <Users size={16} /> Dividido entre {n}
        </span>
        <span className="num">
          <b>{fmtBRL(r.divisao.cota)}</b> cada
        </span>
      </div>
      <div className="cotas" aria-label={`${pagas} de ${n} partes pagas`}>
        {Array.from({ length: n }, (_, i) => (
          <i key={i} className={i < pagas ? 'paga' : ''} />
        ))}
      </div>
      <div className="small muted">{pagas >= n ? 'Todo mundo pagou a sua parte.' : `${pagas} de ${n} já pagaram · falta ${fmtBRL(saldo(r))}. O que faltar é pago no dia.`}</div>
      {pagas < n && (
        <div className="grid-2">
          <a className="btn btn-secondary btn-sm" href={linkGrupo(textoDivisao(config, r))} target="_blank" rel="noreferrer">
            <MessageCircle size={15} /> Mandar Pix no grupo
          </a>
          <button className="btn btn-secondary btn-sm" onClick={onPix}>
            Ver Pix da parte
          </button>
        </div>
      )}
    </div>
  )
}

/** Cancelar: devolução pelo Pix ou crédito para usar depois. */
function CancelarSheet({ id }) {
  const { state, cancelar } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  const [como, setComo] = useState('pix')
  if (!r) return null
  const total = pago(r)
  const emCredito = somar((r.pagamentos || []).filter((p) => p.forma === 'credito'), (p) => p.valor)
  const emPix = centavos(total - emCredito)
  const pedido = r.status === STATUS.pedido
  return (
    <Sheet
      title={pedido ? 'Cancelar o pedido?' : 'Cancelar a reserva?'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              const res = cancelar(r.id, { por: 'cliente', comoCredito: como === 'credito' })
              avisar(res.ok ? (res.reserva.creditoGerado ? `Cancelada · ${fmtBRL(res.reserva.creditoGerado)} de crédito` : 'Reserva cancelada') : res.erro, res.ok ? 'ok' : 'erro')
              fecharSheet()
            }}
          >
            {pedido ? 'Cancelar pedido' : 'Cancelar reserva'}
          </button>
        </>
      }
    >
      <div className="stack">
        <p className="muted">O horário fica livre para outras pessoas.</p>
        {emPix > 0 && (
          <div className="stack-sm">
            <div className="section-title" style={{ margin: 0 }}>
              O que fazer com os {fmtBRL(emPix)} pagos?
            </div>
            {[
              ['pix', 'Devolver pelo Pix', 'A arena devolve na mesma conta que pagou'],
              ['credito', 'Ficar como crédito', 'Na hora, para usar na próxima reserva']
            ].map(([id2, t, sub]) => (
              <button key={id2} type="button" className={`forma ${como === id2 ? 'on' : ''}`} onClick={() => setComo(id2)} aria-pressed={como === id2}>
                <span className="radio" />
                <span className="grow">
                  <span className="opcao-titulo">{t}</span>
                  <span className="opcao-sub">{sub}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {emCredito > 0 && <Alert tone="info">Os {fmtBRL(emCredito)} pagos com crédito voltam para o seu crédito.</Alert>}
      </div>
    </Sheet>
  )
}

export function VoucherSheet({ id, novo }) {
  const { state, agora, chuvaCredito } = useReservas()
  const { abrirSheet, trocarSheet, fecharSheet, fecharTodas, navegar, avisar } = useUi()
  const [copiado, setCopiado] = useState(false)
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return null
  const { config } = state
  const confirmada = r.status === STATUS.confirmada
  const valida = confirmada && !r.chuva && !r.faltou
  const aPagar = valorAPagar(r)
  const futura = momento(r, agora) !== 'encerrada'
  const cancelavel = futura && podeCancelar(r, config, agora) && !r.chuva
  const remarcavel = confirmada && r.tipo !== 'evento' && !r.faltou && !r.checkinEm && (r.chuva || (futura && podeCancelar(r, config, agora)))
  const dividida = r.divisao && confirmada && !r.chuva
  const textoWhats = dividida && saldo(r) > 0 ? textoDivisao(config, r) : textoVoucher(config, r)
  const mapa = linkMapa(config)
  const remarcar = () => {
    fecharTodas()
    navegar('reservar', { remarcar: r.id, duracao: r.duracao })
  }

  return (
    <Sheet title={novo ? (confirmada ? 'Reserva confirmada!' : 'Pedido enviado!') : 'Sua reserva'} subtitle={novo && confirmada ? 'Guarde o código: ele também fica em Minhas reservas.' : undefined} onClose={() => fecharSheet()}>
      <div className="stack">
        {r.chuva && confirmada && (
          <Alert tone="warning">
            <CloudRain size={15} style={{ verticalAlign: -2 }} /> Choveu e a arena fechou a quadra neste horário. Você pode remarcar sem custo ou ficar com {pago(r) > 0 ? `${fmtBRL(pago(r))} de crédito` : 'a reserva cancelada sem custo'}.
            <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
              <button className="btn btn-primary btn-sm" onClick={remarcar}>
                <CalendarClock size={15} /> Remarcar sem custo
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const res = chuvaCredito(r.id)
                  avisar(res.ok ? (res.credito > 0 ? `${fmtBRL(res.credito)} virou crédito` : 'Reserva cancelada sem custo') : res.erro, res.ok ? 'ok' : 'erro')
                }}
              >
                {pago(r) > 0 ? 'Ficar com crédito' : 'Cancelar sem custo'}
              </button>
            </div>
          </Alert>
        )}

        <VoucherCartao r={r} config={config} />

        {(r.status === STATUS.aguardando || r.status === STATUS.expirada || (valida && aPagar > 0 && !r.divisao)) && (
          <button className="btn btn-primary" onClick={() => trocarSheet(() => <PagarPix id={r.id} />)}>
            <Wallet size={16} /> {confirmada ? `Pagar o restante (${fmtBRL(aPagar)})` : `Pagar ${fmtBRL(aPagar)} com Pix`}
          </button>
        )}
        {dividida && <Cotas r={r} config={config} onPix={() => abrirSheet(() => <PagarPix id={r.id} parte />)} />}
        {r.status === STATUS.pedido && (
          <Alert tone="info">
            <PartyPopper size={15} style={{ verticalAlign: -2 }} /> Quando a arena aprovar, aparece aqui o valor do sinal para garantir a data.
          </Alert>
        )}

        {valida && (
          <div className="grid-2">
            <a className="btn btn-secondary" href={linkGrupo(textoWhats)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> Enviar ao grupo
            </a>
            <button
              className="btn btn-secondary"
              onClick={() => {
                try {
                  navigator.clipboard.writeText(fmtCodigo(r.codigo)).then(
                    () => setCopiado(true),
                    () => setCopiado(false)
                  )
                } catch {
                  setCopiado(false)
                }
              }}
            >
              {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiado' : 'Copiar código'}
            </button>
            {mapa && futura && (
              <a className="btn btn-secondary" href={mapa} target="_blank" rel="noreferrer">
                <MapPin size={16} /> Como chegar
              </a>
            )}
            {remarcavel && (
              <button className="btn btn-secondary" onClick={remarcar}>
                <CalendarClock size={16} /> Remarcar
              </button>
            )}
          </div>
        )}

        {cancelavel && [STATUS.confirmada, STATUS.aguardando, STATUS.pedido].includes(r.status) && (
          <button className="btn btn-danger-ghost btn-sm" style={{ alignSelf: 'center' }} onClick={() => abrirSheet(() => <CancelarSheet id={r.id} />)}>
            <CalendarX size={15} /> {r.status === STATUS.pedido ? 'Cancelar pedido' : 'Cancelar reserva'}
          </button>
        )}
        {valida && futura && !cancelavel && (
          <div className="tiny muted center">
            Cancelar ou remarcar pelo app só até {config.cancelamentoHoras}h antes. Para mudar agora, fale com a arena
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
