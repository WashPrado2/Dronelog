// Agenda do dia: quadras lado a lado, reservas, aulas fixas e bloqueios. Tocar num horário livre lança reserva.
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, ConfirmSheet, PageHead } from '../components/ui.jsx'
import { STATUS, TIPO_QUADRA, horaFim, ocupacoes, resumoDoDia, saldo, situacaoPagamento } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, addDias, diaDaSemana, fmtBRL, fmtBRLCurto, fmtData, hoje, horaParaMin, minParaHora } from '../lib/utils.js'
import { NovaNoBalcao } from './Balcao.jsx'
import { ReservaArena } from './ReservaArena.jsx'

const PX = 60 // altura de uma hora

function classeBloco(o) {
  if (o.tipo === 'aula') return 'aula'
  if (o.tipo === 'bloqueio') return 'bloqueio'
  const r = o.ref
  if (r.status === STATUS.aguardando) return 'aguardando'
  if (r.tipo === 'evento') return 'evento'
  return situacaoPagamento(r)
}

function legendaBloco(o) {
  if (o.tipo === 'aula') return 'Aula fixa'
  if (o.tipo === 'bloqueio') return 'Bloqueado'
  const r = o.ref
  if (r.status === STATUS.aguardando) return 'Aguardando Pix'
  const s = situacaoPagamento(r)
  const pg = s === 'pago' ? 'Pago' : `Falta ${fmtBRL(saldo(r))}`
  return `${r.checkinEm ? 'Na quadra · ' : ''}${pg}`
}

