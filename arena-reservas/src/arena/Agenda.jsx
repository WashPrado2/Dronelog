// Agenda do dia: quadras lado a lado, reservas, aulas fixas e bloqueios. Tocar num horário livre lança reserva.
import { useMemo, useState } from 'react'
import { BellRing, ChevronLeft, ChevronRight, CloudRain, MessageCircle, Plus } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { useComputador } from '../lib/useTela.js'
import { Alert, Chips, ConfirmSheet, Field, PageHead, Segmented, Sheet } from '../components/ui.jsx'
import { descricaoFixo, textoChuva } from '../lib/mensagens.js'
import { STATUS, TIPO_QUADRA, dividaFixo, fixoSegura, horaFim, nomesQuadras, ocorreEm, ocupacoes, pendencias, resumoDoDia, saldo, situacaoPagamento } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, addDias, diaDaSemana, fmtBRL, fmtBRLCurto, fmtData, fmtDataCurta, hoje, horaParaMin, linkWhatsApp, minParaHora, primeiroNome } from '../lib/utils.js'
import { NovaNoBalcao } from './Balcao.jsx'
import { FixoArena } from './FixoArena.jsx'
import { ReservaArena } from './ReservaArena.jsx'

const PX = 60 // altura de uma hora

function classeBloco(o, config, agora) {
  if (o.tipo === 'fixo') return dividaFixo(config, o.ref, agora) > 0 ? 'fixo devendo' : 'fixo'
  if (o.tipo === 'aula') return 'aula'
  if (o.tipo === 'bloqueio') return 'bloqueio'
  const r = o.ref
  if (r.status === STATUS.aguardando) return 'aguardando'
  if (r.tipo === 'evento') return 'evento'
  return situacaoPagamento(r)
}

function legendaBloco(o, data, config, agora) {
  if (o.tipo === 'fixo') {
    const d = dividaFixo(config, o.ref, agora)
    return `${o.ref.checkins?.[data] ? 'Na quadra · ' : ''}Fixo${d > 0 ? ` · deve ${fmtBRL(d)}` : ''}`
  }
  if (o.tipo === 'aula') return 'Aula fixa'
  if (o.tipo === 'bloqueio') return 'Bloqueado'
  const r = o.ref
  if (r.status === STATUS.aguardando) return 'Aguardando Pix'
  const s = situacaoPagamento(r)
  const pg = s === 'pago' ? 'Pago' : `Falta ${fmtBRL(saldo(r))}`
  return `${r.checkinEm ? 'Na quadra · ' : ''}${pg}`
}

const nomeBloco = (o) => (o.tipo === 'reserva' || o.tipo === 'fixo' ? o.ref.cliente.nome : o.tipo === 'aula' ? o.ref.nome : o.ref.motivo)

