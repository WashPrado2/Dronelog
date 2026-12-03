import { useMemo, useState } from 'react'
import { Ban, CheckCircle2, Pencil, Trash2, UserPlus, XCircle } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Segmented, Sheet, WhatsAppButton } from '../components/ui.jsx'
import { FORMAS_PAGAMENTO, ORIGENS_LEAD, nivelLabel } from '../lib/constants.js'
import { cancelamentoDa, descricaoExtra, ocupacaoSessao, proximasDatasDaTurma, situacaoPagamento, turmaOcorreEm } from '../lib/domain.js'
import { DIAS_SEMANA, fmtBRL, fmtDiaSemanaData, hoje, primeiroNome } from '../lib/utils.js'
import { BadgePagamento } from './Aluguel.jsx'
import { AlunoForm } from './Aluno.jsx'
import { PagamentoSheet } from './Pagamento.jsx'
import { ReciboSheet } from './Mensalidade.jsx'

export function BadgeExtra({ status }) {
  const map = { agendada: ['info', 'Agendada'], compareceu: ['success', 'Compareceu'], faltou: ['danger', 'Faltou'], cancelada: ['neutral', 'Cancelada'] }
  const [tone, label] = map[status] || ['neutral', status]
  return <Badge tone={tone}>{label}</Badge>
}

