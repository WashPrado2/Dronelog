// QR Code e Pix "copia e cola" da arena, para o aluno pagar na hora.
import { useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { Check, Copy, Settings } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, MoneyInput, Field, Sheet } from '../components/ui.jsx'
import { pixDaArena } from '../lib/cobranca.js'
import { fmtBRL } from '../lib/utils.js'

export function QrCode({ texto }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(texto)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
  }, [texto])
  return <div className="qr" aria-label="QR Code do Pix" dangerouslySetInnerHTML={{ __html: svg }} />
}

export function PixSheet({ valor: valorInicial, titulo = 'Pagar com Pix', subtitulo, identificador }) {
  const { state } = useArena()
  const { fecharSheet, navegar, fecharTodas } = useUi()
  const [valor, setValor] = useState(valorInicial || '')
  const [copiado, setCopiado] = useState(false)
  const codigo = Number(valor) > 0 ? pixDaArena(state.config, Number(valor), identificador) : null

  if (!state.config.pix?.chave)
    return (
      <Sheet title={titulo} onClose={() => fecharSheet()}>
        <div className="stack">
          <Alert tone="info">Cadastre a chave Pix da arena para gerar o QR Code e mandar o Pix junto com as cobranças.</Alert>
          <button
            className="btn btn-primary"
            onClick={() => {
              fecharTodas()
              navegar('ajustes')
            }}
          >
            <Settings size={16} /> Cadastrar chave Pix
          </button>
        </div>
      </Sheet>
    )

  return (
    <Sheet title={titulo} subtitle={subtitulo} onClose={() => fecharSheet()}>
      <div className="stack" style={{ textAlign: 'center' }}>
        <Field label="Valor">
          <MoneyInput value={valor} onChange={setValor} />
        </Field>
        {codigo ? (
          <>
            <QrCode texto={codigo} />
            <div className="small muted">
              Mostre o QR Code para o aluno ler no app do banco. Valor: <b>{fmtBRL(valor)}</b>. Recebedor: {state.config.pix.nome || state.config.nomeArena}.
            </div>
            <div className="pix-code">{codigo}</div>
            <button
              className="btn btn-secondary"
              onClick={() => {
                try {
                  navigator.clipboard.writeText(codigo).then(() => setCopiado(true), () => setCopiado(false))
                } catch {
                  setCopiado(false)
                }
              }}
            >
              {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Código copiado' : 'Copiar Pix copia e cola'}
            </button>
            <div className="tiny faint">Quando o dinheiro cair, registre o pagamento (ou importe o extrato no Caixa).</div>
          </>
        ) : (
          <div className="small muted">Informe o valor para gerar o QR Code.</div>
        )}
      </div>
    </Sheet>
  )
}
