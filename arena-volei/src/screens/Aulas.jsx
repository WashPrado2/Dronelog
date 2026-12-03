import { useEffect, useState } from 'react'
import { ChevronRight, GraduationCap, Plus, RotateCcw, Sparkles, Users } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Badge, Chips, Empty, MonthNav, PageHead, Segmented, WhatsAppButton } from '../components/ui.jsx'
import { calculoProfessor, professoresSemCadastro } from '../lib/professores.js'
import { PagarProfessor, ProfessorForm, textoResumoProfessor } from '../sheets/Professor.jsx'
import { nivelLabel } from '../lib/constants.js'
import { alunosDaTurma, esperaDaTurma, ocupacaoSessao, sessoesDoDia, situacaoPagamento, statusReposicao } from '../lib/domain.js'
import { addMeses, competenciaAtual, competenciaDe, diffDias, fmtBRL, fmtCompetencia, fmtDataCurta, fmtDiaSemanaData, hoje, minParaHora } from '../lib/utils.js'
import { descricaoTurma } from '../sheets/Aluno.jsx'
import { BadgePagamento } from '../sheets/Aluguel.jsx'
import { BadgeExtra, ExtraDetalhe, ExtraForm } from '../sheets/Extra.jsx'
import { AgendarReposicao, BadgeReposicao, ReposicaoDetalhe, ReposicaoForm } from '../sheets/Reposicao.jsx'
import { ChamadaSheet, TurmaDetalhe, TurmaForm } from '../sheets/Turma.jsx'

