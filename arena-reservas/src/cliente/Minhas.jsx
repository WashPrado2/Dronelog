// Minhas reservas: próximas e anteriores, pelo WhatsApp do cliente.
import { useState } from 'react'
import { CalendarPlus, ChevronRight } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Empty, Field, PageHead } from '../components/ui.jsx'
import { STATUS, emAberto, fimMs, horaFim, inicioMs, mesmoCliente, nomesQuadras, rotuloStatus, saldo } from '../lib/reservas.js'
import { DIAS_SEMANA, diaDaSemana, fmtBRL, fmtData, fmtTelefone, parseISODate, soDigitos, somar } from '../lib/utils.js'
import { PagarPix } from './Pagamento.jsx'
import { VoucherSheet } from './Voucher.jsx'

function ItemReserva({ r, config, onClick }) {
  const st = rotuloStatus(r)
  const d = parseISODate(r.data)
  return (
    <button className="list-item reserva-item" onClick={onClick}>
      <div className="data-bloco">
        <small>{DIAS_SEMANA[diaDaSemana(r.data)]}</small>
        <b>{d.getDate()}</b>
      </div>
      <div className="grow">
        <div className="bold ellipsis">
          {r.hora}–{horaFim(r)} · {nomesQuadras(config, r.quadraIds)}
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 3 }}>
          <Badge tone={st.tom}>{st.texto}</Badge>
          {r.status === STATUS.confirmada && saldo(r) > 0 && <span className="tiny tone-warning">falta {fmtBRL(saldo(r))}</span>}
          {r.tipo === 'evento' && <span className="tiny muted">Evento</span>}
        </div>
      </div>
      <ChevronRight size={18} className="faint" />
    </button>
  )
}

export function Minhas() {
  const { state, agora, cliente, setCliente } = useReservas()
  const { abrirSheet, navegar } = useUi()
  const [tel, setTel] = useState('')
  const { config } = state

  if (soDigitos(cliente.tel).length < 10)
    return (
      <div className="stack-lg" style={{ maxWidth: 520 }}>
        <PageHead title="Minhas reservas" sub="Digite o WhatsApp que você usou para reservar." />
        <div className="card card-pad stack">
          <Field label="WhatsApp" htmlFor="minhas-tel">
            <input id="minhas-tel" className="input" inputMode="tel" placeholder="(11) 99999-9999" value={tel} onChange={(e) => setTel(e.target.value)} />
          </Field>
          <button className="btn btn-primary" disabled={soDigitos(tel).length < 10} onClick={() => setCliente({ ...cliente, tel: soDigitos(tel) })}>
            Ver minhas reservas
          </button>
          <div className="tiny muted">Na versão final, o app confirma que o número é seu com um código pelo WhatsApp.</div>
        </div>
      </div>
    )

  const minhas = state.reservas.filter((r) => mesmoCliente(r, cliente.tel))
  const ativas = [STATUS.confirmada, STATUS.aguardando, STATUS.pedido]
  const proximas = minhas.filter((r) => ativas.includes(r.status) && fimMs(r) > agora).sort((a, b) => inicioMs(a) - inicioMs(b))
  const anteriores = minhas.filter((r) => !proximas.includes(r)).sort((a, b) => inicioMs(b) - inicioMs(a)).slice(0, 20)
  const devendo = emAberto(state, cliente.tel, agora)

  return (
    <div className="stack-lg">
      <PageHead title="Minhas reservas" sub={`WhatsApp ${fmtTelefone(cliente.tel)}`}>
        <button className="btn btn-ghost btn-sm" onClick={() => setCliente({ nome: '', tel: '' })}>
          Trocar número
        </button>
      </PageHead>

      {devendo.length > 0 && (
        <Alert tone="warning">
          Falta pagar {fmtBRL(somar(devendo, saldo))} da reserva de {fmtData(devendo[0].data)}. Para reservar de novo, quite esse valor.
          <div style={{ marginTop: 10 }}>
            <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <PagarPix id={devendo[0].id} />)}>
              Pagar com Pix
            </button>
          </div>
        </Alert>
      )}

      <section>
        <div className="section-title">Próximas</div>
        {proximas.length === 0 ? (
          <div className="card">
            <Empty
              icon={CalendarPlus}
              title="Nenhuma reserva marcada"
              action={
                <button className="btn btn-primary" onClick={() => navegar('reservar')}>
                  Reservar quadra
                </button>
              }
            />
          </div>
        ) : (
          <div className="card list">
            {proximas.map((r) => (
              <ItemReserva key={r.id} r={r} config={config} onClick={() => abrirSheet(() => <VoucherSheet id={r.id} />)} />
            ))}
          </div>
        )}
      </section>

      {anteriores.length > 0 && (
        <section>
          <div className="section-title">Anteriores</div>
          <div className="card list">
            {anteriores.map((r) => (
              <ItemReserva key={r.id} r={r} config={config} onClick={() => abrirSheet(() => <VoucherSheet id={r.id} />)} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
