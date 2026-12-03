// Alunos que estão faltando seguido: mandar uma mensagem antes que cancelem.
import { Check, MessageCircle } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Empty, Sheet } from '../components/ui.jsx'
import { alunosSumidos } from '../lib/domain.js'
import { fmtData, hoje, linkWhatsApp } from '../lib/utils.js'

export function mensagemSaudade(config, aluno) {
  return `Oi, ${aluno.nome.split(' ')[0]}! Tudo bem? Aqui é da ${config.nomeArena}. Sentimos sua falta nas últimas aulas! Aconteceu alguma coisa? Se precisar, dá para remarcar as aulas perdidas (reposição). Estamos te esperando na areia!`
}

export function SumidosSheet() {
  const { state, registrarContatoFalta } = useArena()
  const { fecharSheet, abrirAluno, avisar } = useUi()
  const lista = alunosSumidos(state, hoje())
  return (
    <Sheet title="Alunos faltando" subtitle="3 faltas seguidas ou mais" onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="small muted">Quem falta seguido costuma cancelar no mês seguinte. Uma mensagem agora ajuda a trazer de volta. Depois de avisar, o aluno sai desta lista por 7 dias.</div>
        {lista.length === 0 ? (
          <Empty icon={Check} title="Ninguém faltando seguido" />
        ) : (
          <div className="card list">
            {lista.map(({ aluno, faltasSeguidas, ultimaPresenca }) => {
              const link = linkWhatsApp(aluno.telefone, mensagemSaudade(state.config, aluno))
              return (
                <div key={aluno.id} className="list-item">
                  <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0, color: 'inherit' }} onClick={() => { fecharSheet(); abrirAluno(aluno.id) }}>
                    <Avatar nome={aluno.nome} />
                    <div className="grow">
                      <div className="bold ellipsis">{aluno.nome}</div>
                      <div className="small tone-danger">{faltasSeguidas} faltas seguidas</div>
                      <div className="tiny muted">{ultimaPresenca ? `Última presença: ${fmtData(ultimaPresenca)}` : 'Sem presença nos últimos 60 dias'}</div>
                    </div>
                  </button>
                  {link ? (
                    <a
                      className="btn btn-whats btn-sm"
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        registrarContatoFalta(aluno.id)
                        avisar('Mensagem aberta no WhatsApp')
                      }}
                    >
                      <MessageCircle size={15} /> Chamar
                    </a>
                  ) : (
                    <button className="btn btn-secondary btn-sm" onClick={() => registrarContatoFalta(aluno.id)}>
                      Já falei
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Sheet>
  )
}