export function Aulas() {
  const { rota } = useUi()
  const { state } = useArena()
  const pendentes = state.reposicoes.filter((r) => statusReposicao(r, hoje()) === 'pendente').length
  const [aba, setAba] = useState(rota.params.aba || 'turmas')
  useEffect(() => {
    if (rota.params.aba) setAba(rota.params.aba)
  }, [rota.params.aba])

  return (
    <div className="stack">
      <PageHead title="Aulas" />
      <Segmented
        options={[
          { id: 'turmas', label: 'Turmas' },
          { id: 'reposicoes', label: pendentes ? `Reposição (${pendentes})` : 'Reposição' },
          { id: 'extras', label: 'Avulsas' },
          { id: 'professores', label: 'Professores' }
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'turmas' && <AbaTurmas />}
      {aba === 'reposicoes' && <AbaReposicoes />}
      {aba === 'extras' && <AbaExtras filtroInicial={rota.params.filtro} />}
      {aba === 'professores' && <AbaProfessores />}
    </div>
  )
}

function AbaTurmas() {
  const { state } = useArena()
  const { abrirSheet } = useUi()
  const h = hoje()
  const sessoesHoje = sessoesDoDia(state, h)
  const ativas = state.turmas.filter((t) => t.ativa).sort((a, b) => (a.dias[0] ?? 9) - (b.dias[0] ?? 9) || a.hora.localeCompare(b.hora))
  const inativas = state.turmas.filter((t) => !t.ativa)

  return (
    <div className="stack">
      {sessoesHoje.length > 0 && (
        <section>
          <div className="section-title">Chamada de hoje</div>
          <div className="card list">
            {sessoesHoje.map((s) => {
              const oc = ocupacaoSessao(state, s.turma, h)
              const marc = state.presencas[`${s.turma.id}|${h}`] || {}
              const feitas = Object.keys(marc).length
              return (
                <button key={s.turma.id} className="list-item" onClick={() => abrirSheet(() => <ChamadaSheet turmaId={s.turma.id} data={h} />)}>
                  <div className="num bold" style={{ width: 46 }}>
                    {minParaHora(s.inicio)}
                  </div>
                  <div className="grow">
                    <div className="bold">{s.turma.nome}</div>
                    <div className="small muted">
                      {oc.total} aluno(s){oc.reposicoes ? ` · ${oc.reposicoes} reposição` : ''}
                      {oc.extras ? ` · ${oc.extras} experimental/avulsa` : ''}
                    </div>
                  </div>
                  {s.cancelamento ? <Badge tone="danger">Cancelada</Badge> : feitas >= oc.matriculados && oc.matriculados > 0 ? <Badge tone="success">Feita</Badge> : <Badge tone="primary">Fazer chamada</Badge>}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section>
        <div className="row-between">
          <div className="section-title">Turmas ({ativas.length})</div>
          <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <TurmaForm />)}>
            <Plus size={15} /> Nova turma
          </button>
        </div>
        {ativas.length === 0 ? (
          <div className="card">
            <Empty icon={Users} title="Nenhuma turma" action={<button className="btn btn-primary" onClick={() => abrirSheet(() => <TurmaForm />)}>Cadastrar turma</button>}>
              Cadastre as turmas com dias, horário, quadra e professor.
            </Empty>
          </div>
        ) : (
          <div className="card list">
            {ativas.map((t) => {
              const n = alunosDaTurma(state, t.id).length
              const q = state.config.quadras.find((x) => x.id === t.quadraId)
              const cheia = t.capacidade && n >= t.capacidade
              return (
                <button key={t.id} className="list-item" onClick={() => abrirSheet(() => <TurmaDetalhe id={t.id} />)}>
                  <div className="grow">
                    <div className="bold">{t.nome}</div>
                    <div className="small muted">
                      {descricaoTurma(t)} · {q?.nome} · {t.professor || 'sem professor'}
                    </div>
                    <div className="row" style={{ marginTop: 6, gap: 6 }}>
                      <Badge tone="primary">{nivelLabel(t.nivel)}</Badge>
                      <Badge tone={cheia ? 'warning' : 'neutral'}>
                        {n}/{t.capacidade || '∞'} alunos
                      </Badge>
                      {esperaDaTurma(state, t.id).length > 0 && <Badge tone="info">{esperaDaTurma(state, t.id).length} na espera</Badge>}
                    </div>
                  </div>
                  <ChevronRight size={18} className="faint" />
                </button>
              )
            })}
          </div>
        )}
      </section>
      {inativas.length > 0 && (
        <section>
          <div className="section-title">Inativas</div>
          <div className="card list">
            {inativas.map((t) => (
              <button key={t.id} className="list-item" onClick={() => abrirSheet(() => <TurmaDetalhe id={t.id} />)}>
                <div className="grow muted">
                  {t.nome} · {descricaoTurma(t)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function AbaReposicoes() {
  const { state } = useArena()
  const { abrirSheet } = useUi()
  const [filtro, setFiltro] = useState('pendente')
  const h = hoje()
  const comStatus = state.reposicoes.map((r) => ({ r, st: statusReposicao(r, h) }))
  const grupos = {
    pendente: comStatus.filter((x) => x.st === 'pendente').sort((a, b) => a.r.validade.localeCompare(b.r.validade)),
    agendada: comStatus.filter((x) => x.st === 'agendada').sort((a, b) => (a.r.reposData || '').localeCompare(b.r.reposData || '')),
    historico: comStatus.filter((x) => !['pendente', 'agendada'].includes(x.st)).sort((a, b) => (b.r.reposData || b.r.faltaData || '').localeCompare(a.r.reposData || a.r.faltaData || ''))
  }
  const lista = grupos[filtro]
  const limite = Number(state.config.reposicao.limitePorMes) || 0

  return (
    <div className="stack">
      <div className="row-between">
        <Chips
          scroll
          options={[
            { id: 'pendente', label: 'A agendar', count: grupos.pendente.length },
            { id: 'agendada', label: 'Agendadas', count: grupos.agendada.length },
            { id: 'historico', label: 'Histórico', count: grupos.historico.length }
          ]}
          value={filtro}
          onChange={setFiltro}
        />
      </div>
      <div className="small muted">
        Falta marcada na chamada gera um crédito válido por {state.config.reposicao.validadeDias} dias
        {limite ? `, com até ${limite} reposição(ões) por mês` : ''}. Ajuste as regras em Ajustes.
      </div>
      {lista.length === 0 ? (
        <div className="card">
          <Empty icon={RotateCcw} title={filtro === 'pendente' ? 'Nenhuma reposição para agendar' : 'Nada por aqui'}>
            {filtro === 'pendente' && 'Quando um aluno faltar, marque F na chamada que o crédito aparece aqui.'}
          </Empty>
        </div>
      ) : (
        <div className="card list">
          {lista.map(({ r, st }) => {
            const aluno = state.alunos.find((a) => a.id === r.alunoId)
            const orig = state.turmas.find((t) => t.id === r.faltaTurmaId)
            const dest = state.turmas.find((t) => t.id === r.reposTurmaId)
            const dias = diffDias(h, r.validade)
            return (
              <div key={r.id} className="list-item">
                <Avatar nome={aluno?.nome} tone="info" />
                <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => abrirSheet(() => <ReposicaoDetalhe id={r.id} />)}>
                  <div className="bold ellipsis">{aluno?.nome || 'Aluno removido'}</div>
                  <div className="small muted ellipsis">
                    {r.motivo === 'aula_cancelada' ? 'Aula cancelada' : 'Faltou'} {r.faltaData ? fmtDataCurta(r.faltaData) : ''}
                    {orig ? ` · ${orig.nome}` : ''}
                  </div>
                  {st === 'agendada' && dest && (
                    <div className="small tone-primary bold">
                      → {fmtDiaSemanaData(r.reposData)} {dest.hora} · {dest.nome}
                    </div>
                  )}
                  {st === 'pendente' && (
                    <div className={`small ${dias <= 7 ? 'tone-danger bold' : 'muted'}`}>
                      Válida até {fmtDataCurta(r.validade)} ({dias === 0 ? 'vence hoje' : `${dias} dia(s)`})
                    </div>
                  )}
                </button>
                {st === 'pendente' ? (
                  <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <AgendarReposicao id={r.id} />)}>
                    Agendar
                  </button>
                ) : (
                  <BadgeReposicao status={st} />
                )}
              </div>
            )
          })}
        </div>
      )}
      <button className="btn btn-secondary" onClick={() => abrirSheet(() => <ReposicaoForm aviso />)}>
        <Plus size={16} /> Aviso de falta / crédito manual
      </button>
    </div>
  )
}

function AbaExtras({ filtroInicial }) {
  const { state, idx } = useArena()
  const { abrirSheet } = useUi()
  const [filtro, setFiltro] = useState(filtroInicial || 'proximas')
  const [tipo, setTipo] = useState('todas')
  const h = hoje()
  const comp = competenciaAtual()

  const base = state.extras.filter((e) => tipo === 'todas' || e.tipo === tipo)
  const grupos = {
    proximas: base.filter((e) => e.status === 'agendada' && e.data >= h).sort((a, b) => a.data.localeCompare(b.data)),
    retorno: base.filter((e) => e.tipo === 'experimental' && e.status === 'compareceu' && !e.alunoId).sort((a, b) => b.data.localeCompare(a.data)),
    todas: [...base].sort((a, b) => b.data.localeCompare(a.data))
  }
  const lista = grupos[filtro] || grupos.todas

  // Funil das experimentais no mês
  const expMes = state.extras.filter((e) => e.tipo === 'experimental' && competenciaDe(e.data) === comp && e.status !== 'cancelada')
  const vieram = expMes.filter((e) => e.status === 'compareceu').length
  const viraram = expMes.filter((e) => e.alunoId).length

  return (
    <div className="stack">
      <div className="grid-3">
        <div className="card stat">
          <div className="stat-label">Experimentais no mês</div>
          <div className="stat-value">{expMes.length}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Compareceram</div>
          <div className="stat-value">{vieram}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Matricularam</div>
          <div className="stat-value tone-success">
            {viraram}
            {vieram > 0 && <span className="small muted"> · {Math.round((viraram / vieram) * 100)}%</span>}
          </div>
        </div>
      </div>

      <Chips
        scroll
        options={[
          { id: 'proximas', label: 'Próximas', count: grupos.proximas.length },
          { id: 'retorno', label: 'Dar retorno', count: grupos.retorno.length },
          { id: 'todas', label: 'Todas' }
        ]}
        value={filtro}
        onChange={setFiltro}
      />
      <Segmented
        options={[
          { id: 'todas', label: 'Todas' },
          { id: 'experimental', label: 'Experimentais' },
          { id: 'avulsa', label: 'Avulsas' }
        ]}
        value={tipo}
        onChange={setTipo}
      />

      {lista.length === 0 ? (
        <div className="card">
          <Empty icon={Sparkles} title="Nada por aqui">
            {filtro === 'retorno' ? 'Quem fizer aula experimental e ainda não matriculou aparece aqui.' : 'Agende aulas experimentais e avulsas pelo botão abaixo.'}
          </Empty>
        </div>
      ) : (
        <div className="card list">
          {lista.map((e) => {
            const t = state.turmas.find((x) => x.id === e.turmaId)
            const sit = situacaoPagamento(e.valor, idx.get(e.id) || 0)
            return (
              <button key={e.id} className="list-item" onClick={() => abrirSheet(() => <ExtraDetalhe id={e.id} />)}>
                <Avatar nome={e.nome} tone="accent" />
                <div className="grow">
                  <div className="bold ellipsis">{e.nome}</div>
                  <div className="small muted ellipsis">
                    {e.tipo === 'experimental' ? 'Experimental' : 'Avulsa'} · {fmtDiaSemanaData(e.data)} {t?.hora} · {t?.nome}
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 4 }}>
                    <BadgeExtra status={e.status} />
                    {Number(e.valor) > 0 && e.status !== 'cancelada' && <BadgePagamento status={sit.status} />}
                    {e.alunoId && <Badge tone="success">Matriculou</Badge>}
                  </div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )
          })}
        </div>
      )}
      <div className="grid-2">
        <button className="btn btn-primary" onClick={() => abrirSheet(() => <ExtraForm inicial={{ tipo: 'experimental' }} />)}>
          <Plus size={16} /> Experimental
        </button>
        <button className="btn btn-secondary" onClick={() => abrirSheet(() => <ExtraForm inicial={{ tipo: 'avulsa' }} />)}>
          <Plus size={16} /> Avulsa
        </button>
      </div>
    </div>
  )
}


function AbaProfessores() {
  const { state, salvarConfig } = useArena()
  const { abrirSheet } = useUi()
  // no começo do mês, o que se paga é o mês anterior
  const [comp, setComp] = useState(() => (Number(hoje().slice(8, 10)) <= 10 ? addMeses(competenciaAtual(), -1) : competenciaAtual()))
  const semCadastro = professoresSemCadastro(state)
  const linhas = state.professores.map((p) => ({ p, c: calculoProfessor(state, p, comp) }))
  const total = linhas.reduce((s, x) => s + (x.c.pagamento ? Number(x.c.pagamento.valor) : x.c.total), 0)
  const aPagar = linhas.filter((x) => !x.c.pagamento && x.c.total > 0)

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div>
          <div className="stat-label">Professores em {fmtCompetencia(comp).toLowerCase()}</div>
          <div className="stat-value sm">{fmtBRL(total)}</div>
          <div className="tiny muted">{aPagar.length ? `${aPagar.length} a pagar` : linhas.length ? 'Tudo pago' : ''}</div>
        </div>
        <MonthNav value={comp} onChange={setComp} />
      </div>
      <Segmented
        options={[
          { id: 'todas', label: 'Contar todas as aulas' },
          { id: 'com_chamada', label: 'Só com chamada' }
        ]}
        value={state.config.professores?.contar || 'todas'}
        onChange={(v) => salvarConfig({ professores: { ...state.config.professores, contar: v } })}
      />
      {semCadastro.map((nome) => (
        <button key={nome} className="opcao" onClick={() => abrirSheet(() => <ProfessorForm nomeInicial={nome} />)}>
          <span className="icon-tile" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
            <GraduationCap size={20} />
          </span>
          <span className="grow">
            <span className="opcao-titulo">{nome} dá aulas, mas não tem valor cadastrado</span>
            <span className="opcao-sub">Toque para dizer quanto recebe por aula</span>
          </span>
        </button>
      ))}
      {linhas.length === 0 && semCadastro.length === 0 && (
        <div className="card">
          <Empty icon={GraduationCap} title="Nenhum professor cadastrado">
            Cadastre quanto cada professor recebe por aula e o app calcula o pagamento do mês pelas aulas dadas.
          </Empty>
        </div>
      )}
      {linhas.map(({ p, c }) => (
        <div key={p.id} className="card card-pad stack-sm">
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: 'inherit' }} onClick={() => abrirSheet(() => <ProfessorForm professorId={p.id} />)}>
              <div className="bold">{p.nome}</div>
              <div className="small muted">
                {c.dadas} aula(s){p.modo === 'hora' ? ` · ${String(c.horas).replace('.', ',')}h` : ''} · {p.modo === 'hora' ? `${fmtBRL(p.valorHora)}/hora` : `${fmtBRL(p.valorAula)}/aula`}
                {c.fixo ? ` + ${fmtBRL(c.fixo)} fixo` : ''}
              </div>
              {(c.canceladas > 0 || c.semChamada > 0) && (
                <div className="tiny muted">
                  {c.canceladas > 0 ? `${c.canceladas} cancelada(s) não contam` : ''}
                  {c.canceladas > 0 && c.semChamada > 0 ? ' · ' : ''}
                  {c.semChamada > 0 ? `${c.semChamada} sem chamada feita` : ''}
                </div>
              )}
            </button>
            <div style={{ textAlign: 'right' }}>
              <div className="display" style={{ fontSize: 17, fontWeight: 500 }}>
                {fmtBRL(c.pagamento ? c.pagamento.valor : c.total)}
              </div>
              {c.pagamento ? <Badge tone="success">Pago {fmtDataCurta(c.pagamento.data)}</Badge> : c.total > 0 ? <Badge tone="warning">A pagar</Badge> : null}
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {!c.pagamento && c.total > 0 && (
              <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <PagarProfessor professorId={p.id} comp={comp} />)}>
                Pagar
              </button>
            )}
            {p.telefone && <WhatsAppButton telefone={p.telefone} texto={textoResumoProfessor(state.config, p, c, comp)} label="Mandar resumo" />}
          </div>
        </div>
      ))}
      <button className="btn btn-secondary" onClick={() => abrirSheet(() => <ProfessorForm />)}>
        <Plus size={16} /> Novo professor
      </button>
    </div>
  )
}
