import { useMemo } from 'react'
import { AlertTriangle, CalendarDays, ChevronRight, CloudRain, Database, Globe, Repeat, RotateCcw, Sparkles, Users, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Badge, Empty } from '../components/ui.jsx'
import { alunosDaTurma, aReceberNoMes, mensalidadesAGerar, resumoFinanceiro, sessoesDoDia, situacaoMensalidade, situacaoPagamento, statusReposicao } from '../lib/domain.js'
import { addDias, competenciaAtual, diaDaSemana, diffDias, DIAS_SEMANA, DIAS_SEMANA_LONGO, fmtBRL, fmtCompetencia, fmtDiaSemanaData, hoje, horaParaMin, MESES, minParaHora, parseISODate, somar } from '../lib/utils.js'
import { linkPaginaPublica } from '../lib/rotas.js'
import { AluguelDetalhe, AluguelForm, tipoQuadraLabel } from '../sheets/Aluguel.jsx'
import { ChamadaSheet, TurmaForm } from '../sheets/Turma.jsx'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

/** O que ocupa cada quadra num dia (aulas e aluguéis), em minutos. */
function ocupacaoDoDia(state, data) {
  const porQuadra = Object.fromEntries(state.config.quadras.map((q) => [q.id, []]))
  for (const s of sessoesDoDia(state, data)) {
    if (s.cancelamento || !porQuadra[s.turma.quadraId]) continue
    porQuadra[s.turma.quadraId].push({ tipo: 'aula', ini: s.inicio, fim: s.fim })
  }
  for (const a of state.alugueis) {
    if (a.data !== data || a.status === 'cancelado' || !porQuadra[a.quadraId]) continue
    const ini = horaParaMin(a.hora)
    porQuadra[a.quadraId].push({ tipo: a.status === 'aguardando' ? 'pend' : 'aluguel', ini, fim: ini + Number(a.duracao) })
  }
  return porQuadra
}

function OcupacaoQuadras({ data, onAbrir }) {
  const { state } = useArena()
  const { config } = state
  const abre = horaParaMin(config.abertura)
  const fecha = horaParaMin(config.fechamento)
  const total = fecha - abre
  const occ = ocupacaoDoDia(state, data)
  const agora = new Date()
  const agoraMin = agora.getHours() * 60 + agora.getMinutes()
  const pct = (m) => `${((m - abre) / total) * 100}%`
  const ticks = []
  for (let m = Math.ceil(abre / 180) * 180; m < fecha; m += 180) ticks.push(m)

  return (
    <button className="card card-pad stack" style={{ textAlign: 'left', width: '100%' }} onClick={onAbrir}>
      <div className="row-between">
        <div className="card-title">Quadras hoje</div>
        <div className="legend" style={{ gap: 10 }}>
          <span><i className="lg-aula" />Aula</span>
          <span><i className="lg-pago" />Aluguel</span>
        </div>
      </div>
      <div className="occ">
        {config.quadras.map((q) => (
          <div key={q.id} className="occ-row">
            <div className="occ-name">
              {q.nome.replace('Quadra ', 'Q')}
              <small>{tipoQuadraLabel(q.tipo)}</small>
            </div>
            <div className="occ-track" aria-label={`${q.nome}: ${occ[q.id].length} horário(s) ocupado(s)`}>
              {occ[q.id].map((s, i) => (
                <div key={i} className={`occ-seg ${s.tipo}`} style={{ left: pct(Math.max(s.ini, abre)), width: `${((Math.min(s.fim, fecha) - Math.max(s.ini, abre)) / total) * 100}%` }} />
              ))}
              {agoraMin > abre && agoraMin < fecha && <div className="occ-now" style={{ left: pct(agoraMin) }} />}
            </div>
          </div>
        ))}
        <div className="occ-axis">
          <div />
          <div className="occ-ticks">
            {ticks.map((m) => (
              <span key={m} style={{ left: pct(m) }}>
                {String(m / 60).padStart(2, '0')}h
              </span>
            ))}
          </div>
        </div>
      </div>
    </button>
  )
}

