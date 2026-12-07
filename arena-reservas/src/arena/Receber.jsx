// A receber: quem jogou e não pagou, Pix esperando confirmação e devoluções a fazer.
import { CheckCircle2, MessageCircle } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Empty, PageHead } from '../components/ui.jsx'
import { textoCobranca } from '../lib/mensagens.js'
import { mesmoCliente, pendencias, saldo } from '../lib/reservas.js'
import { diffDias, fmtBRL, fmtBRLCurto, fmtTelefone, hoje, linkWhatsApp, somar } from '../lib/utils.js'
import { valorAPagar } from '../cliente/Pagamento.jsx'
import { ItemArena } from './ItemArena.jsx'
import { ReservaArena } from './ReservaArena.jsx'

function atraso(r) {
  const d = diffDias(r.data, hoje())
  if (d <= 0) return 'jogou hoje'
  if (d === 1) return 'jogou ontem'
  return `jogou há ${d} dias`
}

export function AReceber() {
  const { state, agora, pagar } = useReservas()
  const { abrirSheet, avisar, navegar } = useUi()
  const { config } = state
  const pend = pendencias(state, agora)
  const totalAberto = somar(pend.naoPagaram, saldo)
  const totalDevolver = somar(pend.devolucoes, (r) => r.devolucao.valor)
  const devedores = new Set(pend.naoPagaram.map((r) => r.cliente.tel || r.cliente.nome)).size
  const abrir = (r) => abrirSheet(() => <ReservaArena id={r.id} />)

  return (
    <div className="stack-lg">
      <PageHead title="A receber" sub="Quem jogou e ainda não pagou, Pix esperando confirmação e devoluções." />

      <div className="kpis">
        <div className="kpi">
          <span className="kpi-label">Em aberto</span>
          <span className={`kpi-value ${totalAberto > 0 ? 'tone-warning' : ''}`}>{fmtBRLCurto(totalAberto)}</span>
          <span className="kpi-sub">
            {devedores} cliente{devedores === 1 ? '' : 's'}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Pix aguardando</span>
          <span className="kpi-value">{pend.aguardandoPix.length}</span>
          <span className="kpi-sub">horários segurados</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">A devolver</span>
          <span className="kpi-value">{fmtBRLCurto(totalDevolver)}</span>
          <span className="kpi-sub">{pend.devolucoes.length} cancelamento(s)</span>
        </div>
        <button className="kpi" onClick={() => navegar('ajustes', { secao: 'pagamento' })} style={{ textAlign: 'left' }}>
          <span className="kpi-label">Podem pagar depois</span>
          <span className="kpi-value">{config.liberados.length}</span>
          <span className="kpi-sub">clientes de confiança</span>
        </button>
      </div>

      {config.pagamento.bloquearDevedor && pend.naoPagaram.length > 0 && (
        <Alert tone="info">Enquanto tiverem valor em aberto, esses clientes só conseguem reservar de novo depois de pagar.</Alert>
      )}

      <div className="arena-dupla">
        <div>
          <div className="section-title">Jogaram e não pagaram</div>
          {pend.naoPagaram.length ? (
            <div className="card list">
              {pend.naoPagaram.map((r) => (
                <div key={r.id} className="item-com-acao">
                  <ItemArena
                    r={r}
                    config={config}
                    agora={agora}
                    onClick={() => abrir(r)}
                    semStatus
                    extra={
                      <>
                        <span className="tiny tone-warning bold">falta {fmtBRL(saldo(r))}</span>
                        <span className="tiny muted">{atraso(r)}</span>
                        {pend.naoPagaram.some((x) => x.id !== r.id && mesmoCliente(x, r.cliente.tel)) && <span className="tiny muted">· tem outras em aberto</span>}
                      </>
                    }
                  />
                  {r.cliente.tel && (
                    <a className="btn btn-secondary btn-sm acao-lateral" href={linkWhatsApp(r.cliente.tel, textoCobranca(config, r))} target="_blank" rel="noreferrer" title={`Cobrar ${fmtTelefone(r.cliente.tel)} no WhatsApp`}>
                      <MessageCircle size={15} className="tone-success" /> Cobrar
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="card">
              <Empty icon={CheckCircle2} title="Ninguém devendo">
                Todo mundo que jogou já pagou.
              </Empty>
            </div>
          )}
        </div>

        <div className="stack-lg">
          <div>
            <div className="section-title">Pix esperando confirmação</div>
            {pend.aguardandoPix.length ? (
              <>
                <div className="card list">
                  {pend.aguardandoPix.map((r) => (
                    <div key={r.id} className="item-com-acao">
                      <ItemArena r={r} config={config} agora={agora} onClick={() => abrir(r)} semStatus extra={<span className="tiny muted">Pix de {fmtBRL(valorAPagar(r))}</span>} />
                      <button
                        className="btn btn-secondary btn-sm acao-lateral"
                        onClick={() => {
                          const res = pagar(r.id, valorAPagar(r), 'pix')
                          avisar(res.ok ? `Pix de ${r.cliente.nome} confirmado` : res.erro, res.ok ? 'ok' : 'erro')
                        }}
                      >
                        <CheckCircle2 size={15} /> Recebi
                      </button>
                    </div>
                  ))}
                </div>
                <div className="tiny muted" style={{ marginTop: 6 }}>
                  Na versão final o banco avisa o app e a confirmação é automática. Se o Pix não cair no prazo, o horário volta a ficar livre.
                </div>
              </>
            ) : (
              <div className="card card-pad small muted">Nenhum Pix pendente.</div>
            )}
          </div>

          <div>
            <div className="section-title">Devoluções a fazer</div>
            {pend.devolucoes.length ? (
              <div className="card list">
                {pend.devolucoes.map((r) => (
                  <ItemArena key={r.id} r={r} config={config} agora={agora} onClick={() => abrir(r)} semStatus extra={<span className="tiny bold">devolver {fmtBRL(r.devolucao.valor)}</span>} />
                ))}
              </div>
            ) : (
              <div className="card card-pad small muted">Nenhuma devolução pendente.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
