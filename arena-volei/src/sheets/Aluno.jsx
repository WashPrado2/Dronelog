import { useState } from 'react'
import { CalendarPlus, Pencil, QrCode, Receipt, RotateCcw, Trash2, UserCheck, UserX, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet } from '../components/ui.jsx'
import { Pagina } from '../components/Pagina.jsx'
import { aulasPorSemana, ocupacaoSessao, situacaoAluno, statusReposicao } from '../lib/domain.js'
import { FORMAS_PAGAMENTO, formaLabel, nivelLabel } from '../lib/constants.js'
import { addDias, DIAS_SEMANA, fmtBRL, fmtData, fmtDataCurta, fmtTelefone, hoje } from '../lib/utils.js'
import { BadgeSituacao, BotaoLembrete, ReceberMensalidade, ReciboSheet } from './Mensalidade.jsx'
import { AgendarReposicao, BadgeReposicao, ReposicaoForm } from './Reposicao.jsx'
import { PixSheet } from './Pix.jsx'

export function descricaoTurma(t) {
  if (!t) return 'Turma removida'
  return `${(t.dias || []).map((d) => DIAS_SEMANA[d]).join('/')} ${t.hora}`
}

export function AlunoForm({ alunoId, inicial = {}, onSalvo }) {
  const { state, salvarAluno, receberMensalidade } = useArena()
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
          dataInicio: hoje(),
          status: 'ativo',
          obs: ''
        }
  )
  // primeira mensalidade (só no cadastro)
  const [primeira, setPrimeira] = useState('agora')
  const [forma, setForma] = useState('pix')
  const [pagoAte, setPagoAte] = useState(addDias(hoje(), 30))
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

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
    if (!f.dataInicio) e.inicio = 'Informe quando começou.'
    setErros(e)
    if (Object.keys(e).length) return
    const dados = { ...f, nome: f.nome.trim() }
    if (!existente && primeira === 'pago_ate') dados.pagoAte = pagoAte
    const id = salvarAluno(dados)
    if (!existente && primeira === 'agora' && Number(f.valorMensalidade) > 0) {
      receberMensalidade({ alunoId: id, valor: f.valorMensalidade, forma, data: hoje() })
    }
    avisar(existente ? 'Aluno atualizado' : primeira === 'agora' ? 'Aluno cadastrado e primeira mensalidade recebida' : 'Aluno cadastrado')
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
          <input id="aluno-nome" className={`input ${erros.nome ? 'invalid' : ''}`} value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Nome completo" />
        </Field>
        <div className="grid-2">
          <Field label="Telefone / WhatsApp">
            <input id="aluno-tel" className="input" inputMode="tel" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(11) 99999-9999" />
          </Field>
          <Field label="Nascimento">
            <input id="aluno-nasc" type="date" className="input" value={f.nascimento || ''} onChange={(e) => set('nascimento', e.target.value)} />
          </Field>
        </div>
        <Field label="Plano">
          <Chips options={[...config.planos.map((p) => ({ id: p.id, label: `${p.nome} · ${fmtBRL(p.valor)}` })), { id: '', label: 'Personalizado' }]} value={f.planoId || ''} onChange={escolherPlano} />
        </Field>
        <div className="grid-2">
          <Field label="Mensalidade" hint="Altere para dar desconto">
            <MoneyInput value={f.valorMensalidade} onChange={(v) => set('valorMensalidade', v)} />
          </Field>
          <Field label="Começou em" error={erros.inicio}>
            <input id="aluno-inicio" type="date" className="input" value={f.dataInicio || ''} onChange={(e) => set('dataInicio', e.target.value)} />
          </Field>
        </div>

        {!existente && (
          <div className="card card-pad stack-sm">
            <div className="card-title">Primeira mensalidade</div>
            <Chips
              options={[
                { id: 'agora', label: 'Receber agora' },
                { id: 'pago_ate', label: 'Já está paga' },
                { id: 'depois', label: 'Ainda não pagou' }
              ]}
              value={primeira}
              onChange={setPrimeira}
            />
            {primeira === 'agora' && (
              <>
                <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />
                <div className="small muted">
                  Recebe {fmtBRL(f.valorMensalidade)} hoje. Próximo vencimento em {fmtData(addDias(hoje(), Number(config.mensalidade.cicloDias) || 30))}.
                </div>
              </>
            )}
            {primeira === 'pago_ate' && (
              <Field label="Próximo vencimento" hint="Para quem já pagou fora do app (ex.: aluno antigo).">
                <input id="aluno-pago-ate" type="date" className="input" value={pagoAte} onChange={(e) => setPagoAte(e.target.value)} />
              </Field>
            )}
            {primeira === 'depois' && <div className="small muted">A mensalidade fica vencendo em {fmtData(f.dataInicio)} até você registrar o pagamento.</div>}
          </div>
        )}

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
        {existente && (
          <Field label="Vencimento base" hint="Use só para corrigir o vencimento de quem pagou fora do app. Pagamentos registrados aqui sempre valem mais.">
            <input id="aluno-pago-ate-edit" type="date" className="input" value={f.pagoAte || ''} onChange={(e) => set('pagoAte', e.target.value)} />
          </Field>
        )}
        <Field label="Observações">
          <textarea id="aluno-obs" className="input" rows={2} value={f.obs} onChange={(e) => set('obs', e.target.value)} placeholder="Ex.: desconto de irmão, restrição médica..." />
        </Field>
      </div>
    </Sheet>
  )
}

