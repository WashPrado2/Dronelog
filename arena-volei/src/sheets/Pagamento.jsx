import { useState } from 'react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Chips, Field, MoneyInput, Sheet } from '../components/ui.jsx'
import { FORMAS_PAGAMENTO } from '../lib/constants.js'
import { fmtBRL, hoje } from '../lib/utils.js'

/** Registrar um recebimento ligado a uma mensalidade, aluguel ou aula. */
export function PagamentoSheet({ titulo = 'Registrar pagamento', subtitulo, valorSugerido, restante, refItem, categoria, descricao }) {
  const { registrarPagamento } = useArena()
  const { fecharSheet, avisar } = useUi()
  const [valor, setValor] = useState(valorSugerido ?? '')
  const [forma, setForma] = useState('pix')
  const [data, setData] = useState(hoje())
  const [erro, setErro] = useState('')

  const salvar = () => {
    if (!(Number(valor) > 0)) return setErro('Informe o valor recebido.')
    registrarPagamento({ ref: refItem, valor, forma, data, categoria, descricao })
    avisar('Pagamento registrado')
    fecharSheet()
  }

  return (
    <Sheet
      title={titulo}
      subtitle={subtitulo}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-success" onClick={salvar}>
            Confirmar recebimento
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Valor recebido" error={erro} hint={restante != null ? `Falta receber ${fmtBRL(restante)}` : undefined}>
          <MoneyInput value={valor} onChange={(v) => { setValor(v); setErro('') }} autoFocus invalid={!!erro} />
        </Field>
        <Field label="Forma de pagamento">
          <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />
        </Field>
        <Field label="Data do recebimento">
          <input type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
