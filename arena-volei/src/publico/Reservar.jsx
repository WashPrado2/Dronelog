// Página pública: o cliente escolhe dia, horário e quadra, informa os dados e paga (Pix ou cartão).
import { useEffect, useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { ArrowLeft, CalendarCheck, Check, Clock, Copy, CreditCard, MapPin, MessageCircle, QrCode, ShieldCheck } from 'lucide-react'
import { Alert, Chips, Field } from '../components/ui.jsx'
import { CourtGlyph } from '../components/CourtGlyph.jsx'
import { tipoQuadraLabel } from '../lib/quadras.js'
import { gerarPixCopiaECola } from '../lib/pix.js'
import { CHAVE_PEDIDOS, CHAVE_VITRINE } from '../lib/canal-reservas.js'
import { addDias, diaDaSemana, DIAS_SEMANA, DIAS_SEMANA_LONGO, fmtBRL, fmtDuracao, hoje, horaParaMin, linkWhatsApp, MESES, minParaHora, parseISODate, soDigitos } from '../lib/utils.js'
import { horariosLivres, valorAgora as calcValorAgora } from './disponibilidade.js'
import { carregarVitrine, criarPedido, informarPagamento, listarPedidos, modoTeste, simularAprovacao } from './servico.js'
import logo from '../assets/logo.svg'

const CHAVE_SESSAO = 'arena_reserva_em_andamento'
const lerSessao = () => {
  try {
    return sessionStorage.getItem(CHAVE_SESSAO)
  } catch {
    return null
  }
}
const gravarSessao = (v) => {
  try {
    if (v) sessionStorage.setItem(CHAVE_SESSAO, v)
    else sessionStorage.removeItem(CHAVE_SESSAO)
  } catch {
    /* sem sessão: segue normal */
  }
}

function dataLonga(iso) {
  const d = parseISODate(iso)
  return `${DIAS_SEMANA_LONGO[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()}`
}

function QrPix({ codigo }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(codigo)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
  }, [codigo])
  return <div className="qr" aria-label="QR Code do Pix" dangerouslySetInnerHTML={{ __html: svg }} />
}

function Contagem({ ate }) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const resta = Math.max(0, Math.floor((ate - agora) / 1000))
  return (
    <span className="countdown">
      {String(Math.floor(resta / 60)).padStart(2, '0')}:{String(resta % 60).padStart(2, '0')}
    </span>
  )
}

function CopiarCodigo({ texto }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      className="btn btn-secondary btn-block"
      onClick={() => {
        try {
          navigator.clipboard.writeText(texto).then(() => setOk(true), () => setOk(false))
        } catch {
          setOk(false)
        }
      }}
    >
      {ok ? <Check size={17} /> : <Copy size={17} />} {ok ? 'Código copiado' : 'Copiar código Pix'}
    </button>
  )
}

/** Vitrine e pedidos, atualizados quando a arena muda algo (outra aba) ou a cada 5 segundos. */
function useDadosPublicos() {
  const [dados, setDados] = useState(() => ({ vitrine: carregarVitrine(), pedidos: listarPedidos() }))
  useEffect(() => {
    const atualizar = () => setDados({ vitrine: carregarVitrine(), pedidos: listarPedidos() })
    const onStorage = (e) => {
      if (e.key === CHAVE_VITRINE || e.key === CHAVE_PEDIDOS) atualizar()
    }
    window.addEventListener('storage', onStorage)
    const t = setInterval(atualizar, 5000)
    return () => {
      window.removeEventListener('storage', onStorage)
      clearInterval(t)
    }
  }, [])
  const atualizar = () => setDados({ vitrine: carregarVitrine(), pedidos: listarPedidos() })
  return { ...dados, atualizar }
}

export function Reservar() {
  const { vitrine, pedidos, atualizar } = useDadosPublicos()
  if (!vitrine) return <Indisponivel />
  return <PaginaReserva vitrine={vitrine} pedidos={pedidos} atualizar={atualizar} />
}

