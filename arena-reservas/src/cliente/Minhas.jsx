// Minhas reservas: próximas e anteriores, pelo WhatsApp do cliente.
import { useState } from 'react'
import { BellRing, CalendarPlus, ChevronRight, Gift, Repeat, X } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Badge, Empty, Field, PageHead } from '../components/ui.jsx'
import { descricaoFixo } from '../lib/mensagens.js'
import { FIXO, STATUS, TIPO_QUADRA, creditoDe, dividaCliente, fimMs, horaFim, inicioMs, listaDeEspera, mesmoCliente, nomesQuadras, proximoJogoFixo, rotuloFixo, rotuloStatus, saldo } from '../lib/reservas.js'
import { DIAS_SEMANA, diaDaSemana, fmtBRL, fmtDataCurta, fmtDiaSemanaData, fmtTelefone, parseISODate, soDigitos, toISODate } from '../lib/utils.js'
import { AvisoDivida, FixoSheet } from './Fixo.jsx'
import { ExtratoSheet, PacotesSheet } from './Pacotes.jsx'
import { PagarCompra, valorDoFixo } from './Pagamento.jsx'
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
          {r.status === STATUS.confirmada && saldo(r) > 0 && !r.chuva && !r.faltou && <span className="tiny tone-warning">falta {fmtBRL(saldo(r))}</span>}
          {r.divisao && r.status === STATUS.confirmada && <span className="tiny muted">dividida</span>}
          {r.tipo === 'evento' && <span className="tiny muted">Evento</span>}
        </div>
      </div>
      <ChevronRight size={18} className="faint" />
    </button>
  )
}

