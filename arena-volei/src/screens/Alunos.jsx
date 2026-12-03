import { useEffect, useMemo, useState } from 'react'
import { BarChart3, ChevronRight, Plus, Search, Users } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Empty, PageHead, Segmented } from '../components/ui.jsx'
import { receitaMensalPrevista, situacaoAluno } from '../lib/domain.js'
import { fmtBRL, hoje, normalizar, soDigitos } from '../lib/utils.js'
import { AlunoForm } from '../sheets/Aluno.jsx'
import { ReceberMensalidade, textoSituacao } from '../sheets/Mensalidade.jsx'

const ORDEM = { vencida: 0, hoje: 1, breve: 2, em_dia: 3, trancado: 4, inativo: 5 }

export function Alunos() {
  const { state } = useArena()
  const { abrirSheet, abrirAluno, abrirPagina, rota } = useUi()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState(rota.params.filtro || 'ativos')
  useEffect(() => {
    if (rota.params.filtro) setFiltro(rota.params.filtro)
  }, [rota.params.filtro])
  const h = hoje()

  const linhas = useMemo(
    () =>
      state.alunos.map((a) => ({
        a,
        s: situacaoAluno(a, state.lancamentos, state.config, h),
        turmas: (a.turmaIds || []).map((id) => state.turmas.find((t) => t.id === id)?.nome).filter(Boolean)
      })),
    [state, h]
  )

  const q = normalizar(busca)
  const qDig = soDigitos(busca)
  const porBusca = linhas.filter(
    (l) => !q || normalizar(l.a.nome).includes(q) || normalizar(l.a.email).includes(q) || (qDig.length >= 3 && (soDigitos(l.a.telefone).includes(qDig) || soDigitos(l.a.cpf).includes(qDig)))
  )
  const grupos = {
    ativos: porBusca.filter((l) => l.a.status === 'ativo'),
    atrasados: porBusca.filter((l) => l.s.status === 'vencida' || l.s.status === 'hoje'),
    inativos: porBusca.filter((l) => l.a.status !== 'ativo')
  }
  const lista = [...(grupos[filtro] || grupos.ativos)].sort((x, y) => ORDEM[x.s.status] - ORDEM[y.s.status] || x.s.dias - y.s.dias || x.a.nome.localeCompare(y.a.nome, 'pt-BR'))
  const ativos = linhas.filter((l) => l.a.status === 'ativo')
  const trancados = linhas.filter((l) => l.a.status === 'trancado').length

  return (
    <div className="stack">
      <PageHead title="Alunos" sub={`${ativos.length} ativo(s)${trancados ? ` · ${trancados} trancado(s)` : ''} · ~${fmtBRL(receitaMensalPrevista(state))} por mês`}>
        <div className="row" style={{ gap: 6 }}>
          <button className="icon-btn" onClick={() => abrirPagina('relatorio-alunos')} aria-label="Relatório de alunos" title="Relatório de alunos">
            <BarChart3 size={18} />
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <AlunoForm />)}>
            <Plus size={16} /> Novo
          </button>
        </div>
      </PageHead>

      <div style={{ position: 'relative' }}>
        <Search size={18} className="faint" style={{ position: 'absolute', left: 14, top: 15 }} />
        <input id="busca-alunos" className="input" style={{ paddingLeft: 42, borderRadius: 999 }} placeholder="Buscar por nome, telefone ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <Segmented
        options={[
          { id: 'ativos', label: `Ativos (${grupos.ativos.length})` },
          { id: 'atrasados', label: `Atrasados (${grupos.atrasados.length})` },
          { id: 'inativos', label: `${trancados ? 'Parados' : 'Inativos'} (${grupos.inativos.length})` }
        ]}
        value={filtro}
        onChange={setFiltro}
      />

      {lista.length === 0 ? (
        <div className="card">
          <Empty icon={Users} title={busca ? 'Nenhum aluno encontrado' : filtro === 'atrasados' ? 'Ninguém atrasado 🎉' : 'Ninguém por aqui'} action={!busca && filtro === 'ativos' ? <button className="btn btn-primary" onClick={() => abrirSheet(() => <AlunoForm />)}>Cadastrar aluno</button> : null} />
        </div>
      ) : (
        <div className="card list">
          {lista.map(({ a, s, turmas }) => (
            <div key={a.id} className="list-item">
              <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0, color: 'inherit' }} onClick={() => abrirAluno(a.id)}>
                <Avatar nome={a.nome} />
                <div className="grow">
                  <div className="bold ellipsis">{a.nome}</div>
                  <div className={`status-txt ${s.status}`}>{textoSituacao(s)}</div>
                  <div className="tiny muted ellipsis">
                    {turmas.length ? turmas.join(', ') : 'Sem turma'} · {fmtBRL(a.valorMensalidade)}
                  </div>
                </div>
              </button>
              {['vencida', 'hoje', 'breve'].includes(s.status) ? (
                <button className="btn btn-success btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={a.id} />)}>
                  Receber
                </button>
              ) : (
                <ChevronRight size={18} className="faint" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