function Indisponivel() {
  return (
    <div className="pub">
      <header className="pub-hero">
        <div className="pub-brand">
          <img src={logo} alt="" className="brand-logo" />
        </div>
        <h1 className="pub-title">Reservas online</h1>
        <p className="pub-lead">Não foi possível carregar os horários agora. Tente de novo em instantes.</p>
      </header>
    </div>
  )
}

function PaginaReserva({ vitrine, pedidos, atualizar }) {
  const arena = vitrine.arena
  const config = { nomeArena: arena.nome, quadras: arena.quadras, precoAluguel: arena.precoAluguel, abertura: arena.abertura, fechamento: arena.fechamento, contato: arena.contato, reservaOnline: arena.reservas }
  const r = arena.reservas
  const demo = modoTeste
  const h = hoje()

  const [etapa, setEtapa] = useState('quando')
  const [data, setData] = useState(h)
  const [duracao, setDuracao] = useState((r.duracoes || [60])[0])
  const [hora, setHora] = useState(null)
  const [quadraId, setQuadraId] = useState(null)
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [erros, setErros] = useState({})
  const [metodo, setMetodo] = useState('pix')
  const [reservaId, setReservaId] = useState(lerSessao)
  const [agora, setAgora] = useState(Date.now())

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    document.title = `Reservar quadra · ${config.nomeArena}`
  }, [config.nomeArena])

  const reserva = reservaId ? pedidos.find((p) => p.id === reservaId) || null : null
  // voltou para a página no meio de uma reserva
  useEffect(() => {
    if (!reserva) return
    if (etapa === 'quando' || etapa === 'dados') setEtapa(reserva.status === 'confirmada' ? 'pronto' : 'pagar')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (reserva?.status === 'confirmada' && etapa === 'pagar') setEtapa('pronto')
  }, [reserva?.status, etapa])

  const dias = Array.from({ length: Math.max(1, Number(r.diasAFrente) || 14) }, (_, i) => addDias(h, i))
  const horarios = useMemo(() => horariosLivres(vitrine, pedidos, data, duracao, agora), [vitrine, pedidos, data, duracao, agora])
  const slot = horarios.find((x) => x.hora === hora) || null
  const quadra = slot?.quadras.find((q) => q.id === quadraId) || null

  // se o horário escolhido deixou de existir (outra pessoa reservou), limpa a escolha
  useEffect(() => {
    if (etapa !== 'quando') return
    if (hora && !slot) setHora(null)
    if (quadraId && slot && !quadra) setQuadraId(null)
  }, [hora, slot, quadraId, quadra, etapa])

  const precoMin = Math.min(...config.quadras.map((q) => Number(config.precoAluguel[q.tipo]?.semana) || 0))
  const internas = config.quadras.filter((q) => q.tipo === 'interna').length
  const externas = config.quadras.length - internas
  const podePagar = demo || !!r.pixChave
  const valorAgora = quadra ? calcValorAgora(arena, quadra.valor) : 0

  const escolherHora = (x) => {
    setHora(x.hora)
    setQuadraId(x.quadras.length === 1 ? x.quadras[0].id : null)
  }

  const irParaPagamento = () => {
    const e = {}
    if (nome.trim().length < 3) e.nome = 'Informe seu nome.'
    if (soDigitos(telefone).length < 10) e.telefone = 'Informe um WhatsApp com DDD.'
    setErros(e)
    if (Object.keys(e).length) return
    const res = criarPedido({ quadraId, data, hora, duracao, cliente: nome, telefone, metodo })
    if (res.erro) {
      setErros({ geral: res.erro })
      setHora(null)
      setQuadraId(null)
      atualizar()
      return setEtapa('quando')
    }
    atualizar()
    setReservaId(res.pedido.id)
    gravarSessao(res.pedido.id)
    setEtapa('pagar')
    window.scrollTo({ top: 0 })
  }

  const novaReserva = () => {
    gravarSessao(null)
    setReservaId(null)
    setHora(null)
    setQuadraId(null)
    setErros({})
    setEtapa('quando')
    window.scrollTo({ top: 0 })
  }

  const passo = { quando: 0, dados: 1, pagar: 2, pronto: 3 }[etapa]
  const zap = linkWhatsApp(config.contato?.whatsapp, `Olá! Vim pela página de reservas da ${config.nomeArena}.`)

  return (
    <div className="pub">
      <header className="pub-hero">
        <svg className="court-art" viewBox="0 0 300 180" aria-hidden="true">
          <g fill="none" stroke="#f6f1e7" strokeOpacity=".16" strokeWidth="2" transform="rotate(-12 150 90)">
            <rect x="20" y="30" width="260" height="130" rx="3" />
            <line x1="150" y1="14" x2="150" y2="176" strokeWidth="3" strokeOpacity=".28" />
          </g>
        </svg>
        <div className="pub-brand">
          <img src={logo} alt="" className="brand-logo" />
          <div>
            <div className="brand-name" style={{ color: 'var(--hero-text)' }}>{config.nomeArena}</div>
            <div className="brand-sub" style={{ color: 'var(--hero-muted)' }}>Vôlei de areia</div>
          </div>
        </div>
        <h1 className="pub-title">
          Reserve sua <em>quadra de areia</em>
        </h1>
        <p className="pub-lead">Escolha o horário, pague por Pix ou cartão e pronto: a quadra é sua.</p>
        <div className="pub-facts">
          <span className="pub-fact">{config.quadras.length} quadras</span>
          {internas > 0 && externas > 0 && (
            <span className="pub-fact">
              {internas} cobertas · {externas} externas
            </span>
          )}
          <span className="pub-fact">
            Das {config.abertura.replace(':00', 'h')} às {config.fechamento.replace(':00', 'h')}
          </span>
          {precoMin > 0 && <span className="pub-fact">A partir de {fmtBRL(precoMin)}/h</span>}
        </div>
      </header>

      <div className="pub-panel">
        <div className="card card-pad stack-lg" style={{ borderRadius: 28 }}>
          {!r.ativa || !podePagar ? (
            <div className="stack" style={{ textAlign: 'center', padding: '10px 0' }}>
              <div className="empty-title">Reservas online indisponíveis no momento</div>
              <p className="muted small">Fale com a arena pelo WhatsApp para reservar.</p>
              {zap && (
                <a className="btn btn-whats" href={zap} target="_blank" rel="noreferrer">
                  <MessageCircle size={18} /> Chamar no WhatsApp
                </a>
              )}
            </div>
          ) : (
            <>
              <div className="steps" aria-hidden="true">
                {['Horário', 'Seus dados', 'Pagamento'].map((s, i) => (
                  <div key={s} className={`step ${passo >= i ? 'on' : ''}`}>
                    {s}
                  </div>
                ))}
              </div>

              {etapa === 'quando' && (
                <>
                  {erros.geral && <Alert tone="danger">{erros.geral}</Alert>}
                  <section className="stack">
                    <div className="card-title">Dia</div>
                    <div className="tickets" style={{ margin: '0 -16px' }}>
                      {dias.map((dia) => {
                        const w = diaDaSemana(dia)
                        return (
                          <button key={dia} className={`ticket ${dia === data ? 'on' : ''} ${w === 0 || w === 6 ? 'weekend' : ''}`} onClick={() => { setData(dia); setHora(null); setQuadraId(null) }}>
                            <span className="dw">{dia === h ? 'Hoje' : DIAS_SEMANA[w]}</span>
                            <span className="dn">{parseISODate(dia).getDate()}</span>
                            <span className="tiny" style={{ fontWeight: 700 }}>{MESES[parseISODate(dia).getMonth()]}</span>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  <section className="stack">
                    <div className="card-title">Quanto tempo de jogo?</div>
                    <Chips options={(r.duracoes || [60]).map((m) => ({ id: m, label: fmtDuracao(m) }))} value={duracao} onChange={(v) => { setDuracao(v); setHora(null); setQuadraId(null) }} />
                  </section>

                  <section className="stack">
                    <div className="row-between">
                      <div className="card-title">Horários livres</div>
                      <div className="tiny muted">{dataLonga(data)}</div>
                    </div>
                    {horarios.length === 0 ? (
                      <div className="empty small">
                        <div className="empty-title">Sem horários livres neste dia</div>
                        Tente outro dia ou outra duração.
                      </div>
                    ) : (
                      <div className="slots">
                        {horarios.map((x) => (
                          <button key={x.hora} className={`slot ${x.hora === hora ? 'on' : ''}`} onClick={() => escolherHora(x)}>
                            <b>{x.hora}</b>
                            <span>
                              {x.quadras.length} quadra{x.quadras.length > 1 ? 's' : ''}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  {slot && (
                    <section className="stack">
                      <div className="card-title">
                        Quadra · {slot.hora} às {minParaHora(slot.inicio + duracao)}
                      </div>
                      {slot.quadras.map((q) => (
                        <button key={q.id} className={`court-opt ${q.id === quadraId ? 'on' : ''}`} onClick={() => setQuadraId(q.id)}>
                          <CourtGlyph tipo={q.tipo} size={46} />
                          <div className="grow">
                            <div className="bold">{q.nome}</div>
                            <div className="small muted">{q.tipo === 'externa' ? 'Externa, ao ar livre' : 'Coberta, joga com chuva ou sol forte'}</div>
                          </div>
                          <div className="display" style={{ fontSize: 16, fontWeight: 500 }}>
                            {fmtBRL(q.valor)}
                          </div>
                        </button>
                      ))}
                    </section>
                  )}
                </>
              )}

              {etapa === 'dados' && quadra && (
                <>
                  <Resumo data={data} hora={hora} duracao={duracao} quadra={quadra} valorAgora={valorAgora} config={config} />
                  <section className="stack">
                    <Field label="Seu nome" error={erros.nome}>
                      <input id="pub-nome" className={`input ${erros.nome ? 'invalid' : ''}`} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" autoComplete="name" />
                    </Field>
                    <Field label="WhatsApp" error={erros.telefone} hint="Para mandarmos a confirmação da reserva.">
                      <input id="pub-tel" className={`input ${erros.telefone ? 'invalid' : ''}`} value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 99999-9999" inputMode="tel" autoComplete="tel" />
                    </Field>
                    <div className="small muted row" style={{ alignItems: 'flex-start' }}>
                      <Clock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                      Ao continuar, a quadra fica separada para você por {r.prazoPagamentoMin} minutos enquanto faz o pagamento.
                    </div>
                  </section>
                </>
              )}

              {etapa === 'pagar' && reserva && (
                <Pagamento
                  reserva={reserva}
                  config={config}
                  demo={demo}
                  metodo={metodo}
                  setMetodo={setMetodo}
                  onInformou={() => { informarPagamento(reserva.id); atualizar() }}
                  onSimular={() => { simularAprovacao(reserva.id); atualizar() }}
                  onRecomecar={novaReserva}
                />
              )}

              {etapa === 'pronto' && reserva && (
                <div className="stack-lg" style={{ textAlign: 'center' }}>
                  <div className="success-mark">
                    <Check size={42} strokeWidth={3} />
                  </div>
                  <div>
                    <div className="page-title" style={{ fontSize: 24 }}>
                      Quadra reservada!
                    </div>
                    <p className="muted" style={{ marginTop: 6 }}>
                      Te esperamos na {config.nomeArena}. Chegue uns 10 minutos antes.
                    </p>
                  </div>
                  <div className="card card-pad" style={{ textAlign: 'left' }}>
                    <Linha k="Quando" v={`${dataLonga(reserva.data)}`} />
                    <Linha k="Horário" v={`${reserva.hora} às ${minParaHora(horaParaMin(reserva.hora) + Number(reserva.duracao))}`} />
                    <Linha k="Quadra" v={config.quadras.find((q) => q.id === reserva.quadraId)?.nome} />
                    <Linha k="Pago" v={fmtBRL(reserva.valorCobrado)} />
                    {reserva.valorCobrado < reserva.valor && <Linha k="Pagar na arena" v={fmtBRL(reserva.valor - reserva.valorCobrado)} />}
                    <Linha k="Código" v={reserva.txid} />
                  </div>
                  {linkWhatsApp(config.contato?.whatsapp) && (
                    <a
                      className="btn btn-whats"
                      href={linkWhatsApp(config.contato.whatsapp, `Olá! Reservei a ${config.quadras.find((q) => q.id === reserva.quadraId)?.nome} para ${dataLonga(reserva.data)}, às ${reserva.hora}. Código ${reserva.txid}. Nome: ${reserva.cliente}.`)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle size={18} /> Avisar a arena no WhatsApp
                    </a>
                  )}
                  <button className="btn btn-secondary" onClick={novaReserva}>
                    <CalendarCheck size={17} /> Fazer outra reserva
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <footer className="stack-sm small muted" style={{ padding: '22px 8px', textAlign: 'center' }}>
          {config.contato?.endereco && (
            <span className="row" style={{ justifyContent: 'center' }}>
              <MapPin size={14} /> {config.contato.endereco}
            </span>
          )}
          {config.contato?.instagram && <span>{config.contato.instagram}</span>}
          <span className="row faint" style={{ justifyContent: 'center' }}>
            <ShieldCheck size={14} /> Pagamento seguro · seus dados são usados só para a reserva
          </span>
        </footer>
      </div>

      {(etapa === 'quando' || etapa === 'dados') && r.ativa && podePagar && (
        <div className="pub-bar">
          <div className="pub-bar-inner">
            {etapa === 'dados' && (
              <button className="icon-btn" onClick={() => setEtapa('quando')} aria-label="Voltar">
                <ArrowLeft size={18} />
              </button>
            )}
            <div className="grow">
              {quadra ? (
                <>
                  <div className="bold ellipsis">
                    {DIAS_SEMANA[diaDaSemana(data)]} {parseISODate(data).getDate()} · {hora}–{minParaHora(horaParaMin(hora) + duracao)} · {quadra.nome}
                  </div>
                  <div className="small muted">
                    {fmtBRL(quadra.valor)}
                    {valorAgora < quadra.valor ? ` · sinal de ${fmtBRL(valorAgora)} agora` : ''}
                  </div>
                </>
              ) : (
                <div className="small muted">{hora ? 'Escolha a quadra' : 'Escolha um horário livre'}</div>
              )}
            </div>
            {etapa === 'quando' ? (
              <button className="btn btn-primary" disabled={!quadra} onClick={() => { setEtapa('dados'); window.scrollTo({ top: 0 }) }}>
                Continuar
              </button>
            ) : (
              <button className="btn btn-primary" onClick={irParaPagamento}>
                Ir para pagamento
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Linha({ k, v }) {
  return (
    <div className="kv">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  )
}

function Resumo({ data, hora, duracao, quadra, valorAgora, config }) {
  return (
    <div className="card card-pad">
      <div className="row" style={{ gap: 12, marginBottom: 8 }}>
        <CourtGlyph tipo={quadra.tipo} size={46} />
        <div className="grow">
          <div className="bold">{quadra.nome}</div>
          <div className="small muted">{tipoQuadraLabel(quadra.tipo)}</div>
        </div>
      </div>
      <Linha k="Quando" v={dataLonga(data)} />
      <Linha k="Horário" v={`${hora} às ${minParaHora(horaParaMin(hora) + duracao)} (${fmtDuracao(duracao)})`} />
      <Linha k="Valor" v={fmtBRL(quadra.valor)} />
      {valorAgora < quadra.valor && (
        <>
          <Linha k={`Sinal agora (${config.reservaOnline.sinalPct}%)`} v={fmtBRL(valorAgora)} />
          <Linha k="Restante na arena" v={fmtBRL(quadra.valor - valorAgora)} />
        </>
      )}
    </div>
  )
}

function Pagamento({ reserva, config, demo, metodo, setMetodo, onInformou, onSimular, onRecomecar }) {
  const r = config.reservaOnline
  const expirada = reserva.status === 'cancelada' || reserva.status === 'recusada' || (reserva.status === 'aguardando' && reserva.expiraEm <= Date.now())
  const chave = r.pixChave || 'pix@exemplo.com.br'
  const codigo = gerarPixCopiaECola({ chave, nome: r.pixNome || config.nomeArena, cidade: r.pixCidade || 'BRASIL', valor: reserva.valorCobrado, txid: reserva.txid })
  const informou = !!reserva.informouPagamento

  if (expirada)
    return (
      <div className="stack" style={{ textAlign: 'center' }}>
        <div className="empty-title">{reserva.status === 'recusada' ? 'Esse horário não está mais disponível' : 'O tempo para pagar acabou'}</div>
        <p className="muted small">{reserva.status === 'recusada' ? 'Alguém reservou antes. Escolha outro horário, por favor.' : 'O horário foi liberado. Se ainda estiver livre, é só reservar de novo.'}</p>
        <button className="btn btn-primary" onClick={onRecomecar}>
          Escolher horário
        </button>
      </div>
    )

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <div className="card-title">Total a pagar agora</div>
          <div className="stat-value lg">{fmtBRL(reserva.valorCobrado)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="card-title">Quadra separada por</div>
          <Contagem ate={reserva.expiraEm} />
        </div>
      </div>

      <div className="grid-2">
        <button className={`pay-opt ${metodo === 'pix' ? 'on' : ''}`} onClick={() => setMetodo('pix')}>
          <QrCode size={22} className="tone-primary" />
          <div>
            <div className="bold">Pix</div>
            <div className="tiny muted">Aprovação na hora</div>
          </div>
        </button>
        <button className={`pay-opt ${metodo === 'cartao' ? 'on' : ''}`} onClick={() => setMetodo('cartao')}>
          <CreditCard size={22} className="tone-primary" />
          <div>
            <div className="bold">Cartão</div>
            <div className="tiny muted">Crédito ou débito</div>
          </div>
        </button>
      </div>

      {metodo === 'pix' ? (
        <div className="stack" style={{ textAlign: 'center' }}>
          <QrPix codigo={codigo} />
          <div className="small muted">Abra o app do seu banco, escolha Pix e leia o QR Code, ou copie o código abaixo.</div>
          <div className="pix-code" style={{ textAlign: 'left' }}>
            {codigo}
          </div>
          <CopiarCodigo texto={codigo} />
          {demo && <Alert tone="info">Demonstração: este Pix é de exemplo e não cobra nada.</Alert>}
          {informou ? (
            <Alert tone="success">Recebemos seu aviso! A arena confere o Pix e confirma a reserva pelo WhatsApp.</Alert>
          ) : (
            <button className="btn btn-primary" onClick={onInformou}>
              Já fiz o Pix
            </button>
          )}
          {demo && (
            <button className="btn btn-ghost" onClick={onSimular}>
              Simular pagamento aprovado
            </button>
          )}
        </div>
      ) : (
        <div className="stack">
          <div className="card card-pad small muted">
            O pagamento com cartão é feito na página segura do Mercado Pago. Seus dados de cartão não passam por este site.
          </div>
          {demo ? (
            <>
              <Alert tone="info">Demonstração: o cartão ainda não está ligado a uma conta de pagamentos. Toque abaixo para ver o que acontece quando o pagamento é aprovado.</Alert>
              <button className="btn btn-primary" onClick={onSimular}>
                Simular pagamento com cartão
              </button>
            </>
          ) : (
            <Alert tone="warning">Pagamento com cartão em breve. Use o Pix para garantir seu horário.</Alert>
          )}
        </div>
      )}
    </div>
  )
}