export function Minhas() {
  const { state, agora, cliente, setCliente, sairDaEspera } = useReservas()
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
        {state.exemplo && <div className="demo-nota">Demonstração: experimente (11) 97654-3210 (tem crédito de pacote), (11) 98123-4567 (horário fixo) ou (11) 98765-4321 (valor em aberto).</div>}
      </div>
    )

  const minhas = state.reservas.filter((r) => mesmoCliente(r, cliente.tel))
  const ativas = [STATUS.confirmada, STATUS.aguardando, STATUS.pedido]
  // reserva que choveu continua em "próximas" até o cliente remarcar ou pegar o crédito
  const proximas = minhas.filter((r) => ativas.includes(r.status) && (fimMs(r) > agora || r.chuva)).sort((a, b) => inicioMs(a) - inicioMs(b))
  const anteriores = minhas.filter((r) => !proximas.includes(r)).sort((a, b) => inicioMs(b) - inicioMs(a)).slice(0, 20)
  const divida = dividaCliente(state, cliente.tel, agora)
  const credito = creditoDe(state, cliente.tel)
  const h = toISODate(new Date(agora))
  const fixos = (state.fixos || []).filter((f) => mesmoCliente(f, cliente.tel) && [FIXO.ativo, FIXO.aguardando].includes(f.status) && (!f.fim || f.fim >= h))
  const espera = listaDeEspera(state, agora).filter((e) => e.cliente.tel === soDigitos(cliente.tel))
  const comprasAbertas = (state.compras || []).filter((c) => mesmoCliente(c, cliente.tel) && c.status === STATUS.aguardando && Number(c.expiraEm) > agora)
  const temPacotes = (config.pacotes || []).length > 0

  return (
    <div className="stack-lg">
      <PageHead title="Minhas reservas" sub={`WhatsApp ${fmtTelefone(cliente.tel)}`}>
        <button className="btn btn-ghost btn-sm" onClick={() => setCliente({ nome: '', tel: '' })}>
          Trocar número
        </button>
      </PageHead>
      {state.exemplo && <div className="demo-nota">Demonstração: experimente (11) 97654-3210 (tem crédito de pacote), (11) 98123-4567 (horário fixo) ou (11) 98765-4321 (valor em aberto).</div>}

      {divida.total > 0 && <AvisoDivida divida={divida} />}

      {(credito > 0 || temPacotes) && (
        <div className="credito-card">
          <span className="icon-tile">
            <Gift size={20} />
          </span>
          <div className="grow">
            <div className="small muted">Seu crédito</div>
            <div className="credito-valor num">{fmtBRL(credito)}</div>
            <div className="tiny muted">{credito > 0 ? 'Marque “Usar meu crédito” ao reservar.' : 'Compre um pacote e ganhe bônus.'}</div>
          </div>
          <div className="stack-sm" style={{ alignItems: 'flex-end' }}>
            {temPacotes && (
              <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <PacotesSheet />)}>
                Comprar pacote
              </button>
            )}
            {credito > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <ExtratoSheet tel={cliente.tel} />)}>
                Ver extrato
              </button>
            )}
          </div>
        </div>
      )}
      {comprasAbertas.map((c) => (
        <button key={c.id} className="opcao" onClick={() => abrirSheet(() => <PagarCompra id={c.id} />)}>
          <span className="icon-tile">
            <Gift size={20} />
          </span>
          <span className="grow">
            <span className="opcao-titulo">{c.nome} esperando o Pix</span>
            <span className="opcao-sub">
              Pague {fmtBRL(c.preco)} e ganhe {fmtBRL(c.credito)} em crédito
            </span>
          </span>
          <ChevronRight size={18} className="faint" />
        </button>
      ))}

      {fixos.length > 0 && (
        <section>
          <div className="section-title">Horário fixo</div>
          <div className="card list">
            {fixos.map((f) => {
              const st = rotuloFixo(f, agora)
              const prox = proximoJogoFixo(f, agora)
              const aPagar = valorDoFixo(config, f, agora)
              return (
                <button key={f.id} className="list-item reserva-item" onClick={() => abrirSheet(() => <FixoSheet id={f.id} />)}>
                  <div className="data-bloco fixo">
                    <Repeat size={15} />
                    <b>{DIAS_SEMANA[f.diaSemana]}</b>
                  </div>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="bold ellipsis">{descricaoFixo(config, f).replace(/^Toda \S+ · /, '')}</div>
                    <div className="row wrap" style={{ gap: 6, marginTop: 3 }}>
                      <Badge tone={st.tom}>{st.texto}</Badge>
                      {prox && f.status === FIXO.ativo && <span className="tiny muted">próximo {fmtDataCurta(prox)}</span>}
                      {aPagar > 0 && <span className="tiny tone-warning">pagar {fmtBRL(aPagar)}</span>}
                    </div>
                  </div>
                  <ChevronRight size={18} className="faint" />
                </button>
              )
            })}
          </div>
        </section>
      )}

      {espera.length > 0 && (
        <section>
          <div className="section-title">Lista de espera</div>
          <div className="card list">
            {espera.map((e) => (
              <div key={e.id} className="list-item" style={{ minHeight: 0 }}>
                <BellRing size={18} className={e.vagaQuadraId ? 'tone-success' : 'faint'} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">
                    {fmtDiaSemanaData(e.data)} · {e.hora}–{horaFim(e)}
                  </div>
                  <div className="small muted">{e.vagaQuadraId ? `Vagou a ${nomesQuadras(config, [e.vagaQuadraId])}!` : `Esperando vaga ${e.tipo ? `em quadra ${TIPO_QUADRA[e.tipo].toLowerCase()}` : 'em qualquer quadra'}`}</div>
                </div>
                {e.vagaQuadraId ? (
                  <button className="btn btn-primary btn-sm" onClick={() => navegar('reservar', { data: e.data, hora: e.hora, duracao: e.duracao, quadraId: e.vagaQuadraId })}>
                    Reservar
                  </button>
                ) : (
                  <button className="icon-btn" aria-label="Sair da lista de espera" onClick={() => sairDaEspera(e.id)}>
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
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
