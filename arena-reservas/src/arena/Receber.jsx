// A receber: quem jogou e não pagou, Pix esperando confirmação e devoluções a fazer.
import { CheckCircle2, Gift, MessageCircle } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Empty, PageHead } from '../components/ui.jsx'
import { textoCobranca, textoCobrancaFixo } from '../lib/mensagens.js'
import { dividaFixo, mesmoCliente, pago, pendencias, saldo } from '../lib/reservas.js'
import { diffDias, fmtBRL, fmtBRLCurto, fmtTelefone, hoje, linkWhatsApp, somar } from '../lib/utils.js'
import { valorAPagar, valorDoFixo } from '../cliente/Pagamento.jsx'
import { FixoArena } from './FixoArena.jsx'
import { ItemArena, ItemFixo } from './ItemArena.jsx'
import { ReservaArena } from './ReservaArena.jsx'

function atraso(r) {
  const d = diffDias(r.data, hoje())
  if (d <= 0) return 'jogou hoje'
  if (d === 1) return 'jogou ontem'
  return `jogou há ${d} dias`
}

export function AReceber() {
  const { state, agora, pagar, pagarFixo, pagarCompra } = useReservas()
  const { abrirSheet, avisar, navegar } = useUi()
  const { config } = state
  const pend = pendencias(state, agora)
  const totalAberto = somar(pend.naoPagaram, saldo) + somar(pend.fixosDevendo, (f) => dividaFixo(config, f, agora))
  const totalDevolver = somar(pend.devolucoes, (r) => r.devolucao.valor)
  const devedores = new Set([...pend.naoPagaram, ...pend.fixosDevendo].map((r) => r.cliente.tel || r.cliente.nome)).size
  const pixPendentes = pend.aguardandoPix.length + pend.fixosAguardando.length + pend.comprasAguardando.length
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
          <span className="kpi-value">{pixPendentes}</span>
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

      {config.pagamento.bloquearDevedor && pend.naoPagaram.length + pend.fixosDevendo.length > 0 && (
        <Alert tone="info">Enquanto tiverem valor em aberto, esses clientes só conseguem reservar de novo depois de pagar.</Alert>
      )}

      <div className="arena-dupla">
        <div>
          <div className="section-title">Jogaram e não pagaram</div>
          {pend.naoPagaram.length + pend.fixosDevendo.length ? (
            <div className="card list">
              {pend.fixosDevendo.map((f) => {
                const d = dividaFixo(config, f, agora)
                return (
                  <div key={f.id} className="item-com-acao">
                    <ItemFixo f={f} config={config} onClick={() => abrirSheet(() => <FixoArena id={f.id} />)} extra={<span className="tiny tone-warning bold">deve {fmtBRL(d)} · horário fixo</span>} />
                    {f.cliente.tel && (
                      <a className="btn btn-secondary btn-sm acao-lateral" href={linkWhatsApp(f.cliente.tel, textoCobrancaFixo(config, f, d, true))} target="_blank" rel="noreferrer">
                        <MessageCircle size={15} className="tone-success" /> Cobrar
                      </a>
                    )}
                  </div>
                )
              })}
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
            {pixPendentes ? (
              <>
                <div className="card list">
                  {pend.fixosAguardando.map((f) => (
                    <div key={f.id} className="item-com-acao">
                      <ItemFixo f={f} config={config} onClick={() => abrirSheet(() => <FixoArena id={f.id} />)} extra={<span className="tiny muted">1º mês · Pix de {fmtBRL(valorDoFixo(config, f, agora))}</span>} />
                      <button
                        className="btn btn-secondary btn-sm acao-lateral"
                        onClick={() => {
                          const res = pagarFixo(f.id, valorDoFixo(config, f, agora), 'pix')
                          avisar(res.ok ? `Horário fixo de ${f.cliente.nome} confirmado` : res.erro, res.ok ? 'ok' : 'erro')
                        }}
                      >
                        <CheckCircle2 size={15} /> Recebi
                      </button>
                    </div>
                  ))}
                  {pend.comprasAguardando.map((c) => (
                    <div key={c.id} className="item-com-acao">
                      <div className="list-item">
                        <span className="icon-tile">
                          <Gift size={18} />
                        </span>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="bold ellipsis">{c.cliente.nome}</div>
                          <div className="small muted">
                            {c.nome} · Pix de {fmtBRL(c.preco - pago(c))}
                          </div>
                        </div>
                      </div>
                      <button
                        className="btn btn-secondary btn-sm acao-lateral"
                        onClick={() => {
                          const res = pagarCompra(c.id, c.preco - pago(c), 'pix')
                          avisar(res.ok ? `Crédito de ${c.cliente.nome} liberado` : res.erro, res.ok ? 'ok' : 'erro')
                        }}
                      >
                        <CheckCircle2 size={15} /> Recebi
                      </button>
                    </div>
                  ))}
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
