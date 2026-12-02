import { useMemo } from 'react'
import { AlertTriangle, CalendarClock, ChevronRight, CloudRain, Database, RotateCcw, Sparkles, Users, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Badge, Empty } from '../components/ui.jsx'
import { alunosDaTurma, aReceber, contasDoMes, fechamentoDoDia, receitaMensalPrevista, resumoFinanceiro, sessoesDoDia, situacaoAluno, statusReposicao } from '../lib/domain.js'
import { addDias, addMeses, competenciaAtual, diffDias, DIAS_SEMANA_LONGO, fmtBRL, fmtBRLCurto, fmtCompetencia, hoje, MESES, minParaHora, parseISODate, somar } from '../lib/utils.js'
import { TurmaForm, ChamadaSheet } from '../sheets/Turma.jsx'
import { BadgeSituacao, BotaoLembrete, ReceberMensalidade } from '../sheets/Mensalidade.jsx'
import { BadgeConta, PagarConta } from '../sheets/Conta.jsx'
import { AlunoDetalhe } from '../sheets/Aluno.jsx'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Inicio() {
  const { state, idx, carregarExemplo } = useArena()
  const { navegar, abrirSheet, avisar } = useUi()
  const h = hoje()
  const comp = competenciaAtual()
  const d = parseISODate(h)
  const { config } = state

  const vazio = !state.turmas.length && !state.alunos.length && !state.lancamentos.length

  const situacoes = useMemo(
    () => state.alunos.filter((a) => a.status === 'ativo').map((a) => ({ aluno: a, s: situacaoAluno(a, state.lancamentos, config, h) })),
    [state.alunos, state.lancamentos, config, h]
  )
  const vencidas = situacoes.filter((x) => x.s.status === 'vencida').sort((a, b) => b.s.atraso - a.s.atraso)
  const venceHoje = situacoes.filter((x) => x.s.status === 'hoje')
  const breve = situacoes.filter((x) => x.s.status === 'breve').sort((a, b) => a.s.dias - b.s.dias)
  const urgentes = [...vencidas, ...venceHoje, ...breve].slice(0, 6)

  const dia = fechamentoDoDia(state.lancamentos, h, config)
  const mes = resumoFinanceiro(state.lancamentos, comp, config)
  const receber = aReceber(state, idx, h)
  const prevista = receitaMensalPrevista(state)
  const mensalidadesMes = somar(mes.porCategoriaEntrada.filter((c) => c.id === 'mensalidade'), (c) => c.total)

  // contas: deste mês (vencidas, hoje e próximas) e as que ficaram do mês passado
  const aviso = Number(config.mensalidade?.avisoDias ?? 5)
  const contas = [...contasDoMes(state, addMeses(comp, -1), h, aviso).filter((c) => c.status === 'vencida'), ...contasDoMes(state, comp, h, aviso).filter((c) => ['vencida', 'hoje', 'breve'].includes(c.status))]

  const aulasHoje = sessoesDoDia(state, h)
  const repPend = state.reposicoes.filter((r) => statusReposicao(r, h) === 'pendente')
  const repVencendo = repPend.filter((r) => diffDias(h, r.validade) <= 7)
  const expRetorno = state.extras.filter((e) => e.tipo === 'experimental' && e.status === 'compareceu' && !e.alunoId && e.data >= addDias(h, -30))

  if (vazio) {
    return (
      <div className="stack-lg">
        <section className="hero">
          <div className="eyebrow">Bem-vindo</div>
          <div className="hero-title">Sua arena, em ordem.</div>
          <div className="hero-sub">Mensalidades, caixa, contas, aulas e reposições num só lugar.</div>
        </section>
        <div className="card card-pad stack">
          <div className="card-title">Para começar</div>
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li>Confira planos, preços e regras em <b>Ajustes</b> (engrenagem no topo).</li>
            <li>Cadastre as <b>turmas</b> e os <b>alunos mensalistas</b>.</li>
            <li>Cadastre as <b>contas fixas</b> (aluguel, luz, professores...) em Caixa → Contas.</li>
            <li>Use o botão dourado <b>+</b> para receber mensalidades, lançar aluguéis e despesas.</li>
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
      {/* Placar do caixa */}
      <section className="hero">
        <div className="eyebrow">
          {DIAS_SEMANA_LONGO[d.getDay()]} · {d.getDate()} {MESES[d.getMonth()]}
        </div>
        <div className="hero-title">{saudacao()}</div>
        <div className="hero-sub">O caixa da {config.nomeArena} hoje.</div>
        <div className="score">
          <button className="score-btn" onClick={() => navegar('financeiro', { aba: 'dia' })}>
            <div className="score-label">Recebido hoje</div>
            <div className="score-value sm">{fmtBRLCurto(dia.entradas)}</div>
          </button>
          <button className="score-btn" onClick={() => navegar('financeiro')}>
            <div className="score-label">No mês</div>
            <div className="score-value sm">{fmtBRLCurto(mes.entradas)}</div>
          </button>
          <button className="score-btn" onClick={() => navegar('financeiro', { aba: 'receber' })}>
            <div className="score-label">A receber</div>
            <div className="score-value sm">{fmtBRLCurto(receber.total)}</div>
          </button>
        </div>
      </section>

      {/* Vencimentos de mensalidade */}
      <section>
        <div className="row-between">
          <div className="section-title">Vencimentos de mensalidade</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('alunos')}>
            Alunos <ChevronRight size={15} />
          </button>
        </div>
        <div className="grid-3">
          <button className={`venc-tile vencida ${vencidas.length ? '' : 'zero'}`} onClick={() => navegar('alunos', { filtro: 'vencidas' })}>
            <span className="venc-n">{vencidas.length}</span>
            <span className="venc-l">Vencidas</span>
            <span className="venc-v">{fmtBRLCurto(somar(vencidas, (x) => x.s.valorEmAberto))}</span>
          </button>
          <button className={`venc-tile hoje ${venceHoje.length ? '' : 'zero'}`} onClick={() => navegar('alunos', { filtro: 'breve' })}>
            <span className="venc-n">{venceHoje.length}</span>
            <span className="venc-l">Vencem hoje</span>
            <span className="venc-v">{fmtBRLCurto(somar(venceHoje, (x) => x.s.valorEmAberto))}</span>
          </button>
          <button className={`venc-tile breve ${breve.length ? '' : 'zero'}`} onClick={() => navegar('alunos', { filtro: 'breve' })}>
            <span className="venc-n">{breve.length}</span>
            <span className="venc-l">Próx. {aviso} dias</span>
            <span className="venc-v">{fmtBRLCurto(somar(breve, (x) => x.aluno.valorMensalidade))}</span>
          </button>
        </div>
        {urgentes.length > 0 && (
          <div className="card list" style={{ marginTop: 10 }}>
            {urgentes.map(({ aluno, s }) => (
              <div key={aluno.id} className="list-item">
                <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0 }} onClick={() => abrirSheet(() => <AlunoDetalhe id={aluno.id} />)}>
                  <Avatar nome={aluno.nome} />
                  <div className="grow">
                    <div className="bold ellipsis">{aluno.nome}</div>
                    <div style={{ marginTop: 3 }}>
                      <BadgeSituacao s={s} />
                    </div>
                  </div>
                </button>
                <div className="row" style={{ gap: 6 }}>
                  {aluno.telefone && <BotaoLembrete aluno={aluno} s={s} compacto />}
                  <button className="btn btn-success btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={aluno.id} />)}>
                    Receber
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {urgentes.length === 0 && situacoes.length > 0 && <div className="card card-pad small muted">Todas as mensalidades estão em dia. 🎉</div>}
      </section>

      {/* Contas a pagar */}
      {contas.length > 0 && (
        <section>
          <div className="row-between">
            <div className="section-title">Contas a pagar</div>
            <button className="btn btn-ghost btn-sm" onClick={() => navegar('financeiro', { aba: 'contas' })}>
              Contas <ChevronRight size={15} />
            </button>
          </div>
          <div className="card list">
            {contas.map((c) => (
              <div key={c.conta.id + c.competencia} className="list-item">
                <div className="icon-tile" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                  <CalendarClock size={18} />
                </div>
                <div className="grow">
                  <div className="bold ellipsis">{c.conta.descricao}</div>
                  <div className="row" style={{ gap: 6, marginTop: 3 }}>
                    <BadgeConta item={c} />
                    <span className="small muted num">{fmtBRL(c.conta.valor)}</span>
                  </div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <PagarConta contaId={c.conta.id} competencia={c.competencia} vencimento={c.vencimento} />)}>
                  Pagar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Resultado do mês */}
      <section>
        <div className="row-between">
          <div className="section-title">Resultado · {fmtCompetencia(comp)}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navegar('financeiro')}>
            Caixa <ChevronRight size={15} />
          </button>
        </div>
        <button className="card card-pad stack" style={{ width: '100%', textAlign: 'left' }} onClick={() => navegar('financeiro')}>
          <div>
            <div className="stat-label">Entradas − taxas − saídas</div>
            <div className={`stat-value lg ${mes.resultado < 0 ? 'tone-danger' : ''}`}>{fmtBRL(mes.resultado)}</div>
          </div>
          <div className="grid-3">
            <div>
              <div className="stat-label">Entradas</div>
              <div className="stat-value sm tone-success">{fmtBRLCurto(mes.entradas)}</div>
            </div>
            <div>
              <div className="stat-label">Saídas</div>
              <div className="stat-value sm tone-danger">{fmtBRLCurto(mes.saidas)}</div>
            </div>
            <div>
              <div className="stat-label">Taxas</div>
              <div className="stat-value sm">{fmtBRLCurto(mes.taxas)}</div>
            </div>
          </div>
          {prevista > 0 && (
            <div className="stack-sm">
              <div className="row-between small">
                <span className="muted">Mensalidades recebidas no mês</span>
                <span className="num">
                  <b>{fmtBRL(mensalidadesMes)}</b> <span className="muted">de ~{fmtBRL(prevista)}</span>
                </span>
              </div>
              <div className="progress">
                <div style={{ width: `${Math.min(100, (mensalidadesMes / prevista) * 100)}%` }} />
              </div>
            </div>
          )}
        </button>
      </section>

      {/* Aulas de hoje */}
      {aulasHoje.length > 0 && (
        <section>
          <div className="row-between">
            <div className="section-title">Aulas de hoje</div>
            <button className="btn btn-ghost btn-sm" onClick={() => navegar('aulas')}>
              Aulas <ChevronRight size={15} />
            </button>
          </div>
          <div className="card list">
            {aulasHoje.map((it) => {
              const { turma, cancelamento } = it
              const passou = it.fim <= new Date().getHours() * 60 + new Date().getMinutes()
              const quadra = config.quadras.find((q) => q.id === turma.quadraId)
              const n = alunosDaTurma(state, turma.id, h).length
              return (
                <button key={turma.id} className="list-item" onClick={() => abrirSheet(() => <ChamadaSheet turmaId={turma.id} data={h} />)} style={{ opacity: passou ? 0.55 : 1 }}>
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
            })}
          </div>
        </section>
      )}

      {/* Atenção */}
      {(repPend.length > 0 || expRetorno.length > 0 || receber.alugueis.length > 0) && (
        <section>
          <div className="section-title">Também precisa de atenção</div>
          <div className="card list">
            {receber.alugueis.length > 0 && (
              <button className="list-item" onClick={() => navegar('financeiro', { aba: 'receber' })}>
                <div className="icon-tile" style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
                  <Wallet size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{receber.alugueis.length} aluguel(éis) com saldo a receber</div>
                  <div className="small muted num">{fmtBRL(somar(receber.alugueis, (x) => x.s.restante))}</div>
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

      {state.turmas.length === 0 && (
        <Empty icon={AlertTriangle} title="Nenhuma turma cadastrada" action={<button className="btn btn-primary" onClick={() => abrirSheet(() => <TurmaForm />)}>Cadastrar turma</button>}>
          Cadastre as turmas para fazer chamada e controlar reposições.
        </Empty>
      )}
    </div>
  )
}
