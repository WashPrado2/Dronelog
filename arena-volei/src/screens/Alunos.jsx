import { useMemo, useState } from 'react'
import { Plus, Search, Users } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Badge, Chips, Empty } from '../components/ui.jsx'
import { situacaoMensalidade, statusReposicao } from '../lib/domain.js'
import { competenciaAtual, fmtBRL, hoje, normalizar, soDigitos } from '../lib/utils.js'
import { AlunoDetalhe, AlunoForm, BadgeMensalidade } from '../sheets/Aluno.jsx'

export function Alunos() {
  const { state, idx } = useArena()
  const { abrirSheet } = useUi()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('ativos')
  const h = hoje()
  const comp = competenciaAtual()

  const linhas = useMemo(
    () =>
      state.alunos.map((a) => {
        const mens = state.mensalidades.filter((m) => m.alunoId === a.id).map((m) => ({ m, s: situacaoMensalidade(m, idx, h) }))
        const doMes = mens.find((x) => x.m.competencia === comp)
        const atrasadas = mens.filter((x) => x.s.status === 'atrasada')
        const reps = state.reposicoes.filter((r) => r.alunoId === a.id && ['pendente', 'agendada'].includes(statusReposicao(r, h))).length
        const turmas = (a.turmaIds || []).map((id) => state.turmas.find((t) => t.id === id)?.nome).filter(Boolean)
        return { a, doMes, atrasadas, reps, turmas }
      }),
    [state, idx, h, comp]
  )

  const q = normalizar(busca)
  const qDig = soDigitos(busca)
  const porBusca = linhas.filter((l) => !q || normalizar(l.a.nome).includes(q) || (qDig.length >= 3 && soDigitos(l.a.telefone).includes(qDig)))
  const grupos = {
    ativos: porBusca.filter((l) => l.a.status === 'ativo'),
    atraso: porBusca.filter((l) => l.atrasadas.length > 0),
    inativos: porBusca.filter((l) => l.a.status !== 'ativo'),
    todos: porBusca
  }
  const lista = [...grupos[filtro]].sort((x, y) => x.a.nome.localeCompare(y.a.nome, 'pt-BR'))
  const ativos = linhas.filter((l) => l.a.status === 'ativo')
  const receitaPrevista = ativos.reduce((s, l) => s + Number(l.a.valorMensalidade || 0), 0)

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <div className="page-title">Alunos</div>
          <div className="small muted">
            {ativos.length} mensalista(s) ativo(s) · {fmtBRL(receitaPrevista)}/mês
          </div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <AlunoForm />)}>
          <Plus size={16} /> Novo
        </button>
      </div>

      <div style={{ position: 'relative' }}>
        <Search size={18} className="faint" style={{ position: 'absolute', left: 12, top: 13 }} />
        <input className="input" style={{ paddingLeft: 38 }} placeholder="Buscar por nome ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <Chips
        scroll
        options={[
          { id: 'ativos', label: 'Ativos', count: grupos.ativos.length },
          { id: 'atraso', label: 'Em atraso', count: grupos.atraso.length },
          { id: 'inativos', label: 'Inativos', count: grupos.inativos.length },
          { id: 'todos', label: 'Todos', count: grupos.todos.length }
        ]}
        value={filtro}
        onChange={setFiltro}
      />

      {lista.length === 0 ? (
        <div className="card">
          <Empty icon={Users} title={busca ? 'Nenhum aluno encontrado' : 'Nenhum aluno aqui'} action={!busca && filtro === 'ativos' ? <button className="btn btn-primary" onClick={() => abrirSheet(() => <AlunoForm />)}>Cadastrar aluno</button> : null}>
            {!busca && filtro === 'ativos' && 'Cadastre os mensalistas e coloque cada um na sua turma.'}
          </Empty>
        </div>
      ) : (
        <div className="card list">
          {lista.map(({ a, doMes, atrasadas, reps, turmas }) => (
            <button key={a.id} className="list-item" onClick={() => abrirSheet(() => <AlunoDetalhe id={a.id} />)}>
              <Avatar nome={a.nome} />
              <div className="grow">
                <div className="bold ellipsis">{a.nome}</div>
                <div className="small muted ellipsis">{turmas.length ? turmas.join(', ') : 'Sem turma'}</div>
                <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                  {a.status !== 'ativo' && <Badge>Inativo</Badge>}
                  {atrasadas.length > 0 ? (
                    <Badge tone="danger">{atrasadas.length > 1 ? `${atrasadas.length} atrasadas` : 'Atrasada'}</Badge>
                  ) : doMes ? (
                    <BadgeMensalidade status={doMes.s.status} />
                  ) : null}
                  {reps > 0 && <Badge tone="info">{reps} reposição</Badge>}
                </div>
              </div>
              <div className="num small muted">{fmtBRL(a.valorMensalidade)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
