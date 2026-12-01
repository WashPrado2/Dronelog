import { useEffect, useRef, useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { PageHead } from '../components/ui.jsx'
import { ocupacaoSessao, sessoesDoDia, situacaoPagamento } from '../lib/domain.js'
import { addDias, diaDaSemana, diffDias, DIAS_SEMANA, DIAS_SEMANA_LONGO, fmtBRL, hoje, horaParaMin, minParaHora, MESES_LONGO, parseISODate, somar } from '../lib/utils.js'
import { AluguelDetalhe, AluguelForm, tipoQuadraLabel } from '../sheets/Aluguel.jsx'
import { ChamadaSheet } from '../sheets/Turma.jsx'

const PX_POR_MIN = 0.9 // 54px por hora

function fmtDiaLongo(data, h) {
  if (data === h) return 'Hoje'
  if (data === addDias(h, 1)) return 'Amanhã'
  const d = parseISODate(data)
  return `${DIAS_SEMANA_LONGO[d.getDay()]}, ${d.getDate()}`
}

/** Desenho de quadra (vista de cima, com a rede no meio). */
export function CourtGlyph({ tipo, size = 30 }) {
  const cor = tipo === 'externa' ? 'var(--gold)' : 'var(--sea)'
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 50 31" aria-hidden="true">
      <rect x="1.5" y="1.5" width="47" height="28" rx="3" fill={tipo === 'externa' ? 'var(--gold-soft)' : 'var(--sea-soft)'} stroke={cor} strokeWidth="1.5" />
      <line x1="25" y1="0" x2="25" y2="31" stroke={cor} strokeWidth="2.2" />
      {tipo !== 'externa' && <path d="M4 1.5 L25 -4 L46 1.5" fill="none" stroke={cor} strokeWidth="1.2" opacity=".7" />}
    </svg>
  )
}

