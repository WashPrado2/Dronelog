// Linha de reserva nas listas da arena (conferir, a receber, eventos).
import { ChevronRight, Repeat } from 'lucide-react'
import { Badge } from '../components/ui.jsx'
import { descricaoFixo } from '../lib/mensagens.js'
import { horaFim, nomesQuadras, rotuloStatus } from '../lib/reservas.js'
import { DIAS_SEMANA, diaDaSemana, parseISODate } from '../lib/utils.js'

export function ItemArena({ r, config, agora, onClick, direita, extra, semStatus }) {
  const st = rotuloStatus(r, agora)
  const d = parseISODate(r.data)
  return (
    <button className="list-item reserva-item" onClick={onClick}>
      <div className="data-bloco">
        <small>{DIAS_SEMANA[diaDaSemana(r.data)]}</small>
        <b>{d.getDate()}</b>
      </div>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="bold ellipsis">{r.cliente.nome}</div>
        <div className="small muted ellipsis">
          {r.hora}–{horaFim(r)} · {nomesQuadras(config, r.quadraIds)}
        </div>
        {(!semStatus || extra) && (
          <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
            {!semStatus && <Badge tone={st.tom}>{st.texto}</Badge>}
            {extra}
          </div>
        )}
      </div>
      {direita}
      <ChevronRight size={18} className="faint" />
    </button>
  )
}

/** Linha de horário fixo nas listas (mesmo visual das reservas). */
export function ItemFixo({ f, config, onClick, extra }) {
  return (
    <button className="list-item reserva-item" onClick={onClick}>
      <div className="data-bloco fixo">
        <Repeat size={14} />
        <b>{DIAS_SEMANA[f.diaSemana]}</b>
      </div>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="bold ellipsis">{f.cliente.nome}</div>
        <div className="small muted ellipsis">{descricaoFixo(config, f)}</div>
        {extra && (
          <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
            {extra}
          </div>
        )}
      </div>
      <ChevronRight size={18} className="faint" />
    </button>
  )
}