export function Agenda() {
  const { state, agora, desbloquear } = useReservas()
  const { abrirSheet, avisar, navegar } = useUi()
  const { config } = state
  const [data, setData] = useState(hoje())
  const abre = horaParaMin(config.abertura)
  const fecha = horaParaMin(config.fechamento) || 1440
  const horas = Math.ceil((fecha - abre) / 60)
  const ocup = useMemo(() => ocupacoes(state, data, agora), [state, data, agora])
  const resumo = resumoDoDia(state, data, agora)
  const pedidos = state.reservas.filter((r) => r.data === data && r.status === STATUS.pedido)
  const agoraMin = (() => {
    const d = new Date(agora)
    return d.getHours() * 60 + d.getMinutes()
  })()

  const abrirBloco = (o) => {
    if (o.tipo === 'reserva') return abrirSheet(() => <ReservaArena id={o.ref.id} />)
    if (o.tipo === 'aula') return avisar('Aula fixa: mude em Ajustes → Aulas fixas')
    abrirSheet(() => (
      <ConfirmSheet
        title="Desbloquear horário?"
        message={`${o.ref.motivo} · ${o.ref.hora} às ${horaFim(o.ref)}. O horário volta a aparecer para os clientes.`}
        confirmLabel="Desbloquear"
        onConfirm={() => {
          desbloquear(o.ref.id)
          avisar('Horário desbloqueado')
        }}
      />
    ))
  }

  return (
    <div className="stack-lg">
      <PageHead eyebrow={`${DIAS_SEMANA_LONGO[diaDaSemana(data)]}, ${fmtData(data)}`} title="Agenda">
        <div className="row" style={{ gap: 6 }}>
          <button className="icon-btn" onClick={() => setData(addDias(data, -1))} aria-label="Dia anterior">
            <ChevronLeft size={18} />
          </button>
          <button className={`btn btn-sm ${data === hoje() ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setData(hoje())}>
            Hoje
          </button>
          <button className="icon-btn" onClick={() => setData(addDias(data, 1))} aria-label="Próximo dia">
            <ChevronRight size={18} />
          </button>
        </div>
      </PageHead>

      <div className="kpis">
        <div className="kpi">
          <span className="kpi-label">Reservas</span>
          <span className="kpi-value">{resumo.reservas}</span>
          <span className="kpi-sub">{resumo.horas}h de quadra</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Ocupação</span>
          <span className="kpi-value">{resumo.ocupacao}%</span>
          <span className="kpi-sub">sem contar as aulas</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Recebido</span>
          <span className="kpi-value tone-success">{fmtBRLCurto(resumo.recebido)}</span>
          <span className="kpi-sub">de {fmtBRLCurto(resumo.valor)} reservados</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Falta receber</span>
          <span className={`kpi-value ${resumo.aReceber > 0 ? 'tone-warning' : ''}`}>{fmtBRLCurto(resumo.aReceber)}</span>
          <span className="kpi-sub">no local, depois do jogo</span>
        </div>
      </div>

      {pedidos.length > 0 && (
        <Alert tone="info">
          {pedidos.length} pedido(s) de evento para este dia esperando resposta.{' '}
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('eventos')}>
            Ver eventos
          </button>
        </Alert>
      )}

      <div className="row-between wrap">
        <div className="ag-legenda">
          {[
            ['pago', 'Pago'],
            ['nada', 'Falta pagar'],
            ['aguardando', 'Aguardando Pix'],
            ['evento', 'Evento'],
            ['aula', 'Aula / bloqueio']
          ].map(([c, t]) => (
            <span key={c}>
              <i className={c} />
              {t}
            </span>
          ))}
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <NovaNoBalcao data={data} />)}>
          <Plus size={16} /> Reserva no balcão
        </button>
      </div>

      <div className="agenda-wrap">
        <div className="agenda" style={{ gridTemplateColumns: `52px repeat(${config.quadras.length}, minmax(124px, 1fr))` }}>
          <div className="ag-head" />
          {config.quadras.map((q) => (
            <div key={q.id} className="ag-head">
              {q.nome}
              <small>{TIPO_QUADRA[q.tipo]}</small>
            </div>
          ))}
          <div className="ag-horas" style={{ height: horas * PX }}>
            {Array.from({ length: horas }, (_, i) => (
              <span key={i} className="ag-hora" style={{ top: i * PX + 11 }}>
                {minParaHora(abre + i * 60)}
              </span>
            ))}
          </div>
          {config.quadras.map((q) => {
            const daQuadra = ocup.filter((o) => o.quadraId === q.id)
            return (
              <div key={q.id} className="ag-col" style={{ height: horas * PX }}>
                {Array.from({ length: horas }, (_, i) => {
                  const ini = abre + i * 60
                  const ocupado = daQuadra.some((o) => o.ini < ini + 60 && ini < o.fim)
                  return (
                    <div key={i}>
                      <div className="ag-linha" style={{ top: i * PX }} />
                      {!ocupado && (
                        <button
                          className="ag-livre"
                          style={{ top: i * PX, height: PX }}
                          aria-label={`${q.nome} livre às ${minParaHora(ini)}`}
                          title="Lançar reserva ou bloquear"
                          onClick={() => abrirSheet(() => <NovaNoBalcao data={data} quadraId={q.id} hora={minParaHora(ini)} />)}
                        />
                      )}
                    </div>
                  )
                })}
                {daQuadra.map((o) => (
                  <button
                    key={(o.ref.id || o.ref.nome) + o.quadraId}
                    className={`ag-bloco ${classeBloco(o)}`}
                    style={{ top: ((o.ini - abre) / 60) * PX + 2, height: ((o.fim - o.ini) / 60) * PX - 4 }}
                    onClick={() => abrirBloco(o)}
                    title={`${minParaHora(o.ini)}–${minParaHora(o.fim)}`}
                  >
                    <b>{o.tipo === 'reserva' ? o.ref.cliente.nome : o.tipo === 'aula' ? o.ref.nome : o.ref.motivo}</b>
                    {o.fim - o.ini > 60 && (
                      <span>
                        {minParaHora(o.ini)}–{minParaHora(o.fim)}
                      </span>
                    )}
                    <span>{legendaBloco(o)}</span>
                  </button>
                ))}
                {data === hoje() && agoraMin >= abre && agoraMin < fecha && <div className="ag-agora" style={{ top: ((agoraMin - abre) / 60) * PX }} />}
              </div>
            )
          })}
        </div>
      </div>
      <div className="tiny muted">Toque num horário vazio para lançar uma reserva feita por telefone ou no balcão, ou para bloquear a quadra.</div>
    </div>
  )
}
