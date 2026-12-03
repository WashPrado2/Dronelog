// Aluguel de quadra como registro financeiro: quem alugou, quadra, dia, valor e o que já foi pago.
import { useState } from 'react'
import { Ban, Pencil, Receipt, Trash2, Undo2 } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Badge, Chips, ConfirmSheet, Field, KV, MoneyInput, Sheet } from '../components/ui.jsx'
import { CourtGlyph } from '../components/CourtGlyph.jsx'
import { FORMAS_PAGAMENTO, formaLabel, tipoQuadraLabel } from '../lib/constants.js'
import { descricaoAluguel, precoSugeridoAluguel, situacaoPagamento } from '../lib/domain.js'
import { fmtBRL, fmtData, fmtDiaSemanaData, fmtDuracao, hoje, horaParaMin, minParaHora } from '../lib/utils.js'
import { ReciboSheet } from './Mensalidade.jsx'
import { PagamentoSheet } from './Pagamento.jsx'

export { tipoQuadraLabel }

export const DURACOES = [
  { id: 60, label: '1h' },
  { id: 90, label: '1h30' },
  { id: 120, label: '2h' },
  { id: 180, label: '3h' }
]

export function horariosDoDia(config, passo = 30) {
  const out = []
  for (let m = horaParaMin(config.abertura); m < horaParaMin(config.fechamento); m += passo) out.push(minParaHora(m))
  return out
}

export function BadgePagamento({ status }) {
  if (status === 'pago') return <Badge tone="success">Pago</Badge>
  if (status === 'parcial') return <Badge tone="warning">Pago em parte</Badge>
  if (status === 'isento') return <Badge tone="neutral">Sem cobrança</Badge>
  return <Badge tone="danger">A receber</Badge>
}

