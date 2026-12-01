import { useState } from 'react'
import { CalendarPlus, Pencil, RotateCcw, Trash2, UserCheck, UserX } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Avatar, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet, WhatsAppButton } from '../components/ui.jsx'
import { aulasPorSemana, descricaoMensalidade, ocupacaoSessao, situacaoMensalidade, statusReposicao } from '../lib/domain.js'
import { nivelLabel } from '../lib/constants.js'
import { addDias, competenciaAtual, DIAS_SEMANA, fmtBRL, fmtCompetencia, fmtCompetenciaCurta, fmtData, fmtDataCurta, fmtTelefone, hoje, primeiroNome } from '../lib/utils.js'
import { PagamentoSheet } from './Pagamento.jsx'
import { AgendarReposicao, BadgeReposicao, ReposicaoForm } from './Reposicao.jsx'

export function descricaoTurma(t) {
  if (!t) return 'Turma removida'
  return `${(t.dias || []).map((d) => DIAS_SEMANA[d]).join('/')} ${t.hora}`
}

export function AlunoForm({ alunoId, inicial = {}, onSalvo }) {
  const { state, salvarAluno } = useArena()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const existente = alunoId ? state.alunos.find((a) => a.id === alunoId) : null
  const [f, setF] = useState(() =>
    existente
      ? { ...existente }
      : {
          nome: inicial.nome || '',
          telefone: inicial.telefone || '',
          nascimento: '',
          planoId: config.planos[0]?.id || '',
          turmaIds: inicial.turmaId ? [inicial.turmaId] : [],
          valorMensalidade: config.planos[0]?.valor || 0,
          diaVencimento: config.diaVencimentoPadrao,
          dataInicio: hoje(),
          status: 'ativo',
          obs: ''
        }
  )
  const [gerar, setGerar] = useState(true)
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const comp = competenciaAtual()

  const turmasAtivas = state.turmas.filter((t) => t.ativa || f.turmaIds.includes(t.id))
  const plano = config.planos.find((p) => p.id === f.planoId)
  const aulasSem = aulasPorSemana(state, f.turmaIds)

  const escolherPlano = (id) => {
    const p = config.planos.find((x) => x.id === id)
    setF((prev) => ({ ...prev, planoId: id, valorMensalidade: p ? p.valor : prev.valorMensalidade }))
  }

  const salvar = () => {
    const e = {}
    if (!f.nome.trim()) e.nome = 'Informe o nome do aluno.'
    const dia = Number(f.diaVencimento)
    if (!(dia >= 1 && dia <= 31)) e.dia = 'Dia entre 1 e 31.'
    setErros(e)
    if (Object.keys(e).length) return
    const id = salvarAluno({ ...f, nome: f.nome.trim(), diaVencimento: dia }, { gerarMensalidadeComp: !existente && gerar ? comp : null })
    avisar(existente ? 'Aluno atualizado' : 'Aluno cadastrado')
    onSalvo?.(id)
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar aluno' : 'Novo aluno mensalista'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={salvar}>
            Salvar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Nome *" error={erros.nome}>
          <input className={`input ${erros.nome ? 'invalid' : ''}`} value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Nome completo" />
        </Field>
        <div className="grid-2">
          <Field label="Telefone / WhatsApp">
            <input className="input" inputMode="tel" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(11) 99999-9999" />
          </Field>
          <Field label="Nascimento">
            <input type="date" className="input" value={f.nascimento || ''} onChange={(e) => set('nascimento', e.target.value)} />
          </Field>
        </div>
        <Field label="Turmas" hint={state.turmas.length ? `${aulasSem} aula(s) por semana${plano ? ` · plano ${plano.nome}` : ''}` : 'Cadastre as turmas em Aulas → Turmas.'}>
          {turmasAtivas.length ? (
            <div className="stack-sm">
              {turmasAtivas.map((t) => {
                const on = f.turmaIds.includes(t.id)
                const oc = ocupacaoSessao(state, t, hoje())
                const lotada = !on && oc.capacidade && oc.matriculados >= oc.capacidade
                return (
                  <label key={t.id} className="check card" style={{ padding: '10px 12px', alignItems: 'center' }}>
                    <input type="checkbox" checked={on} onChange={() => set('turmaIds', on ? f.turmaIds.filter((x) => x !== t.id) : [...f.turmaIds, t.id])} />
                    <span className="grow">
                      <b>{t.nome}</b>
                      <div className="small muted">
                        {descricaoTurma(t)} · {nivelLabel(t.nivel)} · {oc.matriculados}/{t.capacidade || '∞'} alunos
                      </div>
                    </span>
                    {lotada && <Badge tone="warning">Lotada</Badge>}
                  </label>
                )
              })}
            </div>
          ) : (
            <div className="small muted">Nenhuma turma cadastrada ainda.</div>
          )}
        </Field>
        {plano && aulasSem > 0 && aulasSem !== Number(plano.aulasSemana) && (
          <Alert tone="info">
            As turmas marcadas somam {aulasSem} aula(s) por semana, mas o plano é de {plano.aulasSemana}.
          </Alert>
        )}
        <Field label="Plano">
          <Chips options={[...config.planos.map((p) => ({ id: p.id, label: `${p.nome} · ${fmtBRL(p.valor)}` })), { id: '', label: 'Personalizado' }]} value={f.planoId || ''} onChange={escolherPlano} />
        </Field>
        <div className="grid-2">
          <Field label="Mensalidade" hint="Altere para dar desconto">
            <MoneyInput value={f.valorMensalidade} onChange={(v) => set('valorMensalidade', v)} />
          </Field>
          <Field label="Dia do vencimento" error={erros.dia}>
            <input className="input num" type="number" min={1} max={31} inputMode="numeric" value={f.diaVencimento} onChange={(e) => set('diaVencimento', e.target.value)} />
          </Field>
        </div>
        <Field label="Começou em">
          <input type="date" className="input" value={f.dataInicio || ''} onChange={(e) => set('dataInicio', e.target.value)} />
        </Field>
        {!existente && (
          <label className="check">
            <input type="checkbox" checked={gerar} onChange={(e) => setGerar(e.target.checked)} />
            <span>Gerar a mensalidade de {fmtCompetencia(comp)}</span>
          </label>
        )}
        <Field label="Observações">
          <textarea className="input" rows={2} value={f.obs} onChange={(e) => set('obs', e.target.value)} placeholder="Ex.: desconto de irmão, restrição médica..." />
        </Field>
      </div>
    </Sheet>
  )
}

