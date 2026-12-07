// Horário fixo do cliente: o mesmo horário toda semana, pago por mês, com desconto.
import { useState } from 'react'
import { CalendarOff, CalendarX, MapPin, Repeat, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, Sheet } from '../components/ui.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { descricaoFixo, linkMapa } from '../lib/mensagens.js'
import { FIXO, TIPO_QUADRA, contaFixo, creditoDe, datasDoFixo, dividaCliente, fmtCodigo, horaFim, instante, precoCheio, precoFixoDia, proximoJogoFixo, rotuloFixo } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, addDias, centavos, diaDaSemana, fmtBRL, fmtCompetencia, fmtData, fmtDataCurta, fmtDuracao, fmtTelefone, horaParaMin, soDigitos, toISODate } from '../lib/utils.js'
import { PagarFixo, PagarPix, valorDoFixo } from './Pagamento.jsx'

/** Confirmação do horário fixo: mostra o valor por jogo e o primeiro mês, pede nome e WhatsApp. */
export function ConfirmarFixo({ quadraId, data, hora, duracao, onReservado }) {
  const { state, agora, cliente, setCliente, criarFixo } = useReservas()
  const { trocarSheet, fecharSheet } = useUi()
  const { config } = state
  const [nome, setNome] = useState(cliente.nome || '')
  const [tel, setTel] = useState(cliente.tel ? fmtTelefone(cliente.tel) : '')
  const [usarCredito, setUsarCredito] = useState(true)
  const [erro, setErro] = useState('')
  const quadra = config.quadras.find((q) => q.id === quadraId)
  const pct = Number(config.fixo?.descontoPct) || 0
  const previa = { quadraId, diaSemana: diaDaSemana(data), hora, duracao, inicio: data, fim: null, descontoPct: pct, excecoes: [], pagamentos: [], status: FIXO.ativo }
  const porJogo = precoFixoDia(config, previa, data)
  const cheio = precoCheio(config, quadraId, data, hora, duracao)
  const mes = contaFixo(config, previa, data.slice(0, 7), agora)
  const telOk = soDigitos(tel).length >= 10
  const divida = telOk && config.pagamento.bloquearDevedor ? dividaCliente(state, tel, agora) : { total: 0, reservas: [], fixos: [] }
  const credito = telOk ? creditoDe(state, tel) : 0
  const usado = usarCredito ? Math.min(credito, mes.valorMes) : 0
  const agoraPagar = centavos(mes.valorMes - usado)

  const confirmar = () => {
    setErro('')
    const c = { nome: nome.trim(), tel: soDigitos(tel) }
    const res = criarFixo({ quadraId, data, hora, duracao, cliente: c, usarCredito: usado > 0 })
    if (!res.ok) return setErro(res.erro)
    setCliente(c)
    onReservado?.()
    if (res.fixo.status === FIXO.ativo) trocarSheet(() => <FixoSheet id={res.fixo.id} novo />)
    else trocarSheet(() => <PagarFixo id={res.fixo.id} />)
  }

  return (
    <Sheet
      title="Horário fixo"
      subtitle="O mesmo horário toda semana, pago por mês"
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" onClick={confirmar} disabled={!nome.trim() || !telOk || divida.total > 0}>
            {agoraPagar > 0 ? `Pagar ${fmtBRL(agoraPagar)}` : 'Confirmar horário fixo'}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="card card-pad">
          <KV k="Quando" v={`Toda ${DIAS_SEMANA_LONGO[diaDaSemana(data)].toLowerCase()} · ${hora} às ${horaFim({ hora, duracao })}`} />
          <KV k="Quadra" v={`${quadra?.nome} · ${TIPO_QUADRA[quadra?.tipo]}`} />
          <KV k="Começa" v={fmtData(data)} />
          <KV
            k="Cada jogo"
            v={
              <span>
                {pct > 0 && <s className="muted" style={{ marginRight: 6 }}>{fmtBRL(cheio)}</s>}
                <b>{fmtBRL(porJogo)}</b>
              </span>
            }
          />
        </div>

        <div className="card card-pad stack-sm">
          <div className="row-between">
            <span className="bold">Primeiro mês · {fmtCompetencia(data.slice(0, 7))}</span>
            <span className="bold num">{fmtBRL(mes.valorMes)}</span>
          </div>
          <div className="small muted">
            {mes.jogos.length} jogo{mes.jogos.length > 1 ? 's' : ''}: {mes.jogos.map((d) => fmtDataCurta(d)).join(', ')}
          </div>
          {pct > 0 && <div className="tiny tone-success">Economia de {fmtBRL(centavos((cheio - porJogo) * mes.jogos.length))} no mês com o desconto de {pct}%.</div>}
        </div>

        <div className="grid-2">
          <Field label="Seu nome" htmlFor="fx-nome">
            <input id="fx-nome" className="input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
          </Field>
          <Field label="WhatsApp" htmlFor="fx-tel" error={tel && !telOk ? 'Com DDD' : ''}>
            <input id="fx-tel" className="input" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => setTel((t) => fmtTelefone(t))} placeholder="(11) 99999-9999" />
          </Field>
        </div>

        {divida.total > 0 ? (
          <AvisoDivida divida={divida} />
        ) : (
          credito > 0 && (
            <label className="check">
              <input type="checkbox" checked={usarCredito} onChange={(e) => setUsarCredito(e.target.checked)} />
              <span>
                Usar meu crédito de {fmtBRL(credito)}
                <span className="tiny muted" style={{ display: 'block' }}>
                  {usado >= mes.valorMes ? 'O primeiro mês fica todo pago com o crédito.' : `Desconta ${fmtBRL(usado)} e você paga ${fmtBRL(agoraPagar)} pelo Pix.`}
                </span>
              </span>
            </label>
          )
        )}

        {erro && <Alert tone="danger">{erro}</Alert>}
        <ul className="small muted lista-regras">
          <li>Você paga o primeiro mês agora pelo Pix. Nos meses seguintes, paga até o primeiro jogo do mês.</li>
          <li>Não vai jogar numa semana? Avise a folga até {config.cancelamentoHoras}h antes e o jogo sai da conta.</li>
          {quadra?.tipo === 'externa' && config.chuva?.ativo && <li>Choveu e a arena fechou a quadra? O jogo também sai da conta.</li>}
          <li>Pode encerrar quando quiser: vale até o fim do mês.</li>
        </ul>
      </div>
    </Sheet>
  )
}