/** Ficha do aluno: abre como página (com voltar) ou como janela. */
export function AlunoDetalhe({ id, pagina = false }) {
  const { state, salvarAluno, excluirAluno, excluirLancamento } = useArena()
  const { abrirSheet, fecharSheet, voltar, avisar } = useUi()
  const Moldura = pagina ? Pagina : Sheet
  const fechar = pagina ? voltar : () => fecharSheet()
  const a = state.alunos.find((x) => x.id === id)
  if (!a) return <Moldura title="Aluno" onClose={fechar}><p className="muted">Aluno não encontrado.</p></Moldura>

  const h = hoje()
  const s = situacaoAluno(a, state.lancamentos, state.config, h)
  const plano = state.config.planos.find((p) => p.id === a.planoId)
  const turmas = (a.turmaIds || []).map((tid) => state.turmas.find((t) => t.id === tid)).filter(Boolean)
  const reposicoes = state.reposicoes.filter((r) => r.alunoId === a.id).sort((x, y) => (y.faltaData || '').localeCompare(x.faltaData || ''))
  const ativas = reposicoes.filter((r) => ['pendente', 'agendada'].includes(statusReposicao(r, h)))
  const totalPago = s.pagamentos.reduce((t, p) => t + Number(p.valor), 0)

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
    <Moldura title={a.nome} subtitle={plano ? `${plano.nome} · ${fmtBRL(a.valorMensalidade)}` : fmtBRL(a.valorMensalidade)} onClose={fechar}>
      <div className="stack">
        {/* situação da mensalidade */}
        <div className={`venc-card ${s.status}`}>
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div>
              <div className="stat-label">{s.status === 'vencida' ? 'Venceu em' : 'Próximo vencimento'}</div>
              <div className="stat-value lg">{fmtData(s.vencimento)}</div>
            </div>
            <BadgeSituacao s={s} />
          </div>
          <div className="small muted" style={{ marginTop: 6 }}>
            {s.ultimoPagamento
              ? `Último pagamento: ${fmtData(s.ultimoPagamento.data)} · ${formaLabel(s.ultimoPagamento.forma)} · ${fmtBRL(s.ultimoPagamento.valor)}`
              : 'Nenhum pagamento registrado ainda.'}
            {a.ultimoLembrete && ` · Lembrete enviado em ${fmtDataCurta(a.ultimoLembrete)}`}
          </div>
          {a.status === 'ativo' && (
            <div className="row wrap" style={{ marginTop: 12 }}>
              <button className="btn btn-success btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={a.id} />)}>
                <Wallet size={15} /> Receber {s.valorEmAberto > 0 ? fmtBRL(s.valorEmAberto) : 'mensalidade'}
              </button>
              {a.telefone && s.status !== 'em_dia' && <BotaoLembrete aluno={a} s={s} />}
              <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <PixSheet valor={s.valorEmAberto || a.valorMensalidade} subtitulo={a.nome} identificador={'MENS' + a.id.replace(/[^A-Za-z0-9]/g, '').slice(-10)} />)}>
                <QrCode size={15} /> Pix
              </button>
            </div>
          )}
        </div>

        <div className="card card-pad">
          {a.telefone && <KV k="Telefone" v={fmtTelefone(a.telefone)} />}
          {a.dataInicio && <KV k="Aluno desde" v={fmtData(a.dataInicio)} />}
          {a.nascimento && <KV k="Nascimento" v={fmtData(a.nascimento)} />}
          <KV k="Frequência (30 dias)" v={`${presentes} presença(s) · ${faltas} falta(s)`} />
          <KV k="Total já pago" v={fmtBRL(totalPago)} />
          {a.obs && <KV k="Obs." v={a.obs} />}
        </div>

        <div>
          <div className="section-title">Pagamentos</div>
          <div className="card list">
            {s.pagamentos.length === 0 && <div className="list-item small muted">Nenhum pagamento registrado</div>}
            {s.pagamentos.slice(0, 12).map((p) => (
              <div key={p.id} className="list-item">
                <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minWidth: 0 }} onClick={() => abrirSheet(() => <ReciboSheet lancamentoId={p.id} />)}>
                  <div className="bold num">
                    {fmtDataCurta(p.ref.de)} a {fmtDataCurta(addDias(p.ref.ate, -1))}
                    {p.ref.meses > 1 ? ` · ${p.ref.meses} meses` : ''}
                  </div>
                  <div className="small muted">
                    Pago em {fmtData(p.data)} · {formaLabel(p.forma)}
                  </div>
                </button>
                <div className="bold num tone-success">{fmtBRL(p.valor)}</div>
                <button
                  className="icon-btn plain"
                  aria-label="Apagar pagamento"
                  title="Apagar pagamento"
                  onClick={() =>
                    abrirSheet(() => (
                      <ConfirmSheet
                        title="Apagar este pagamento?"
                        message="Ele sai do caixa e o vencimento do aluno volta para a data anterior. Use quando o pagamento foi lançado por engano."
                        confirmLabel="Apagar"
                        danger
                        onConfirm={() => {
                          excluirLancamento(p.id)
                          avisar('Pagamento apagado')
                        }}
                      />
                    ))
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="section-title">Turmas</div>
          <div className="card list">
            {turmas.length === 0 && <div className="list-item small muted">Sem turma</div>}
            {turmas.map((t) => (
              <div key={t.id} className="list-item">
                <div className="grow">
                  <div className="bold">{t.nome}</div>
                  <div className="small muted">{[descricaoTurma(t), state.config.quadras.find((q) => q.id === t.quadraId)?.nome, t.professor].filter(Boolean).join(' · ')}</div>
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

        <div className="row wrap">
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <AlunoForm alunoId={a.id} />)}>
            <Pencil size={15} /> Editar
          </button>
          {ativas.length === 0 && a.status === 'ativo' && turmas.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <ReposicaoForm alunoId={a.id} aviso />)}>
              <CalendarPlus size={15} /> Vai faltar
            </button>
          )}
          {a.status === 'ativo' ? (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Inativar aluno?"
                    message="O aluno sai das chamadas e dos avisos de vencimento. O histórico de pagamentos é mantido e você pode reativar depois."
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
                  message="Apaga o cadastro e as reposições. Pagamentos já recebidos continuam no caixa. Se ele apenas parou, prefira inativar."
                  confirmLabel="Excluir"
                  danger
                  fechar={pagina ? 1 : 2}
                  onConfirm={() => {
                    excluirAluno(a.id)
                    avisar('Aluno excluído')
                    if (pagina) voltar()
                  }}
                />
              ))
            }
          >
            <Trash2 size={15} /> Excluir
          </button>
        </div>
        {ativas.length > 0 && (
          <div className="small muted row">
            <RotateCcw size={14} /> {ativas.length} reposição(ões) em aberto
          </div>
        )}
        {!a.telefone && (
          <div className="small muted row">
            <Receipt size={14} /> Cadastre o WhatsApp para mandar lembretes e recibos.
          </div>
        )}
      </div>
    </Moldura>
  )
}
