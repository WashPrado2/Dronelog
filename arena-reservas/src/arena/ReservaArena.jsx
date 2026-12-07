// Janela da reserva na área da arena: confirmar Pix, liberar quadra, receber restante, cobrar, cancelar.
import { useMemo, useState } from 'react'
import { CalendarClock, CalendarX, CheckCircle2, CloudRain, DoorOpen, MessageCircle, UserX, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet } from '../components/ui.jsx'
import { descricaoReserva, textoChuva, textoCobranca, textoVoucher } from '../lib/mensagens.js'
import { STATUS, TIPOS_EVENTO, cotasPagas, faltasDoCliente, fmtCodigo, momento, nomesQuadras, pago, precoQuadra, quadraLivre, rotuloStatus, saldo, valorExtras } from '../lib/reservas.js'
import { addDias, centavos, fmtBRL, fmtDataCurta, fmtTelefone, hoje, horaParaMin, linkWhatsApp, minParaHora } from '../lib/utils.js'
import { valorAPagar } from '../cliente/Pagamento.jsx'

export const FORMAS_RECEBER = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'cartao', label: 'Cartão' }
]
export const nomeForma = (f) => ({ pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', balcao: 'Balcão', credito: 'Crédito', 'para-credito': 'Virou crédito' })[f] || f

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

/** A arena remarca a reserva (outro dia, horário ou quadra), mesmo depois do prazo do cliente. */
export function RemarcarArena({ id }) {
  const { state, agora, remarcar } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  const { config } = state
  const [data, setData] = useState(r && r.data >= hoje() ? r.data : hoje())
  const [hora, setHora] = useState(r?.hora || config.abertura)
  const [quadraId, setQuadraId] = useState(r?.quadraIds[0] || config.quadras[0].id)
  const [erro, setErro] = useState('')
  const fecha = horaParaMin(config.fechamento) || 1440
  const horas = useMemo(() => {
    const out = []
    for (let m = horaParaMin(config.abertura); m + Number(r?.duracao || 60) <= fecha; m += Number(config.intervalo) || 60) out.push(minParaHora(m))
    return out
  }, [config.abertura, config.intervalo, fecha, r?.duracao])
  if (!r) return null
  const livres = config.quadras.filter((q) => quadraLivre(state, q.id, data, hora, r.duracao, agora, r.id))
  const qOk = livres.some((q) => q.id === quadraId) ? quadraId : livres[0]?.id
  const novoValor = qOk ? centavos(precoQuadra(config, qOk, data, hora, r.duracao, agora) + valorExtras(r.extras)) : 0
  const dif = centavos(novoValor - pago(r))
  return (
    <Sheet
      title="Remarcar"
      subtitle={`${r.cliente.nome} · era ${fmtDataCurta(r.data)} às ${r.hora}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!qOk}
            onClick={() => {
              const res = remarcar(r.id, { quadraId: qOk, data, hora }, { por: 'arena' })
              if (!res.ok) return setErro(res.erro)
              avisar(res.credito > 0 ? `Remarcada · ${fmtBRL(res.credito)} virou crédito do cliente` : 'Reserva remarcada')
              fecharSheet()
            }}
          >
            Remarcar
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-2">
          <Field label="Dia" htmlFor="rm-data">
            <input id="rm-data" type="date" className="input" min={hoje()} max={addDias(hoje(), 120)} value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
          <Field label="Começa às" htmlFor="rm-hora">
            <select id="rm-hora" className="input" value={hora} onChange={(e) => setHora(e.target.value)}>
              {horas.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={`Quadra livre (${r.duracao / 60}h)`}>
          {livres.length ? <Chips options={livres.map((q) => ({ id: q.id, label: q.nome }))} value={qOk} onChange={setQuadraId} /> : <div className="small tone-warning">Nenhuma quadra livre nesse horário.</div>}
        </Field>
        {qOk && (
          <div className="small muted">
            Novo valor {fmtBRL(novoValor)} · já pago {fmtBRL(pago(r))}.{' '}
            {r.chuva ? 'Remarcação por chuva, sem custo.' : ''} {dif < 0 ? `A diferença de ${fmtBRL(-dif)} vira crédito do cliente.` : dif > 0 ? `Fica faltando ${fmtBRL(dif)}.` : ''}
          </div>
        )}
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

export function ReservaArena({ id }) {
  const { state, agora, pagar, checkin, cancelar, devolvido, falta: marcarFalta, chuvaCredito } = useReservas()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return null
  const { config } = state
  const st = rotuloStatus(r, agora)
  const confirmada = r.status === STATUS.confirmada
  const quando = momento(r, agora)
  const falta = saldo(r)
  const msg = r.chuva ? textoChuva(config, r) : falta > 0 && confirmada && !r.faltou ? textoCobranca(config, r) : textoVoucher(config, r)
  const ativa = [STATUS.confirmada, STATUS.aguardando, STATUS.pedido].includes(r.status)
  const faltas = r.cliente.tel ? faltasDoCliente(state, r.cliente.tel, agora) : 0
  const podeFalta = confirmada && !r.checkinEm && !r.faltou && !r.chuva && quando !== 'futura'
  const remarcavel = confirmada && r.tipo !== 'evento' && !r.faltou && (!r.checkinEm || r.chuva) && (quando !== 'encerrada' || r.chuva)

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
          {faltas > 0 && <Badge tone="warning">{faltas} falta{faltas > 1 ? 's' : ''} em {config.faltas.dias} dias</Badge>}
        </div>

        {r.chuva && confirmada && (
          <Alert tone="info">
            <CloudRain size={15} style={{ verticalAlign: -2 }} /> Choveu: o cliente pode remarcar sem custo pelo app ou ficar com crédito. Avise pelo WhatsApp.
          </Alert>
        )}

        <div className="card card-pad">
          {r.tipo === 'evento' && <KV k="Evento" v={`${TIPOS_EVENTO.find((t) => t.id === r.evento?.tipo)?.label || 'Evento'}${r.evento?.pessoas ? ` · ${r.evento.pessoas} pessoas` : ''}`} />}
          {(r.extras || []).length > 0 && <KV k="Extras" v={r.extras.map((x) => `${x.nome} (${fmtBRL(x.preco)})`).join(', ')} />}
          <KV k="Valor" v={r.faltou ? `${fmtBRL(r.valor)} (era ${fmtBRL(r.valorOriginal)})` : fmtBRL(r.valor)} />
          {r.promo && <KV k="Promoção" v={r.promo} />}
          {r.divisao && <KV k="Dividida" v={`${r.divisao.pessoas} × ${fmtBRL(r.divisao.cota)} · ${cotasPagas(r)} pagas`} />}
          <KV k="Pago" v={pago(r) > 0 ? `${fmtBRL(pago(r))} (${[...new Set(r.pagamentos.filter((p) => p.valor > 0).map((p) => nomeForma(p.forma)))].join(', ')})` : '—'} />
          {confirmada && !r.faltou && <KV k="Falta" v={<span className={falta > 0 ? 'tone-warning' : ''}>{fmtBRL(falta)}</span>} />}
          {r.remarcadaDe && <KV k="Remarcada de" v={`${fmtDataCurta(r.remarcadaDe.data)} ${r.remarcadaDe.hora} · ${nomesQuadras(config, r.remarcadaDe.quadraIds)}`} />}
          {r.creditoGerado > 0 && <KV k="Virou crédito" v={fmtBRL(r.creditoGerado)} />}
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
        {confirmada && !r.checkinEm && !r.chuva && !r.faltou && quando !== 'encerrada' && (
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
          {confirmada && falta > 0 && !r.faltou && !r.chuva && (
            <button className="btn btn-secondary" onClick={() => abrirSheet(() => <ReceberSheet id={r.id} />)}>
              <Wallet size={16} /> Receber {fmtBRL(falta)}
            </button>
          )}
          {r.cliente.tel && (
            <a className="btn btn-secondary" href={linkWhatsApp(r.cliente.tel, msg)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} className="tone-success" /> {r.chuva ? 'Avisar da chuva' : falta > 0 && confirmada && !r.faltou ? 'Cobrar' : 'WhatsApp'}
            </a>
          )}
          {remarcavel && (
            <button className="btn btn-secondary" onClick={() => abrirSheet(() => <RemarcarArena id={r.id} />)}>
              <CalendarClock size={16} /> Remarcar
            </button>
          )}
          {r.chuva && confirmada && (
            <button
              className="btn btn-secondary"
              onClick={() => {
                const res = chuvaCredito(r.id)
                avisar(res.ok ? (res.credito > 0 ? `${fmtBRL(res.credito)} virou crédito do cliente` : 'Reserva cancelada sem custo') : res.erro, res.ok ? 'ok' : 'erro')
              }}
            >
              Virar crédito
            </button>
          )}
          {podeFalta && (
            <button
              className="btn btn-secondary"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="O cliente não veio?"
                    message={`A arena fica com ${fmtBRL(pago(r))} já pago e o resto (${fmtBRL(falta)}) não é cobrado. Conta como falta: com ${config.faltas.limite} faltas em ${config.faltas.dias} dias, o cliente passa a pagar tudo na hora para reservar.`}
                    confirmLabel="Marcar falta"
                    onConfirm={() => {
                      const res = marcarFalta(r.id)
                      avisar(res.ok ? 'Falta registrada' : res.erro, res.ok ? 'ok' : 'erro')
                    }}
                  />
                ))
              }
            >
              <UserX size={16} /> Não veio
            </button>
          )}
          {r.faltou && (
            <button
              className="btn btn-secondary"
              onClick={() => {
                const res = marcarFalta(r.id, true)
                avisar(res.ok ? 'Falta desfeita' : res.erro, res.ok ? 'ok' : 'erro')
              }}
            >
              Desfazer falta
            </button>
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