export function Agenda() {
  const { state, idx } = useArena()
  const { rota, abrirSheet } = useUi()
  const [data, setData] = useState(rota.params.data || hoje())
  useEffect(() => {
    if (rota.params.data) setData(rota.params.data)
  }, [rota.params.data])

  const { config } = state
  const h = hoje()
  const abre = horaParaMin(config.abertura)
  const fecha = horaParaMin(config.fechamento)
  const altura = (fecha - abre) * PX_POR_MIN
  const d = parseISODate(data)

  // faixa de dias: uma semana antes do dia escolhido até 5 semanas depois
  const inicioFaixa = addDias(data < h ? data : h, -7)
  const dias = Array.from({ length: Math.max(42, diffDias(inicioFaixa, data) + 28) }, (_, i) => addDias(inicioFaixa, i))
  const tiras = useRef(null)
  useEffect(() => {
    tiras.current?.querySelector(`[data-dia="${data}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [data])
  const qtdAlugueis = (dia) => state.alugueis.filter((a) => a.data === dia && a.status !== 'cancelado').length

  const sessoes = sessoesDoDia(state, data)
  const alugueis = state.alugueis.filter((a) => a.data === data && a.status !== 'cancelado')
  const valorDia = somar(alugueis, (a) => a.valor)
  const aReceber = somar(alugueis, (a) => situacaoPagamento(a.valor, idx.get(a.id) || 0).restante)

  const agora = new Date()
  const agoraMin = agora.getHours() * 60 + agora.getMinutes()

  const linhas = []
  for (let m = Math.ceil(abre / 30) * 30; m <= fecha; m += 30) linhas.push(m)

  const cliqueVazio = (e, quadraId) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const min = abre + Math.floor(y / PX_POR_MIN / 30) * 30
    abrirSheet(() => <AluguelForm inicial={{ quadraId, data, hora: minParaHora(Math.min(min, fecha - 60)) }} />)
  }

  const cols = `44px repeat(${config.quadras.length}, minmax(0, 1fr))`

  return (
    <div className="stack">
      <PageHead eyebrow={`${MESES_LONGO[d.getMonth()]} ${d.getFullYear()}`} title={fmtDiaLongo(data, h)}>
        <div className="row" style={{ gap: 6 }}>
          {data !== h && (
            <button className="btn btn-secondary btn-sm" onClick={() => setData(h)}>
              Hoje
            </button>
          )}
          <label className="icon-btn" aria-label="Escolher data" title="Escolher data" style={{ position: 'relative', overflow: 'hidden' }}>
            <CalendarPlus size={18} />
            <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
          </label>
        </div>
      </PageHead>

      <div className="tickets" ref={tiras}>
        {dias.map((dia) => {
          const n = qtdAlugueis(dia)
          const w = diaDaSemana(dia)
          return (
            <button key={dia} data-dia={dia} className={`ticket ${dia === data ? 'on' : ''} ${dia === h ? 'today' : ''} ${w === 0 || w === 6 ? 'weekend' : ''}`} onClick={() => setData(dia)}>
              <span className="dw">{DIAS_SEMANA[w]}</span>
              <span className="dn">{parseISODate(dia).getDate()}</span>
              <span className="dots" aria-label={`${n} aluguéis`}>
                {Array.from({ length: Math.min(n, 4) }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <div className="row-between wrap small">
        <span className="muted">
          {sessoes.filter((s) => !s.cancelamento).length} aula(s) · {alugueis.length} aluguel(éis)
          {alugueis.length > 0 && ` · ${fmtBRL(valorDia)}`}
        </span>
        {aReceber > 0 && <span className="bold tone-danger num">{fmtBRL(aReceber)} a receber</span>}
      </div>

      <div className="legend">
        <span><i className="lg-aula" />Aula</span>
        <span><i className="lg-pago" />Aluguel pago</span>
        <span><i className="lg-pend" />A receber / Pix pendente</span>
        <span className="faint">Toque num horário vazio para alugar</span>
      </div>

      <div className="sched">
        <div className="sched-head" style={{ gridTemplateColumns: cols }}>
          <div />
          {config.quadras.map((q) => (
            <div key={q.id}>
              <CourtGlyph tipo={q.tipo} />
              <div className="ellipsis" style={{ maxWidth: '100%' }}>{q.nome}</div>
              <div className={`qt ${q.tipo}`}>{tipoQuadraLabel(q.tipo)}</div>
            </div>
          ))}
        </div>
        <div className="sched-body" style={{ gridTemplateColumns: cols, height: altura + 12, paddingTop: 8 }}>
          <div className="sched-times">
            {linhas
              .filter((m) => m % 60 === 0)
              .map((m) => (
                <div key={m} className="sched-time" style={{ top: (m - abre) * PX_POR_MIN }}>
                  {minParaHora(m)}
                </div>
              ))}
          </div>
          {config.quadras.map((q) => (
            <div key={q.id} className={`sched-col ${q.tipo}`} style={{ height: altura }} onClick={(e) => cliqueVazio(e, q.id)}>
              {linhas.map((m) => (
                <div key={m} className={`sched-line ${m % 60 ? 'half' : ''}`} style={{ top: (m - abre) * PX_POR_MIN }} />
              ))}
              {data === h && agoraMin >= abre && agoraMin <= fecha && <div className="sched-now" style={{ top: (agoraMin - abre) * PX_POR_MIN }} />}

              {sessoes
                .filter((s) => s.turma.quadraId === q.id)
                .map((s) => {
                  const oc = ocupacaoSessao(state, s.turma, data)
                  return (
                    <button
                      key={s.turma.id}
                      className={`ev ${s.cancelamento ? 'ev-cancelada' : 'ev-aula'}`}
                      style={{ top: (s.inicio - abre) * PX_POR_MIN + 1, height: (s.fim - s.inicio) * PX_POR_MIN - 2 }}
                      onClick={(e) => {
                        e.stopPropagation()
                        abrirSheet(() => <ChamadaSheet turmaId={s.turma.id} data={data} />)
                      }}
                    >
                      <div className="ev-title">{s.turma.nome}</div>
                      <div className="ev-sub">
                        {minParaHora(s.inicio)} · {s.cancelamento ? 'cancelada' : `${oc.total}/${oc.capacidade || '∞'}`}
                      </div>
                    </button>
                  )
                })}

              {alugueis
                .filter((a) => a.quadraId === q.id)
                .map((a) => {
                  const ini = horaParaMin(a.hora)
                  const sit = situacaoPagamento(a.valor, idx.get(a.id) || 0)
                  return (
                    <button
                      key={a.id}
                      className={`ev ev-aluguel ${a.status === 'aguardando' ? 'online-pend' : sit.restante > 0 ? 'pend' : ''}`}
                      style={{ top: (ini - abre) * PX_POR_MIN + 1, height: Number(a.duracao) * PX_POR_MIN - 2 }}
                      onClick={(e) => {
                        e.stopPropagation()
                        abrirSheet(() => <AluguelDetalhe id={a.id} />)
                      }}
                    >
                      <div className="ev-title">{a.cliente}</div>
                      <div className="ev-sub">
                        {a.hora}–{minParaHora(ini + Number(a.duracao))}
                      </div>
                      {a.status === 'aguardando' ? <div className="ev-sub">Pix pendente</div> : Number(a.duracao) >= 90 && <div className="ev-sub">{a.origem === 'online' ? 'online · ' : ''}{sit.restante > 0 ? `falta ${fmtBRL(sit.restante)}` : 'pago'}</div>}
                    </button>
                  )
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
