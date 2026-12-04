// Tela "Hoje": o que o proprietário precisa fazer hoje, em forma de lista de tarefas.
import { useMemo, useState } from 'react'
import { CalendarClock, CalendarDays, Check, ChevronRight, CloudRain, Database, HardDriveDownload, HeartHandshake, ListOrdered, MessageCircle, Play, RotateCcw, Sparkles, Ticket, Users } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar } from '../components/ui.jsx'
import { alunosDaTurma, aReceber, contasDoMes, fechamentoDoDia, resumoFinanceiro, sessoesDoDia, situacaoAluno, alunosSumidos, statusReposicao, turmasComVagaEEspera, voltasDeTrancamento } from '../lib/domain.js'
import { addDias, addMeses, competenciaAtual, diffDias, DIAS_SEMANA_LONGO, fmtBRL, fmtBRLCurto, fmtData, fmtDiaSemanaData, hoje, MESES_LONGO, minParaHora, parseISODate, somar } from '../lib/utils.js'
import { ChamadaSheet, TurmaDetalhe, TurmaForm } from '../sheets/Turma.jsx'
import { BotaoLembrete, ReceberMensalidade, textoSituacao } from '../sheets/Mensalidade.jsx'
import { PagarConta } from '../sheets/Conta.jsx'
import { AluguelDetalhe } from '../sheets/Aluguel.jsx'
import { ExtraDetalhe } from '../sheets/Extra.jsx'
import { EnviarLembretes } from '../sheets/Lembretes.jsx'
import { lembretesDoDia } from '../lib/cobranca.js'
import { SumidosSheet } from '../sheets/Sumidos.jsx'
import { FechamentoDia } from './Financeiro.jsx'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

function Grupo({ titulo, qtd, alerta, children }) {
  return (
    <section>
      <div className="tarefa-grupo">
        <h2>{titulo}</h2>
        {qtd > 0 && <span className={`conta ${alerta ? 'alerta' : ''}`}>{qtd}</span>}
      </div>
      {children}
    </section>
  )
}

