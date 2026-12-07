// Grupos: horários fixos (toda semana), eventos e lista de espera.
import { useState } from 'react'
import { BellRing, CheckCircle2, ChevronRight, MessageCircle, Plus, Repeat, X } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Badge, Empty, PageHead, Tabs } from '../components/ui.jsx'
import { textoEspera } from '../lib/mensagens.js'
import { FIXO, TIPO_QUADRA, contaFixo, dividaFixo, horaFim, listaDeEspera, nomesQuadras, pendencias, proximoJogoFixo, rotuloFixo } from '../lib/reservas.js'
import { DIAS_SEMANA, fmtBRL, fmtBRLCurto, fmtCompetencia, fmtDataCurta, fmtDiaSemanaData, hoje, linkWhatsApp, minParaHora, somar } from '../lib/utils.js'
import { valorDoFixo } from '../cliente/Pagamento.jsx'
import { NovaNoBalcao } from './Balcao.jsx'
import { Eventos } from './Eventos.jsx'
import { FixoArena } from './FixoArena.jsx'

const horaDe = (ms) => {
  const d = new Date(ms)
  return minParaHora(d.getHours() * 60 + d.getMinutes())
}

function Fixos() {
  const { state, agora } = useReservas()
  const { abrirSheet } = useUi()
  const { config } = state
  const h = hoje()
  const comp = h.slice(0, 7)
  const todos = state.fixos || []
  const ativos = todos
    .filter((f) => [FIXO.ativo, FIXO.aguardando].includes(f.status) && (!f.fim || f.fim >= h))
    .sort((a, b) => ((a.diaSemana + 6) % 7) - ((b.diaSemana + 6) % 7) || a.hora.localeCompare(b.hora))
  const encerrados = todos.filter((f) => !ativos.includes(f)).slice(-5)
  const receitaMes = somar(ativos.filter((f) => f.status === FIXO.ativo), (f) => contaFixo(config, f, comp, agora).valorMes)
  const devendo = somar(ativos, (f) => dividaFixo(config, f, agora))
  const horasSemana = somar(ativos.filter((f) => f.status === FIXO.ativo), (f) => f.duracao / 60)

  const item = (f) => {
    const st = rotuloFixo(f, agora)
    const prox = proximoJogoFixo(f, agora)
    const divida = dividaFixo(config, f, agora)
    const aPagar = valorDoFixo(config, f, agora)
    return (
      <button key={f.id} className="list-item reserva-item" onClick={() => abrirSheet(() => <FixoArena id={f.id} />)}>
        <div className="data-bloco fixo">
          <Repeat size={14} />
          <b>{DIAS_SEMANA[f.diaSemana]}</b>
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="bold ellipsis">{f.cliente.nome}</div>
          <div className="small muted ellipsis">
            {f.hora}–{horaFim(f)} · {nomesQuadras(config, [f.quadraId])}
          </div>
          <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
            <Badge tone={st.tom}>{st.texto}</Badge>
            {divida > 0 ? <span className="tiny tone-warning bold">deve {fmtBRL(divida)}</span> : aPagar > 0 && f.status === FIXO.ativo ? <span className="tiny muted">mês: falta {fmtBRL(aPagar)}</span> : null}
            {prox && f.status === FIXO.ativo && <span className="tiny muted">próximo {fmtDataCurta(prox)}</span>}
          </div>
        </div>
        <ChevronRight size={18} className="faint" />
      </button>
    )
  }

  return (
    <div className="stack-lg">
      <div className="kpis">
        <div className="kpi">
          <span className="kpi-label">Horários fixos</span>
          <span className="kpi-value">{ativos.length}</span>
          <span className="kpi-sub">{horasSemana}h de quadra por semana</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{fmtCompetencia(comp)}</span>
          <span className="kpi-value">{fmtBRLCurto(receitaMes)}</span>
          <span className="kpi-sub">receita garantida no mês</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Em atraso</span>
          <span className={`kpi-value ${devendo > 0 ? 'tone-warning' : ''}`}>{fmtBRLCurto(devendo)}</span>
          <span className="kpi-sub">jogos já feitos sem pagar</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Desconto</span>
          <span className="kpi-value">{config.fixo?.descontoPct || 0}%</span>
          <span className="kpi-sub">{config.fixo?.ativo ? 'oferecido no site' : 'só pelo balcão'}</span>
        </div>
      </div>
      <div className="row-between">
        <div className="section-title" style={{ margin: 0 }}>
          Toda semana
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <NovaNoBalcao data={hoje()} modo="fixo" />)}>
          <Plus size={16} /> Novo horário fixo
        </button>
      </div>
      {ativos.length ? (
        <div className="card list">{ativos.map(item)}</div>
      ) : (
        <div className="card">
          <Empty icon={Repeat} title="Nenhum horário fixo">
            Grupos que jogam toda semana pagam por mês, com desconto. O cliente pede pelo site (Reservar → Toda semana) ou a arena lança aqui.
          </Empty>
        </div>
      )}
      {encerrados.length > 0 && (
        <div>
          <div className="section-title">Encerrados</div>
          <div className="card list">{encerrados.map(item)}</div>
        </div>
      )}
    </div>
  )
}

