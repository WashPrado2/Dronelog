// Reservar: dia → duração → horário → quadra → confirmar e pagar.
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BellRing, CalendarClock, CalendarSearch, PartyPopper, Repeat } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Empty, Field, KV, PageHead, Segmented, Sheet } from '../components/ui.jsx'
import { STATUS, TIPO_QUADRA, horaFim, horariosDoDia, horariosFixos, nomesQuadras, pago, precoQuadra, valorExtras } from '../lib/reservas.js'
import { DIAS_SEMANA, DIAS_SEMANA_LONGO, MESES, addDias, centavos, diaDaSemana, fmtBRL, fmtDataCurta, fmtDiaSemanaData, fmtDuracao, fmtTelefone, hoje, parseISODate, soDigitos } from '../lib/utils.js'
import { ConfirmarReserva } from './Confirmar.jsx'
import { ConfirmarFixo } from './Fixo.jsx'
import { VoucherSheet } from './Voucher.jsx'

/** Horário lotado: entra na lista de espera e a arena avisa se vagar. */
function EsperaSheet({ data, hora, duracao, tipo }) {
  const { state, cliente, setCliente, entrarNaEspera } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const [nome, setNome] = useState(cliente.nome || '')
  const [tel, setTel] = useState(cliente.tel ? fmtTelefone(cliente.tel) : '')
  const [erro, setErro] = useState('')
  const telOk = soDigitos(tel).length >= 10
  const fila = (state.espera || []).filter((e) => e.data === data && e.hora === hora).length
  const entrar = () => {
    setErro('')
    const c = { nome: nome.trim(), tel: soDigitos(tel) }
    const res = entrarNaEspera({ data, hora, duracao, tipo: tipo || null, cliente: c })
    if (!res.ok) return setErro(res.erro)
    setCliente(c)
    avisar('Você entrou na lista de espera')
    fecharSheet()
  }
  return (
    <Sheet
      title="Horário lotado"
      subtitle={`${fmtDiaSemanaData(data)} · ${hora}–${horaFim({ hora, duracao })} · ${tipo ? `quadra ${TIPO_QUADRA[tipo].toLowerCase()}` : 'qualquer quadra'}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" disabled={!nome.trim() || !telOk} onClick={entrar}>
            <BellRing size={16} /> Entrar na lista de espera
          </button>
        </>
      }
    >
      <div className="stack">
        <p className="muted">Se alguém cancelar, a arena avisa você pelo WhatsApp, por ordem de chegada na lista. Aí é só reservar.</p>
        {fila > 0 && <div className="small">{fila === 1 ? '1 pessoa já está esperando' : `${fila} pessoas já estão esperando`} este horário.</div>}
        <div className="grid-2">
          <Field label="Seu nome" htmlFor="esp-nome">
            <input id="esp-nome" className="input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
          </Field>
          <Field label="WhatsApp" htmlFor="esp-tel" error={tel && !telOk ? 'Com DDD' : ''}>
            <input id="esp-tel" className="input" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => setTel((t) => fmtTelefone(t))} placeholder="(11) 99999-9999" />
          </Field>
        </div>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

/** Confirma a remarcação: mostra a diferença de valor (crédito ou a pagar). */
function RemarcarSheet({ id, quadraId, data, hora, onFeito }) {
  const { state, agora, remarcar } = useReservas()
  const { fecharSheet, trocarSheet, navegar, avisar } = useUi()
  const [erro, setErro] = useState('')
  const r = state.reservas.find((x) => x.id === id)
  if (!r) return null
  const { config } = state
  const novoValor = centavos(precoQuadra(config, quadraId, data, hora, r.duracao, agora) + valorExtras(r.extras))
  const dif = centavos(novoValor - pago(r))
  const confirmar = () => {
    const res = remarcar(r.id, { quadraId, data, hora })
    if (!res.ok) return setErro(res.erro)
    avisar(res.credito > 0 ? `Remarcada · ${fmtBRL(res.credito)} virou crédito` : 'Reserva remarcada')
    onFeito?.()
    navegar('minhas')
    trocarSheet(() => <VoucherSheet id={r.id} />)
  }
  return (
    <Sheet
      title="Remarcar reserva"
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" onClick={confirmar}>
            Confirmar novo horário
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="card card-pad">
          <KV k="Era" v={<s className="muted">{`${fmtDiaSemanaData(r.data)} · ${r.hora} · ${nomesQuadras(config, r.quadraIds)}`}</s>} />
          <KV k="Fica" v={<b>{`${fmtDiaSemanaData(data)} · ${hora}–${horaFim({ hora, duracao: r.duracao })} · ${nomesQuadras(config, [quadraId])}`}</b>} />
          <KV k="Valor novo" v={fmtBRL(novoValor)} />
          <KV k="Já pago" v={fmtBRL(pago(r))} />
        </div>
        {r.chuva ? (
          <Alert tone="info">Remarcação por chuva: sem custo. {dif > 0 ? `Como o novo horário é mais caro, ficam faltando ${fmtBRL(dif)}.` : dif < 0 ? `A diferença de ${fmtBRL(-dif)} vira crédito.` : ''}</Alert>
        ) : dif < 0 ? (
          <Alert tone="info">O novo horário é mais barato: a diferença de {fmtBRL(-dif)} vira crédito para a próxima reserva.</Alert>
        ) : dif > 0 ? (
          <Alert tone="info">Ficam faltando {fmtBRL(dif)}, que você paga pelo app ou no dia.</Alert>
        ) : null}
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

function Dias({ dias, valor, onChange }) {
  const h = hoje()
  return (
    <div className="dias" role="listbox" aria-label="Dia">
      {dias.map((d, i) => {
        const dt = parseISODate(d)
        return (
          <button key={d} className={`dia-btn ${valor === d ? 'on' : ''}`} onClick={() => onChange(d)} role="option" aria-selected={valor === d}>
            <small>{d === h ? 'Hoje' : d === addDias(h, 1) ? 'Amanhã' : DIAS_SEMANA[diaDaSemana(d)]}</small>
            <b>{dt.getDate()}</b>
            <em>{i === 0 || dt.getDate() === 1 ? MESES[dt.getMonth()] : ' '}</em>
          </button>
        )
      })}
    </div>
  )
}

function Secao({ titulo, children, extra }) {
  return (
    <section>
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div className="card-title">{titulo}</div>
        {extra}
      </div>
      {children}
    </section>
  )
}

export function Reservar() {
  const { state, agora } = useReservas()
  const { rota, abrirSheet, navegar } = useUi()
  const { config } = state
  const p = rota.params || {}
  const dias = useMemo(() => Array.from({ length: Number(config.diasAFrente) || 14 }, (_, i) => addDias(hoje(), i)), [config.diasAFrente])
  const remarcando = p.remarcar ? state.reservas.find((r) => r.id === p.remarcar && r.status === STATUS.confirmada) : null
  const [modo, setModo] = useState(p.modo === 'fixo' && config.fixo?.ativo && !remarcando ? 'fixo' : 'uma')
  const fixo = modo === 'fixo'
  const [data, setData] = useState(p.data || dias[0])
  const [duracao, setDuracao] = useState(remarcando?.duracao || p.duracao || config.duracoes[0])
  const [tipo, setTipo] = useState('')
  const [hora, setHora] = useState(p.hora || null)
  const [quadraId, setQuadraId] = useState(p.quadraId || null)

  const horarios = useMemo(
    () => (fixo ? horariosFixos(state, data, duracao, { tipo: tipo || null, agora }) : horariosDoDia(state, data, duracao, { tipo: tipo || null, agora })),
    [state, data, duracao, tipo, agora, fixo]
  )
  const livres = horarios.filter((h) => h.disponivel)
  const escolhido = horarios.find((h) => h.hora === hora && h.disponivel)
  const quadra = escolhido?.livres.find((q) => q.id === quadraId)

  // hoje sem horário: pula para amanhã
  useEffect(() => {
    if (!p.data && data === dias[0] && livres.length === 0 && horarios.length === 0) setData(dias[1])
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // mudou dia/duração/tipo: se o horário não serve mais, limpa; se a quadra saiu, escolhe a primeira livre
  useEffect(() => {
    if (!escolhido) {
      if (hora) setHora(null)
      if (quadraId) setQuadraId(null)
    } else if (!quadra) setQuadraId(escolhido.livres[0]?.id || null)
  }, [escolhido, quadra]) // eslint-disable-line react-hooks/exhaustive-deps

  const limpar = () => {
    setHora(null)
    setQuadraId(null)
  }
  const continuar = () =>
    abrirSheet(() =>
      remarcando ? (
        <RemarcarSheet id={remarcando.id} quadraId={quadraId} data={data} hora={hora} onFeito={limpar} />
      ) : fixo ? (
        <ConfirmarFixo quadraId={quadraId} data={data} hora={hora} duracao={duracao} onReservado={limpar} />
      ) : (
        <ConfirmarReserva quadraId={quadraId} data={data} hora={hora} duracao={duracao} onReservado={limpar} />
      )
    )

  const diaLongo = DIAS_SEMANA_LONGO[diaDaSemana(data)].toLowerCase()
  const resumoTexto = quadra ? `${fixo ? `Toda ${diaLongo}` : fmtDiaSemanaData(data)} · ${hora}–${horaFim({ hora, duracao })} · ${quadra.nome}` : hora ? 'Escolha a quadra' : 'Escolha um horário'
  const precoTexto = quadra ? `${fmtBRL(quadra.valor)}${fixo ? '/jogo' : ''}` : ''
  const lotado = (h) => !fixo && !remarcando && h.livres.length === 0

  return (
    <div className="stack-lg">
      <PageHead
        eyebrow={config.nomeArena}
        title={remarcando ? 'Remarcar reserva' : 'Reservar quadra'}
        sub={remarcando ? 'Escolha o novo dia e horário. A duração continua a mesma.' : fixo ? 'O mesmo horário toda semana, pago por mês e com desconto.' : 'Escolha o dia, quanto tempo e o horário. O pagamento é pelo Pix.'}
      />

      {remarcando && (
        <Alert tone="info">
          <CalendarClock size={15} style={{ verticalAlign: -2 }} /> Remarcando a reserva de {fmtDiaSemanaData(remarcando.data)} às {remarcando.hora} ({nomesQuadras(config, remarcando.quadraIds)}).{' '}
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('minhas')}>
            Desistir
          </button>
        </Alert>
      )}

      <div className="reservar-grid">
        <div className="stack-lg">
          {config.fixo?.ativo && !remarcando && (
            <Segmented
              options={[
                { id: 'uma', label: 'Só uma vez' },
                { id: 'fixo', label: `Toda semana · −${config.fixo.descontoPct}%` }
              ]}
              value={modo}
              onChange={(m) => {
                setModo(m)
                limpar()
              }}
            />
          )}
          {fixo && (
            <div className="info-fixo">
              <Repeat size={18} />
              <div className="small">
                <b>Horário fixo:</b> sua quadra garantida toda semana no mesmo horário, com {config.fixo.descontoPct}% de desconto em cada jogo. Paga por mês, avisa folga quando não for jogar e encerra quando quiser.
              </div>
            </div>
          )}
          <Secao titulo={fixo ? 'Primeiro jogo' : 'Dia'}>
            <Dias dias={dias} valor={data} onChange={setData} />
          </Secao>

          <div className="grid-2" style={{ gap: 16, alignItems: 'start' }}>
            <Secao titulo="Quanto tempo">
              {remarcando ? (
                <div className="small muted" style={{ padding: '10px 2px' }}>
                  {fmtDuracao(duracao)}, como na reserva
                </div>
              ) : (
                <Segmented options={config.duracoes.map((d) => ({ id: d, label: fmtDuracao(d) }))} value={duracao} onChange={setDuracao} />
              )}
            </Secao>
            <Secao titulo="Quadra">
              <Segmented
                options={[
                  { id: '', label: 'Qualquer' },
                  { id: 'interna', label: 'Interna' },
                  { id: 'externa', label: 'Externa' }
                ]}
                value={tipo}
                onChange={setTipo}
              />
            </Secao>
          </div>

          <Secao titulo={fixo ? `Horário (toda ${diaLongo})` : 'Horário de início'} extra={<span className="tiny muted">{fixo ? `livres nas próximas ${config.fixo.semanasMin} semanas` : `${livres.length} horário(s) livre(s)`}</span>}>
            {horarios.length === 0 ? (
              <div className="card">
                <Empty icon={CalendarSearch} title="Não há mais horários neste dia">
                  Escolha outro dia acima.
                </Empty>
              </div>
            ) : livres.length === 0 ? (
              <div className="card">
                <Empty icon={CalendarSearch} title={fixo ? `Nenhum horário livre toda ${diaLongo}` : `Nenhum horário livre para ${fmtDuracao(duracao)}`}>
                  {fixo ? 'Tente outro dia da semana, menos tempo ou outro tipo de quadra.' : 'Tente menos tempo, outro tipo de quadra ou outro dia.'}
                </Empty>
              </div>
            ) : (
              <div className="horarios">
                {horarios.map((h) => (
                  <button
                    key={h.hora}
                    className={`hora-btn ${hora === h.hora && h.disponivel ? 'on' : ''} ${lotado(h) ? 'lotado' : ''}`}
                    disabled={!h.disponivel && !lotado(h)}
                    onClick={() => {
                      if (lotado(h)) return abrirSheet(() => <EsperaSheet data={data} hora={h.hora} duracao={duracao} tipo={tipo} />)
                      setHora(h.hora)
                      setQuadraId(h.livres[0]?.id || null)
                    }}
                    aria-label={h.disponivel ? `${h.hora}, a partir de ${fmtBRL(h.aPartirDe)}${h.promo ? `, ${h.promo.pct}% de desconto` : ''}` : lotado(h) ? `${h.hora}, lotado: entrar na lista de espera` : `${h.hora}, indisponível`}
                  >
                    {h.promo && h.disponivel && <i className="hora-tag">−{h.promo.pct}%</i>}
                    <b>{h.hora}</b>
                    <span>{h.disponivel ? fmtBRL(h.aPartirDe).replace(',00', '') : lotado(h) ? 'Avise-me' : 'Lotado'}</span>
                  </button>
                ))}
              </div>
            )}
          </Secao>

          {!fixo && !remarcando && horarios.some(lotado) && <div className="tiny muted">Horário lotado? Toque nele para entrar na lista de espera.</div>}

          {escolhido && (
            <Secao titulo={`Quadras livres às ${hora}${fixo ? ' toda semana' : ''}`}>
              <div className="stack-sm">
                {escolhido.livres.map((q) => (
                  <button key={q.id} className={`quadra-opcao ${quadraId === q.id ? 'on' : ''}`} onClick={() => setQuadraId(q.id)} aria-pressed={quadraId === q.id}>
                    <span className="radio" />
                    <span className="grow">
                      <span className="opcao-titulo">{q.nome}</span>
                      <span className="opcao-sub">{TIPO_QUADRA[q.tipo]}</span>
                    </span>
                    <span className="num" style={{ textAlign: 'right' }}>
                      {q.cheio > q.valor && <s className="tiny muted" style={{ display: 'block' }}>{fmtBRL(q.cheio)}</s>}
                      <b>{fmtBRL(q.valor)}</b>
                      {fixo && <span className="tiny muted" style={{ display: 'block' }}>por jogo</span>}
                    </span>
                  </button>
                ))}
              </div>
            </Secao>
          )}

          {!remarcando && <button className="opcao" onClick={() => navegar('evento')}>
            <span className="icon-tile">
              <PartyPopper size={20} />
            </span>
            <span className="grow">
              <span className="opcao-titulo">Várias quadras ou mais de {fmtDuracao(Math.max(...config.duracoes))}?</span>
              <span className="opcao-sub">Peça um evento ou confraternização</span>
            </span>
            <ArrowRight size={18} className="faint" />
          </button>}
        </div>

        {/* computador: resumo ao lado */}
        <aside className="resumo-lateral card card-pad stack" aria-label="Resumo da reserva">
          <div className="card-title">Sua reserva</div>
          <div className="stack-sm small">
            <div className="row-between">
              <span className="muted">{fixo ? 'Quando' : 'Dia'}</span>
              <span>{fixo ? `Toda ${diaLongo}, a partir de ${fmtDataCurta(data)}` : fmtDiaSemanaData(data)}</span>
            </div>
            <div className="row-between">
              <span className="muted">Horário</span>
              <span>{hora ? `${hora} às ${horaFim({ hora, duracao })}` : '—'}</span>
            </div>
            <div className="row-between">
              <span className="muted">Quadra</span>
              <span>{quadra ? `${quadra.nome} · ${TIPO_QUADRA[quadra.tipo]}` : '—'}</span>
            </div>
          </div>
          <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            <span className="bold">{fixo ? 'Cada jogo' : 'Total'}</span>
            <span className="bold num" style={{ fontSize: 20 }}>
              {quadra ? fmtBRL(quadra.valor) : '—'}
            </span>
          </div>
          <button className="btn btn-primary btn-block" disabled={!quadra} onClick={continuar}>
            Continuar <ArrowRight size={16} />
          </button>
          <div className="tiny muted">{fixo ? 'Você paga o primeiro mês para garantir.' : `Cancelamento grátis até ${config.cancelamentoHoras}h antes.`}</div>
        </aside>
      </div>

      {/* celular: barra fixa embaixo */}
      <div className="espaco-resumo" />
      <div className="resumo-fixo">
        <div className="grow">
          <div className="small bold ellipsis">{resumoTexto}</div>
          <div className="tiny muted">{quadra ? `${TIPO_QUADRA[quadra.tipo]} · ${fmtDuracao(duracao)}` : `${fmtDuracao(duracao)} · ${tipo ? TIPO_QUADRA[tipo] : 'qualquer quadra'}`}</div>
        </div>
        <div className="bold num">{precoTexto}</div>
        <button className="btn btn-primary" disabled={!quadra} onClick={continuar}>
          Continuar
        </button>
      </div>
    </div>
  )
}