export function AluguelForm({ aluguelId }) {
  const { state, salvarAluguel, registrarPagamento } = useArena()
  const { fecharSheet, trocarSheet, avisar } = useUi()
  const { config } = state
  const existente = aluguelId ? state.alugueis.find((a) => a.id === aluguelId) : null
  const [f, setF] = useState(() => (existente ? { ...existente } : { cliente: '', telefone: '', data: hoje(), hora: '', duracao: 60, quadraId: config.quadras[0].id, valor: '', obs: '' }))
  const [valorManual, setValorManual] = useState(!!existente)
  const [recebido, setRecebido] = useState('tudo')
  const [sinal, setSinal] = useState('')
  const [forma, setForma] = useState('pix')
  const [erro, setErro] = useState('')
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const sugerido = precoSugeridoAluguel(config, f.quadraId, f.data, f.duracao)
  const valor = valorManual ? f.valor : sugerido

  const salvar = () => {
    if (!(Number(valor) > 0)) return setErro('Informe o valor do aluguel.')
    if (!f.data) return setErro('Informe a data.')
    const item = salvarAluguel({ ...f, cliente: f.cliente.trim(), valor: Number(valor) })
    if (existente) {
      avisar('Aluguel atualizado')
      return fecharSheet()
    }
    const pago = recebido === 'tudo' ? Number(valor) : recebido === 'sinal' ? Number(sinal) : 0
    if (pago > 0) {
      const l = registrarPagamento({ ref: { tipo: 'aluguel', id: item.id }, valor: pago, forma, data: f.data <= hoje() ? f.data : hoje(), categoria: 'aluguel', descricao: descricaoAluguel(item, config) + (pago < valor ? ' (sinal)' : '') })
      return trocarSheet(() => <ReciboSheet lancamentoId={l.id} novo />)
    }
    avisar('Aluguel lançado · valor a receber')
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar aluguel' : 'Aluguel de quadra'}
      subtitle={existente ? undefined : 'Registre o aluguel e o pagamento'}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={salvar}>
            {existente ? 'Salvar' : 'Lançar aluguel'}
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Quadra">
          <div className="grid-2">
            {config.quadras.map((q) => (
              <button key={q.id} type="button" className={`court-opt ${f.quadraId === q.id ? 'on' : ''}`} onClick={() => set('quadraId', q.id)}>
                <CourtGlyph tipo={q.tipo} size={34} />
                <span className="grow">
                  <span className="bold" style={{ display: 'block' }}>{q.nome}</span>
                  <span className="tiny muted">{tipoQuadraLabel(q.tipo)}</span>
                </span>
              </button>
            ))}
          </div>
        </Field>
        <div className="grid-2">
          <Field label="Data">
            <input id="aluguel-data" type="date" className="input" value={f.data} onChange={(e) => set('data', e.target.value)} />
          </Field>
          <Field label="Início (opcional)">
            <select id="aluguel-hora" className="input" value={f.hora || ''} onChange={(e) => set('hora', e.target.value)}>
              <option value="">—</option>
              {horariosDoDia(config).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Duração">
          <Chips options={DURACOES} value={Number(f.duracao)} onChange={(v) => set('duracao', v)} />
        </Field>
        <Field
          label="Valor do aluguel"
          error={erro}
          hint={valorManual ? <button className="btn btn-ghost btn-sm" style={{ padding: '2px 0' }} onClick={() => setValorManual(false)}>Usar preço da tabela ({fmtBRL(sugerido)})</button> : `Tabela: ${fmtDiaSemanaData(f.data)} · ${fmtDuracao(Number(f.duracao))}`}
        >
          <MoneyInput value={valor} onChange={(v) => { setValorManual(true); set('valor', v); setErro('') }} />
        </Field>
        <div className="grid-2">
          <Field label="Cliente">
            <input id="aluguel-cliente" className="input" value={f.cliente} onChange={(e) => set('cliente', e.target.value)} placeholder="Quem alugou" list="clientes-anteriores" />
            <datalist id="clientes-anteriores">
              {[...new Set(state.alugueis.map((a) => a.cliente).filter(Boolean))].slice(0, 50).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="WhatsApp">
            <input
              id="aluguel-tel"
              className="input"
              inputMode="tel"
              value={f.telefone}
              onChange={(e) => set('telefone', e.target.value)}
              onFocus={() => {
                if (!f.telefone && f.cliente) {
                  const anterior = state.alugueis.find((a) => a.cliente === f.cliente && a.telefone)
                  if (anterior) set('telefone', anterior.telefone)
                }
              }}
              placeholder="Opcional"
            />
          </Field>
        </div>

        {!existente && (
          <div className="card card-pad stack-sm">
            <div className="card-title">Pagamento</div>
            <Chips
              options={[
                { id: 'tudo', label: 'Pagou tudo' },
                { id: 'sinal', label: 'Pagou sinal' },
                { id: 'nada', label: 'Vai pagar depois' }
              ]}
              value={recebido}
              onChange={setRecebido}
            />
            {recebido === 'sinal' && <MoneyInput value={sinal} onChange={setSinal} />}
            {recebido !== 'nada' && <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />}
          </div>
        )}
        <Field label="Observações">
          <input id="aluguel-obs" className="input" value={f.obs || ''} onChange={(e) => set('obs', e.target.value)} placeholder="Ex.: aniversário, empresa" />
        </Field>
      </div>
    </Sheet>
  )
}

export function AluguelDetalhe({ id }) {
  const { state, idx, cancelarAluguel, reativarAluguel, excluirAluguel } = useArena()
  const { abrirSheet, fecharSheet, avisar } = useUi()
  const a = state.alugueis.find((x) => x.id === id)
  if (!a) return <Sheet title="Aluguel" onClose={() => fecharSheet()}><p className="muted">Aluguel não encontrado.</p></Sheet>
  const { config } = state
  const quadra = config.quadras.find((q) => q.id === a.quadraId)
  const sit = situacaoPagamento(a.valor, idx.get(a.id) || 0)
  const pagamentos = state.lancamentos.filter((l) => l.ref?.id === a.id)
  const cancelado = a.status === 'cancelado'
  const horario = a.hora ? `${a.hora} às ${minParaHora(horaParaMin(a.hora) + Number(a.duracao))}` : fmtDuracao(Number(a.duracao))

  return (
    <Sheet
      title={a.cliente || 'Aluguel de quadra'}
      subtitle={`${quadra?.nome || 'Quadra'} · ${fmtDiaSemanaData(a.data)}${a.hora ? ' · ' + a.hora : ''}`}
      onClose={() => fecharSheet()}
      footer={
        !cancelado && sit.restante > 0 ? (
          <button
            className="btn btn-success"
            onClick={() =>
              abrirSheet(() => (
                <PagamentoSheet titulo="Receber aluguel" subtitulo={a.cliente} valorSugerido={sit.restante} restante={sit.restante} refItem={{ tipo: 'aluguel', id: a.id }} categoria="aluguel" descricao={descricaoAluguel(a, config)} />
              ))
            }
          >
            Receber {fmtBRL(sit.restante)}
          </button>
        ) : null
      }
    >
      <div className="stack">
        <div className="row wrap">{cancelado ? <Badge tone="neutral">Cancelado</Badge> : <BadgePagamento status={sit.status} />}</div>
        <div className="card card-pad">
          <KV k="Quadra" v={`${quadra?.nome || '—'} (${tipoQuadraLabel(quadra?.tipo)})`} />
          <KV k="Data" v={fmtData(a.data)} />
          <KV k="Horário" v={horario} />
          <KV k="Valor" v={fmtBRL(a.valor)} />
          <KV k="Pago" v={fmtBRL(sit.pago)} />
          {sit.restante > 0 && !cancelado && <KV k="Falta receber" v={<span className="tone-danger">{fmtBRL(sit.restante)}</span>} />}
          {a.telefone && <KV k="WhatsApp" v={a.telefone} />}
          {a.obs && <KV k="Obs." v={a.obs} />}
        </div>
        {pagamentos.length > 0 && (
          <div>
            <div className="section-title">Pagamentos</div>
            <div className="card list">
              {pagamentos.map((p) => (
                <button key={p.id} className="list-item" onClick={() => abrirSheet(() => <ReciboSheet lancamentoId={p.id} />)}>
                  <Receipt size={16} className="faint" />
                  <div className="grow small">
                    {fmtData(p.data)} · {formaLabel(p.forma)}
                  </div>
                  <div className="bold num tone-success">{fmtBRL(p.valor)}</div>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="row wrap">
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <AluguelForm aluguelId={a.id} />)}>
            <Pencil size={15} /> Editar
          </button>
          {!cancelado ? (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Cancelar aluguel?"
                    message={`Sai do "a receber". ${sit.pago > 0 ? `O que já foi pago (${fmtBRL(sit.pago)}) continua no caixa — apague o pagamento se devolver o dinheiro.` : ''}`}
                    confirmLabel="Cancelar aluguel"
                    danger
                    onConfirm={() => {
                      cancelarAluguel(a.id)
                      avisar('Aluguel cancelado')
                    }}
                  />
                ))
              }
            >
              <Ban size={15} /> Cancelar
            </button>
          ) : (
            <button className="btn btn-secondary btn-sm" onClick={() => { reativarAluguel(a.id); avisar('Aluguel reativado') }}>
              <Undo2 size={15} /> Reativar
            </button>
          )}
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={() =>
              abrirSheet(() => (
                <ConfirmSheet
                  title="Excluir aluguel?"
                  message="Apaga o aluguel e os pagamentos ligados a ele do caixa."
                  confirmLabel="Excluir"
                  danger
                  fechar={2}
                  onConfirm={() => {
                    excluirAluguel(a.id)
                    avisar('Aluguel excluído', 'ok', { desfazer: true })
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
