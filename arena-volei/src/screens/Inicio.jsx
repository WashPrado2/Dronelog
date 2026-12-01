import { useMemo } from 'react'
import { AlertTriangle, CalendarDays, ChevronRight, CloudRain, Database, Repeat, RotateCcw, Sparkles, Users, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Badge, Empty } from '../components/ui.jsx'
import { aReceberNoMes, mensalidadesAGerar, resumoFinanceiro, sessoesDoDia, situacaoMensalidade, situacaoPagamento, statusReposicao, alunosDaTurma } from '../lib/domain.js'
import { addDias, competenciaAtual, diaDaSemana, diffDias, DIAS_SEMANA_LONGO, fmtBRL, fmtCompetencia, fmtDiaSemanaData, hoje, horaParaMin, MESES_LONGO, minParaHora, parseISODate, somar } from '../lib/utils.js'
import { AluguelDetalhe, AluguelForm } from '../sheets/Aluguel.jsx'
import { ChamadaSheet, TurmaForm } from '../sheets/Turma.jsx'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Inicio() {
  const { state, idx, carregarExemplo, gerarMensalidades } = useArena()
  const { navegar, abrirSheet, avisar } = useUi()
  const h = hoje()
  const comp = competenciaAtual()
  const d = parseISODate(h)

  const vazio = !state.turmas.length && !state.alunos.length && !state.alugueis.length && !state.lancamentos.length

  const agendaHoje = useMemo(() => {
    const itens = []
    for (const s of sessoesDoDia(state, h)) {
      itens.push({ tipo: 'aula', inicio: s.inicio, fim: s.fim, s })
    }
    for (const a of state.alugueis) {
      if (a.data !== h || a.status === 'cancelado') continue
      const ini = horaParaMin(a.hora)
      itens.push({ tipo: 'aluguel', inicio: ini, fim: ini + Number(a.duracao), a })
    }
    return itens.sort((x, y) => x.inicio - y.inicio)
  }, [state, h])

  const resumo = resumoFinanceiro(state.lancamentos, comp)
  const receber = aReceberNoMes(state, comp, idx, h)

  // Pendências que precisam de atenção
  const mensAtrasadas = state.mensalidades.map((m) => situacaoMensalidade(m, idx, h)).filter((s) => s.status === 'atrasada')
  const alugueisPassadosAbertos = state.alugueis
    .filter((a) => a.status !== 'cancelado' && a.data < h)
    .map((a) => situacaoPagamento(a.valor, idx.get(a.id) || 0))
    .filter((s) => s.restante > 0)
  const repPend = state.reposicoes.filter((r) => statusReposicao(r, h) === 'pendente')
  const repVencendo = repPend.filter((r) => diffDias(h, r.validade) <= 7)
  const expRetorno = state.extras.filter((e) => e.tipo === 'experimental' && e.status === 'compareceu' && !e.alunoId && e.data >= addDias(h, -30))
  const semMensalidade = mensalidadesAGerar(state, comp).length

  // Próximo fim de semana
  const dow = diaDaSemana(h)
  const sabado = dow === 0 ? addDias(h, -1) : addDias(h, 6 - dow)
  const fimDeSemana = [sabado, addDias(sabado, 1)].filter((x) => x >= h)
  const reservasFds = fimDeSemana.map((data) => {
    const lista = state.alugueis.filter((a) => a.data === data && a.status !== 'cancelado')
    return { data, qtd: lista.length, horas: somar(lista, (a) => a.duracao) / 60, valor: somar(lista, (a) => a.valor) }
  })

  if (vazio) {
    return (
      <div className="stack-lg">
        <div>
          <div className="page-title">Bem-vindo! 🏐</div>
          <p className="muted" style={{ marginTop: 4 }}>
            Controle aulas, reposições, aluguel das quadras e o financeiro da arena num só lugar.
          </p>
        </div>
        <div className="card card-pad stack">
          <div className="bold">Para começar</div>
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>Confira quadras, preços e planos em <b>Ajustes</b> (engrenagem no topo).</li>
            <li>Cadastre as <b>turmas</b> (dias, horário, quadra e professor).</li>
            <li>Cadastre os <b>alunos mensalistas</b> e coloque cada um na sua turma.</li>
            <li>Use o botão <b>+</b> para alugar quadras, agendar aulas experimentais e lançar despesas.</li>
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
          <div className="tiny faint center">Você pode apagar os dados de exemplo depois em Ajustes.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="stack-lg">
      <div>
        <div className="page-title">{saudacao()}!</div>
        <div className="muted">
          {DIAS_SEMANA_LONGO[d.getDay()]}, {d.getDate()} de {MESES_LONGO[d.getMonth()].toLowerCase()}
        </div>
      </div>

      {/* Hoje */}
      <section>
        <div className="row-between">
          <div className="section-title">Hoje na arena</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('agenda', { data: h })}>
            Ver agenda <ChevronRight size={15} />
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
              const quadra = state.config.quadras.find((q) => q.id === turma.quadraId)
              const n = alunosDaTurma(state, turma.id, h).length
              return (
                <button key={'t' + turma.id} className="list-item" onClick={() => abrirSheet(() => <ChamadaSheet turmaId={turma.id} data={h} />)} style={{ opacity: passou ? 0.6 : 1 }}>
                  <div className="num bold" style={{ width: 46 }}>
                    {minParaHora(it.inicio)}
                  </div>
                  <div className="icon-tile" style={{ background: 'var(--primary-soft)', color: 'var(--primary-strong)' }}>
                    {cancelamento ? <CloudRain size={18} /> : <Users size={18} />}
                  </div>
                  <div className="grow">
                    <div className="bold ellipsis" style={cancelamento ? { textDecoration: 'line-through' } : undefined}>
                      {turma.nome}
                    </div>
                    <div className="small muted ellipsis">
                      {[quadra?.nome, turma.professor, `${n} aluno(s)`].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  {cancelamento ? <Badge tone="danger">Cancelada</Badge> : <Badge tone="primary">Chamada</Badge>}
                </button>
              )
            }
            const a = it.a
            const quadra = state.config.quadras.find((q) => q.id === a.quadraId)
            const sit = situacaoPagamento(a.valor, idx.get(a.id) || 0)
            return (
              <button key={'a' + a.id} className="list-item" onClick={() => abrirSheet(() => <AluguelDetalhe id={a.id} />)} style={{ opacity: passou ? 0.6 : 1 }}>
                <div className="num bold" style={{ width: 46 }}>
                  {a.hora}
                </div>
                <div className="icon-tile" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  {a.grupoId ? <Repeat size={18} /> : <CalendarDays size={18} />}
                </div>
                <div className="grow">
                  <div className="bold ellipsis">{a.cliente}</div>
                  <div className="small muted ellipsis">
                    {quadra?.nome} · até {minParaHora(it.fim)}
                  </div>
                </div>
                {sit.restante > 0 ? <Badge tone="danger">{fmtBRL(sit.restante)}</Badge> : <Badge tone="success">Pago</Badge>}
              </button>
            )
          })}
        </div>
      </section>

      {/* Financeiro do mês */}
      <section>
        <div className="row-between">
          <div className="section-title">{fmtCompetencia(comp)}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('financeiro')}>
            Financeiro <ChevronRight size={15} />
          </button>
        </div>
        <div className="grid-3">
          <button className="card stat" style={{ textAlign: 'left' }} onClick={() => navegar('financeiro')}>
            <div className="stat-label">Entradas</div>
            <div className="stat-value sm num tone-success">{fmtBRL(resumo.entradas)}</div>
          </button>
          <button className="card stat" style={{ textAlign: 'left' }} onClick={() => navegar('financeiro', { aba: 'lancamentos' })}>
            <div className="stat-label">Saídas</div>
            <div className="stat-value sm num tone-danger">{fmtBRL(resumo.saidas)}</div>
          </button>
          <button className="card stat" style={{ textAlign: 'left' }} onClick={() => navegar('financeiro')}>
            <div className="stat-label">Saldo</div>
            <div className={`stat-value sm num ${resumo.saldo >= 0 ? '' : 'tone-danger'}`}>{fmtBRL(resumo.saldo)}</div>
          </button>
        </div>
        {receber.total > 0 && (
          <button className="card stat row-between" style={{ width: '100%', marginTop: 10, textAlign: 'left' }} onClick={() => navegar('financeiro', { aba: 'receber' })}>
            <span>
              <div className="stat-label">Ainda a receber neste mês</div>
              <div className="stat-value sm num tone-warning">{fmtBRL(receber.total)}</div>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
        )}
      </section>

      {/* Atenção */}
      {(mensAtrasadas.length > 0 || alugueisPassadosAbertos.length > 0 || repPend.length > 0 || expRetorno.length > 0 || semMensalidade > 0) && (
        <section>
          <div className="section-title">Precisa de atenção</div>
          <div className="card list">
            {semMensalidade > 0 && (
              <div className="list-item">
                <div className="icon-tile" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
                  <Wallet size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{semMensalidade} aluno(s) sem mensalidade de {fmtCompetencia(comp).split(' ')[0].toLowerCase()}</div>
                  <div className="small muted">Gere as cobranças do mês para acompanhar quem pagou.</div>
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
                <div className="icon-tile" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  <CalendarDays size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{alugueisPassadosAbertos.length} aluguel(éis) já jogado(s) sem pagamento completo</div>
                  <div className="small muted num">{fmtBRL(somar(alugueisPassadosAbertos, (s) => s.restante))} a receber</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {repPend.length > 0 && (
              <button className="list-item" onClick={() => navegar('aulas', { aba: 'reposicoes' })}>
                <div className="icon-tile" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                  <RotateCcw size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{repPend.length} reposição(ões) para agendar</div>
                  <div className="small muted">{repVencendo.length > 0 ? `${repVencendo.length} vence(m) nos próximos 7 dias` : 'Combine com os alunos o dia da reposição'}</div>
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
                  <div className="bold">{expRetorno.length} aula(s) experimental(is) para dar retorno</div>
                  <div className="small muted">Fizeram a aula e ainda não viraram mensalistas</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Fim de semana */}
      {reservasFds.length > 0 && (
        <section>
          <div className="section-title">Próximo fim de semana</div>
          <div className="grid-2">
            {reservasFds.map((r) => (
              <button key={r.data} className="card stat" style={{ textAlign: 'left' }} onClick={() => navegar('agenda', { data: r.data })}>
                <div className="stat-label">{fmtDiaSemanaData(r.data)}</div>
                <div className="stat-value sm">{r.qtd} reserva(s)</div>
                <div className="small muted num">
                  {r.horas.toLocaleString('pt-BR')}h · {fmtBRL(r.valor)}
                </div>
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
