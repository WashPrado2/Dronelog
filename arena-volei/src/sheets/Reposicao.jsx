import { useMemo, useState } from 'react'
import { Ban, CalendarX, CheckCircle2, Trash2 } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, Segmented, Sheet, WhatsAppButton } from '../components/ui.jsx'
import { MOTIVOS_REPOSICAO, motivoReposicaoLabel, nivelLabel } from '../lib/constants.js'
import { proximasDatasDaTurma, reposicoesUsadasNoMes, sessoesDisponiveis, statusReposicao } from '../lib/domain.js'
import { addDias, competenciaDe, diffDias, fmtData, fmtDiaSemanaData, hoje, minParaHora, normalizar, primeiroNome } from '../lib/utils.js'

export function BadgeReposicao({ status }) {
  const map = {
    pendente: ['warning', 'A agendar'],
    agendada: ['info', 'Agendada'],
    realizada: ['success', 'Reposta'],
    expirada: ['neutral', 'Expirada'],
    perdida: ['neutral', 'Não compareceu'],
    cancelada: ['neutral', 'Cancelada']
  }
  const [tone, label] = map[status] || ['neutral', status]
  return <Badge tone={tone}>{label}</Badge>
}

function SeletorAluno({ value, onChange }) {
  const { state } = useArena()
  const [busca, setBusca] = useState('')
  const ativos = state.alunos.filter((a) => a.status === 'ativo')
  const lista = ativos.filter((a) => normalizar(a.nome).includes(normalizar(busca))).slice(0, 8)
  const sel = state.alunos.find((a) => a.id === value)
  if (sel)
    return (
      <div className="card card-pad row-between">
        <b>{sel.nome}</b>
        <button className="btn btn-ghost btn-sm" onClick={() => onChange('')}>
          Trocar
        </button>
      </div>
    )
  return (
    <div className="stack-sm">
      <input className="input" placeholder="Buscar aluno..." value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
      <div className="card list">
        {lista.length === 0 && <div className="list-item small muted">Nenhum aluno encontrado</div>}
        {lista.map((a) => (
          <button key={a.id} className="list-item" onClick={() => onChange(a.id)}>
            {a.nome}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Cria um crédito de reposição manualmente, ou registra que o aluno avisou que
 * vai faltar numa aula futura (marca a falta e gera o crédito).
 */
export function ReposicaoForm({ alunoId: alunoInicial, aviso: avisoInicial = false }) {
  const { state, criarReposicao, marcarPresenca } = useArena()
  const { fecharSheet, avisar } = useUi()
  const [modo, setModo] = useState(avisoInicial ? 'aviso' : 'credito')
  const [alunoId, setAlunoId] = useState(alunoInicial || '')
  const [motivo, setMotivo] = useState('falta')
  const [faltaData, setFaltaData] = useState(hoje())
  const [faltaTurmaId, setFaltaTurmaId] = useState('')
  const [sessao, setSessao] = useState(null)
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')
  const aluno = state.alunos.find((a) => a.id === alunoId)
  const validadeDias = Number(state.config.reposicao.validadeDias) || 30

  // próximas aulas das turmas do aluno (para o aviso de falta)
  const proximas = useMemo(() => {
    if (!aluno) return []
    const out = []
    for (const tid of aluno.turmaIds || []) {
      const t = state.turmas.find((x) => x.id === tid)
      if (!t) continue
      for (const d of proximasDatasDaTurma(t, hoje(), 4)) out.push({ turma: t, data: d })
    }
    return out.sort((x, y) => (x.data + x.turma.hora).localeCompare(y.data + y.turma.hora)).slice(0, 8)
  }, [aluno, state.turmas])

  const salvar = () => {
    if (!alunoId) return setErro('Escolha o aluno.')
    if (modo === 'aviso') {
      if (!sessao) return setErro('Escolha a aula em que o aluno vai faltar.')
      marcarPresenca(sessao.turma.id, sessao.data, alunoId, 'F')
      if (!state.config.reposicao.gerarAoMarcarFalta) {
        criarReposicao({ alunoId, motivo: 'falta', faltaData: sessao.data, faltaTurmaId: sessao.turma.id, auto: true })
      }
      avisar('Falta registrada · crédito de reposição gerado')
      return fecharSheet()
    }
    criarReposicao({ alunoId, motivo, faltaData: faltaData || null, faltaTurmaId: faltaTurmaId || null, obs })
    avisar('Crédito de reposição criado')
    fecharSheet()
  }

  return (
    <Sheet
      title={modo === 'aviso' ? 'Aviso de falta' : 'Crédito de reposição'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={salvar}>
            {modo === 'aviso' ? 'Registrar falta' : 'Criar crédito'}
          </button>
        </>
      }
    >
      <div className="stack">
        <Segmented
          options={[
            { id: 'aviso', label: 'Vai faltar (aviso)' },
            { id: 'credito', label: 'Crédito manual' }
          ]}
          value={modo}
          onChange={(m) => { setModo(m); setErro('') }}
        />
        <Field label="Aluno">
          <SeletorAluno value={alunoId} onChange={(id) => { setAlunoId(id); setSessao(null); setErro('') }} />
        </Field>

        {modo === 'aviso' && aluno && (
          <Field label="Em qual aula ele vai faltar?" hint={`O crédito vale por ${validadeDias} dias a partir da aula.`}>
            {proximas.length === 0 ? (
              <div className="small muted">O aluno não está em nenhuma turma.</div>
            ) : (
              <div className="card list">
                {proximas.map((p) => {
                  const on = sessao && sessao.turma.id === p.turma.id && sessao.data === p.data
                  const jaMarcada = state.presencas[`${p.turma.id}|${p.data}`]?.[aluno.id] === 'F'
                  return (
                    <button key={p.turma.id + p.data} className="list-item" disabled={jaMarcada} onClick={() => setSessao(p)} style={on ? { background: 'var(--primary-soft)' } : undefined}>
                      <div className="grow">
                        <div className="bold">{fmtDiaSemanaData(p.data)} · {p.turma.hora}</div>
                        <div className="small muted">{p.turma.nome}</div>
                      </div>
                      {jaMarcada ? <Badge>Falta já registrada</Badge> : on ? <CheckCircle2 size={20} color="var(--primary)" /> : null}
                    </button>
                  )
                })}
              </div>
            )}
          </Field>
        )}

        {modo === 'credito' && (
          <>
            <Field label="Motivo">
              <Chips options={MOTIVOS_REPOSICAO} value={motivo} onChange={setMotivo} />
            </Field>
            <div className="grid-2">
              <Field label="Data da aula perdida">
                <input type="date" className="input" value={faltaData} onChange={(e) => setFaltaData(e.target.value)} />
              </Field>
              <Field label="Turma">
                <select className="input" value={faltaTurmaId} onChange={(e) => setFaltaTurmaId(e.target.value)}>
                  <option value="">—</option>
                  {state.turmas
                    .filter((t) => !aluno || (aluno.turmaIds || []).includes(t.id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome}
                      </option>
                    ))}
                </select>
              </Field>
            </div>
            <div className="small muted">Válido até {fmtData(addDias(faltaData || hoje(), validadeDias))}.</div>
            <Field label="Observações">
              <input className="input" value={obs} onChange={(e) => setObs(e.target.value)} />
            </Field>
          </>
        )}
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

/** Escolher em qual aula o aluno vai fazer a reposição. */
export function AgendarReposicao({ id }) {
  const { state, agendarReposicao } = useArena()
  const { fecharSheet, avisar } = useUi()
  const r = state.reposicoes.find((x) => x.id === id)
  const aluno = state.alunos.find((a) => a.id === r?.alunoId)
  const turmaOrig = state.turmas.find((t) => t.id === r?.faltaTurmaId)
  const [filtro, setFiltro] = useState(turmaOrig ? 'nivel' : 'todas')
  const h = hoje()
  const expirada = r && r.validade < h
  const ate = r ? (expirada ? addDias(h, 14) : r.validade) : h

  const sessoes = useMemo(() => {
    if (!r) return []
    return sessoesDisponiveis(state, h, ate).filter((s) => {
      if (s.data === h && minParaHora(s.inicio) < new Date().toTimeString().slice(0, 5)) return false
      if (s.turma.id === r.faltaTurmaId && s.data === r.faltaData) return false
      if ((aluno?.turmaIds || []).includes(s.turma.id)) return false // não repõe na própria turma, no mesmo horário
      if (filtro === 'nivel' && turmaOrig && s.turma.nivel !== turmaOrig.nivel) return false
      return true
    })
  }, [state, r, h, ate, filtro, turmaOrig, aluno])

  if (!r || !aluno) return null
  const limite = Number(state.config.reposicao.limitePorMes) || 0

  const escolher = (s) => {
    agendarReposicao(r.id, s.turma.id, s.data)
    avisar(`Reposição agendada para ${fmtDiaSemanaData(s.data)} ${s.turma.hora}`)
    fecharSheet()
  }

  // agrupa por dia
  const porDia = []
  for (const s of sessoes) {
    const g = porDia.find((x) => x.data === s.data)
    if (g) g.itens.push(s)
    else porDia.push({ data: s.data, itens: [s] })
  }

  return (
    <Sheet title="Agendar reposição" subtitle={`${aluno.nome} · válida até ${fmtData(r.validade)}`} onClose={() => fecharSheet()}>
      <div className="stack">
        {expirada && <Alert>Este crédito venceu em {fmtData(r.validade)}. Você ainda pode agendar, se a arena permitir.</Alert>}
        {turmaOrig && (
          <Segmented
            options={[
              { id: 'nivel', label: `Mesmo nível (${nivelLabel(turmaOrig.nivel)})` },
              { id: 'todas', label: 'Todas as turmas' }
            ]}
            value={filtro}
            onChange={setFiltro}
          />
        )}
        {porDia.length === 0 && <div className="empty small">Nenhuma aula disponível até {fmtData(ate)}.</div>}
        {porDia.map((g) => {
          const usadas = limite ? reposicoesUsadasNoMes(state, aluno.id, competenciaDe(g.data), r.id) : 0
          return (
            <div key={g.data}>
              <div className="section-title">
                {fmtDiaSemanaData(g.data)}
                {limite > 0 && usadas >= limite && <span className="tone-warning"> · já usou {usadas} de {limite} reposições no mês</span>}
              </div>
              <div className="card list">
                {g.itens.map((s) => {
                  const lotada = s.ocupacao.capacidade && s.ocupacao.vagas <= 0
                  const quadra = state.config.quadras.find((q) => q.id === s.turma.quadraId)
                  return (
                    <button key={s.turma.id} className="list-item" onClick={() => escolher(s)}>
                      <div className="bold num" style={{ width: 48 }}>
                        {s.turma.hora}
                      </div>
                      <div className="grow">
                        <div className="bold">{s.turma.nome}</div>
                        <div className="small muted">
                          {[nivelLabel(s.turma.nivel), quadra?.nome, s.turma.professor].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      {lotada ? <Badge tone="warning">Lotada</Badge> : <Badge tone="success">{Number.isFinite(s.ocupacao.vagas) ? `${s.ocupacao.vagas} vaga(s)` : 'Livre'}</Badge>}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}

export function ReposicaoDetalhe({ id }) {
  const { state, desagendarReposicao, statusReposicao: setStatus, excluirReposicao, salvarReposicao } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const r = state.reposicoes.find((x) => x.id === id)
  if (!r) return <Sheet title="Reposição" onClose={() => fecharSheet()}><p className="muted">Reposição não encontrada.</p></Sheet>
  const h = hoje()
  const st = statusReposicao(r, h)
  const aluno = state.alunos.find((a) => a.id === r.alunoId)
  const orig = state.turmas.find((t) => t.id === r.faltaTurmaId)
  const dest = state.turmas.find((t) => t.id === r.reposTurmaId)
  const diasRest = diffDias(h, r.validade)

  const msg = dest
    ? `Olá ${primeiroNome(aluno?.nome)}! Sua reposição está agendada para ${fmtDiaSemanaData(r.reposData)} às ${dest.hora} (turma ${dest.nome}). Até lá! 🏐`
    : `Olá ${primeiroNome(aluno?.nome)}! Você tem uma aula de reposição para agendar, válida até ${fmtData(r.validade)}. Qual dia fica melhor para você?`

  return (
    <Sheet title={`Reposição · ${aluno?.nome || 'Aluno'}`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="row wrap">
          <BadgeReposicao status={st} />
          {st === 'pendente' && diasRest <= 7 && <Badge tone="danger">Vence em {diasRest} dia(s)</Badge>}
        </div>
        <div className="card card-pad">
          <KV k="Motivo" v={motivoReposicaoLabel(r.motivo)} />
          {r.faltaData && <KV k="Aula perdida" v={`${fmtDiaSemanaData(r.faltaData)}${orig ? ` · ${orig.nome}` : ''}`} />}
          <KV k="Válida até" v={fmtData(r.validade)} />
          {dest && <KV k="Reposição" v={`${fmtDiaSemanaData(r.reposData)} ${dest.hora} · ${dest.nome}`} />}
          {r.obs && <KV k="Obs." v={r.obs} />}
        </div>
        {st === 'pendente' || st === 'expirada' ? (
          <button className="btn btn-primary" onClick={() => abrirSheet(() => <AgendarReposicao id={r.id} />)}>
            Agendar reposição
          </button>
        ) : null}
        {st === 'expirada' && (
          <Field label="Estender validade até">
            <input type="date" className="input" value={r.validade} onChange={(e) => { salvarReposicao({ ...r, validade: e.target.value }); avisar('Validade alterada') }} />
          </Field>
        )}
        <div className="row wrap">
          {aluno?.telefone && <WhatsAppButton telefone={aluno.telefone} texto={msg} />}
          {st === 'agendada' && (
            <>
              <button className="btn btn-success btn-sm" onClick={() => { setStatus(r.id, 'realizada'); avisar('Reposição marcada como feita') }}>
                <CheckCircle2 size={15} /> Compareceu
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => { desagendarReposicao(r.id); avisar('Agendamento desfeito — crédito volta a ficar disponível') }}>
                <CalendarX size={15} /> Desmarcar
              </button>
            </>
          )}
          {['pendente', 'agendada', 'expirada'].includes(st) && (
            <button className="btn btn-secondary btn-sm" onClick={() => { setStatus(r.id, 'cancelada'); avisar('Reposição cancelada') }}>
              <Ban size={15} /> Cancelar crédito
            </button>
          )}
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir reposição?"
                  message="O registro é apagado do histórico do aluno."
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirReposicao(r.id)
                    avisar('Reposição excluída', 'ok', { desfazer: true })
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
