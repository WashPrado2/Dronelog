// Horário fixo na área da arena: liberar a quadra, receber a mensalidade, folga, cobrar e encerrar.
import { useState } from 'react'
import { CalendarOff, CalendarX, DoorOpen, MessageCircle, Repeat, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet } from '../components/ui.jsx'
import { descricaoFixo, textoCobrancaFixo } from '../lib/mensagens.js'
import { FIXO, contaFixo, dividaFixo, fmtCodigo, instante, ocorreEm, pago, precoFixoDia, proximoJogoFixo, rotuloFixo } from '../lib/reservas.js'
import { fmtBRL, fmtCompetencia, fmtDataCurta, fmtTelefone, hoje, horaParaMin, linkWhatsApp, minParaHora, toISODate } from '../lib/utils.js'
import { valorDoFixo } from '../cliente/Pagamento.jsx'
import { FORMAS_RECEBER, nomeForma } from './ReservaArena.jsx'

function ReceberFixo({ id }) {
  const { state, agora, pagarFixo } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const f = (state.fixos || []).find((x) => x.id === id)
  const [valor, setValor] = useState(f ? valorDoFixo(state.config, f, agora) : 0)
  const [forma, setForma] = useState('pix')
  const [erro, setErro] = useState('')
  if (!f) return null
  return (
    <Sheet
      title="Receber horário fixo"
      subtitle={`${f.cliente.nome} · ${descricaoFixo(state.config, f)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              const res = pagarFixo(f.id, valor, forma)
              if (!res.ok) return setErro(res.erro)
              avisar(`Recebido ${fmtBRL(valor)}`)
              fecharSheet()
            }}
          >
            Confirmar {fmtBRL(valor)}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Valor" hint="Pode receber mais de um mês de uma vez: o que sobrar fica para os próximos jogos.">
          <MoneyInput value={valor} onChange={setValor} autoFocus />
        </Field>
        <Field label="Forma">
          <Chips options={FORMAS_RECEBER} value={forma} onChange={setForma} />
        </Field>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

/** `data`: o dia que a arena tocou na agenda (para liberar a quadra ou dar folga nesse dia). */
export function FixoArena({ id, data }) {
  const { state, agora, checkinFixo, folga, encerrarFixo, pagarFixo } = useReservas()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f) return null
  const { config } = state
  const st = rotuloFixo(f, agora)
  const h = hoje()
  const dia = data || proximoJogoFixo(f, agora) || h
  const temJogo = ocorreEm(f, dia)
  const jogoNaoAcabou = instante(dia, horaParaMin(f.hora)) + Number(f.duracao) * 60000 > agora
  const liberado = f.checkins?.[dia]
  const comp = (proximoJogoFixo(f, agora) || toISODate(new Date(agora))).slice(0, 7)
  const conta = contaFixo(config, f, comp, agora)
  const divida = dividaFixo(config, f, agora)
  const aPagar = valorDoFixo(config, f, agora)
  const ativo = f.status === FIXO.ativo
  const horaDe = (ms) => {
    const d = new Date(ms)
    return minParaHora(d.getHours() * 60 + d.getMinutes())
  }
  const msg = textoCobrancaFixo(config, f, divida > 0 ? divida : aPagar, divida > 0)

  return (
    <Sheet title={f.cliente.nome} subtitle={`${fmtCodigo(f.codigo)} · ${descricaoFixo(config, f)}`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="row wrap" style={{ gap: 6 }}>
          <Badge tone={st.tom} icon={Repeat}>
            Horário fixo · {st.texto}
          </Badge>
          {liberado && (
            <Badge tone="info" icon={DoorOpen}>
              Liberada às {horaDe(liberado)}
            </Badge>
          )}
          {divida > 0 && <Badge tone="warning">Deve {fmtBRL(divida)}</Badge>}
        </div>

        <div className="card card-pad">
          <KV k="Cada jogo" v={`${fmtBRL(precoFixoDia(config, f, dia))} (${f.descontoPct}% de desconto)`} />
          <KV k={fmtCompetencia(comp)} v={`${conta.jogos.length} jogos · ${fmtBRL(conta.valorMes)}`} />
          <KV k="Pago até hoje" v={`${fmtBRL(pago(f))}${f.pagamentos.length ? ` (${[...new Set(f.pagamentos.filter((p) => p.valor > 0).map((p) => nomeForma(p.forma)))].join(', ')})` : ''}`} />
          <KV k="Falta" v={<span className={aPagar > 0 ? 'tone-warning' : 'tone-success'}>{aPagar > 0 ? fmtBRL(aPagar) : 'Em dia'}</span>} />
          {f.cliente.tel && <KV k="WhatsApp" v={fmtTelefone(f.cliente.tel)} />}
          <KV k="Desde" v={fmtDataCurta(f.inicio)} />
          {f.fim && <KV k="Último jogo" v={fmtDataCurta(f.fim)} />}
          {(f.excecoes || []).length > 0 && <KV k="Folgas" v={f.excecoes.map((e) => `${fmtDataCurta(e.data)}${e.motivo === 'chuva' ? ' (chuva)' : ''}`).join(', ')} />}
        </div>

        {ativo && temJogo && jogoNaoAcabou && dia === h && !liberado && (
          <button
            className="btn btn-primary"
            onClick={() => {
              const res = checkinFixo(f.id, dia)
              avisar(res.ok ? (divida > 0 ? `Quadra liberada · deve ${fmtBRL(divida)}` : 'Quadra liberada') : res.erro, res.ok ? 'ok' : 'erro')
            }}
          >
            <DoorOpen size={16} /> Liberar quadra hoje
          </button>
        )}
        {f.status === FIXO.aguardando && (
          <button
            className="btn btn-primary"
            onClick={() => {
              const res = pagarFixo(f.id, aPagar, 'pix')
              avisar(res.ok ? 'Pix confirmado' : res.erro, res.ok ? 'ok' : 'erro')
            }}
          >
            Confirmar Pix recebido ({fmtBRL(aPagar)})
          </button>
        )}
        <div className="grid-2">
          {ativo && (
            <button className="btn btn-secondary" onClick={() => abrirSheet(() => <ReceberFixo id={f.id} />)}>
              <Wallet size={16} /> Receber
            </button>
          )}
          {f.cliente.tel && (
            <a className="btn btn-secondary" href={linkWhatsApp(f.cliente.tel, msg)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} className="tone-success" /> {divida > 0 ? 'Cobrar' : 'Mensalidade'}
            </a>
          )}
          {ativo && temJogo && jogoNaoAcabou && (
            <button
              className="btn btn-secondary"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title={`Folga em ${fmtDataCurta(dia)}?`}
                    message="O horário fica livre nesse dia e o jogo sai da conta do mês do cliente."
                    confirmLabel="Dar folga"
                    fechar={2}
                    onConfirm={() => {
                      const res = folga(f.id, dia, { motivo: 'folga', por: 'arena' })
                      avisar(res.ok ? 'Folga registrada' : res.erro, res.ok ? 'ok' : 'erro')
                    }}
                  />
                ))
              }
            >
              <CalendarOff size={16} /> Folga em {fmtDataCurta(dia)}
            </button>
          )}
        </div>
        {ativo && !f.fim && (
          <button
            className="btn btn-danger-ghost btn-sm"
            style={{ alignSelf: 'center' }}
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Encerrar o horário fixo?"
                  message={`Os jogos continuam até o fim de ${fmtCompetencia(h.slice(0, 7))}. O que o cliente pagou a mais vira crédito.`}
                  confirmLabel="Encerrar no fim do mês"
                  danger
                  onConfirm={() => {
                    const res = encerrarFixo(f.id, 'mes')
                    avisar(res.ok ? (res.credito > 0 ? `Encerrado · ${fmtBRL(res.credito)} virou crédito` : 'Encerrado no fim do mês') : res.erro, res.ok ? 'ok' : 'erro')
                  }}
                />
              ))
            }
          >
            <CalendarX size={15} /> Encerrar horário fixo
          </button>
        )}
      </div>
    </Sheet>
  )
}
