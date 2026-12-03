// Relatório de alunos: crescimento, saídas, inadimplência, presença, turmas e aniversariantes.
import { useState } from 'react'
import { Cake } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Badge, MonthNav, WhatsAppButton } from '../components/ui.jsx'
import { Pagina } from '../components/Pagina.jsx'
import { relatorioAlunos } from '../lib/relatorios.js'
import { competenciaAtual, fmtBRL, fmtCompetencia, fmtCompetenciaCurta, fmtData, primeiroNome } from '../lib/utils.js'
import { textoSituacao } from '../sheets/Mensalidade.jsx'

/** Barras verticais de uma série (alunos ativos por mês), com o valor escrito em cada barra. */
function BarrasMes({ dados }) {
  const max = Math.max(1, ...dados.map((d) => d.ativos))
  return (
    <div className="barras-mes" role="img" aria-label="Alunos ativos nos últimos 6 meses">
      {dados.map((d, i) => (
        <div key={d.comp} className="barras-col" title={`${fmtCompetencia(d.comp)}: ${d.ativos} alunos ativos`}>
          <span className="barras-valor num">{d.ativos}</span>
          <div className="barras-trilho">
            <div className={`barras-fill ${i === dados.length - 1 ? 'atual' : ''}`} style={{ height: `${(d.ativos / max) * 100}%` }} />
          </div>
          <span className="barras-label">{fmtCompetenciaCurta(d.comp)}</span>
        </div>
      ))}
    </div>
  )
}

function Numero({ rotulo, valor, detalhe, tom }) {
  return (
    <div className="card stat">
      <div className="stat-label">{rotulo}</div>
      <div className={`stat-value sm ${tom || ''}`}>{valor}</div>
      {detalhe && <div className="tiny muted">{detalhe}</div>}
    </div>
  )
}

