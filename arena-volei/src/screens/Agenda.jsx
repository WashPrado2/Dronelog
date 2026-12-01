import { useEffect, useState } from 'react'
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { ocupacaoSessao, sessoesDoDia, situacaoPagamento } from '../lib/domain.js'
import { addDias, diaDaSemana, DIAS_SEMANA, fmtBRL, hoje, horaParaMin, minParaHora, MESES_LONGO, parseISODate, somar } from '../lib/utils.js'
import { AluguelDetalhe, AluguelForm, tipoQuadraLabel } from '../sheets/Aluguel.jsx'
import { ChamadaSheet } from '../sheets/Turma.jsx'

const PX_POR_MIN = 0.9 // 54px por hora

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

  // semana de segunda a domingo
  const dow = diaDaSemana(data)
  const segunda = addDias(data, dow === 0 ? -6 : 1 - dow)
  const semana = Array.from({ length: 7 }, (_, i) => addDias(segunda, i))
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
      <div className="row-between">
        <div>
          <div className="page-title">Agenda</div>
          <div className="small muted">
            {MESES_LONGO[d.getMonth()]} {d.getFullYear()}
          </div>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button className="icon-btn" onClick={() => setData(addDias(data, -7))} aria-label="Semana anterior">
            <ChevronLeft size={18} />
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setData(h)} disabled={data === h}>
            Hoje
          </button>
          <button className="icon-btn" onClick={() => setData(addDias(data, 7))} aria-label="Próxima semana">
            <ChevronRight size={18} />
          </button>
          <label className="icon-btn" aria-label="Escolher data" style={{ position: 'relative', overflow: 'hidden' }}>
            <CalendarPlus size={18} />
            <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
          </label>
        </div>
      </div>

      <div className="daystrip">
        {semana.map((dia) => {
          const n = qtdAlugueis(dia)
          const w = diaDaSemana(dia)
          return (
            <button key={dia} className={`daybtn ${dia === data ? 'on' : ''} ${dia === h ? 'today' : ''} ${w === 0 || w === 6 ? 'weekend' : ''}`} onClick={() => setData(dia)}>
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
        <span><i style={{ background: 'var(--primary-soft)', borderLeft: '3px solid var(--primary)' }} />Aula</span>
        <span><i style={{ background: 'var(--accent-soft)', borderLeft: '3px solid var(--accent-border)' }} />Aluguel pago</span>
        <span><i className="lg-pend" />Aluguel a receber</span>
        <span className="faint">Toque num horário vazio para alugar</span>
      </div>

      <div className="sched">
        <div className="sched-head" style={{ gridTemplateColumns: cols }}>
          <div />
          {config.quadras.map((q) => (
            <div key={q.id}>
              <div className="ellipsis">{q.nome}</div>
              <div className="qt">{tipoQuadraLabel(q.tipo)}</div>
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
            <div key={q.id} className="sched-col" style={{ height: altura }} onClick={(e) => cliqueVazio(e, q.id)}>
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
                      className={`ev ev-aluguel ${sit.restante > 0 ? 'pend' : ''}`}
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
                      {Number(a.duracao) >= 90 && <div className="ev-sub">{sit.restante > 0 ? `falta ${fmtBRL(sit.restante)}` : 'pago'}</div>}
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
