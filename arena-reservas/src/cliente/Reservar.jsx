// Reservar: dia → duração → horário → quadra → confirmar e pagar.
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarSearch, PartyPopper } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Empty, PageHead, Segmented } from '../components/ui.jsx'
import { TIPO_QUADRA, horaFim, horariosDoDia } from '../lib/reservas.js'
import { DIAS_SEMANA, MESES, addDias, diaDaSemana, fmtBRL, fmtDiaSemanaData, fmtDuracao, hoje, parseISODate } from '../lib/utils.js'
import { ConfirmarReserva } from './Confirmar.jsx'

function Dias({ dias, valor, onChange }) {
  const h = hoje()
  return (
    <div className="dias" role="listbox" aria-label="Dia">
      {dias.map((d, i) => {
        const dt = parseISODate(d)
        return (
          <button key={d} className={`dia-btn ${valor === d ? 'on' : ''}`} onClick={() => onChange(d)} role="option" aria-selected={valor === d}>
            <small>{d === h ? 'Hoje' : d === addDias(h, 1) ? 'Amanhã' : DIAS_SEMANA[diaDaSemana(d)]}</small>
            <b>{dt.getDate()}</b>
            <em>{i === 0 || dt.getDate() === 1 ? MESES[dt.getMonth()] : ' '}</em>
          </button>
        )
      })}
    </div>
  )
}

function Secao({ titulo, children, extra }) {
  return (
    <section>
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div className="card-title">{titulo}</div>
        {extra}
      </div>
      {children}
    </section>
  )
}

