// Gráficos simples (sem biblioteca), seguindo os tokens do tema.
import { useEffect, useRef, useState } from 'react'
import { fmtBRL } from '../lib/utils.js'

/** Barras horizontais de uma série só (ex.: entradas por categoria). */
export function BarrasHorizontais({ itens, cor = 'var(--series-1)', vazio = 'Sem lançamentos' }) {
  const [ativo, setAtivo] = useState(null)
  if (!itens.length) return <div className="small muted">{vazio}</div>
  const max = Math.max(...itens.map((i) => i.total), 1)
  const total = itens.reduce((s, i) => s + i.total, 0)
  return (
    <div className="stack-sm" role="list">
      {itens.map((i) => {
        const pct = total ? Math.round((i.total / total) * 100) : 0
        return (
          <div
            key={i.id}
            className="hbar-row"
            role="listitem"
            title={`${i.label}: ${fmtBRL(i.total)} (${pct}%)`}
            onMouseEnter={() => setAtivo(i.id)}
            onMouseLeave={() => setAtivo(null)}
            style={{ opacity: ativo && ativo !== i.id ? 0.55 : 1 }}
          >
            <div className="ellipsis">{i.label}</div>
            <div className="hbar-track">
              <div className="hbar-fill" style={{ width: `${(i.total / max) * 100}%`, background: cor }} />
            </div>
            <div className="num bold" style={{ minWidth: 86, textAlign: 'right' }}>
              {fmtBRL(i.total)} <span className="faint tiny">{pct}%</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function useLargura() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** Entradas x saídas por mês (barras agrupadas), com tabela logo abaixo. */
export function EntradasSaidasMensal({ meses }) {
  const [hover, setHover] = useState(null)
  const [ref, largura] = useLargura()
  const W = largura || 320
  const H = 180
  const padL = 8
  const padR = 8
  const padT = 12
  const padB = 24
  const max = Math.max(1, ...meses.flatMap((m) => [m.entradas, m.saidas]))
  // escala "redonda" para as linhas de grade
  const passo = Math.pow(10, Math.floor(Math.log10(max)))
  const topo = Math.ceil(max / passo) * passo
  const plotH = H - padT - padB
  const grupoW = (W - padL - padR) / meses.length
  const barW = Math.max(6, Math.min(24, (grupoW - 14) / 2))
  const y = (v) => padT + plotH - (v / topo) * plotH
  const grades = [0.5, 1].map((f) => topo * f)

  const barra = (x, v, cor, key) => {
    const h = Math.max(0, (v / topo) * plotH)
    if (h < 0.5) return <rect key={key} x={x} y={padT + plotH - 1} width={barW} height={1} fill={cor} />
    const r = Math.min(4, h, barW / 2)
    const top = padT + plotH - h
    // canto arredondado só em cima (ponta do dado), base reta no eixo
    const d = `M${x},${padT + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${padT + plotH} Z`
    return <path key={key} d={d} fill={cor} />
  }

  return (
    <div className="stack">
      <div className="row" style={{ gap: 16, fontSize: 12 }}>
        <span className="muted">
          <i className="legend-dot" style={{ background: 'var(--series-1)' }} />
          Entradas
        </span>
        <span className="muted">
          <i className="legend-dot" style={{ background: 'var(--series-2)' }} />
          Saídas
        </span>
      </div>
      <div className="chart-wrap" ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Entradas e saídas dos últimos meses" style={{ display: 'block', overflow: 'visible' }}>
          {grades.map((g) => (
            <g key={g}>
              <line x1={padL} x2={W - padR} y1={y(g)} y2={y(g)} stroke="var(--grid)" strokeWidth="1" />
              <text x={W - padR} y={y(g) - 4} textAnchor="end" fontSize="11" fill="var(--faint)">
                {g >= 1000 ? `${(g / 1000).toLocaleString('pt-BR')} mil` : g.toLocaleString('pt-BR')}
              </text>
            </g>
          ))}
          {meses.map((m, i) => {
            const cx = padL + grupoW * i + grupoW / 2
            const on = hover === i
            return (
              <g key={m.comp} opacity={hover != null && !on ? 0.5 : 1}>
                {barra(cx - barW - 1, m.entradas, 'var(--series-1)', 'e')}
                {barra(cx + 1, m.saidas, 'var(--series-2)', 's')}
                <text x={cx} y={H - 6} textAnchor="middle" fontSize="12" fill={on ? 'var(--text)' : 'var(--muted)'} fontWeight={m.atual ? 700 : 400}>
                  {m.label}
                </text>
                <rect
                  x={padL + grupoW * i}
                  y={0}
                  width={grupoW}
                  height={H}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => setHover(hover === i ? null : i)}
                  style={{ cursor: 'pointer' }}
                />
              </g>
            )
          })}
          <line x1={padL} x2={W - padR} y1={padT + plotH} y2={padT + plotH} stroke="var(--axis)" strokeWidth="1" />
        </svg>
        {hover != null && (
          <div className="chart-tip" style={{ left: `${((padL + grupoW * hover + grupoW / 2) / W) * 100}%`, top: `${(y(Math.max(meses[hover].entradas, meses[hover].saidas)) / H) * 100}%` }}>
            <div className="bold">{meses[hover].labelLongo}</div>
            <div>Entradas: {fmtBRL(meses[hover].entradas)}</div>
            <div>Saídas: {fmtBRL(meses[hover].saidas)}</div>
            <div>Saldo: {fmtBRL(meses[hover].entradas - meses[hover].saidas)}</div>
          </div>
        )}
      </div>
      <table className="tbl">
        <thead>
          <tr>
            <th>Mês</th>
            <th>Entradas</th>
            <th>Saídas</th>
            <th>Saldo</th>
          </tr>
        </thead>
        <tbody>
          {meses.map((m) => (
            <tr key={m.comp} style={m.atual ? { fontWeight: 700 } : undefined}>
              <td>{m.label}</td>
              <td>{fmtBRL(m.entradas)}</td>
              <td>{fmtBRL(m.saidas)}</td>
              <td className={m.entradas - m.saidas < 0 ? 'tone-danger' : ''}>{fmtBRL(m.entradas - m.saidas)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
