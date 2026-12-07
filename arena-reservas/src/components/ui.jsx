// Componentes de interface reutilizáveis.
import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Info, MessageCircle, X } from 'lucide-react'
import { addMeses, fmtCompetencia, linkWhatsApp, parseValor } from '../lib/utils.js'
import { useUi } from '../app-context.jsx'

export function Sheet({ title, subtitle, onClose, children, footer }) {
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-head">
        <div className="grow">
          <div className="sheet-title">{title}</div>
          {subtitle && <div className="sheet-sub">{subtitle}</div>}
        </div>
        <button className="icon-btn plain" onClick={onClose} aria-label="Fechar">
          <X size={22} />
        </button>
      </div>
      <div className="sheet-body">{children}</div>
      {footer && <div className="sheet-foot">{footer}</div>}
    </div>
  )
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div className="field">
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {error ? <div className="field-error">{error}</div> : hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  )
}

/** Campo de dinheiro: o usuário digita livremente ("150", "150,50"), guardamos o texto. */
export function MoneyInput({ value, onChange, id, autoFocus, invalid }) {
  const [txt, setTxt] = useState(() => (value === '' || value == null ? '' : String(value).replace('.', ',')))
  const last = useRef(value)
  useEffect(() => {
    if (value !== last.current && parseValor(txt) !== Number(value)) {
      setTxt(value === '' || value == null ? '' : String(value).replace('.', ','))
    }
    last.current = value
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="money">
      <span>R$</span>
      <input
        id={id}
        className={`input num ${invalid ? 'invalid' : ''}`}
        inputMode="decimal"
        placeholder="0,00"
        autoFocus={autoFocus}
        value={txt}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, '')
          setTxt(t)
          last.current = parseValor(t)
          onChange(parseValor(t))
        }}
      />
    </div>
  )
}

export function Chips({ options, value, onChange, scroll, multiple }) {
  const isOn = (id) => (multiple ? (value || []).includes(id) : value === id)
  const toggle = (id) => {
    if (!multiple) return onChange(id)
    const cur = value || []
    onChange(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])
  }
  return (
    <div className={`chips ${scroll ? 'scroll' : ''}`}>
      {options.map((o) => (
        <button type="button" key={o.id} className={`chip ${isOn(o.id) ? 'on' : ''}`} onClick={() => toggle(o.id)} aria-pressed={isOn(o.id)}>
          {o.label}
          {o.count != null && <span className="count">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button type="button" key={o.id} role="tab" aria-selected={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Abas da página (texto com sublinhado na cor de destaque). */
export function Tabs({ options, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button type="button" key={o.id} role="tab" aria-selected={value === o.id} className={`tab ${value === o.id ? 'on' : ''}`} onClick={() => onChange(o.id)}>
          {o.label}
          {o.count ? <span className="count">{o.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** Cabeçalho das telas: sobretítulo, título grande e ações à direita. */
export function PageHead({ eyebrow, title, sub, children }) {
  return (
    <div className="page-head">
      <div className="grow">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {sub && <div className="page-sub">{sub}</div>}
      </div>
      {children}
    </div>
  )
}

export function Badge({ tone = 'neutral', children, icon: Icon }) {
  return (
    <span className={`badge badge-${tone}`}>
      {Icon && <Icon size={12} strokeWidth={2.5} />}
      {children}
    </span>
  )
}

export function Empty({ icon: Icon = Info, title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={26} />
      </div>
      {title && <div className="empty-title">{title}</div>}
      {children && <div className="small">{children}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

export function Alert({ tone = 'warning', children }) {
  const Icon = tone === 'info' || tone === 'success' ? Info : AlertTriangle
  return (
    <div className={`alert alert-${tone}`}>
      <Icon size={16} />
      <div>{children}</div>
    </div>
  )
}

export function MonthNav({ value, onChange }) {
  return (
    <div className="row" style={{ gap: 4 }}>
      <button className="icon-btn" onClick={() => onChange(addMeses(value, -1))} aria-label="Mês anterior">
        <ChevronLeft size={18} />
      </button>
      <div className="bold center" style={{ minWidth: 118, fontSize: 14 }}>
        {fmtCompetencia(value)}
      </div>
      <button className="icon-btn" onClick={() => onChange(addMeses(value, 1))} aria-label="Próximo mês">
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

export function WhatsAppButton({ telefone, texto, label = 'WhatsApp', small = true }) {
  const href = linkWhatsApp(telefone, texto)
  if (!href) return null
  return (
    <a className={`btn btn-whats ${small ? 'btn-sm' : ''}`} href={href} target="_blank" rel="noreferrer">
      <MessageCircle size={small ? 15 : 18} />
      {label}
    </a>
  )
}

export function Avatar({ nome, tone }) {
  const ini = String(nome || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
  const style =
    tone === 'accent'
      ? { background: 'var(--gold-soft)', color: 'var(--gold-text)', boxShadow: 'inset 0 0 0 1px var(--gold-line)' }
      : tone === 'info'
        ? { background: 'var(--info-soft)', color: 'var(--info)', boxShadow: 'inset 0 0 0 1px var(--info-soft)' }
        : undefined
  return (
    <div className="avatar" style={style} aria-hidden="true">
      {ini}
    </div>
  )
}

export function KV({ k, v }) {
  return (
    <div className="kv">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  )
}

/** Quando o navegador não deixa baixar arquivos, mostra o conteúdo para copiar. */
export function CopiarSheet({ title, texto, dica }) {
  const { fecharSheet } = useUi()
  const ref = useRef(null)
  const [copiado, setCopiado] = useState(false)
  const copiar = () => {
    const selecionar = () => {
      ref.current?.focus()
      ref.current?.select()
    }
    try {
      navigator.clipboard.writeText(texto).then(() => setCopiado(true), selecionar)
    } catch {
      selecionar()
    }
  }
  return (
    <Sheet
      title={title}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Fechar
          </button>
          <button className="btn btn-primary" onClick={copiar}>
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
        </>
      }
    >
      <div className="stack">
        {dica && <Alert tone="info">{dica}</Alert>}
        <textarea ref={ref} id="copiar-conteudo" className="input num" rows={10} readOnly value={texto} style={{ fontSize: 12 }} onFocus={(e) => e.target.select()} />
      </div>
    </Sheet>
  )
}

/** Confirmação. `fechar` = quantas janelas fechar ao confirmar (2 fecha também a de trás). */
export function ConfirmSheet({ title, message, confirmLabel = 'Confirmar', danger, onConfirm, fechar = 1 }) {
  const { fecharSheet } = useUi()
  return (
    <Sheet
      title={title}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => {
              onConfirm()
              fecharSheet(fechar)
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="muted" style={{ paddingBottom: 8 }}>
        {message}
      </p>
    </Sheet>
  )
}

/** Contador com − e + (ex.: quantas pessoas vão dividir). */
export function Stepper({ value, onChange, min = 1, max = 99, label }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Menos">
        −
      </button>
      <span className="num" aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Mais">
        +
      </button>
    </div>
  )
}