/** Agendar aula experimental (para quem quer conhecer) ou avulsa (paga por aula). */
export function ExtraForm({ extraId, inicial = {} }) {
  const { state, salvarExtra, registrarPagamento } = useArena()
  const { fecharSheet, trocarSheet, avisar } = useUi()
  const [pagouAgora, setPagouAgora] = useState('agora')
  const [forma, setForma] = useState('pix')
  const { config } = state
  const existente = extraId ? state.extras.find((e) => e.id === extraId) : null
  const tipoInicial = inicial.tipo || 'experimental'
  const [f, setF] = useState(() =>
    existente
      ? { ...existente }
      : {
          tipo: tipoInicial,
          nome: '',
          telefone: '',
          turmaId: inicial.turmaId || '',
          data: inicial.data || '',
          valor: tipoInicial === 'experimental' ? config.precoAulaExperimental : config.precoAulaAvulsa,
          origem: '',
          obs: ''
        }
  )
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const turma = state.turmas.find((t) => t.id === f.turmaId)
  const datas = useMemo(() => (turma ? proximasDatasDaTurma(turma, hoje(), 6) : []), [turma])
  const oc = turma && f.data ? ocupacaoSessao(state, turma, f.data) : null

  const trocarTipo = (tipo) => setF((p) => ({ ...p, tipo, valor: existente ? p.valor : tipo === 'experimental' ? config.precoAulaExperimental : config.precoAulaAvulsa }))

  const salvar = () => {
    const e = {}
    if (!f.nome.trim()) e.nome = 'Informe o nome.'
    if (!f.turmaId) e.turma = 'Escolha a turma.'
    if (!f.data) e.data = 'Escolha a data.'
    else if (turma && !turmaOcorreEm(turma, f.data)) e.data = `Essa turma não tem aula neste dia (${DIAS_SEMANA[new Date(f.data + 'T12:00').getDay()]}).`
    else if (turma && cancelamentoDa(state, turma.id, f.data)) e.data = 'A aula deste dia foi cancelada.'
    setErros(e)
    if (Object.keys(e).length) return
    const item = { ...f, nome: f.nome.trim() }
    const id = salvarExtra(item)
    if (!existente && Number(f.valor) > 0 && pagouAgora === 'agora') {
      const l = registrarPagamento({ ref: { tipo: 'extra', id }, valor: f.valor, forma, data: hoje(), categoria: f.tipo === 'experimental' ? 'experimental' : 'avulsa', descricao: descricaoExtra(item) })
      return trocarSheet(() => <ReciboSheet lancamentoId={l.id} novo />)
    }
    avisar(existente ? 'Aula atualizada' : f.tipo === 'experimental' ? 'Aula experimental agendada' : 'Aula avulsa agendada')
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar aula' : f.tipo === 'experimental' ? 'Aula experimental' : 'Aula avulsa'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={salvar}>
            {existente ? 'Salvar' : 'Agendar'}
          </button>
        </>
      }
    >
      <div className="stack">
        <Segmented
          options={[
            { id: 'experimental', label: 'Experimental' },
            { id: 'avulsa', label: 'Avulsa' }
          ]}
          value={f.tipo}
          onChange={trocarTipo}
        />
        <div className="small muted" style={{ marginTop: -4 }}>
          {f.tipo === 'experimental' ? 'Para quem quer conhecer a arena antes de virar mensalista.' : 'Para quem paga por aula, sem plano mensal.'}
        </div>
        <Field label="Nome *" error={erros.nome}>
          <input className={`input ${erros.nome ? 'invalid' : ''}`} value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Nome do aluno" />
        </Field>
        <Field label="Telefone / WhatsApp">
          <input className="input" inputMode="tel" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(11) 99999-9999" />
        </Field>
        <Field label="Turma *" error={erros.turma}>
          <select className={`input ${erros.turma ? 'invalid' : ''}`} value={f.turmaId} onChange={(e) => setF((p) => ({ ...p, turmaId: e.target.value, data: '' }))}>
            <option value="">Escolha...</option>
            {state.turmas
              .filter((t) => t.ativa)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} · {(t.dias || []).map((d) => DIAS_SEMANA[d]).join('/')} {t.hora} · {nivelLabel(t.nivel)}
                </option>
              ))}
          </select>
        </Field>
        {turma && (
          <Field label="Data *" error={erros.data}>
            <Chips options={datas.map((d) => ({ id: d, label: fmtDiaSemanaData(d) }))} value={f.data} onChange={(v) => set('data', v)} />
            <input type="date" className="input" value={f.data} onChange={(e) => set('data', e.target.value)} />
          </Field>
        )}
        {oc && oc.capacidade > 0 && oc.vagas <= 0 && <Alert>Esta aula já está cheia ({oc.total}/{oc.capacidade}).</Alert>}
        <Field label="Valor" hint={Number(f.valor) === 0 ? 'Gratuita' : undefined}>
          <MoneyInput value={f.valor} onChange={(v) => set('valor', v)} />
        </Field>
        {!existente && Number(f.valor) > 0 && (
          <div className="card card-pad stack-sm">
            <div className="card-title">Pagamento</div>
            <Chips
              options={[
                { id: 'agora', label: 'Pagou agora' },
                { id: 'depois', label: 'Paga depois' }
              ]}
              value={pagouAgora}
              onChange={setPagouAgora}
            />
            {pagouAgora === 'agora' && <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />}
          </div>
        )}
        {f.tipo === 'experimental' && (
          <Field label="Como conheceu a arena?">
            <Chips options={ORIGENS_LEAD} value={f.origem} onChange={(v) => set('origem', f.origem === v ? '' : v)} />
          </Field>
        )}
        <Field label="Observações">
          <textarea className="input" rows={2} value={f.obs} onChange={(e) => set('obs', e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}

export function ExtraDetalhe({ id }) {
  const { state, idx, salvarExtra, excluirExtra } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const e = state.extras.find((x) => x.id === id)
  if (!e) return <Sheet title="Aula" onClose={() => fecharSheet()}><p className="muted">Registro não encontrado.</p></Sheet>
  const turma = state.turmas.find((t) => t.id === e.turmaId)
  const sit = situacaoPagamento(e.valor, idx.get(e.id) || 0)
  const convertido = e.alunoId && state.alunos.find((a) => a.id === e.alunoId)
  const exp = e.tipo === 'experimental'

  const msg =
    e.status === 'agendada'
      ? `Olá ${primeiroNome(e.nome)}! Confirmando sua aula ${exp ? 'experimental' : 'avulsa'} na ${state.config.nomeArena}: ${fmtDiaSemanaData(e.data)} às ${turma?.hora || ''} (turma ${turma?.nome || ''}). Venha com roupa leve e traga água. Até lá! 🏐`
      : exp
        ? `Olá ${primeiroNome(e.nome)}! Obrigado por fazer a aula experimental na ${state.config.nomeArena}. O que achou? Posso te passar os planos e horários para começar? 🏐`
        : `Olá ${primeiroNome(e.nome)}!`

  return (
    <Sheet
      title={e.nome}
      subtitle={`${exp ? 'Aula experimental' : 'Aula avulsa'} · ${fmtDiaSemanaData(e.data)} ${turma?.hora || ''}`}
      onClose={() => fecharSheet()}
      footer={
        sit.restante > 0 && e.status !== 'cancelada' ? (
          <button
            className="btn btn-success"
            onClick={() =>
              abrirSheet(() => (
                <PagamentoSheet
                  titulo="Receber aula"
                  subtitulo={e.nome}
                  valorSugerido={sit.restante}
                  restante={sit.restante}
                  refItem={{ tipo: 'extra', id: e.id }}
                  categoria={exp ? 'experimental' : 'avulsa'}
                  descricao={descricaoExtra(e)}
                />
              ))
            }
          >
            Receber {fmtBRL(sit.restante)}
          </button>
        ) : null
      }
    >
      <div className="stack">
        <div className="row wrap">
          <BadgeExtra status={e.status} />
          {Number(e.valor) > 0 ? <BadgePagamento status={sit.status} /> : <Badge>Gratuita</Badge>}
          {convertido && <Badge tone="success">Virou mensalista</Badge>}
        </div>
        <div className="card card-pad">
          <KV k="Turma" v={turma ? `${turma.nome} (${nivelLabel(turma.nivel)})` : '—'} />
          <KV k="Data" v={`${fmtDiaSemanaData(e.data)} ${turma?.hora || ''}`} />
          {e.telefone && <KV k="Telefone" v={e.telefone} />}
          {Number(e.valor) > 0 && <KV k="Valor" v={fmtBRL(e.valor)} />}
          {e.origem && <KV k="Como conheceu" v={ORIGENS_LEAD.find((o) => o.id === e.origem)?.label} />}
          {e.obs && <KV k="Obs." v={e.obs} />}
        </div>

        {e.status === 'agendada' && (
          <div className="grid-2">
            <button className="btn btn-success" onClick={() => { salvarExtra({ ...e, status: 'compareceu' }); avisar('Presença registrada') }}>
              <CheckCircle2 size={17} /> Compareceu
            </button>
            <button className="btn btn-secondary" onClick={() => { salvarExtra({ ...e, status: 'faltou' }); avisar('Falta registrada') }}>
              <XCircle size={17} /> Faltou
            </button>
          </div>
        )}

        {exp && !convertido && e.status !== 'cancelada' && (
          <Alert tone="success">
            <div className="stack-sm">
              <div>Gostou da aula? Transforme em aluno mensalista com os dados já preenchidos.</div>
              <button
                className="btn btn-primary btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() =>
                  abrirSheet(() => (
                    <AlunoForm
                      inicial={{ nome: e.nome, telefone: e.telefone, turmaId: e.turmaId }}
                      onSalvo={(alunoId) => salvarExtra({ ...e, alunoId, status: e.status === 'agendada' ? 'compareceu' : e.status })}
                    />
                  ))
                }
              >
                <UserPlus size={15} /> Matricular como mensalista
              </button>
            </div>
          </Alert>
        )}

        <div className="row wrap">
          {e.telefone && <WhatsAppButton telefone={e.telefone} texto={msg} label={e.status === 'agendada' ? 'Confirmar no WhatsApp' : 'WhatsApp'} />}
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <ExtraForm extraId={e.id} />)}>
            <Pencil size={15} /> Editar
          </button>
          {e.status !== 'agendada' && e.status !== 'cancelada' && (
            <button className="btn btn-secondary btn-sm" onClick={() => salvarExtra({ ...e, status: 'agendada' })}>
              Voltar p/ agendada
            </button>
          )}
          {e.status !== 'cancelada' && (
            <button className="btn btn-secondary btn-sm" onClick={() => { salvarExtra({ ...e, status: 'cancelada' }); avisar('Aula cancelada') }}>
              <Ban size={15} /> Cancelar
            </button>
          )}
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir registro?"
                  message="Apaga a aula e os pagamentos ligados a ela."
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirExtra(e.id)
                    avisar('Registro excluído', 'ok', { desfazer: true })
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