/** Aviso de valor em aberto (reservas ou horário fixo) com o botão para pagar. */
export function AvisoDivida({ divida }) {
  const { abrirSheet } = useUi()
  const r = divida.reservas[0]
  const f = divida.fixos[0]
  return (
    <Alert tone="danger">
      Você tem {fmtBRL(divida.total)} em aberto {r ? `da reserva de ${fmtData(r.data)}` : 'do seu horário fixo'}. Pague o valor para reservar de novo.
      <div style={{ marginTop: 10 }}>
        <button className="btn btn-sm btn-primary" onClick={() => abrirSheet(() => (r ? <PagarPix id={r.id} /> : <PagarFixo id={f.id} />))}>
          Pagar agora
        </button>
      </div>
    </Alert>
  )
}

/** Escolher a semana da folga. */
function FolgaSheet({ id }) {
  const { state, agora, folga } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const f = (state.fixos || []).find((x) => x.id === id)
  const [data, setData] = useState(null)
  const [erro, setErro] = useState('')
  if (!f) return null
  const { config } = state
  const h = toISODate(new Date(agora))
  const limite = (Number(config.cancelamentoHoras) || 0) * 3600000
  const proximas = datasDoFixo(f, h, addDias(h, 42))
    .filter((d) => instante(d, horaParaMin(f.hora)) - agora > 0)
    .slice(0, 5)
  const pode = (d) => instante(d, horaParaMin(f.hora)) - agora >= limite
  const escolhida = data && pode(data) ? data : proximas.find(pode) || null
  return (
    <Sheet
      title="Avisar folga"
      subtitle={descricaoFixo(config, f)}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!escolhida}
            onClick={() => {
              const res = folga(f.id, escolhida, { motivo: 'folga', por: 'cliente' })
              if (!res.ok) return setErro(res.erro)
              avisar(`Folga em ${fmtDataCurta(escolhida)} avisada`)
              fecharSheet()
            }}
          >
            Confirmar folga
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Qual semana vocês não vão jogar?">
          <Chips options={proximas.map((d) => ({ id: d, label: `${DIAS_SEMANA_LONGO[diaDaSemana(d)].slice(0, 3)} ${fmtDataCurta(d)}${pode(d) ? '' : ' · em cima da hora'}` }))} value={escolhida} onChange={(d) => (pode(d) ? setData(d) : setErro(`Folga só com ${config.cancelamentoHoras}h de antecedência. Para essa data, fale com a arena.`))} />
        </Field>
        <Alert tone="info">O horário fica livre para outras pessoas nesse dia e o jogo sai da conta do mês. Se já estava pago, o valor fica para o próximo mês.</Alert>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

/** "Voucher" do horário fixo: código para a recepção, conta do mês e ações. */
export function FixoSheet({ id, novo }) {
  const { state, agora, encerrarFixo } = useReservas()
  const { abrirSheet, trocarSheet, fecharSheet, avisar } = useUi()
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f) return null
  const { config } = state
  const st = rotuloFixo(f, agora)
  const ativo = f.status === FIXO.ativo
  const prox = proximoJogoFixo(f, agora)
  const comp = (prox || toISODate(new Date(agora))).slice(0, 7)
  const conta = contaFixo(config, f, comp, agora)
  const folgas = (f.excecoes || []).filter((e) => e.data.slice(0, 7) === comp).sort((a, b) => a.data.localeCompare(b.data))
  const aPagar = valorDoFixo(config, f, agora)
  const quadra = config.quadras.find((q) => q.id === f.quadraId)
  const mapa = linkMapa(config)
  const encerrado = f.fim && f.fim < toISODate(new Date(agora))

  return (
    <Sheet title={novo ? 'Horário fixo garantido!' : 'Seu horário fixo'} subtitle={novo ? 'Ele também fica em Minhas reservas.' : undefined} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="voucher">
          <div className="voucher-topo">
            <Badge tone={st.tom} icon={Repeat}>
              {st.texto}
            </Badge>
            <div className="small muted">{config.nomeArena}</div>
            {ativo && !encerrado ? (
              <>
                <QrCode texto={`FIXO ${f.codigo}`} rotulo={`QR Code do horário fixo ${fmtCodigo(f.codigo)}`} />
                <div className="voucher-codigo">{fmtCodigo(f.codigo)}</div>
                <div className="small muted">Mostre este código na recepção toda semana.</div>
              </>
            ) : (
              <>
                <div className="voucher-codigo" style={{ fontSize: 22 }}>
                  {fmtCodigo(f.codigo)}
                </div>
                <div className="small muted">{f.status === FIXO.aguardando ? 'Fica garantido assim que o primeiro mês for pago.' : 'Este horário fixo não está mais valendo.'}</div>
              </>
            )}
          </div>
          <div className="voucher-corte" />
          <div className="voucher-dados">
            <KV k="Quando" v={`Toda ${DIAS_SEMANA_LONGO[f.diaSemana].toLowerCase()} · ${f.hora} às ${horaFim(f)}`} />
            <KV k="Quadra" v={`${quadra?.nome} · ${TIPO_QUADRA[quadra?.tipo]}`} />
            <KV k="Nome" v={f.cliente.nome} />
            <KV k="Desconto" v={`${f.descontoPct}% em cada jogo (${fmtBRL(precoFixoDia(config, f, prox || f.inicio))})`} />
            {prox && ativo && <KV k="Próximo jogo" v={fmtData(prox)} />}
            {f.fim && <KV k="Último jogo" v={fmtData(f.fim)} />}
          </div>
        </div>

        {ativo && !encerrado && (
          <div className="card card-pad stack-sm">
            <div className="row-between">
              <span className="bold">{fmtCompetencia(comp)}</span>
              <span className="num">
                {conta.jogos.length} jogo{conta.jogos.length === 1 ? '' : 's'} · <b>{fmtBRL(conta.valorMes)}</b>
              </span>
            </div>
            <div className="small muted">{conta.jogos.map((d) => fmtDataCurta(d)).join(', ') || 'Nenhum jogo neste mês'}</div>
            {folgas.map((e) => (
              <div key={e.data} className="small row" style={{ gap: 6 }}>
                <CalendarOff size={14} className="faint" /> {fmtDataCurta(e.data)}: {e.motivo === 'chuva' ? 'choveu, não é cobrado' : 'folga, não é cobrado'}
              </div>
            ))}
            <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
              <span className="small">{aPagar > 0 ? 'Falta pagar' : 'Situação'}</span>
              <span className={`bold ${aPagar > 0 ? 'tone-warning' : 'tone-success'}`}>{aPagar > 0 ? fmtBRL(aPagar) : 'Mês pago'}</span>
            </div>
            {conta.credito > 0 && <div className="tiny muted">Sobra {fmtBRL(conta.credito)} já pago para os próximos jogos.</div>}
          </div>
        )}

        {aPagar > 0 && !encerrado && [FIXO.aguardando, FIXO.ativo, 'expirada'].includes(f.status) && (
          <button className="btn btn-primary" onClick={() => trocarSheet(() => <PagarFixo id={f.id} />)}>
            <Wallet size={16} /> Pagar {fmtBRL(aPagar)} com Pix
          </button>
        )}
        {ativo && !encerrado && (
          <div className="grid-2">
            <button className="btn btn-secondary" onClick={() => abrirSheet(() => <FolgaSheet id={f.id} />)}>
              <CalendarOff size={16} /> Avisar folga
            </button>
            {mapa ? (
              <a className="btn btn-secondary" href={mapa} target="_blank" rel="noreferrer">
                <MapPin size={16} /> Como chegar
              </a>
            ) : (
              <span />
            )}
          </div>
        )}
        {ativo && !f.fim && (
          <button
            className="btn btn-danger-ghost btn-sm"
            style={{ alignSelf: 'center' }}
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Encerrar o horário fixo?"
                  message={`Os jogos continuam até o fim de ${fmtCompetencia(toISODate(new Date(agora)).slice(0, 7))}. Depois disso o horário fica livre. Se você já pagou jogos depois dessa data, o valor vira crédito.`}
                  confirmLabel="Encerrar no fim do mês"
                  danger
                  onConfirm={() => {
                    const res = encerrarFixo(f.id, 'mes')
                    avisar(res.ok ? (res.credito > 0 ? `Encerrado · ${fmtBRL(res.credito)} virou crédito` : 'Horário fixo encerrado no fim do mês') : res.erro, res.ok ? 'ok' : 'erro')
                  }}
                />
              ))
            }
          >
            <CalendarX size={15} /> Encerrar horário fixo
          </button>
        )}
        <div className="tiny muted center">
          {fmtDuracao(f.duracao)} por semana. Folga avisada até {config.cancelamentoHoras}h antes sai da conta do mês.
        </div>
      </div>
    </Sheet>
  )
}