export function Reservar() {
  const { state, agora } = useReservas()
  const { rota, abrirSheet, navegar } = useUi()
  const { config } = state
  const p = rota.params || {}
  const dias = useMemo(() => Array.from({ length: Number(config.diasAFrente) || 14 }, (_, i) => addDias(hoje(), i)), [config.diasAFrente])
  const [data, setData] = useState(p.data || dias[0])
  const [duracao, setDuracao] = useState(p.duracao || config.duracoes[0])
  const [tipo, setTipo] = useState('')
  const [hora, setHora] = useState(p.hora || null)
  const [quadraId, setQuadraId] = useState(p.quadraId || null)

  const horarios = useMemo(() => horariosDoDia(state, data, duracao, { tipo: tipo || null, agora }), [state, data, duracao, tipo, agora])
  const livres = horarios.filter((h) => h.disponivel)
  const escolhido = horarios.find((h) => h.hora === hora && h.disponivel)
  const quadra = escolhido?.livres.find((q) => q.id === quadraId)

  // hoje sem horário: pula para amanhã
  useEffect(() => {
    if (!p.data && data === dias[0] && livres.length === 0 && horarios.length === 0) setData(dias[1])
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // mudou dia/duração/tipo: se o horário não serve mais, limpa; se a quadra saiu, escolhe a primeira livre
  useEffect(() => {
    if (!escolhido) {
      if (hora) setHora(null)
      if (quadraId) setQuadraId(null)
    } else if (!quadra) setQuadraId(escolhido.livres[0]?.id || null)
  }, [escolhido, quadra]) // eslint-disable-line react-hooks/exhaustive-deps

  const continuar = () =>
    abrirSheet(() => (
      <ConfirmarReserva
        quadraId={quadraId}
        data={data}
        hora={hora}
        duracao={duracao}
        onReservado={() => {
          setHora(null)
          setQuadraId(null)
        }}
      />
    ))

  const resumoTexto = quadra ? `${fmtDiaSemanaData(data)} · ${hora}–${horaFim({ hora, duracao })} · ${quadra.nome}` : hora ? 'Escolha a quadra' : 'Escolha um horário'

  return (
    <div className="stack-lg">
      <PageHead eyebrow={config.nomeArena} title="Reservar quadra" sub="Escolha o dia, quanto tempo e o horário. O pagamento é pelo Pix." />

      <div className="reservar-grid">
        <div className="stack-lg">
          <Secao titulo="Dia">
            <Dias dias={dias} valor={data} onChange={setData} />
          </Secao>

          <div className="grid-2" style={{ gap: 16, alignItems: 'start' }}>
            <Secao titulo="Quanto tempo">
              <Segmented options={config.duracoes.map((d) => ({ id: d, label: fmtDuracao(d) }))} value={duracao} onChange={setDuracao} />
            </Secao>
            <Secao titulo="Quadra">
              <Segmented
                options={[
                  { id: '', label: 'Qualquer' },
                  { id: 'interna', label: 'Interna' },
                  { id: 'externa', label: 'Externa' }
                ]}
                value={tipo}
                onChange={setTipo}
              />
            </Secao>
          </div>

          <Secao titulo="Horário de início" extra={<span className="tiny muted">{livres.length} horário(s) livre(s)</span>}>
            {horarios.length === 0 ? (
              <div className="card">
                <Empty icon={CalendarSearch} title="Não há mais horários neste dia">
                  Escolha outro dia acima.
                </Empty>
              </div>
            ) : livres.length === 0 ? (
              <div className="card">
                <Empty icon={CalendarSearch} title={`Nenhum horário livre para ${fmtDuracao(duracao)}`}>
                  Tente menos tempo, outro tipo de quadra ou outro dia.
                </Empty>
              </div>
            ) : (
              <div className="horarios">
                {horarios.map((h) => (
                  <button
                    key={h.hora}
                    className={`hora-btn ${hora === h.hora && h.disponivel ? 'on' : ''}`}
                    disabled={!h.disponivel}
                    onClick={() => {
                      setHora(h.hora)
                      setQuadraId(h.livres[0]?.id || null)
                    }}
                    aria-label={h.disponivel ? `${h.hora}, a partir de ${fmtBRL(h.aPartirDe)}` : `${h.hora}, lotado`}
                  >
                    <b>{h.hora}</b>
                    <span>{h.disponivel ? fmtBRL(h.aPartirDe).replace(',00', '') : 'Lotado'}</span>
                  </button>
                ))}
              </div>
            )}
          </Secao>

          {escolhido && (
            <Secao titulo={`Quadras livres às ${hora}`}>
              <div className="stack-sm">
                {escolhido.livres.map((q) => (
                  <button key={q.id} className={`quadra-opcao ${quadraId === q.id ? 'on' : ''}`} onClick={() => setQuadraId(q.id)} aria-pressed={quadraId === q.id}>
                    <span className="radio" />
                    <span className="grow">
                      <span className="opcao-titulo">{q.nome}</span>
                      <span className="opcao-sub">{TIPO_QUADRA[q.tipo]}</span>
                    </span>
                    <b className="num">{fmtBRL(q.valor)}</b>
                  </button>
                ))}
              </div>
            </Secao>
          )}

          <button className="opcao" onClick={() => navegar('evento')}>
            <span className="icon-tile">
              <PartyPopper size={20} />
            </span>
            <span className="grow">
              <span className="opcao-titulo">Várias quadras ou mais de {fmtDuracao(Math.max(...config.duracoes))}?</span>
              <span className="opcao-sub">Peça um evento ou confraternização</span>
            </span>
            <ArrowRight size={18} className="faint" />
          </button>
        </div>

        {/* computador: resumo ao lado */}
        <aside className="resumo-lateral card card-pad stack" aria-label="Resumo da reserva">
          <div className="card-title">Sua reserva</div>
          <div className="stack-sm small">
            <div className="row-between">
              <span className="muted">Dia</span>
              <span>{fmtDiaSemanaData(data)}</span>
            </div>
            <div className="row-between">
              <span className="muted">Horário</span>
              <span>{hora ? `${hora} às ${horaFim({ hora, duracao })}` : '—'}</span>
            </div>
            <div className="row-between">
              <span className="muted">Quadra</span>
              <span>{quadra ? `${quadra.nome} · ${TIPO_QUADRA[quadra.tipo]}` : '—'}</span>
            </div>
          </div>
          <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            <span className="bold">Total</span>
            <span className="bold num" style={{ fontSize: 20 }}>
              {quadra ? fmtBRL(quadra.valor) : '—'}
            </span>
          </div>
          <button className="btn btn-primary btn-block" disabled={!quadra} onClick={continuar}>
            Continuar <ArrowRight size={16} />
          </button>
          <div className="tiny muted">Cancelamento grátis até {config.cancelamentoHoras}h antes.</div>
        </aside>
      </div>

      {/* celular: barra fixa embaixo */}
      <div className="espaco-resumo" />
      <div className="resumo-fixo">
        <div className="grow">
          <div className="small bold ellipsis">{resumoTexto}</div>
          <div className="tiny muted">{quadra ? `${TIPO_QUADRA[quadra.tipo]} · ${fmtDuracao(duracao)}` : `${fmtDuracao(duracao)} · ${tipo ? TIPO_QUADRA[tipo] : 'qualquer quadra'}`}</div>
        </div>
        <div className="bold num">{quadra ? fmtBRL(quadra.valor) : ''}</div>
        <button className="btn btn-primary" disabled={!quadra} onClick={continuar}>
          Continuar
        </button>
      </div>
    </div>
  )
}
