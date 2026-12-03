// Contas a pagar: despesas fixas (todo mês) ou únicas, com vencimento.
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Chips, ConfirmSheet, Field, MoneyInput, Segmented, Sheet } from '../components/ui.jsx'
import { CATEGORIAS_SAIDA, FORMAS_PAGAMENTO } from '../lib/constants.js'
import { addDias, competenciaAtual, fmtBRL, fmtCompetencia, fmtData, hoje } from '../lib/utils.js'

export function BadgeConta({ item }) {
  if (item.status === 'paga') return <Badge tone="success">Paga</Badge>
  if (item.status === 'vencida') return <Badge tone="danger">Vencida há {-item.dias} dia(s)</Badge>
  if (item.status === 'hoje') return <Badge tone="warning">Vence hoje</Badge>
  if (item.status === 'breve') return <Badge tone="warning">Vence em {item.dias} dia(s)</Badge>
  return <Badge tone="neutral">Vence {fmtData(item.vencimento).slice(0, 5)}</Badge>
}

export function ContaForm({ contaId }) {
  const { state, salvarConta, excluirConta } = useArena()
  const { fecharSheet, abrirSheet, avisar } = useUi()
  const existente = contaId ? state.contas.find((c) => c.id === contaId) : null
  const [f, setF] = useState(() =>
    existente ? { ...existente } : { descricao: '', categoria: 'aluguel_imovel', valor: '', recorrente: true, diaVencimento: 10, vencimento: addDias(hoje(), 7), inicio: competenciaAtual(), ativa: true }
  )
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const salvar = () => {
    const e = {}
    if (!f.descricao.trim()) e.descricao = 'Dê um nome para a conta.'
    if (!(Number(f.valor) > 0)) e.valor = 'Informe o valor.'
    if (f.recorrente && !(Number(f.diaVencimento) >= 1 && Number(f.diaVencimento) <= 31)) e.dia = 'Dia entre 1 e 31.'
    if (!f.recorrente && !f.vencimento) e.venc = 'Informe o vencimento.'
    setErros(e)
    if (Object.keys(e).length) return
    salvarConta({ ...f, descricao: f.descricao.trim(), diaVencimento: Number(f.diaVencimento) })
    avisar(existente ? 'Conta atualizada' : 'Conta cadastrada')
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar conta' : 'Nova conta a pagar'}
      onClose={() => fecharSheet()}
      footer={
        <>
          {existente ? (
            <button
              className="btn btn-danger-ghost"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Excluir conta?"
                    message="Ela deixa de aparecer nos próximos meses. Os pagamentos já feitos continuam no caixa."
                    confirmLabel="Excluir"
                    danger
                    fechar={2}
                    onConfirm={() => {
                      excluirConta(existente.id)
                      avisar('Conta excluída', 'ok', { desfazer: true })
                    }}
                  />
                ))
              }
            >
              <Trash2 size={16} /> Excluir
            </button>
          ) : (
            <button className="btn btn-secondary" onClick={() => fecharSheet()}>
              Cancelar
            </button>
          )}
          <button className="btn btn-primary" onClick={salvar}>
            Salvar
          </button>
        </>
      }
    >
      <div className="stack">
        <Segmented
          options={[
            { id: 'sim', label: 'Todo mês' },
            { id: 'nao', label: 'Uma vez só' }
          ]}
          value={f.recorrente ? 'sim' : 'nao'}
          onChange={(v) => set('recorrente', v === 'sim')}
        />
        <Field label="Conta" error={erros.descricao}>
          <input id="conta-desc" className={`input ${erros.descricao ? 'invalid' : ''}`} value={f.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Ex.: Aluguel do terreno, conta de luz" />
        </Field>
        <Field label="Categoria">
          <Chips options={CATEGORIAS_SAIDA} value={f.categoria} onChange={(v) => set('categoria', v)} />
        </Field>
        <div className="grid-2">
          <Field label={f.recorrente ? 'Valor (aproximado)' : 'Valor'} error={erros.valor}>
            <MoneyInput value={f.valor} onChange={(v) => set('valor', v)} />
          </Field>
          {f.recorrente ? (
            <Field label="Vence todo dia" error={erros.dia}>
              <input id="conta-dia" className="input num" type="number" min={1} max={31} inputMode="numeric" value={f.diaVencimento} onChange={(e) => set('diaVencimento', e.target.value)} />
            </Field>
          ) : (
            <Field label="Vencimento" error={erros.venc}>
              <input id="conta-venc" type="date" className="input" value={f.vencimento} onChange={(e) => set('vencimento', e.target.value)} />
            </Field>
          )}
        </div>
        {f.recorrente && <div className="small muted">Contas que mudam de valor (luz, água) podem ser ajustadas na hora de pagar.</div>}
        {existente && (
          <label className="check">
            <input type="checkbox" checked={f.ativa} onChange={(e) => set('ativa', e.target.checked)} />
            <span>Conta ativa (aparece nos avisos e no mês)</span>
          </label>
        )}
      </div>
    </Sheet>
  )
}

export function PagarConta({ contaId, competencia, vencimento }) {
  const { state, pagarConta } = useArena()
  const { fecharSheet, avisar } = useUi()
  const conta = state.contas.find((c) => c.id === contaId)
  const [valor, setValor] = useState(conta?.valor ?? '')
  const [forma, setForma] = useState('pix')
  const [data, setData] = useState(hoje())
  const [erro, setErro] = useState('')
  if (!conta) return null

  return (
    <Sheet
      title={`Pagar ${conta.descricao}`}
      subtitle={`${conta.recorrente ? fmtCompetencia(competencia) + ' · ' : ''}vence ${fmtData(vencimento)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!(Number(valor) > 0)) return setErro('Informe o valor pago.')
              pagarConta({ contaId, competencia, valor, forma, data })
              avisar('Conta paga · saída lançada no caixa')
              fecharSheet()
            }}
          >
            Confirmar {fmtBRL(valor)}
          </button>
        </>
      }
    >
      <div className="stack">
        {data > vencimento && <Alert>Paga com atraso. Confira se houve juros e ajuste o valor.</Alert>}
        <Field label="Valor pago" error={erro}>
          <MoneyInput value={valor} onChange={(v) => { setValor(v); setErro('') }} autoFocus />
        </Field>
        <Field label="Forma de pagamento">
          <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />
        </Field>
        <Field label="Data do pagamento">
          <input id="conta-data-pag" type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
