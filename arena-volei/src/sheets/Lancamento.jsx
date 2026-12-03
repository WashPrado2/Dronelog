import { useState } from 'react'
import { Link2, Receipt, Trash2 } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, ConfirmSheet, Field, MoneyInput, Segmented, Sheet } from '../components/ui.jsx'
import { CATEGORIAS_ENTRADA, CATEGORIAS_SAIDA, FORMAS_PAGAMENTO } from '../lib/constants.js'
import { hoje } from '../lib/utils.js'
import { ReciboSheet } from './Mensalidade.jsx'

/** Entrada ou saída de dinheiro avulsa (ex.: conta de luz, venda no bar). */
export function LancamentoForm({ lancamentoId, tipo: tipoInicial = 'saida' }) {
  const { state, salvarLancamento, excluirLancamento } = useArena()
  const { fecharSheet, abrirSheet, avisar } = useUi()
  const existente = lancamentoId ? state.lancamentos.find((l) => l.id === lancamentoId) : null
  const [f, setF] = useState(() =>
    existente
      ? { ...existente }
      : { tipo: tipoInicial, valor: '', categoria: tipoInicial === 'saida' ? 'outra_saida' : 'outra_entrada', data: hoje(), forma: 'pix', descricao: '', ref: null }
  )
  const [erros, setErros] = useState({})
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const ligado = !!existente?.ref
  const cats = f.tipo === 'entrada' ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA

  const salvar = () => {
    const e = {}
    if (!(Number(f.valor) > 0)) e.valor = 'Informe um valor maior que zero.'
    if (!f.data) e.data = 'Informe a data.'
    setErros(e)
    if (Object.keys(e).length) return
    salvarLancamento(f)
    avisar(existente ? 'Lançamento atualizado' : f.tipo === 'saida' ? 'Despesa lançada' : 'Entrada lançada')
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar lançamento' : f.tipo === 'saida' ? 'Nova despesa' : 'Nova entrada'}
      onClose={() => fecharSheet()}
      footer={
        <>
          {existente ? (
            <button
              className="btn btn-danger-ghost"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Excluir lançamento?"
                    message={
                      !ligado
                        ? 'Esta ação não pode ser desfeita.'
                        : existente.ref.tipo === 'mensalidade'
                          ? 'O pagamento sai do caixa e o vencimento do aluno volta para a data anterior.'
                          : existente.ref.tipo === 'conta'
                            ? 'A conta volta a aparecer como não paga.'
                            : 'O pagamento sai do caixa e o valor volta a aparecer como "a receber".'
                    }
                    confirmLabel="Excluir"
                    danger
                    fechar={2}
                    onConfirm={() => {
                      excluirLancamento(existente.id)
                      avisar('Lançamento excluído', 'ok', { desfazer: true })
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
        {!ligado && (
          <Segmented
            options={[
              { id: 'saida', label: 'Saída (despesa)' },
              { id: 'entrada', label: 'Entrada' }
            ]}
            value={f.tipo}
            onChange={(t) => setF((p) => ({ ...p, tipo: t, categoria: t === 'saida' ? 'outra_saida' : 'outra_entrada' }))}
          />
        )}
        {existente?.tipo === 'entrada' && (
          <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => abrirSheet(() => <ReciboSheet lancamentoId={existente.id} />)}>
            <Receipt size={15} /> Ver recibo nº {String(existente.recibo || '').padStart(5, '0')}
          </button>
        )}
        {ligado && (
          <Alert tone="info">
            <span className="row">
              <Link2 size={14} /> {existente.ref.tipo === 'conta' ? 'Pagamento de uma conta a pagar.' : `Pagamento ligado a ${existente.ref.tipo === 'mensalidade' ? 'uma mensalidade (o vencimento do aluno depende dele)' : existente.ref.tipo === 'aluguel' ? 'um aluguel de quadra' : 'uma aula'}.`}
            </span>
          </Alert>
        )}
        <Field label="Valor *" error={erros.valor}>
          <MoneyInput value={f.valor} onChange={(v) => set('valor', v)} autoFocus={!existente} invalid={!!erros.valor} />
        </Field>
        {!ligado && (
          <Field label="Categoria">
            <Chips options={cats} value={f.categoria} onChange={(v) => set('categoria', v)} />
          </Field>
        )}
        <Field label="Descrição">
          <input className="input" value={f.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder={f.tipo === 'saida' ? 'Ex.: Conta de luz de novembro' : 'Ex.: Venda de água e isotônico'} />
        </Field>
        <div className="grid-2">
          <Field label="Data" error={erros.data}>
            <input type="date" className="input" value={f.data} onChange={(e) => set('data', e.target.value)} />
          </Field>
          <Field label="Forma">
            <select className="input" value={f.forma} onChange={(e) => set('forma', e.target.value)}>
              {FORMAS_PAGAMENTO.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
    </Sheet>
  )
}