function Espera() {
  const { state, agora, sairDaEspera, avisarEspera } = useReservas()
  const { config } = state
  const lista = listaDeEspera(state, agora)
  if (!lista.length)
    return (
      <div className="card">
        <Empty icon={BellRing} title="Ninguém na lista de espera">
          Quando um horário lota, o cliente pode pedir para ser avisado se vagar. A lista aparece aqui.
        </Empty>
      </div>
    )
  return (
    <div className="stack">
      <div className="card list">
        {lista.map((e) => {
          const posicao = lista.filter((x) => x.data === e.data && x.hora === e.hora).findIndex((x) => x.id === e.id) + 1
          return (
            <div key={e.id} className="item-com-acao">
              <div className="list-item" style={{ minHeight: 0 }}>
                <BellRing size={18} className={e.vagaQuadraId ? 'tone-success' : 'faint'} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">{e.cliente.nome}</div>
                  <div className="small muted ellipsis">
                    {fmtDiaSemanaData(e.data)} · {e.hora}–{horaFim(e)} · {e.tipo ? TIPO_QUADRA[e.tipo].toLowerCase() : 'qualquer quadra'}
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                    {e.vagaQuadraId ? <Badge tone="success">Vagou: {nomesQuadras(config, [e.vagaQuadraId])}</Badge> : <Badge>{posicao}º na fila</Badge>}
                    {e.avisadoEm && <span className="tiny muted">avisado às {horaDe(e.avisadoEm)}</span>}
                  </div>
                </div>
              </div>
              <div className="row acao-lateral" style={{ gap: 6 }}>
                {e.vagaQuadraId && (
                  <a className="btn btn-secondary btn-sm" href={linkWhatsApp(e.cliente.tel, textoEspera(config, e))} target="_blank" rel="noreferrer" onClick={() => avisarEspera(e.id)}>
                    {e.avisadoEm ? <CheckCircle2 size={15} className="tone-success" /> : <MessageCircle size={15} className="tone-success" />} Avisar
                  </a>
                )}
                <button className="icon-btn" aria-label={`Tirar ${e.cliente.nome} da lista`} onClick={() => sairDaEspera(e.id)}>
                  <X size={16} />
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="tiny muted">Por ordem de chegada. Na versão final, o aviso vai sozinho pelo WhatsApp assim que o horário vaga.</div>
    </div>
  )
}

export function Grupos() {
  const { state, agora } = useReservas()
  const { rota } = useUi()
  const pend = pendencias(state, agora)
  const [aba, setAba] = useState(rota.params?.aba || (pend.pedidos.length ? 'eventos' : 'fixos'))
  const devendoFixos = pend.fixosDevendo.length + pend.fixosAguardando.length
  return (
    <div className="stack-lg">
      <PageHead title="Grupos" sub="Quem joga toda semana, eventos e quem espera vaga." />
      <Tabs
        options={[
          { id: 'fixos', label: 'Horários fixos', count: devendoFixos },
          { id: 'eventos', label: 'Eventos', count: pend.pedidos.length },
          { id: 'espera', label: 'Lista de espera', count: pend.espera.length }
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'fixos' ? <Fixos /> : aba === 'eventos' ? <Eventos semTitulo /> : <Espera />}
    </div>
  )
}
