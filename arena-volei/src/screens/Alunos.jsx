import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Users } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Chips, Empty, PageHead } from '../components/ui.jsx'
import { receitaMensalPrevista, situacaoAluno } from '../lib/domain.js'
import { fmtBRL, hoje, normalizar, soDigitos } from '../lib/utils.js'
import { AlunoDetalhe, AlunoForm } from '../sheets/Aluno.jsx'
import { BadgeSituacao, ReceberMensalidade } from '../sheets/Mensalidade.jsx'

const ORDEM = { vencida: 0, hoje: 1, breve: 2, em_dia: 3, inativo: 4 }

export function Alunos() {
  const { state } = useArena()
  const { abrirSheet, rota } = useUi()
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
  const porBusca = linhas.filter((l) => !q || normalizar(l.a.nome).includes(q) || (qDig.length >= 3 && soDigitos(l.a.telefone).includes(qDig)))
  const grupos = {
    ativos: porBusca.filter((l) => l.a.status === 'ativo'),
    vencidas: porBusca.filter((l) => l.s.status === 'vencida'),
    breve: porBusca.filter((l) => l.s.status === 'hoje' || l.s.status === 'breve'),
    em_dia: porBusca.filter((l) => l.s.status === 'em_dia'),
    inativos: porBusca.filter((l) => l.a.status !== 'ativo')
  }
  const lista = [...(grupos[filtro] || grupos.ativos)].sort((x, y) => ORDEM[x.s.status] - ORDEM[y.s.status] || x.s.dias - y.s.dias || x.a.nome.localeCompare(y.a.nome, 'pt-BR'))
  const ativos = linhas.filter((l) => l.a.status === 'ativo')

  return (
    <div className="stack">
      <PageHead eyebrow="Mensalistas" title="Alunos" sub={`${ativos.length} ativo(s) · ~${fmtBRL(receitaMensalPrevista(state))} por mês`}>
        <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <AlunoForm />)}>
          <Plus size={16} /> Novo
        </button>
      </PageHead>

      <div style={{ position: 'relative' }}>
        <Search size={18} className="faint" style={{ position: 'absolute', left: 14, top: 15 }} />
        <input id="busca-alunos" className="input" style={{ paddingLeft: 42, borderRadius: 999 }} placeholder="Buscar por nome ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <Chips
        scroll
        options={[
          { id: 'ativos', label: 'Ativos', count: grupos.ativos.length },
          { id: 'vencidas', label: 'Vencidas', count: grupos.vencidas.length },
          { id: 'breve', label: 'Vencendo', count: grupos.breve.length },
          { id: 'em_dia', label: 'Em dia', count: grupos.em_dia.length },
          { id: 'inativos', label: 'Inativos', count: grupos.inativos.length }
        ]}
        value={filtro}
        onChange={setFiltro}
      />

      {lista.length === 0 ? (
        <div className="card">
          <Empty icon={Users} title={busca ? 'Nenhum aluno encontrado' : 'Ninguém por aqui'} action={!busca && filtro === 'ativos' ? <button className="btn btn-primary" onClick={() => abrirSheet(() => <AlunoForm />)}>Cadastrar aluno</button> : null}>
            {filtro === 'vencidas' && !busca ? 'Nenhuma mensalidade vencida. 🎉' : !busca && filtro === 'ativos' ? 'Cadastre os mensalistas e coloque cada um na sua turma.' : null}
          </Empty>
        </div>
      ) : (
        <div className="card list">
          {lista.map(({ a, s, turmas }) => (
            <div key={a.id} className="list-item">
              <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0 }} onClick={() => abrirSheet(() => <AlunoDetalhe id={a.id} />)}>
                <Avatar nome={a.nome} />
                <div className="grow">
                  <div className="bold ellipsis">{a.nome}</div>
                  <div className="small muted ellipsis">
                    {turmas.length ? turmas.join(', ') : 'Sem turma'} · {fmtBRL(a.valorMensalidade)}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <BadgeSituacao s={s} />
                  </div>
                </div>
              </button>
              {['vencida', 'hoje', 'breve'].includes(s.status) && (
                <button className="btn btn-success btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={a.id} />)}>
                  Receber
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