/** Avisos depois de registrar a chuva: mensagem pronta para cada cliente afetado. */
function AvisosChuva({ data }) {
  const { state } = useReservas()
  const { fecharSheet } = useUi()
  const { config } = state
  const reservas = state.reservas.filter((r) => r.data === data && r.chuva && r.status === STATUS.confirmada)
  const fixos = (state.fixos || []).filter((f) => (f.excecoes || []).some((e) => e.data === data && e.motivo === 'chuva'))
  const msgFixo = (f) => `Olá, ${primeiroNome(f.cliente.nome)}! Por causa da chuva, o jogo do seu horário fixo de ${fmtDataCurta(data)} (${descricaoFixo(config, f)}) não vai acontecer. Ele sai da conta do mês. 🌧️`
  return (
    <Sheet title="Avise os clientes" subtitle={`Chuva em ${fmtDataCurta(data)}`} onClose={() => fecharSheet()} footer={<button className="btn btn-primary" onClick={() => fecharSheet()}>Pronto</button>}>
      <div className="stack">
        <div className="small muted">Pelo app, cada cliente já vê a opção de remarcar sem custo ou ficar com crédito. Mande o aviso no WhatsApp:</div>
        {reservas.length + fixos.length === 0 ? (
          <div className="card card-pad small muted">Nenhum jogo nesse período.</div>
        ) : (
          <div className="card list">
            {reservas.map((r) => (
              <div key={r.id} className="list-item" style={{ minHeight: 0 }}>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">{r.cliente.nome}</div>
                  <div className="small muted">
                    {r.hora}–{horaFim(r)} · {nomesQuadras(config, r.quadraIds)}
                  </div>
                </div>
                {r.cliente.tel && (
                  <a className="btn btn-secondary btn-sm" href={linkWhatsApp(r.cliente.tel, textoChuva(config, r))} target="_blank" rel="noreferrer">
                    <MessageCircle size={15} className="tone-success" /> Avisar
                  </a>
                )}
              </div>
            ))}
            {fixos.map((f) => (
              <div key={f.id} className="list-item" style={{ minHeight: 0 }}>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">{f.cliente.nome}</div>
                  <div className="small muted">
                    Horário fixo · {f.hora}–{horaFim(f)} · {nomesQuadras(config, [f.quadraId])}
                  </div>
                </div>
                {f.cliente.tel && (
                  <a className="btn btn-secondary btn-sm" href={linkWhatsApp(f.cliente.tel, msgFixo(f))} target="_blank" rel="noreferrer">
                    <MessageCircle size={15} className="tone-success" /> Avisar
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  )
}

/** Choveu: fecha as quadras externas num período e libera remarcação sem custo. */
function ChuvaSheet({ data }) {
  const { state, agora, chuva } = useReservas()
  const { fecharSheet, trocarSheet } = useUi()
  const { config } = state
  const abre = horaParaMin(config.abertura)
  const fecha = horaParaMin(config.fechamento) || 1440
  const agoraMin = (() => {
    const d = new Date(agora)
    return d.getHours() * 60
  })()
  const opcoes = []
  for (let m = abre; m <= fecha; m += 60) opcoes.push(minParaHora(m % 1440))
  const [de, setDe] = useState(data === hoje() && agoraMin > abre && agoraMin < fecha ? minParaHora(agoraMin) : config.abertura)
  const [ate, setAte] = useState(config.fechamento)
  const [quadraIds, setQuadraIds] = useState(config.quadras.filter((q) => q.tipo === 'externa').map((q) => q.id))
  const [erro, setErro] = useState('')
  const ini = horaParaMin(de)
  const fim = horaParaMin(ate) || 1440
  const afetados = ocupacoes(state, data, agora).filter((o) => (o.tipo === 'reserva' || o.tipo === 'fixo') && quadraIds.includes(o.quadraId) && o.ini < fim && ini < o.fim && !(o.tipo === 'reserva' && o.ref.status !== STATUS.confirmada))
  const unicos = new Set(afetados.map((o) => o.ref.id)).size
  return (
    <Sheet
      title="Choveu?"
      subtitle={`${DIAS_SEMANA_LONGO[diaDaSemana(data)]}, ${fmtData(data)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!quadraIds.length}
            onClick={() => {
              const res = chuva({ data, de, ate, quadraIds })
              if (!res.ok) return setErro(res.erro)
              trocarSheet(() => <AvisosChuva data={data} />)
            }}
          >
            <CloudRain size={16} /> Fechar por chuva
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Quadras">
          <Chips multiple options={config.quadras.map((q) => ({ id: q.id, label: `${q.nome} · ${TIPO_QUADRA[q.tipo]}` }))} value={quadraIds} onChange={setQuadraIds} />
        </Field>
        <div className="grid-2">
          <Field label="Das" htmlFor="ch-de">
            <select id="ch-de" className="input" value={de} onChange={(e) => setDe(e.target.value)}>
              {opcoes.slice(0, -1).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
          <Field label="Até" htmlFor="ch-ate">
            <select id="ch-ate" className="input" value={ate} onChange={(e) => setAte(e.target.value)}>
              {opcoes.slice(1).map((h) => (
                <option key={h} value={h}>
                  {h === '00:00' ? 'Meia-noite' : h}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Alert tone="info">
          {unicos === 0 ? 'Nenhum jogo marcado nesse período.' : `${unicos} jogo(s) nesse período.`} Reservas: o cliente remarca sem custo ou fica com o valor como crédito. Horários fixos: o jogo sai da conta do mês.
        </Alert>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

export function Agenda() {
  const { state, agora, desbloquear } = useReservas()
  const { abrirSheet, avisar, navegar } = useUi()
  const { config } = state
  const pc = useComputador()
  const [data, setData] = useState(hoje())
  const [foco, setFoco] = useState(config.quadras[0]?.id || 'todas')
  const visiveis = pc || foco === 'todas' ? config.quadras : config.quadras.filter((q) => q.id === foco)
  const pend = pendencias(state, agora)
  const vagasEspera = pend.espera.filter((e) => e.data === data)
  const chuvasDia = (state.chuvas || []).filter((c) => c.data === data)
  const chuvaReservas = state.reservas.filter((r) => r.data === data && r.chuva && r.status === STATUS.confirmada)
  const fixosDia = (state.fixos || []).filter((f) => fixoSegura(f, agora) && ocorreEm(f, data)).length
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
    if (o.tipo === 'fixo') return abrirSheet(() => <FixoArena id={o.ref.id} data={data} />)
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
          <span className="kpi-label">Jogos</span>
          <span className="kpi-value">{resumo.reservas + resumo.fixos}</span>
          <span className="kpi-sub">
            {fixosDia > 0 ? `${fixosDia} fixo${fixosDia > 1 ? 's' : ''} · ` : ''}
            {resumo.horas}h de quadra
          </span>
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
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('grupos', { aba: 'eventos' })}>
            Ver eventos
          </button>
        </Alert>
      )}
      {vagasEspera.length > 0 && (
        <Alert tone="success">
          <BellRing size={15} style={{ verticalAlign: -2 }} /> Vagou horário para {vagasEspera.length === 1 ? `${vagasEspera[0].cliente.nome}, que está` : `${vagasEspera.length} pessoas que estão`} na lista de espera.{' '}
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('grupos', { aba: 'espera' })}>
            Avisar
          </button>
        </Alert>
      )}
      {chuvasDia.length > 0 && (
        <div className="chuva-faixa">
          <CloudRain size={18} />
          <div className="small grow">
            <b>Chuva registrada</b>{' '}
            {chuvasDia.map((c) => `das ${c.de} às ${c.ate === '00:00' ? '24:00' : c.ate} (${nomesQuadras(config, c.quadraIds)})`).join('; ')}.{' '}
            {chuvaReservas.length > 0 ? `${chuvaReservas.length} reserva(s) esperando o cliente remarcar ou pegar o crédito: ${chuvaReservas.map((r) => primeiroNome(r.cliente.nome)).join(', ')}.` : 'Todos os clientes já resolveram.'}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <AvisosChuva data={data} />)}>
            Avisos
          </button>
        </div>
      )}

      <div className="row-between wrap">
        <div className="ag-legenda">
          {[
            ['pago', 'Pago'],
            ['nada', 'Falta pagar'],
            ['aguardando', 'Aguardando Pix'],
            ['fixo', 'Horário fixo'],
            ['evento', 'Evento'],
            ['aula', 'Aula / bloqueio']
          ].map(([c, t]) => (
            <span key={c}>
              <i className={c} />
              {t}
            </span>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {config.chuva?.ativo && config.quadras.some((q) => q.tipo === 'externa') && data >= hoje() && (
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <ChuvaSheet data={data} />)}>
              <CloudRain size={16} /> Choveu?
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <NovaNoBalcao data={data} />)}>
            <Plus size={16} /> Lançar
          </button>
        </div>
      </div>

      <div className="ag-foco">
        <Segmented options={[...config.quadras.map((q) => ({ id: q.id, label: q.nome.replace('Quadra ', 'Q') })), { id: 'todas', label: 'Todas' }]} value={foco} onChange={setFoco} />
      </div>

      <div className="agenda-wrap">
        <div className={`agenda ${visiveis.length === 1 ? 'uma' : ''}`} style={{ gridTemplateColumns: `52px repeat(${visiveis.length}, minmax(${visiveis.length === 1 ? 0 : 124}px, 1fr))` }}>
          <div className="ag-head" />
          {visiveis.map((q) => (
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
          {visiveis.map((q) => {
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
                    className={`ag-bloco ${classeBloco(o, config, agora)}`}
                    style={{ top: ((o.ini - abre) / 60) * PX + 2, height: ((o.fim - o.ini) / 60) * PX - 4 }}
                    onClick={() => abrirBloco(o)}
                    title={`${minParaHora(o.ini)}–${minParaHora(o.fim)}`}
                  >
                    <b>{nomeBloco(o)}</b>
                    {o.fim - o.ini > 60 && (
                      <span>
                        {minParaHora(o.ini)}–{minParaHora(o.fim)}
                      </span>
                    )}
                    <span>{legendaBloco(o, data, config, agora)}</span>
                  </button>
                ))}
                {data === hoje() && agoraMin >= abre && agoraMin < fecha && <div className="ag-agora" style={{ top: ((agoraMin - abre) / 60) * PX }} />}
              </div>
            )
          })}
        </div>
      </div>
      <div className="tiny muted">Toque num horário vazio para lançar uma reserva feita por telefone ou no balcão, um horário fixo, ou para bloquear a quadra.</div>
    </div>
  )
}