export function MensalidadeForm({ id }) {
  const { state, salvarMensalidade, excluirMensalidade } = useArena()
  const { fecharSheet, abrirSheet, avisar } = useUi()
  const m = state.mensalidades.find((x) => x.id === id)
  const [f, setF] = useState(() => ({ ...m }))
  if (!m) return null
  const aluno = state.alunos.find((a) => a.id === m.alunoId)
  return (
    <Sheet
      title="Editar mensalidade"
      subtitle={`${aluno?.nome || 'Aluno'} · ${fmtCompetencia(m.competencia)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button
            className="btn btn-danger-ghost"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir mensalidade?"
                  message="Os pagamentos registrados nela também serão apagados do financeiro."
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirMensalidade(m.id)
                    avisar('Mensalidade excluída')
                  }}
                />
              ))
            }
          >
            <Trash2 size={16} /> Excluir
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              salvarMensalidade(f)
              avisar('Mensalidade atualizada')
              fecharSheet()
            }}
          >
            Salvar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Valor">
          <MoneyInput value={f.valor} onChange={(v) => setF((p) => ({ ...p, valor: v }))} />
        </Field>
        <Field label="Vencimento">
          <input type="date" className="input" value={f.vencimento} onChange={(e) => setF((p) => ({ ...p, vencimento: e.target.value }))} />
        </Field>
        <Field label="Observações">
          <input className="input" value={f.obs || ''} onChange={(e) => setF((p) => ({ ...p, obs: e.target.value }))} placeholder="Ex.: desconto por férias" />
        </Field>
      </div>
    </Sheet>
  )
}

export function BadgeMensalidade({ status }) {
  if (status === 'paga') return <Badge tone="success">Paga</Badge>
  if (status === 'parcial') return <Badge tone="warning">Parcial</Badge>
  if (status === 'atrasada') return <Badge tone="danger">Atrasada</Badge>
  return <Badge tone="neutral">Em aberto</Badge>
}

export function abrirReceberMensalidade(abrirSheet, m, aluno, s) {
  abrirSheet(() => (
    <PagamentoSheet
      titulo="Receber mensalidade"
      subtitulo={`${aluno?.nome || 'Aluno'} · ${fmtCompetencia(m.competencia)}`}
      valorSugerido={s.restante}
      restante={s.restante}
      refItem={{ tipo: 'mensalidade', id: m.id }}
      categoria="mensalidade"
      descricao={descricaoMensalidade(m, aluno)}
    />
  ))
}

export function textoCobranca(config, aluno, m, s) {
  return (
    `Olá ${primeiroNome(aluno.nome)}! Tudo bem? Passando para lembrar da mensalidade de ${fmtCompetencia(m.competencia)} ` +
    `na ${config.nomeArena}, no valor de ${fmtBRL(s.restante)}, com vencimento em ${fmtData(m.vencimento)}. ` +
    `Se já pagou, desconsidere. Obrigado! 🏐`
  )
}

export function AlunoDetalhe({ id }) {
  const { state, idx, salvarAluno, excluirAluno } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const a = state.alunos.find((x) => x.id === id)
  if (!a) return <Sheet title="Aluno" onClose={() => fecharSheet()}><p className="muted">Aluno não encontrado.</p></Sheet>

  const h = hoje()
  const plano = state.config.planos.find((p) => p.id === a.planoId)
  const turmas = (a.turmaIds || []).map((tid) => state.turmas.find((t) => t.id === tid)).filter(Boolean)
  const mensalidades = state.mensalidades
    .filter((m) => m.alunoId === a.id)
    .sort((x, y) => y.competencia.localeCompare(x.competencia))
    .map((m) => ({ m, s: situacaoMensalidade(m, idx, h) }))
  const emAberto = mensalidades.filter((x) => x.s.restante > 0)
  const reposicoes = state.reposicoes.filter((r) => r.alunoId === a.id).sort((x, y) => (y.faltaData || '').localeCompare(x.faltaData || ''))
  const ativas = reposicoes.filter((r) => ['pendente', 'agendada'].includes(statusReposicao(r, h)))

  // Frequência nos últimos 30 dias
  const desde = addDias(h, -30)
  let presentes = 0
  let faltas = 0
  for (const [chave, marc] of Object.entries(state.presencas)) {
    const data = chave.split('|')[1]
    if (data < desde || data > h || !marc[a.id]) continue
    if (marc[a.id] === 'P') presentes++
    else if (marc[a.id] === 'F') faltas++
  }

  return (
    <Sheet title={a.nome} subtitle={plano ? `${plano.nome} · ${fmtBRL(a.valorMensalidade)}/mês` : `${fmtBRL(a.valorMensalidade)}/mês`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="row wrap">
          {a.status === 'ativo' ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Inativo</Badge>}
          {emAberto.some((x) => x.s.status === 'atrasada') && <Badge tone="danger">Mensalidade atrasada</Badge>}
          {ativas.length > 0 && <Badge tone="info">{ativas.length} reposição(ões)</Badge>}
        </div>

        <div className="card card-pad">
          {a.telefone && <KV k="Telefone" v={fmtTelefone(a.telefone)} />}
          <KV k="Vencimento" v={`Todo dia ${a.diaVencimento}`} />
          {a.dataInicio && <KV k="Aluno desde" v={fmtData(a.dataInicio)} />}
          {a.nascimento && <KV k="Nascimento" v={fmtData(a.nascimento)} />}
          <KV k="Frequência (30 dias)" v={`${presentes} presença(s) · ${faltas} falta(s)`} />
          {a.obs && <KV k="Obs." v={a.obs} />}
        </div>

        <div>
          <div className="section-title">Turmas</div>
          <div className="card list">
            {turmas.length === 0 && <div className="list-item small muted">Sem turma</div>}
            {turmas.map((t) => (
              <div key={t.id} className="list-item">
                <div className="grow">
                  <div className="bold">{t.nome}</div>
                  <div className="small muted">
                    {[descricaoTurma(t), state.config.quadras.find((q) => q.id === t.quadraId)?.nome, t.professor].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="row-between">
            <div className="section-title">Reposições</div>
            <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <ReposicaoForm alunoId={a.id} />)}>
              + Crédito
            </button>
          </div>
          <div className="card list">
            {reposicoes.length === 0 && <div className="list-item small muted">Nenhuma reposição</div>}
            {reposicoes.slice(0, 6).map((r) => {
              const st = statusReposicao(r, h)
              const turmaDest = state.turmas.find((t) => t.id === r.reposTurmaId)
              return (
                <div key={r.id} className="list-item">
                  <div className="grow small">
                    <div>
                      Falta {r.faltaData ? fmtDataCurta(r.faltaData) : '—'} · válida até {fmtDataCurta(r.validade)}
                    </div>
                    {r.reposData && (
                      <div className="muted">
                        Repõe em {fmtDataCurta(r.reposData)} · {turmaDest?.nome || 'turma'} {turmaDest?.hora}
                      </div>
                    )}
                  </div>
                  <BadgeReposicao status={st} />
                  {st === 'pendente' && (
                    <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <AgendarReposicao id={r.id} />)}>
                      Agendar
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div>
          <div className="section-title">Mensalidades</div>
          <div className="card list">
            {mensalidades.length === 0 && <div className="list-item small muted">Nenhuma mensalidade gerada</div>}
            {mensalidades.slice(0, 8).map(({ m, s }) => (
              <div key={m.id} className="list-item">
                <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => abrirSheet(() => <MensalidadeForm id={m.id} />)}>
                  <div className="bold">{fmtCompetenciaCurta(m.competencia)}</div>
                  <div className="small muted num">
                    {fmtBRL(m.valor)} · vence {fmtDataCurta(m.vencimento)}
                  </div>
                </button>
                <BadgeMensalidade status={s.status} />
                {s.restante > 0 && (
                  <button className="btn btn-success btn-sm" onClick={() => abrirReceberMensalidade(abrirSheet, m, a, s)}>
                    Receber
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="row wrap">
          {a.telefone && (
            <WhatsAppButton
              telefone={a.telefone}
              texto={emAberto[0] ? textoCobranca(state.config, a, emAberto[0].m, emAberto[0].s) : `Olá ${primeiroNome(a.nome)}!`}
              label={emAberto[0] ? 'Cobrar no WhatsApp' : 'WhatsApp'}
            />
          )}
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <AlunoForm alunoId={a.id} />)}>
            <Pencil size={15} /> Editar
          </button>
          {ativas.length === 0 && a.status === 'ativo' && (
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <ReposicaoForm alunoId={a.id} />)}>
              <RotateCcw size={15} /> Reposição
            </button>
          )}
          {a.status === 'ativo' ? (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Inativar aluno?"
                    message="O aluno sai das chamadas e não recebe novas mensalidades. O histórico é mantido e você pode reativar depois."
                    confirmLabel="Inativar"
                    onConfirm={() => {
                      salvarAluno({ ...a, status: 'inativo' })
                      avisar('Aluno inativado')
                    }}
                  />
                ))
              }
            >
              <UserX size={15} /> Inativar
            </button>
          ) : (
            <button className="btn btn-secondary btn-sm" onClick={() => { salvarAluno({ ...a, status: 'ativo' }); avisar('Aluno reativado') }}>
              <UserCheck size={15} /> Reativar
            </button>
          )}
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir aluno?"
                  message="Apaga o cadastro, as mensalidades e as reposições. Pagamentos já recebidos continuam no financeiro. Se ele apenas parou, prefira inativar."
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirAluno(a.id)
                    avisar('Aluno excluído')
                  }}
                />
              ))
            }
          >
            <Trash2 size={15} /> Excluir
          </button>
        </div>
        {a.status === 'ativo' && turmas.length > 0 && (
          <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => abrirSheet(() => <ReposicaoForm alunoId={a.id} aviso />)}>
            <CalendarPlus size={15} /> Aluno avisou que vai faltar
          </button>
        )}
      </div>
    </Sheet>
  )
}