export function Inicio() {
  const { state, idx, carregarExemplo } = useArena()
  const { navegar, abrirSheet, abrirAluno, avisar } = useUi()
  const [verProximas, setVerProximas] = useState(false)
  const h = hoje()
  const comp = competenciaAtual()
  const d = parseISODate(h)
  const { config } = state
  const aviso = Number(config.mensalidade?.avisoDias ?? 5)

  const vazio = !state.turmas.length && !state.alunos.length && !state.lancamentos.length

  const situacoes = useMemo(
    () => state.alunos.filter((a) => a.status === 'ativo').map((a) => ({ aluno: a, s: situacaoAluno(a, state.lancamentos, config, h) })),
    [state.alunos, state.lancamentos, config, h]
  )
  const paraCobrar = situacoes.filter((x) => x.s.status === 'vencida' || x.s.status === 'hoje').sort((a, b) => b.s.atraso - a.s.atraso)
  const proximas = situacoes.filter((x) => x.s.status === 'breve').sort((a, b) => a.s.dias - b.s.dias)
  const receber = aReceber(state, idx, h)
  // aluguéis e aulas já realizados que ainda têm saldo (os futuros não entram como cobrança de hoje)
  const outrosReceber = [...receber.alugueis.filter((x) => x.a.data <= h).map((x) => ({ tipo: 'aluguel', ...x })), ...receber.extras.map((x) => ({ tipo: 'extra', ...x }))]

  const contas = [
    ...contasDoMes(state, addMeses(comp, -1), h, aviso).filter((c) => c.status === 'vencida'),
    ...contasDoMes(state, comp, h, aviso).filter((c) => ['vencida', 'hoje', 'breve'].includes(c.status))
  ]
  const aulas = sessoesDoDia(state, h)
  const repPend = state.reposicoes.filter((r) => statusReposicao(r, h) === 'pendente')
  const repVencendo = repPend.filter((r) => diffDias(h, r.validade) <= 7)
  const expRetorno = state.extras.filter((e) => e.tipo === 'experimental' && e.status === 'compareceu' && !e.alunoId && e.data >= addDias(h, -30))

  const diasSemBackup = state.ultimoBackup ? diffDias(state.ultimoBackup, h) : null
  const pedirBackup = state.alunos.length > 0 && (diasSemBackup === null || diasSemBackup >= 7)
  const voltas = voltasDeTrancamento(state, h)
  const vagasComFila = turmasComVagaEEspera(state)
  const sumidos = alunosSumidos(state, h)

  const fila = lembretesDoDia(state, h)
  const valorAtraso = somar(paraCobrar, (x) => x.s.valorEmAberto) + somar(outrosReceber, (x) => x.s.restante)
  const valorContas = somar(contas, (c) => c.conta.valor)
  const dia = fechamentoDoDia(state.lancamentos, h, config)
  const mes = resumoFinanceiro(state.lancamentos, comp, config)

  if (vazio) {
    return (
      <div className="stack-lg">
        <section className="hero">
          <div className="eyebrow">Bem-vindo</div>
          <div className="hero-title">Sua arena, em ordem.</div>
          <div className="hero-sub">Mensalidades, caixa, contas e aulas num só lugar.</div>
        </section>
        <div className="card card-pad stack">
          <div className="card-title">Para começar</div>
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li>Confira planos, preços e regras em <b>Ajustes</b> (engrenagem no topo).</li>
            <li>Cadastre as <b>turmas</b> e os <b>alunos</b>.</li>
            <li>Use o botão <b>Lançar</b> (no meio, embaixo) sempre que entrar ou sair dinheiro.</li>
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
      {/* Cabeçalho do dia e números principais */}
      <div className="page-head">
        <div className="grow">
          <div className="eyebrow">
            {DIAS_SEMANA_LONGO[d.getDay()]}, {d.getDate()} de {MESES_LONGO[d.getMonth()].toLowerCase()}
          </div>
          <h1 className="page-title">{saudacao()}</h1>
        </div>
      </div>
      <div className="kpis">
        <button className="kpi" onClick={() => abrirSheet(() => <FechamentoDia data={h} />)}>
          <span className="kpi-label">Entrou hoje</span>
          <span className="kpi-value tone-success">{fmtBRL(dia.entradas)}</span>
          <span className="kpi-sub">{dia.saidas > 0 ? `Saiu ${fmtBRL(dia.saidas)}` : 'Toque para o resumo do dia'}</span>
        </button>
        <button className="kpi" onClick={() => navegar('financeiro')}>
          <span className="kpi-label">Resultado de {MESES_LONGO[d.getMonth()].toLowerCase()}</span>
          <span className={`kpi-value ${mes.resultado < 0 ? 'tone-danger' : ''}`}>{fmtBRLCurto(mes.resultado)}</span>
          <span className="kpi-sub">
            Entrou {fmtBRLCurto(mes.entradas)} · saiu {fmtBRLCurto(mes.saidas)}
          </span>
        </button>
        <button className="kpi" onClick={() => navegar('alunos', { filtro: 'atrasados' })}>
          <span className="kpi-label">Em atraso</span>
          <span className={`kpi-value ${valorAtraso > 0 ? 'tone-danger' : ''}`}>{fmtBRLCurto(valorAtraso)}</span>
          <span className="kpi-sub">{paraCobrar.length + outrosReceber.length === 0 ? 'Ninguém devendo' : `${paraCobrar.length + outrosReceber.length} para cobrar`}</span>
        </button>
        <button className="kpi" onClick={() => navegar('financeiro', { aba: 'contas' })}>
          <span className="kpi-label">Contas a pagar</span>
          <span className={`kpi-value ${contas.some((c) => c.status === 'vencida') ? 'tone-danger' : ''}`}>{fmtBRLCurto(valorContas)}</span>
          <span className="kpi-sub">{contas.length === 0 ? `Nada nos próximos ${aviso} dias` : `${contas.length} conta(s) · próximos ${aviso} dias`}</span>
        </button>
      </div>

      <div className="dash">
      <div className="dash-main">
      {/* 1. Cobrar */}
      <Grupo titulo="Para cobrar" qtd={paraCobrar.length + outrosReceber.length} alerta>
        {fila.length > 0 && (
          <button className="opcao" style={{ marginBottom: 10 }} onClick={() => abrirSheet(() => <EnviarLembretes />)}>
            <span className="icon-tile" style={{ color: 'var(--whats)' }}>
              <MessageCircle size={20} />
            </span>
            <span className="grow">
              <span className="opcao-titulo">{fila.length} lembrete(s) de vencimento para hoje</span>
              <span className="opcao-sub">Mensagens prontas, com o Pix, para mandar no WhatsApp</span>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
        )}
        {paraCobrar.length === 0 && outrosReceber.length === 0 ? (
          <div className="tudo-certo">
            <Check size={18} /> Nenhuma mensalidade atrasada.
          </div>
        ) : (
          <div className="card list">
            {paraCobrar.map(({ aluno, s }) => (
              <div key={aluno.id} className="list-item">
                <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0, color: 'inherit' }} onClick={() => abrirAluno(aluno.id)}>
                  <Avatar nome={aluno.nome} />
                  <div className="grow">
                    <div className="bold ellipsis">{aluno.nome}</div>
                    <div className={`status-txt ${s.status}`}>
                      {textoSituacao(s)} · {fmtBRL(s.valorEmAberto)}
                    </div>
                  </div>
                </button>
                {aluno.telefone && <BotaoLembrete aluno={aluno} s={s} compacto />}
                <button className="btn btn-success btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={aluno.id} />)}>
                  Receber
                </button>
              </div>
            ))}
            {outrosReceber.map((x) => {
              const ehAluguel = x.tipo === 'aluguel'
              const nome = ehAluguel ? x.a.cliente || 'Aluguel de quadra' : x.e.nome
              const data = ehAluguel ? x.a.data : x.e.data
              return (
                <button key={x.tipo + (ehAluguel ? x.a.id : x.e.id)} className="list-item" onClick={() => abrirSheet(() => (ehAluguel ? <AluguelDetalhe id={x.a.id} /> : <ExtraDetalhe id={x.e.id} />))}>
                  <div className="icon-tile">
                    {ehAluguel ? <CalendarDays size={18} /> : <Ticket size={18} />}
                  </div>
                  <div className="grow">
                    <div className="bold ellipsis">{nome}</div>
                    <div className="small muted">
                      {ehAluguel ? 'Aluguel' : 'Aula avulsa'} de {fmtDiaSemanaData(data)} · falta {fmtBRL(x.s.restante)}
                    </div>
                  </div>
                  <ChevronRight size={18} className="faint" />
                </button>
              )
            })}
          </div>
        )}
        {proximas.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setVerProximas((v) => !v)}>
              {verProximas ? 'Esconder' : `Ver ${proximas.length} que vencem nos próximos ${aviso} dias`}
            </button>
            {verProximas && (
              <div className="card list" style={{ marginTop: 6 }}>
                {proximas.map(({ aluno, s }) => (
                  <div key={aluno.id} className="list-item">
                    <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0, color: 'inherit' }} onClick={() => abrirAluno(aluno.id)}>
                      <Avatar nome={aluno.nome} />
                      <div className="grow">
                        <div className="bold ellipsis">{aluno.nome}</div>
                        <div className={`status-txt ${s.status}`}>
                          {textoSituacao(s)} · {fmtBRL(aluno.valorMensalidade)}
                        </div>
                      </div>
                    </button>
                    {aluno.telefone && <BotaoLembrete aluno={aluno} s={s} compacto />}
                    <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={aluno.id} />)}>
                      Receber
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Grupo>

      {/* 2. Pagar */}
      <Grupo titulo="Para pagar" qtd={contas.length} alerta={contas.some((c) => c.status === 'vencida')}>
        {contas.length === 0 ? (
          <div className="tudo-certo">
            <Check size={18} /> Nenhuma conta vencendo nos próximos {aviso} dias.
          </div>
        ) : (
          <div className="card list">
            {contas.map((c) => (
              <div key={c.conta.id + c.competencia} className="list-item">
                <div className="icon-tile" style={{ color: c.status === 'vencida' ? 'var(--danger)' : undefined }}>
                  <CalendarClock size={18} />
                </div>
                <div className="grow">
                  <div className="bold ellipsis">{c.conta.descricao}</div>
                  <div className={`status-txt ${c.status === 'vencida' ? 'vencida' : 'breve'}`}>
                    {c.status === 'vencida' ? `Venceu ${fmtData(c.vencimento).slice(0, 5)}` : c.status === 'hoje' ? 'Vence hoje' : `Vence ${fmtData(c.vencimento).slice(0, 5)}`} · {fmtBRL(c.conta.valor)}
                  </div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <PagarConta contaId={c.conta.id} competencia={c.competencia} vencimento={c.vencimento} />)}>
                  Pagar
                </button>
              </div>
            ))}
          </div>
        )}
      </Grupo>

      </div>
      <div className="dash-side">
      {/* 3. Aulas */}
      {aulas.length > 0 && (
        <Grupo titulo="Aulas de hoje" qtd={aulas.length}>
          <div className="card list">
            {aulas.map((it) => {
              const { turma, cancelamento } = it
              const passou = it.fim <= new Date().getHours() * 60 + new Date().getMinutes()
              const quadra = config.quadras.find((q) => q.id === turma.quadraId)
              const n = alunosDaTurma(state, turma.id, h).length
              return (
                <button key={turma.id} className="list-item" onClick={() => abrirSheet(() => <ChamadaSheet turmaId={turma.id} data={h} />)} style={{ opacity: passou ? 0.55 : 1 }}>
                  <div className="time-tag">{minParaHora(it.inicio)}</div>
                  <div className="grow">
                    <div className="bold ellipsis" style={cancelamento ? { textDecoration: 'line-through' } : undefined}>
                      {turma.nome}
                    </div>
                    <div className="small muted ellipsis">{cancelamento ? 'Cancelada' : [quadra?.nome, turma.professor, `${n} aluno(s)`].filter(Boolean).join(' · ')}</div>
                  </div>
                  {cancelamento ? <CloudRain size={18} className="faint" /> : <span className="btn btn-secondary btn-sm">Chamada</span>}
                </button>
              )
            })}
          </div>
        </Grupo>
      )}

      {/* 4. Outros lembretes */}
      {(repPend.length > 0 || expRetorno.length > 0 || pedirBackup || voltas.length > 0 || vagasComFila.length > 0 || sumidos.length > 0) && (
        <Grupo titulo="Lembretes">
          <div className="card list">
            {sumidos.length > 0 && (
              <button className="list-item" onClick={() => abrirSheet(() => <SumidosSheet />)}>
                <div className="icon-tile" style={{ color: 'var(--danger)' }}>
                  <HeartHandshake size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{sumidos.length === 1 ? `${sumidos[0].aluno.nome} está faltando` : `${sumidos.length} alunos faltando seguido`}</div>
                  <div className="small muted">3 faltas seguidas ou mais · mande um "sentimos sua falta"</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {voltas.map((a) => (
              <button key={a.id} className="list-item" onClick={() => abrirAluno(a.id)}>
                <div className="icon-tile">
                  <Play size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{a.nome} volta do trancamento</div>
                  <div className="small muted">Previsto para {a.trancamento.ate === h ? 'hoje' : fmtData(a.trancamento.ate)} · abra a ficha para destrancar</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            ))}
            {vagasComFila.map(({ turma, fila, vagas }) => (
              <button key={turma.id} className="list-item" onClick={() => abrirSheet(() => <TurmaDetalhe id={turma.id} />)}>
                <div className="icon-tile">
                  <ListOrdered size={18} />
                </div>
                <div className="grow">
                  <div className="bold">Vaga na turma {turma.nome}</div>
                  <div className="small muted">
                    {vagas === Infinity ? 'Turma sem limite' : `${vagas} vaga(s)`} · {fila.length} na lista de espera
                  </div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            ))}
            {pedirBackup && (
              <button className="list-item" onClick={() => navegar('ajustes', { secao: 'backup' })}>
                <div className="icon-tile">
                  <HardDriveDownload size={18} />
                </div>
                <div className="grow">
                  <div className="bold">Fazer o backup da semana</div>
                  <div className="small muted">{diasSemBackup === null ? 'Você ainda não guardou nenhuma cópia fora do aparelho' : `Último backup há ${diasSemBackup} dias`}</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {repPend.length > 0 && (
              <button className="list-item" onClick={() => navegar('aulas', { aba: 'reposicoes' })}>
                <div className="icon-tile">
                  <RotateCcw size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{repPend.length} reposição(ões) para marcar</div>
                  <div className="small muted">{repVencendo.length > 0 ? `${repVencendo.length} vence(m) nos próximos 7 dias` : 'Combine o dia com os alunos'}</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
            {expRetorno.length > 0 && (
              <button className="list-item" onClick={() => navegar('aulas', { aba: 'extras', filtro: 'retorno' })}>
                <div className="icon-tile">
                  <Sparkles size={18} />
                </div>
                <div className="grow">
                  <div className="bold">{expRetorno.length} aula(s) experimental(is) para dar retorno</div>
                  <div className="small muted">Fizeram a aula e ainda não matricularam</div>
                </div>
                <ChevronRight size={18} className="faint" />
              </button>
            )}
          </div>
        </Grupo>
      )}

      </div>
      </div>

      {state.turmas.length === 0 && (
        <button className="opcao" onClick={() => abrirSheet(() => <TurmaForm />)}>
          <span className="icon-tile">
            <Users size={20} />
          </span>
          <span className="grow">
            <span className="opcao-titulo">Cadastrar turmas</span>
            <span className="opcao-sub">Para fazer chamada e controlar reposições</span>
          </span>
        </button>
      )}
    </div>
  )
}
