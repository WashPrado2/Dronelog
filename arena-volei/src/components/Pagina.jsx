// Página de detalhe (ocupa a tela toda, com botão voltar). Mesma interface do Sheet.
import { ArrowLeft } from 'lucide-react'

export function Pagina({ title, subtitle, onClose, children, footer }) {
  return (
    <div className="pagina">
      <div className="pagina-head">
        <button className="icon-btn" onClick={onClose} aria-label="Voltar">
          <ArrowLeft size={20} />
        </button>
        <div className="grow" style={{ minWidth: 0 }}>
          <h1 className="pagina-title ellipsis">{title}</h1>
          {subtitle && <div className="sheet-sub ellipsis">{subtitle}</div>}
        </div>
      </div>
      <div className="pagina-body">{children}</div>
      {footer && <div className="pagina-foot">{footer}</div>}
    </div>
  )
}
