// Página inicial do cliente: chamada para reservar, mapa das quadras, próximos horários, preços e regras.
import { useMemo } from 'react'
import { ArrowRight, CalendarCheck, Clock, CloudRain, Gift, MapPin, PartyPopper, QrCode, Repeat, Tag, Users, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { linkMapa } from '../lib/mensagens.js'
import { TIPO_QUADRA, horariosDoDia, ocupacoes } from '../lib/reservas.js'
import { DIAS_SEMANA, addDias, fmtBRL, hoje } from '../lib/utils.js'
import { PacotesSheet } from './Pacotes.jsx'

/** "Seg a sex", "Sáb e dom", "Seg, Qua" */
function nomeDias(dias) {
  const d = [...dias].sort()
  if (d.join() === '1,2,3,4,5') return 'Seg a sex'
  if (d.join() === '0,6') return 'Sáb e dom'
  if (d.length === 7) return 'Todos os dias'
  return d.map((x) => DIAS_SEMANA[x]).join(', ')
}

/** Preço redondo sem centavos (R$ 80), quebrado com centavos (R$ 82,50). */
const precoCurto = (v) => (Number.isInteger(Number(v)) ? `R$ ${Number(v)}` : fmtBRL(v))

/** Desenho das quadras vistas de cima, com quem está livre agora. */
export function MapaArena({ config, ocupadasAgora }) {
  const internas = config.quadras.filter((q) => q.tipo === 'interna')
  const externas = config.quadras.filter((q) => q.tipo === 'externa')
  const W = 168
  const H = 92
  const quadra = (q, x, y) => {
    const ocupada = ocupadasAgora.has(q.id)
    return (
      <g key={q.id} transform={`translate(${x} ${y})`}>
        <rect width={W} height={H} rx="8" fill="var(--areia)" stroke="var(--areia-borda)" />
        <rect x="12" y="12" width={W - 24} height={H - 24} rx="2" fill="none" stroke="var(--areia-linha)" strokeWidth="2" />
        <line x1={W / 2} y1="6" x2={W / 2} y2={H - 6} stroke="var(--text-2)" strokeWidth="2.5" strokeDasharray="3 2" />
        <rect x={W / 2 - 34} y={H / 2 - 11} width="68" height="22" rx="11" fill="var(--surface)" stroke="var(--line)" />
        <circle cx={W / 2 - 22} cy={H / 2} r="4" fill={ocupada ? 'var(--warning)' : 'var(--success)'} />
        <text x={W / 2 + 6} y={H / 2 + 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--text)">
          {q.nome.replace('Quadra ', 'Q')}
        </text>
      </g>
    )
  }
  const coluna = (lista, x0, titulo, coberta) => (
    <g>
      {coberta && <rect x={x0 - 10} y="22" width={W + 20} height={lista.length * (H + 14) + 6} rx="12" fill="none" stroke="var(--line-strong)" strokeDasharray="5 4" />}
      <text x={x0} y="14" fontSize="12" fontWeight="600" fill="var(--muted)">
        {titulo}
      </text>
      {lista.map((q, i) => quadra(q, x0, 32 + i * (H + 14)))}
    </g>
  )
  const altura = 32 + Math.max(internas.length, externas.length) * (H + 14)
  return (
    <svg className="mapa" viewBox={`0 0 ${W * 2 + 60} ${altura}`} role="img" aria-label="Mapa das quadras da arena">
      {coluna(internas, 10, 'Internas', true)}
      {coluna(externas, W + 50, 'Externas', false)}
    </svg>
  )
}

export function Inicio() {
  const { state, agora } = useReservas()
  const { navegar, abrirSheet } = useUi()
  const { config } = state
  const h = hoje()
  const mapa = linkMapa(config)
  const promos = (config.promocoes || []).filter((x) => x.ativo !== false && Number(x.descontoPct) > 0)
  const ultima = config.ultimaHora?.ativo && Number(config.ultimaHora.descontoPct) > 0 ? config.ultimaHora : null
  const pacote = [...(config.pacotes || [])].sort((a, b) => b.credito - b.preco - (a.credito - a.preco))[0]

  const ocupadasAgora = useMemo(() => {
    const d = new Date(agora)
    const min = d.getHours() * 60 + d.getMinutes()
    return new Set(ocupacoes(state, h, agora).filter((o) => o.ini <= min && min < o.fim).map((o) => o.quadraId))
  }, [state, h, agora])

  // próximos horários livres (1h): hoje, ou amanhã se hoje não tiver mais
  const proximos = useMemo(() => {
    const dur = config.duracoes[0]
    for (const d of [h, addDias(h, 1)]) {
      const lista = horariosDoDia(state, d, dur, { agora }).filter((x) => x.disponivel)
      if (lista.length) return { data: d, duracao: dur, lista: lista.slice(0, 8) }
    }
    return null
  }, [state, h, agora, config.duracoes])

  const p = config.precos
  return (
    <div className="stack-lg">
      <div className="inicio-grid">
        <div className="vitrine">
          <div className="eyebrow">Vôlei de areia · {config.quadras.length} quadras</div>
          <h1 className="vitrine-titulo">Reserve sua quadra em menos de um minuto</h1>
          <p className="vitrine-sub">Escolha o dia e o horário, pague pelo Pix e receba o voucher na hora. É só mostrar o código na recepção.</p>
          <div className="vitrine-acoes">
            <button className="btn btn-primary btn-lg" onClick={() => navegar('reservar')}>
              <CalendarCheck size={18} /> Reservar quadra
            </button>
            <button className="btn btn-secondary btn-lg" onClick={() => navegar('evento')}>
              <PartyPopper size={18} /> Evento ou confraternização
            </button>
          </div>
          <div className="row wrap small muted" style={{ gap: 16 }}>
            <span className="row" style={{ gap: 6 }}>
              <Clock size={15} /> Todos os dias, {config.abertura} às {config.fechamento}
            </span>
            {config.endereco && (
              <span className="row" style={{ gap: 6 }}>
                <MapPin size={15} /> {config.endereco}
                {mapa && (
                  <a href={mapa} target="_blank" rel="noreferrer" className="bold">
                    Como chegar
                  </a>
                )}
              </span>
            )}
          </div>
        </div>

        <div className="card card-pad stack">
          <div className="row-between">
            <div className="card-title">A arena agora</div>
            <div className="mapa-legenda">
              <span>
                <i style={{ background: 'var(--success)' }} />
                Livre
              </span>
              <span>
                <i style={{ background: 'var(--warning)' }} />
                Em uso
              </span>
            </div>
          </div>
          <MapaArena config={config} ocupadasAgora={ocupadasAgora} />
        </div>
      </div>

      {proximos && (
        <section>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <div className="card-title">{proximos.data === h ? 'Ainda dá para jogar hoje' : 'Horários livres amanhã'}</div>
            <button className="btn btn-ghost btn-sm" onClick={() => navegar('reservar')}>
              Ver todos
            </button>
          </div>
          <div className="horarios">
            {proximos.lista.map((x) => (
              <button key={x.hora} className="hora-btn" onClick={() => navegar('reservar', { data: proximos.data, hora: x.hora, duracao: proximos.duracao })}>
                {x.promo && <i className="hora-tag">−{x.promo.pct}%</i>}
                <b>{x.hora}</b>
                <span>
                  {x.livres.length} quadra{x.livres.length > 1 ? 's' : ''} · {fmtBRL(x.aPartirDe).replace(',00', '')}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {(promos.length > 0 || ultima || config.fixo?.ativo || pacote) && (
        <section>
          <div className="card-title" style={{ marginBottom: 8 }}>
            Para pagar menos
          </div>
          <div className="vantagens">
            {(promos.length > 0 || ultima) && (
              <button className="vantagem" onClick={() => navegar('reservar')}>
                <span className="icon-tile">
                  <Tag size={20} />
                </span>
                <span className="grow">
                  <span className="opcao-titulo">Horários em promoção</span>
                  {promos.map((x) => (
                    <span key={x.id} className="opcao-sub">
                      {x.nome}: <b>−{x.descontoPct}%</b> · {nomeDias(x.dias)}, {x.de} às {x.ate}
                    </span>
                  ))}
                  {ultima && (
                    <span className="opcao-sub">
                      Última hora: <b>−{ultima.descontoPct}%</b> em horário livre que começa nas próximas {ultima.horas}h
                    </span>
                  )}
                </span>
                <ArrowRight size={18} className="faint" />
              </button>
            )}
            {config.fixo?.ativo && (
              <button className="vantagem" onClick={() => navegar('reservar', { modo: 'fixo' })}>
                <span className="icon-tile">
                  <Repeat size={20} />
                </span>
                <span className="grow">
                  <span className="opcao-titulo">Horário fixo · −{config.fixo.descontoPct}%</span>
                  <span className="opcao-sub">Sua quadra garantida toda semana no mesmo horário. Paga por mês.</span>
                </span>
                <ArrowRight size={18} className="faint" />
              </button>
            )}
            {pacote && (
              <button className="vantagem" onClick={() => abrirSheet(() => <PacotesSheet />)}>
                <span className="icon-tile">
                  <Gift size={20} />
                </span>
                <span className="grow">
                  <span className="opcao-titulo">Pacotes de crédito</span>
                  <span className="opcao-sub">
                    Pague {fmtBRL(pacote.preco).replace(',00', '')} e ganhe {fmtBRL(pacote.credito).replace(',00', '')} para usar quando quiser.
                  </span>
                </span>
                <ArrowRight size={18} className="faint" />
              </button>
            )}
          </div>
        </section>
      )}

      <section>
        <div className="card-title" style={{ marginBottom: 8 }}>
          Como funciona
        </div>
        <div className="passos">
          <div className="passo">
            <span className="passo-n">1</span>
            <div>
              <div className="passo-t">Escolha dia e horário</div>
              <div className="passo-s">De 1 a {Math.max(...config.duracoes) / 60} horas, quadra interna ou externa.</div>
            </div>
          </div>
          <div className="passo">
            <span className="passo-n">2</span>
            <div>
              <div className="passo-t">Pague pelo Pix</div>
              <div className="passo-s">{config.pagamento.modo === 'sinal' ? `Tudo ou só o sinal de ${config.pagamento.sinalPct}% — o resto depois do jogo.` : 'O horário fica garantido na hora.'}</div>
            </div>
          </div>
          <div className="passo">
            <span className="passo-n">3</span>
            <div>
              <div className="passo-t">Mostre o voucher</div>
              <div className="passo-s">Chegue 10 minutos antes e mostre o código na recepção.</div>
            </div>
          </div>
        </div>
      </section>

      <div className="inicio-grid">
        <div className="card card-pad">
          <div className="card-title" style={{ marginBottom: 10 }}>
            Preço por hora
          </div>
          <table className="precos">
            <thead>
              <tr>
                <th>Quadra</th>
                <th>Seg a sex até {config.inicioNoite}</th>
                <th>Seg a sex noite</th>
                <th>Sáb e dom</th>
              </tr>
            </thead>
            <tbody>
              {['interna', 'externa'].map((t) => (
                <tr key={t}>
                  <td>{TIPO_QUADRA[t]}</td>
                  <td>{precoCurto(p[t].dia)}</td>
                  <td>{precoCurto(p[t].noite)}</td>
                  <td>{precoCurto(p[t].fimDeSemana)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card card-pad stack-sm">
          <div className="card-title">Bom saber</div>
          <div className="row small" style={{ alignItems: 'flex-start' }}>
            <Wallet size={16} className="faint" style={{ marginTop: 2 }} />
            <span>O horário fica guardado por {config.pagamento.prazoPixMin} minutos esperando o Pix. Sem pagamento, ele volta a ficar livre.</span>
          </div>
          <div className="row small" style={{ alignItems: 'flex-start' }}>
            <CalendarCheck size={16} className="faint" style={{ marginTop: 2 }} />
            <span>Cancelamento ou remarcação grátis pelo app até {config.cancelamentoHoras} horas antes; a arena devolve o valor pelo Pix ou ele vira crédito.</span>
          </div>
          <div className="row small" style={{ alignItems: 'flex-start' }}>
            <QrCode size={16} className="faint" style={{ marginTop: 2 }} />
            <span>O voucher fica em “Minhas reservas”. Dá para mandar no grupo do WhatsApp.</span>
          </div>
          {config.dividir?.ativo && (
            <div className="row small" style={{ alignItems: 'flex-start' }}>
              <Users size={16} className="faint" style={{ marginTop: 2 }} />
              <span>Dá para dividir a quadra: cada jogador paga a sua parte pelo Pix.</span>
            </div>
          )}
          {config.chuva?.ativo && config.quadras.some((q) => q.tipo === 'externa') && (
            <div className="row small" style={{ alignItems: 'flex-start' }}>
              <CloudRain size={16} className="faint" style={{ marginTop: 2 }} />
              <span>Choveu e a arena fechou as quadras externas? Você remarca sem custo ou fica com o valor como crédito.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