export function Inicio() {
  const { state, idx, carregarExemplo, gerarMensalidades } = useArena()
  const { navegar, abrirSheet, avisar } = useUi()
  const h = hoje()
  const comp = competenciaAtual()
  const d = parseISODate(h)
  const { config } = state

  const vazio = !state.turmas.length && !state.alunos.length && !state.alugueis.length && !state.lancamentos.length

  const agendaHoje = useMemo(() => {
    const itens = []
    for (const s of sessoesDoDia(state, h)) itens.push({ tipo: 'aula', inicio: s.inicio, fim: s.fim, s })
    for (const a of state.alugueis) {
      if (a.data !== h || a.status === 'cancelado') continue
      const ini = horaParaMin(a.hora)
      itens.push({ tipo: 'aluguel', inicio: ini, fim: ini + Number(a.duracao), a })
    }
    return itens.sort((x, y) => x.inicio - y.inicio)
  }, [state, h])

  const resumo = resumoFinanceiro(state.lancamentos, comp)
  const receber = aReceberNoMes(state, comp, idx, h)
  const alugueisHoje = state.alugueis.filter((a) => a.data === h && a.status !== 'cancelado')
  const receberHoje = somar(alugueisHoje, (a) => situacaoPagamento(a.valor, idx.get(a.id) || 0).restante)
  const aulasHoje = sessoesDoDia(state, h).filter((s) => !s.cancelamento)

  // Pendências
  const mensAtrasadas = state.mensalidades.map((m) => situacaoMensalidade(m, idx, h)).filter((s) => s.status === 'atrasada')
  const alugueisPassadosAbertos = state.alugueis
    .filter((a) => a.status === 'ativo' && a.data < h)
    .map((a) => situacaoPagamento(a.valor, idx.get(a.id) || 0))
    .filter((s) => s.restante > 0)
  const repPend = state.reposicoes.filter((r) => statusReposicao(r, h) === 'pendente')
  const repVencendo = repPend.filter((r) => diffDias(h, r.validade) <= 7)
  const expRetorno = state.extras.filter((e) => e.tipo === 'experimental' && e.status === 'compareceu' && !e.alunoId && e.data >= addDias(h, -30))
  const semMensalidade = mensalidadesAGerar(state, comp).length
  const onlinePend = state.alugueis.filter((a) => a.status === 'aguardando')
  const onlineFuturas = state.alugueis.filter((a) => a.origem === 'online' && a.status === 'ativo' && a.data >= h)

  // Próximo fim de semana: reservas e ocupação das quadras
  const dow = diaDaSemana(h)
  const sabado = dow === 0 ? addDias(h, -1) : addDias(h, 6 - dow)
  const minutosAbertos = (horaParaMin(config.fechamento) - horaParaMin(config.abertura)) * config.quadras.length
  const fds = [sabado, addDias(sabado, 1)]
    .filter((x) => x >= h)
    .map((data) => {
      const lista = state.alugueis.filter((a) => a.data === data && a.status !== 'cancelado')
      const occ = ocupacaoDoDia(state, data)
      const usados = Object.values(occ).reduce((s, l) => s + l.reduce((t, x) => t + (x.fim - x.ini), 0), 0)
      return { data, qtd: lista.length, valor: somar(lista, (a) => a.valor), pct: minutosAbertos ? Math.round((usados / minutosAbertos) * 100) : 0 }
    })

  if (vazio) {
    return (
      <div className="stack-lg">
        <section className="hero">
          <div className="eyebrow">Bem-vindo</div>
          <div className="hero-title">Sua arena, em ordem.</div>
          <div className="hero-sub">Aulas, reposições, aluguel das quadras e o caixa num só lugar.</div>
        </section>
        <div className="card card-pad stack">
          <div className="card-title">Para começar</div>
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li>Confira quadras, preços e planos em <b>Ajustes</b> (engrenagem no topo).</li>
            <li>Cadastre as <b>turmas</b> com dias, horário, quadra e professor.</li>
            <li>Cadastre os <b>alunos mensalistas</b> em suas turmas.</li>
            <li>Use o botão dourado <b>+</b> para alugar quadras, agendar experimentais e lançar despesas.</li>
          </ol>
          <button className="btn btn-primary" onClick={() => abrirSheet(() => <TurmaForm />)}>
            Cadastrar primeira turma
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => {
              carregarExemplo()
              avisar('Dados de exemplo carregados')
            }}
          >
            <Database size={16} /> Ver o app com dados de exemplo
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="stack-lg">
      {/* Placar do dia */}
      <section className="hero">
        <div className="eyebrow">
          {DIAS_SEMANA_LONGO[d.getDay()]} · {d.getDate()} {MESES[d.getMonth()]}
        </div>
        <div className="hero-title">{saudacao()}</div>
        <div className="hero-sub">Este é o placar de hoje na {config.nomeArena}.</div>
        <div className="score">
          <div>
            <div className="score-label">Aulas</div>
            <div className="score-value">{aulasHoje.length}</div>
          </div>
          <div>
            <div className="score-label">Reservas</div>
            <div className="score-value">{alugueisHoje.length}</div>
          </div>
          <div>
            <div className="score-label">A receber</div>
            <div className="score-value sm">{fmtBRL(receberHoje)}</div>
          </div>
        </div>
      </section>

      <OcupacaoQuadras data={h} onAbrir={() => navegar('agenda', { data: h })} />

      {/* Agenda de hoje */}
      <section>
        <div className="row-between">
          <div className="section-title">Agora e a seguir</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('agenda', { data: h })}>
            Agenda <ChevronRight size={15} />
          </button>
        </div>
        <div className="card list">
          {agendaHoje.length === 0 && (
            <div className="list-item">
              <div className="grow small muted">Nada agendado para hoje.</div>
              <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <AluguelForm inicial={{ data: h }} />)}>
                Alugar quadra
              </button>
            </div>
          )}
          {agendaHoje.map((it) => {
            const passou = it.fim <= new Date().getHours() * 60 + new Date().getMinutes()
            if (it.tipo === 'aula') {
              const { turma, cancelamento } = it.s
              const quadra = config.quadras.find((q) => q.id === turma.quadraId)
              const n = alunosDaTurma(state, turma.id, h).length
              return (
                <button key={'t' + turma.id} className="list-item" onClick={() => abrirSheet(() => <ChamadaSheet turmaId={turma.id} data={h} />)} style={{ opacity: passou ? 0.5 : 1 }}>
                  <div className="time-tag">{minParaHora(it.inicio)}</div>
                  <div className="icon-tile" style={{ background: 'var(--sea-soft)', color: 'var(--sea-text)' }}>
                    {cancelamento ? <CloudRain size={18} /> : <Users size={18} />}
                  </div>
                  <div className="grow">
                    <div className="bold ellipsis" style={cancelamento ? { textDecoration: 'line-through' } : undefined}>
                      {turma.nome}
                    </div>
                    <div className="small muted ellipsis">{[quadra?.nome, turma.professor, `${n} aluno(s)`].filter(Boolean).join(' · ')}</div>
                  </div>
                  {cancelamento ? <Badge tone="danger">Cancelada</Badge> : <Badge tone="primary">Chamada</Badge>}
                </button>
              )
            }
            const a = it.a
            const quadra = config.quadras.find((q) => q.id === a.quadraId)
            const sit = situacaoPagamento(a.valor, idx.get(a.id) || 0)
            return (
              <button key={'a' + a.id} className="list-item" onClick={() => abrirSheet(() => <AluguelDetalhe id={a.id} />)} style={{ opacity: passou ? 0.5 : 1 }}>
                <div className="time-tag">{a.hora}</div>
                <div className="icon-tile" style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
                  {a.origem === 'online' ? <Globe size={18} /> : a.grupoId ? <Repeat size={18} /> : <CalendarDays size={18} />}
                </div>
                <div className="grow">
                  <div className="bold ellipsis">{a.cliente}</div>
                  <div className="small muted ellipsis">
                    {quadra?.nome} · até {minParaHora(it.fim)}
                  </div>
                </div>
                {a.status === 'aguardando' ? <Badge tone="warning">Pix pendente</Badge> : sit.restante > 0 ? <Badge tone="danger">{fmtBRL(sit.restante)}</Badge> : <Badge tone="success">Pago</Badge>}
              </button>
            )
          })}
        </div>
      </section>

      {/* Reservas online */}
      <a className="card card-pad row" style={{ textAlign: 'left', gap: 14, width: '100%', borderColor: 'var(--gold-line)', color: 'inherit', textDecoration: 'none' }} href={linkPaginaPublica()} target="_blank" rel="noreferrer">
        <div className="icon-tile" style={{ background: 'var(--gold-grad)', color: 'var(--gold-ink)' }}>
          <Globe size={20} />
        </div>
        <div className="grow">
          <div className="bold">Reservas pelo cliente</div>
          <div className="small muted">
            {onlinePend.length ? `${onlinePend.length} aguardando pagamento · ` : ''}
            {onlineFuturas.length} confirmada(s) a jogar · abrir o link dos clientes
          </div>
        </div>
        <ChevronRight size={18} className="faint" />
      </a>

      {/* Caixa do mês */}
      <section>
        <div className="row-between">
          <div className="section-title">Caixa · {fmtCompetencia(comp)}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('financeiro')}>
            Abrir <ChevronRight size={15} />
          </button>
        </div>
        <button className="card card-pad stack" style={{ width: '100%', textAlign: 'left' }} onClick={() => navegar('financeiro')}>
          <div>
            <div className="stat-label">Saldo do mês</div>
            <div className={`stat-value lg ${resumo.saldo < 0 ? 'tone-danger' : ''}`}>{fmtBRL(resumo.saldo)}</div>
          </div>
          <div className="grid-3">
            <div>
              <div className="stat-label">Entradas</div>
              <div className="stat-value sm tone-success">{fmtBRL(resumo.entradas)}</div>
            </div>
            <div>
              <div className="stat-label">Saídas</div>
              <div className="stat-value sm tone-danger">{fmtBRL(resumo.saidas)}</div>
            </div>
            <div>
              <div className="stat-label">A receber</div>
              <div className="stat-value sm tone-warning">{fmtBRL(receber.total)}</div>
            </div>
          </div>
        </button>
      </section>

      {/* Atenção */}
      {(mensAtrasadas.length > 0 || alugueisPassadosAbertos.length > 0 || repPend.length > 0 || expRetorno.length > 0 || semMensalidade > 0 || onlinePend.length > 0) && (
        <section>
          <div className="section-title">Precisa de atenção</div>
          <div className="card list">
            {onlinePend.length > 0 && (
              <button className="list-item" onClick={() => abrirSheet(() => <AluguelDetalhe id={onlinePend[0].id} />)}>
                <div className="icon-tile" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                  <Globe size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{onlinePend.length} reserva(s) online esperando o Pix</div>
                  <div className="small muted">
                    {onlinePend.some((a) => a.online?.informouPagamento) ? 'Cliente avisou que pagou — confira no extrato e confirme' : 'O horário fica segurado até o prazo de pagamento'}
                  </div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {semMensalidade > 0 && (
              <div className="list-item">
                <div className="icon-tile" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
                  <Wallet size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{semMensalidade} aluno(s) sem mensalidade de {fmtCompetencia(comp).split(' ')[0].toLowerCase()}</div>
                  <div className="small muted">Gere as cobranças do mês.</div>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const n = gerarMensalidades(comp)
                    avisar(`${n} mensalidade(s) gerada(s)`)
                  }}
                >
                  Gerar
                </button>
              </div>
            )}
            {mensAtrasadas.length > 0 && (
              <button className="list-item" onClick={() => navegar('financeiro', { aba: 'mensalidades', filtro: 'atrasada', comp })}>
                <div className="icon-tile" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                  <AlertTriangle size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{mensAtrasadas.length} mensalidade(s) atrasada(s)</div>
                  <div className="small muted num">{fmtBRL(somar(mensAtrasadas, (s) => s.restante))} em aberto</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {alugueisPassadosAbertos.length > 0 && (
              <button className="list-item" onClick={() => navegar('financeiro', { aba: 'receber' })}>
                <div className="icon-tile" style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
                  <CalendarDays size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{alugueisPassadosAbertos.length} aluguel(éis) jogado(s) sem pagar tudo</div>
                  <div className="small muted num">{fmtBRL(somar(alugueisPassadosAbertos, (s) => s.restante))} a receber</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {repPend.length > 0 && (
              <button className="list-item" onClick={() => navegar('aulas', { aba: 'reposicoes' })}>
                <div className="icon-tile" style={{ background: 'var(--sea-soft)', color: 'var(--sea-text)' }}>
                  <RotateCcw size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{repPend.length} reposição(ões) para agendar</div>
                  <div className="small muted">{repVencendo.length > 0 ? `${repVencendo.length} vence(m) nos próximos 7 dias` : 'Combine o dia com os alunos'}</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {expRetorno.length > 0 && (
              <button className="list-item" onClick={() => navegar('aulas', { aba: 'extras', filtro: 'retorno' })}>
                <div className="icon-tile" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <Sparkles size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{expRetorno.length} experimental(is) para dar retorno</div>
                  <div className="small muted">Fizeram a aula e ainda não matricularam</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Fim de semana */}
      {fds.length > 0 && (
        <section>
          <div className="section-title">Próximo fim de semana</div>
          <div className="grid-2">
            {fds.map((r) => (
              <button key={r.data} className="card card-pad stack-sm" style={{ textAlign: 'left' }} onClick={() => navegar('agenda', { data: r.data })}>
                <div className="row-between">
                  <span className="eyebrow">{DIAS_SEMANA[diaDaSemana(r.data)]} {fmtDiaSemanaData(r.data).split(', ')[1]}</span>
                  <span className="small bold tone-primary">{r.pct}%</span>
                </div>
                <div className="stat-value" style={{ marginTop: 0 }}>
                  {r.qtd} <span className="small muted" style={{ fontFamily: 'var(--font)' }}>reservas</span>
                </div>
                <div className="progress">
                  <div style={{ width: `${Math.min(100, r.pct)}%` }} />
                </div>
                <div className="small muted num">{fmtBRL(r.valor)} reservados</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {state.turmas.length === 0 && (
        <Empty icon={Users} title="Nenhuma turma cadastrada" action={<button className="btn btn-primary" onClick={() => abrirSheet(() => <TurmaForm />)}>Cadastrar turma</button>}>
          As aulas dos mensalistas aparecem na agenda a partir das turmas.
        </Empty>
      )}
    </div>
  )
}
