import { useMemo, useState } from 'react'
import { Ban, CalendarClock, Globe, Pencil, Repeat, Trash2, Undo2 } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet, WhatsAppButton } from '../components/ui.jsx'
import { FORMAS_PAGAMENTO, formaLabel } from '../lib/constants.js'
import { conflitosQuadra, descricaoAluguel, precoSugeridoAluguel, situacaoPagamento } from '../lib/domain.js'
import { addDias, fmtBRL, fmtData, fmtDiaSemanaData, fmtDuracao, hoje, horaParaMin, minParaHora, newId, primeiroNome } from '../lib/utils.js'
import { PagamentoSheet } from './Pagamento.jsx'

export const DURACOES = [
  { id: 60, label: '1h' },
  { id: 90, label: '1h30' },
  { id: 120, label: '2h' },
  { id: 180, label: '3h' },
  { id: 240, label: '4h' }
]

export function horariosDoDia(config, passo = 30) {
  const out = []
  for (let m = horaParaMin(config.abertura); m < horaParaMin(config.fechamento); m += passo) out.push(minParaHora(m))
  return out
}

export function tipoQuadraLabel(tipo) {
  return tipo === 'externa' ? 'Externa' : 'Coberta'
}

export function AluguelForm({ aluguelId, inicial = {} }) {
  const { state, salvarAlugueis, registrarPagamento } = useArena()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const existente = aluguelId ? state.alugueis.find((a) => a.id === aluguelId) : null
  const [f, setF] = useState(() =>
    existente
      ? { ...existente }
      : { cliente: '', telefone: '', data: inicial.data || hoje(), hora: inicial.hora || '08:00', duracao: 60, quadraId: inicial.quadraId || config.quadras[0].id, valor: '', obs: '' }
  )
  const [valorManual, setValorManual] = useState(!!existente)
  const [repetir, setRepetir] = useState(false)
  const [semanas, setSemanas] = useState(4)
  const [sinal, setSinal] = useState('')
  const [formaSinal, setFormaSinal] = useState('pix')
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const sugerido = precoSugeridoAluguel(config, f.quadraId, f.data, f.duracao)
  const valor = valorManual ? f.valor : sugerido
  const inicio = horaParaMin(f.hora)
  const fim = inicio + Number(f.duracao)
  const conflitos = conflitosQuadra(state, { quadraId: f.quadraId, data: f.data, inicio, fim, ignorarAluguelId: existente?.id })
  const passaDoHorario = fim > horaParaMin(config.fechamento)

  // Para as outras quadras no mesmo horário, mostra quais estão livres
  const livres = useMemo(
    () => config.quadras.filter((q) => conflitosQuadra(state, { quadraId: q.id, data: f.data, inicio, fim, ignorarAluguelId: existente?.id }).length === 0).map((q) => q.id),
    [state, f.data, inicio, fim, existente?.id, config.quadras]
  )

  const salvar = () => {
    const e = {}
    if (!f.cliente.trim()) e.cliente = 'Informe o nome de quem está alugando.'
    if (!f.data) e.data = 'Informe a data.'
    if (!(Number(valor) >= 0)) e.valor = 'Valor inválido.'
    if (conflitos.length) e.conflito = true
    setErros(e)
    if (Object.keys(e).length) return

    const base = { ...f, cliente: f.cliente.trim(), valor: Number(valor) }
    if (existente || !repetir) {
      const item = existente ? base : { ...base, id: newId() }
      salvarAlugueis([item])
      if (!existente && Number(sinal) > 0) {
        registrarPagamento({ ref: { tipo: 'aluguel', id: item.id }, valor: sinal, forma: formaSinal, data: hoje(), categoria: 'aluguel', descricao: descricaoAluguel(item, config) + ' (sinal)' })
      }
      avisar(existente ? 'Reserva atualizada' : 'Quadra reservada')
      return fecharSheet()
    }

    // Reserva fixa semanal: cria uma por semana e pula datas com conflito
    const grupoId = newId()
    const lista = []
    const puladas = []
    for (let i = 0; i < semanas; i++) {
      const data = addDias(f.data, i * 7)
      const c = conflitosQuadra(state, { quadraId: f.quadraId, data, inicio, fim })
      if (c.length) {
        puladas.push(data)
        continue
      }
      lista.push({ ...base, id: newId(), data, grupoId, valor: valorManual ? Number(valor) : precoSugeridoAluguel(config, f.quadraId, data, f.duracao) })
    }
    salvarAlugueis(lista)
    if (Number(sinal) > 0 && lista[0]) {
      registrarPagamento({ ref: { tipo: 'aluguel', id: lista[0].id }, valor: sinal, forma: formaSinal, data: hoje(), categoria: 'aluguel', descricao: descricaoAluguel(lista[0], config) + ' (sinal)' })
    }
    avisar(`${lista.length} reservas criadas${puladas.length ? ` · ${puladas.length} data(s) pulada(s) por conflito` : ''}`)
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar reserva' : 'Alugar quadra'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={salvar} disabled={conflitos.length > 0}>
            {existente ? 'Salvar' : 'Reservar'}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Cliente *" error={erros.cliente}>
          <input className={`input ${erros.cliente ? 'invalid' : ''}`} value={f.cliente} onChange={(e) => set('cliente', e.target.value)} placeholder="Nome de quem alugou" list="clientes-anteriores" />
          <datalist id="clientes-anteriores">
            {[...new Set(state.alugueis.map((a) => a.cliente))].slice(0, 50).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Telefone / WhatsApp">
          <input
            className="input"
            inputMode="tel"
            value={f.telefone}
            onChange={(e) => set('telefone', e.target.value)}
            onBlur={() => {
              if (!f.telefone) {
                const anterior = state.alugueis.find((a) => a.cliente === f.cliente && a.telefone)
                if (anterior) set('telefone', anterior.telefone)
              }
            }}
            placeholder="(11) 99999-9999"
          />
        </Field>
        <div className="grid-2">
          <Field label="Data *" error={erros.data}>
            <input type="date" className="input" value={f.data} onChange={(e) => set('data', e.target.value)} />
          </Field>
          <Field label="Início">
            <select className="input" value={f.hora} onChange={(e) => set('hora', e.target.value)}>
              {horariosDoDia(config).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
        </div>
        {f.data && <div className="small muted" style={{ marginTop: -6 }}>{fmtDiaSemanaData(f.data)} · termina às {minParaHora(fim)}</div>}
        <Field label="Duração">
          <Chips options={DURACOES} value={Number(f.duracao)} onChange={(v) => set('duracao', v)} />
        </Field>
        <Field label="Quadra">
          <Chips
            options={config.quadras.map((q) => ({ id: q.id, label: `${q.nome} · ${tipoQuadraLabel(q.tipo)}${livres.includes(q.id) ? '' : ' (ocupada)'}` }))}
            value={f.quadraId}
            onChange={(v) => set('quadraId', v)}
          />
        </Field>
        {conflitos.length > 0 && (
          <Alert tone="danger">
            Horário ocupado nesta quadra: {conflitos.map((c) => c.texto).join('; ')}.
            {livres.length > 0 && ` Livres neste horário: ${config.quadras.filter((q) => livres.includes(q.id)).map((q) => q.nome).join(', ')}.`}
          </Alert>
        )}
        {passaDoHorario && <Alert>Termina depois do horário de fechamento ({config.fechamento}).</Alert>}
        <Field
          label="Valor total"
          error={erros.valor}
          hint={valorManual ? <button className="btn btn-ghost btn-sm" style={{ padding: '2px 0' }} onClick={() => setValorManual(false)}>Usar preço da tabela ({fmtBRL(sugerido)})</button> : 'Preço da tabela (pode alterar)'}
        >
          <MoneyInput
            value={valor}
            onChange={(v) => {
              setValorManual(true)
              set('valor', v)
            }}
          />
        </Field>

        {!existente && (
          <>
            <label className="check">
              <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} />
              <span>
                <b>Horário fixo semanal</b>
                <div className="small muted">Repete a reserva no mesmo dia e horário nas próximas semanas.</div>
              </span>
            </label>
            {repetir && (
              <Field label="Quantas semanas (contando esta)?">
                <Chips options={[2, 4, 8, 12].map((n) => ({ id: n, label: `${n} semanas` }))} value={semanas} onChange={setSemanas} />
              </Field>
            )}
            <div className="card card-pad stack-sm">
              <div className="bold small">Sinal / pagamento antecipado (opcional)</div>
              <MoneyInput value={sinal} onChange={setSinal} />
              {Number(sinal) > 0 && <Chips options={FORMAS_PAGAMENTO} value={formaSinal} onChange={setFormaSinal} />}
            </div>
          </>
        )}
        <Field label="Observações">
          <textarea className="input" rows={2} value={f.obs} onChange={(e) => set('obs', e.target.value)} placeholder="Ex.: levar bola, aniversário..." />
        </Field>
      </div>
    </Sheet>
  )
}

export function AluguelDetalhe({ id }) {
  const { state, idx, cancelarAluguel, reativarAluguel, excluirAluguel, confirmarPagamentoOnline } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const a = state.alugueis.find((x) => x.id === id)
  if (!a) return <Sheet title="Reserva" onClose={() => fecharSheet()}><p className="muted">Reserva não encontrada.</p></Sheet>

  const { config } = state
  const quadra = config.quadras.find((q) => q.id === a.quadraId)
  const sit = situacaoPagamento(a.valor, idx.get(a.id) || 0)
  const pagamentos = state.lancamentos.filter((l) => l.ref?.id === a.id)
  const fim = minParaHora(horaParaMin(a.hora) + Number(a.duracao))
  const cancelado = a.status === 'cancelado'
  const aguardando = a.status === 'aguardando'
  const doGrupo = a.grupoId ? state.alugueis.filter((x) => x.grupoId === a.grupoId && x.status !== 'cancelado' && x.data >= a.data) : []

  const msg =
    `Olá ${primeiroNome(a.cliente)}! Confirmando sua reserva na ${config.nomeArena}: ` +
    `${quadra?.nome || 'quadra'} — ${fmtDiaSemanaData(a.data)}, das ${a.hora} às ${fim}. ` +
    `Valor: ${fmtBRL(a.valor)}${sit.restante > 0 && sit.pago > 0 ? ` (falta ${fmtBRL(sit.restante)})` : ''}. Até lá! 🏐`

  return (
    <Sheet
      title={a.cliente}
      subtitle={`${quadra?.nome || 'Quadra'} · ${fmtDiaSemanaData(a.data)} · ${a.hora}–${fim}`}
      onClose={() => fecharSheet()}
      footer={
        aguardando ? (
          <button
            className="btn btn-success"
            onClick={() => {
              confirmarPagamentoOnline(a.id, a.online?.metodo === 'cartao' ? 'credito' : 'pix')
              avisar('Pagamento confirmado · reserva garantida')
            }}
          >
            Confirmar Pix de {fmtBRL(a.online?.valorCobrado)}
          </button>
        ) : !cancelado && sit.restante > 0 ? (
          <button
            className="btn btn-success"
            onClick={() =>
              abrirSheet(() => (
                <PagamentoSheet
                  titulo="Receber aluguel"
                  subtitulo={`${a.cliente} · ${fmtDiaSemanaData(a.data)}`}
                  valorSugerido={sit.restante}
                  restante={sit.restante}
                  refItem={{ tipo: 'aluguel', id: a.id }}
                  categoria="aluguel"
                  descricao={descricaoAluguel(a, config)}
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
          {a.origem === 'online' && <Badge tone="accent" icon={Globe}>Reserva online</Badge>}
          {aguardando ? <Badge tone="warning">Aguardando Pix</Badge> : cancelado ? <Badge tone="neutral">Cancelada</Badge> : <BadgePagamento status={sit.status} />}
          {a.grupoId && <Badge tone="info" icon={Repeat}>Horário fixo</Badge>}
          {a.data < hoje() && !cancelado && <Badge tone="neutral">Já aconteceu</Badge>}
        </div>
        {aguardando && (
          <Alert tone={a.online?.informouPagamento ? 'success' : 'warning'}>
            {a.online?.informouPagamento
              ? `O cliente avisou que já pagou ${fmtBRL(a.online?.valorCobrado)} por Pix. Confira no extrato do banco (código ${a.online?.txid}) e confirme.`
              : `Reserva feita pelo cliente na página. O horário fica separado até ${new Date(a.online?.expiraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} esperando o Pix de ${fmtBRL(a.online?.valorCobrado)}.`}
          </Alert>
        )}
        <div className="card card-pad">
          <KV k="Quadra" v={`${quadra?.nome || '—'} (${tipoQuadraLabel(quadra?.tipo)})`} />
          <KV k="Data" v={`${fmtDiaSemanaData(a.data)}/${a.data.slice(0, 4)}`} />
          <KV k="Horário" v={`${a.hora} às ${fim} (${fmtDuracao(Number(a.duracao))})`} />
          <KV k="Valor" v={fmtBRL(a.valor)} />
          <KV k="Pago" v={fmtBRL(sit.pago)} />
          {sit.restante > 0 && <KV k="Falta receber" v={<span className="tone-danger">{fmtBRL(sit.restante)}</span>} />}
          {a.telefone && <KV k="Telefone" v={a.telefone} />}
          {a.obs && <KV k="Obs." v={a.obs} />}
        </div>

        {pagamentos.length > 0 && (
          <div>
            <div className="section-title">Pagamentos</div>
            <div className="card list">
              {pagamentos.map((p) => (
                <div key={p.id} className="list-item">
                  <div className="grow small">
                    {fmtData(p.data)} · {formaLabel(p.forma)}
                  </div>
                  <div className="bold num tone-success">{fmtBRL(p.valor)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="row wrap">
          {a.telefone && <WhatsAppButton telefone={a.telefone} texto={msg} label="Enviar confirmação" />}
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <AluguelForm aluguelId={a.id} />)}>
            <Pencil size={15} /> Editar
          </button>
          {!cancelado ? (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Cancelar reserva?"
                    message={`A quadra fica livre neste horário. ${sit.pago > 0 ? `O valor já pago (${fmtBRL(sit.pago)}) continua no financeiro — exclua o pagamento se devolver o dinheiro.` : ''}`}
                    confirmLabel="Cancelar reserva"
                    danger
                    onConfirm={() => {
                      cancelarAluguel(a.id)
                      avisar('Reserva cancelada')
                    }}
                  />
                ))
              }
            >
              <Ban size={15} /> Cancelar
            </button>
          ) : (
            <button className="btn btn-secondary btn-sm" onClick={() => { reativarAluguel(a.id); avisar('Reserva reativada') }}>
              <Undo2 size={15} /> Reativar
            </button>
          )}
          {doGrupo.length > 1 && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Cancelar horário fixo?"
                    message={`Cancela esta e as próximas ${doGrupo.length - 1} reserva(s) deste horário fixo.`}
                    confirmLabel="Cancelar todas"
                    danger
                    onConfirm={() => {
                      doGrupo.forEach((x) => cancelarAluguel(x.id))
                      avisar(`${doGrupo.length} reservas canceladas`)
                    }}
                  />
                ))
              }
            >
              <CalendarClock size={15} /> Cancelar próximas
            </button>
          )}
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir reserva?"
                  message="Apaga a reserva e os pagamentos ligados a ela. Para manter o histórico, prefira cancelar."
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirAluguel(a.id)
                    avisar('Reserva excluída')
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

export function BadgePagamento({ status }) {
  if (status === 'pago') return <Badge tone="success">Pago</Badge>
  if (status === 'parcial') return <Badge tone="warning">Pago em parte</Badge>
  if (status === 'isento') return <Badge tone="neutral">Sem cobrança</Badge>
  return <Badge tone="danger">A receber</Badge>
}