export function RelatorioAlunos() {
  const { state } = useArena()
  const { voltar, abrirAluno, navegar } = useUi()
  const [comp, setComp] = useState(competenciaAtual())
  const r = relatorioAlunos(state, comp)
  const saldo = r.ativos - r.ativosInicio
  const mesNome = fmtCompetencia(comp).split(' ')[0].toLowerCase()

  return (
    <Pagina title="Relatório de alunos" subtitle={fmtCompetencia(comp)} onClose={voltar}>
      <div className="stack-lg">
        <div className="row-between">
          <div className="small muted">Escolha o mês</div>
          <MonthNav value={comp} onChange={setComp} />
        </div>

        <div className="grid-3">
          <Numero rotulo="Ativos" valor={r.ativos} detalhe={saldo === 0 ? 'igual ao mês anterior' : `${saldo > 0 ? '+' : ''}${saldo} no mês`} tom={saldo < 0 ? 'tone-danger' : saldo > 0 ? 'tone-success' : ''} />
          <Numero rotulo="Entraram" valor={r.novos.length} tom="tone-success" />
          <Numero rotulo="Saíram" valor={r.saidas.length} tom={r.saidas.length ? 'tone-danger' : ''} />
        </div>
        {r.trancados > 0 && <div className="small muted">Os ativos incluem {r.trancados} aluno(s) com matrícula trancada (pausa, sem cobrança).</div>}
        <div className="grid-3">
          <Numero rotulo="Atrasados hoje" valor={`${r.inadimplencia}%`} detalhe={`${r.atrasados.length} · ${fmtBRL(r.valorAtrasado)}`} tom={r.inadimplencia > 15 ? 'tone-danger' : ''} />
          <Numero rotulo="Presença" valor={r.presenca == null ? '—' : `${r.presenca}%`} detalhe={`${r.presentes} P · ${r.faltas} F`} />
          <Numero rotulo="Mensalidade média" valor={fmtBRL(r.ticketMedio).replace(',00', '')} />
        </div>

        <section className="card card-pad stack">
          <div className="card-title">Alunos ativos nos últimos 6 meses</div>
          <BarrasMes dados={r.evolucao} />
        </section>

        <section className="card card-pad stack-sm">
          <div className="card-title">Aulas experimentais em {mesNome}</div>
          <div className="funil">
            <div>
              <b className="display">{r.experimentais.total}</b>
              <span>agendadas</span>
            </div>
            <div>
              <b className="display">{r.experimentais.vieram}</b>
              <span>vieram</span>
            </div>
            <div>
              <b className="display tone-success">{r.experimentais.matricularam}</b>
              <span>matricularam</span>
            </div>
          </div>
          {r.experimentais.vieram > 0 && <div className="tiny muted">{Math.round((r.experimentais.matricularam / r.experimentais.vieram) * 100)}% de quem fez a aula experimental virou aluno.</div>}
        </section>

        <section className="card card-pad stack-sm">
          <div className="card-title">Ocupação das turmas</div>
          {r.turmas.map(({ turma, alunos, vagas }) => (
            <div key={turma.id} className="stack-sm" style={{ gap: 4 }}>
              <div className="row-between small">
                <span className="bold ellipsis">{turma.nome}</span>
                <span className="num muted">
                  {alunos}/{vagas || '∞'}
                </span>
              </div>
              <div className="progress">
                <div style={{ width: `${vagas ? Math.min(100, (alunos / vagas) * 100) : 0}%`, background: vagas && alunos >= vagas ? 'var(--danger)' : undefined }} />
              </div>
            </div>
          ))}
          {r.porPlano.length > 0 && (
            <div className="tiny muted" style={{ marginTop: 4 }}>
              Por plano: {r.porPlano.map((x) => `${x.plano.nome} (${x.alunos})`).join(' · ')}
            </div>
          )}
        </section>

        {r.aniversariantes.length > 0 && (
          <section>
            <div className="section-title">Aniversariantes de {mesNome}</div>
            <div className="card list">
              {r.aniversariantes.map((a) => (
                <div key={a.id} className="list-item">
                  <div className="icon-tile" style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
                    <Cake size={18} />
                  </div>
                  <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: 'inherit' }} onClick={() => abrirAluno(a.id)}>
                    <div className="bold ellipsis">{a.nome}</div>
                    <div className="small muted">Dia {a.nascimento.slice(8, 10)}</div>
                  </button>
                  {a.telefone && <WhatsAppButton telefone={a.telefone} texto={`Feliz aniversário, ${primeiroNome(a.nome)}! 🎉 Toda a equipe da ${state.config.nomeArena} deseja um ano incrível, com muito vôlei! 🏐`} label="Parabéns" />}
                </div>
              ))}
            </div>
          </section>
        )}

        {r.novos.length > 0 && (
          <section>
            <div className="section-title">Entraram em {mesNome}</div>
            <div className="card list">
              {r.novos.map((a) => (
                <button key={a.id} className="list-item" onClick={() => abrirAluno(a.id)}>
                  <Avatar nome={a.nome} />
                  <div className="grow bold ellipsis">{a.nome}</div>
                  <span className="small muted">{fmtData(a.dataInicio).slice(0, 5)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {r.saidas.length > 0 && (
          <section>
            <div className="section-title">Saíram em {mesNome}</div>
            <div className="card list">
              {r.saidas.map((a) => (
                <button key={a.id} className="list-item" onClick={() => abrirAluno(a.id)}>
                  <Avatar nome={a.nome} />
                  <div className="grow">
                    <div className="bold ellipsis">{a.nome}</div>
                    {a.obs && <div className="small muted ellipsis">{a.obs}</div>}
                  </div>
                  <span className="small muted">{fmtData(a.inativadoEm).slice(0, 5)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {r.atrasados.length > 0 && (
          <section>
            <div className="row-between">
              <div className="section-title">Atrasados hoje</div>
              <button className="btn btn-ghost btn-sm" onClick={() => navegar('alunos', { filtro: 'atrasados' })}>
                Ver todos
              </button>
            </div>
            <div className="card list">
              {r.atrasados.slice(0, 5).map(({ a, s }) => (
                <button key={a.id} className="list-item" onClick={() => abrirAluno(a.id)}>
                  <Avatar nome={a.nome} />
                  <div className="grow">
                    <div className="bold ellipsis">{a.nome}</div>
                    <div className="status-txt vencida">{textoSituacao(s)}</div>
                  </div>
                  <Badge tone="danger">{fmtBRL(s.valorEmAberto)}</Badge>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </Pagina>
  )
}
