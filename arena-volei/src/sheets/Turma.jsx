import { useState } from 'react'
import { CloudRain, Pencil, Plus, Trash2, Undo2, UserPlus } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Avatar, Badge, Chips, ConfirmSheet, Field, KV, Sheet } from '../components/ui.jsx'
import { NIVEIS, nivelLabel } from '../lib/constants.js'
import {
  alunosDaTurma,
  cancelamentoDa,
  conflitosTurma,
  convidadosDaSessao,
  ocupacaoSessao,
  presencaDe,
  proximasDatasDaTurma,
  reposicoesUsadasNoMes,
  statusReposicao
} from '../lib/domain.js'
import { addDias, competenciaDe, DIAS_SEMANA, diaDaSemana, fmtData, fmtDiaSemanaData, hoje, horaParaMin, minParaHora } from '../lib/utils.js'
import { horariosDoDia, tipoQuadraLabel } from './Aluguel.jsx'
import { AlunoDetalhe, descricaoTurma } from './Aluno.jsx'
import { ExtraDetalhe, ExtraForm } from './Extra.jsx'
import { BadgeReposicao, ReposicaoDetalhe } from './Reposicao.jsx'

export function TurmaForm({ turmaId }) {
  const { state, salvarTurma } = useArena()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const existente = turmaId ? state.turmas.find((t) => t.id === turmaId) : null
  const [f, setF] = useState(() =>
    existente
      ? { ...existente }
      : { nome: '', nivel: 'iniciante', professor: '', quadraId: config.quadras[0].id, dias: [], hora: '19:00', duracao: 60, capacidade: 12, ativa: true }
  )
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const conflitos = conflitosTurma(state, f)

  // aluguéis futuros (60 dias) que batem com o novo horário
  const alugueisAfetados = (() => {
    if (!f.dias.length) return 0
    const ini = horaParaMin(f.hora)
    const fim = ini + Number(f.duracao)
    const h = hoje()
    const ate = addDias(h, 60)
    return state.alugueis.filter((a) => {
      if (a.status === 'cancelado' || a.quadraId !== f.quadraId || a.data < h || a.data > ate) return false
      if (!f.dias.includes(diaDaSemana(a.data))) return false
      const ai = horaParaMin(a.hora)
      return ai < fim && ini < ai + Number(a.duracao)
    }).length
  })()

  const salvar = () => {
    const e = {}
    if (!f.nome.trim()) e.nome = 'Dê um nome para a turma.'
    if (!f.dias.length) e.dias = 'Escolha pelo menos um dia.'
    setErros(e)
    if (Object.keys(e).length || conflitos.length) return
    salvarTurma({ ...f, nome: f.nome.trim(), capacidade: Number(f.capacidade) || 0, duracao: Number(f.duracao) })
    avisar(existente ? 'Turma atualizada' : 'Turma criada')
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar turma' : 'Nova turma'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={salvar} disabled={conflitos.length > 0}>
            Salvar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Nome da turma *" error={erros.nome}>
          <input className={`input ${erros.nome ? 'invalid' : ''}`} value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Iniciante noite" />
        </Field>
        <Field label="Nível">
          <Chips options={NIVEIS} value={f.nivel} onChange={(v) => set('nivel', v)} />
        </Field>
        <Field label="Professor(a)">
          <input className="input" value={f.professor} onChange={(e) => set('professor', e.target.value)} placeholder="Nome do professor" />
        </Field>
        <Field label="Dias da semana *" error={erros.dias}>
          <Chips multiple options={DIAS_SEMANA.map((d, i) => ({ id: i, label: d }))} value={f.dias} onChange={(v) => set('dias', [...v].sort())} />
        </Field>
        <div className="grid-2">
          <Field label="Horário">
            <select className="input" value={f.hora} onChange={(e) => set('hora', e.target.value)}>
              {horariosDoDia(config).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
          <Field label="Vagas">
            <input className="input num" type="number" min={1} inputMode="numeric" value={f.capacidade} onChange={(e) => set('capacidade', e.target.value)} />
          </Field>
        </div>
        <Field label="Duração">
          <Chips options={[{ id: 60, label: '1h' }, { id: 90, label: '1h30' }, { id: 120, label: '2h' }]} value={Number(f.duracao)} onChange={(v) => set('duracao', v)} />
        </Field>
        <Field label="Quadra">
          <Chips options={config.quadras.map((q) => ({ id: q.id, label: `${q.nome} · ${tipoQuadraLabel(q.tipo)}` }))} value={f.quadraId} onChange={(v) => set('quadraId', v)} />
        </Field>
        {conflitos.length > 0 && <Alert tone="danger">Choque de horário nesta quadra com: {conflitos.map((t) => `${t.nome} (${descricaoTurma(t)})`).join(', ')}.</Alert>}
        {alugueisAfetados > 0 && <Alert>Há {alugueisAfetados} aluguel(éis) nos próximos 60 dias nesse horário e quadra. Confira a agenda.</Alert>}
        {existente && (
          <label className="check">
            <input type="checkbox" checked={f.ativa} onChange={(e) => set('ativa', e.target.checked)} />
            <span>Turma ativa (aparece na agenda e nas chamadas)</span>
          </label>
        )}
      </div>
    </Sheet>
  )
}

export function TurmaDetalhe({ id }) {
  const { state, excluirTurma } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const t = state.turmas.find((x) => x.id === id)
  if (!t) return <Sheet title="Turma" onClose={() => fecharSheet()}><p className="muted">Turma não encontrada.</p></Sheet>
  const h = hoje()
  const alunos = alunosDaTurma(state, t.id)
  const quadra = state.config.quadras.find((q) => q.id === t.quadraId)
  const proximas = proximasDatasDaTurma(t, h, 6)

  return (
    <Sheet title={t.nome} subtitle={`${descricaoTurma(t)} · ${quadra?.nome || ''}`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="row wrap">
          <Badge tone="primary">{nivelLabel(t.nivel)}</Badge>
          {!t.ativa && <Badge>Inativa</Badge>}
          <Badge tone={t.capacidade && alunos.length >= t.capacidade ? 'warning' : 'success'}>
            {alunos.length}/{t.capacidade || '∞'} alunos
          </Badge>
        </div>
        <div className="card card-pad">
          <KV k="Professor(a)" v={t.professor || '—'} />
          <KV k="Horário" v={`${t.hora} às ${minParaHora(horaParaMin(t.hora) + Number(t.duracao))}`} />
          <KV k="Quadra" v={`${quadra?.nome} (${tipoQuadraLabel(quadra?.tipo)})`} />
        </div>
        {t.ativa && (
          <div>
            <div className="section-title">Próximas aulas</div>
            <div className="chips scroll">
              {proximas.map((d) => {
                const canc = cancelamentoDa(state, t.id, d)
                return (
                  <button key={d} className="chip" onClick={() => abrirSheet(() => <ChamadaSheet turmaId={t.id} data={d} />)} style={canc ? { textDecoration: 'line-through' } : undefined}>
                    {fmtDiaSemanaData(d)}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <div>
          <div className="section-title">Alunos matriculados</div>
          <div className="card list">
            {alunos.length === 0 && <div className="list-item small muted">Nenhum aluno nesta turma</div>}
            {alunos.map((a) => (
              <button key={a.id} className="list-item" onClick={() => abrirSheet(() => <AlunoDetalhe id={a.id} />)}>
                <Avatar nome={a.nome} />
                <div className="grow bold">{a.nome}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="row wrap">
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <TurmaForm turmaId={t.id} />)}>
            <Pencil size={15} /> Editar
          </button>
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir turma?"
                  message={`Os ${alunos.length} aluno(s) serão desvinculados desta turma. Para só pausar, edite e desmarque "Turma ativa".`}
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirTurma(t.id)
                    avisar('Turma excluída')
                  }}
                />
              ))
            }
          >
            <Trash2 size={15} /> Excluir
          </button>
        </div>
      </div>
    </Sheet>
  )
}

function BotoesPF({ valor, onChange }) {
  return (
    <div className="pf">
      <button className={`p ${valor === 'P' ? 'on' : ''}`} onClick={() => onChange(valor === 'P' ? null : 'P')} aria-pressed={valor === 'P'} aria-label="Presente">
        P
      </button>
      <button className={`f ${valor === 'F' ? 'on' : ''}`} onClick={() => onChange(valor === 'F' ? null : 'F')} aria-pressed={valor === 'F'} aria-label="Falta">
        F
      </button>
    </div>
  )
}

/** Chamada de uma aula (turma + data), com reposições e convidados. */
export function ChamadaSheet({ turmaId, data }) {
  const { state, marcarPresenca, statusReposicao: setStatusRepo, salvarExtra, cancelarAula, reativarAula, agendarReposicao } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('Chuva')
  const [gerar, setGerar] = useState(true)
  const t = state.turmas.find((x) => x.id === turmaId)
  if (!t) return <Sheet title="Aula" onClose={() => fecharSheet()}><p className="muted">Turma não encontrada.</p></Sheet>

  const h = hoje()
  const canc = cancelamentoDa(state, t.id, data)
  const alunos = alunosDaTurma(state, t.id, data)
  const { reposicoes, extras } = convidadosDaSessao(state, t.id, data)
  const oc = ocupacaoSessao(state, t, data)
  const quadra = state.config.quadras.find((q) => q.id === t.quadraId)
  const marcados = alunos.map((a) => presencaDe(state, t.id, data, a.id))
  const presentes =
    marcados.filter((m) => m === 'P').length + reposicoes.filter((r) => r.status === 'realizada').length + extras.filter((e) => e.status === 'compareceu').length
  const limite = Number(state.config.reposicao.limitePorMes) || 0

  // alunos de outras turmas com crédito disponível que caberia nesta aula
  const comCredito = state.reposicoes
    .filter((r) => statusReposicao(r, h) === 'pendente' && r.validade >= data && !(r.faltaTurmaId === t.id && r.faltaData === data))
    .filter((r) => !alunos.some((a) => a.id === r.alunoId))
    .filter((r, i, arr) => arr.findIndex((x) => x.alunoId === r.alunoId) === i)

  const marcar = (alunoId, status) => {
    marcarPresenca(t.id, data, alunoId, status)
    if (status === 'F' && state.config.reposicao.gerarAoMarcarFalta && !canc) avisar('Falta registrada · crédito de reposição gerado')
  }

  const marcarTodosPresentes = () => {
    alunos.forEach((a) => {
      if (!presencaDe(state, t.id, data, a.id)) marcarPresenca(t.id, data, a.id, 'P')
    })
    avisar('Presença marcada para todos')
  }

  return (
    <Sheet title={t.nome} subtitle={`${fmtDiaSemanaData(data)} · ${t.hora}–${minParaHora(horaParaMin(t.hora) + Number(t.duracao))} · ${quadra?.nome || ''}`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="row wrap">
          {canc ? <Badge tone="danger" icon={CloudRain}>Aula cancelada{canc.motivo ? ` · ${canc.motivo}` : ''}</Badge> : <Badge tone="primary">{t.professor || 'Sem professor'}</Badge>}
          <Badge tone={oc.capacidade && oc.total > oc.capacidade ? 'warning' : 'neutral'}>
            {oc.total}/{oc.capacidade || '∞'} na aula
          </Badge>
          {!canc && <Badge tone="success">{presentes} presente(s)</Badge>}
        </div>

        {canc ? (
          <Alert tone="info">
            Aula cancelada. {state.reposicoes.some((r) => r.cancelamentoId === canc.id) ? 'Os alunos receberam crédito de reposição.' : ''}
            <div style={{ marginTop: 8 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => { reativarAula(canc.id); avisar('Aula reativada') }}>
                <Undo2 size={15} /> Desfazer cancelamento
              </button>
            </div>
          </Alert>
        ) : (
          <>
            <div>
              <div className="row-between">
                <div className="section-title">Alunos da turma ({alunos.length})</div>
                {alunos.length > 0 && marcados.some((m) => !m) && (
                  <button className="btn btn-ghost btn-sm" onClick={marcarTodosPresentes}>
                    Todos presentes
                  </button>
                )}
              </div>
              <div className="card list">
                {alunos.length === 0 && <div className="list-item small muted">Nenhum aluno matriculado</div>}
                {alunos.map((a, i) => {
                  const credito = state.reposicoes.find((r) => r.alunoId === a.id && r.faltaTurmaId === t.id && r.faltaData === data && r.motivo === 'falta')
                  return (
                    <div key={a.id} className="list-item">
                      <Avatar nome={a.nome} />
                      <div className="grow">
                        <div className="bold ellipsis">{a.nome}</div>
                        {credito && <div className="tiny muted">Crédito de reposição: {statusReposicao(credito, h) === 'agendada' ? 'agendada' : 'gerado'}</div>}
                      </div>
                      <BotoesPF valor={marcados[i]} onChange={(v) => marcar(a.id, v)} />
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="section-title">Reposições nesta aula ({reposicoes.length})</div>
              <div className="card list">
                {reposicoes.length === 0 && <div className="list-item small muted">Ninguém repondo nesta aula</div>}
                {reposicoes.map((r) => {
                  const aluno = state.alunos.find((a) => a.id === r.alunoId)
                  const v = r.status === 'realizada' ? 'P' : r.status === 'perdida' ? 'F' : null
                  return (
                    <div key={r.id} className="list-item">
                      <Avatar nome={aluno?.nome} tone="info" />
                      <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => abrirSheet(() => <ReposicaoDetalhe id={r.id} />)}>
                        <div className="bold ellipsis">{aluno?.nome || 'Aluno'}</div>
                        <div className="tiny muted">Reposição</div>
                      </button>
                      <BotoesPF valor={v} onChange={(nv) => setStatusRepo(r.id, nv === 'P' ? 'realizada' : nv === 'F' ? 'perdida' : 'agendada')} />
                    </div>
                  )
                })}
              </div>
              {comCredito.length > 0 && (
                <details style={{ marginTop: 8 }}>
                  <summary className="small bold tone-primary" style={{ cursor: 'pointer', padding: '6px 2px' }}>
                    + Encaixar aluno com reposição pendente ({comCredito.length})
                  </summary>
                  <div className="card list" style={{ marginTop: 6 }}>
                    {comCredito.map((r) => {
                      const aluno = state.alunos.find((a) => a.id === r.alunoId)
                      const usadas = limite ? reposicoesUsadasNoMes(state, r.alunoId, competenciaDe(data), r.id) : 0
                      return (
                        <button
                          key={r.id}
                          className="list-item"
                          onClick={() => {
                            agendarReposicao(r.id, t.id, data)
                            avisar(`${aluno?.nome} agendado(a) nesta aula`)
                          }}
                        >
                          <div className="grow">
                            <div className="bold">{aluno?.nome}</div>
                            <div className="tiny muted">
                              Crédito até {fmtData(r.validade)}
                              {limite > 0 && usadas >= limite ? ` · já usou ${usadas}/${limite} no mês` : ''}
                            </div>
                          </div>
                          <BadgeReposicao status="pendente" />
                        </button>
                      )
                    })}
                  </div>
                </details>
              )}
            </div>

            <div>
              <div className="section-title">Experimentais e avulsas ({extras.length})</div>
              <div className="card list">
                {extras.length === 0 && <div className="list-item small muted">Nenhuma</div>}
                {extras.map((e) => {
                  const v = e.status === 'compareceu' ? 'P' : e.status === 'faltou' ? 'F' : null
                  return (
                    <div key={e.id} className="list-item">
                      <Avatar nome={e.nome} tone="accent" />
                      <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => abrirSheet(() => <ExtraDetalhe id={e.id} />)}>
                        <div className="bold ellipsis">{e.nome}</div>
                        <div className="tiny muted">{e.tipo === 'experimental' ? 'Aula experimental' : 'Aula avulsa'}</div>
                      </button>
                      <BotoesPF valor={v} onChange={(nv) => salvarExtra({ ...e, status: nv === 'P' ? 'compareceu' : nv === 'F' ? 'faltou' : 'agendada' })} />
                    </div>
                  )
                })}
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <ExtraForm inicial={{ tipo: 'experimental', turmaId: t.id, data }} />)}>
                  <UserPlus size={15} /> Experimental
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <ExtraForm inicial={{ tipo: 'avulsa', turmaId: t.id, data }} />)}>
                  <Plus size={15} /> Avulsa
                </button>
              </div>
            </div>

            {!cancelando ? (
              <button className="btn btn-danger-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setCancelando(true)}>
                <CloudRain size={15} /> Cancelar esta aula (chuva, feriado...)
              </button>
            ) : (
              <div className="card card-pad stack-sm">
                <div className="bold">Cancelar a aula de {fmtDiaSemanaData(data)}</div>
                <Chips options={['Chuva', 'Feriado', 'Professor ausente', 'Evento na arena'].map((m) => ({ id: m, label: m }))} value={motivo} onChange={setMotivo} />
                <input className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo" />
                <label className="check">
                  <input type="checkbox" checked={gerar} onChange={(e) => setGerar(e.target.checked)} />
                  <span>Dar crédito de reposição para os {alunos.length} aluno(s) da turma</span>
                </label>
                {(reposicoes.length > 0 || extras.length > 0) && (
                  <div className="small muted">
                    {reposicoes.length > 0 && `${reposicoes.length} reposição(ões) marcada(s) aqui voltam a ficar pendentes. `}
                    {extras.length > 0 && `Avise os ${extras.length} convidado(s) (experimental/avulsa).`}
                  </div>
                )}
                <div className="row">
                  <button className="btn btn-secondary btn-sm" onClick={() => setCancelando(false)}>
                    Voltar
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      cancelarAula(t.id, data, motivo, gerar)
                      setCancelando(false)
                      avisar('Aula cancelada')
                    }}
                  >
                    Confirmar cancelamento
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {data >= h && !canc && <div className="tiny muted">Dica: marque F antes da aula quando o aluno avisar que vai faltar — o crédito de reposição já fica disponível.</div>}
      </div>
    </Sheet>
  )
}

