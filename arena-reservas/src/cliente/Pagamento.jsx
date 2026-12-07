// Pagamento da reserva pelo Pix (QR Code + copia e cola). Ao confirmar, mostra o voucher.
import { useEffect, useState } from 'react'
import { Check, Copy, Timer } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Sheet } from '../components/ui.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { pixDaReserva, descricaoReserva } from '../lib/mensagens.js'
import { STATUS, fmtCodigo, pago, saldo, segura } from '../lib/reservas.js'
import { fmtBRL } from '../lib/utils.js'
import { VoucherSheet } from './Voucher.jsx'

function useRelogio() {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return agora
}

/** Quanto falta pagar agora: o valor pedido na reserva (sinal ou total) ou o restante. */
export function valorAPagar(r) {
  if (r.status === STATUS.aguardando || r.status === STATUS.expirada) return Math.max(0, Math.round((Number(r.valorAgora) - pago(r)) * 100) / 100)
  return saldo(r)
}

export function PagarPix({ id }) {
  const { state, pagar } = useReservas()
  const { trocarSheet, fecharSheet, avisar } = useUi()
  const agora = useRelogio()
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState('')
  const r = state.reservas.find((x) => x.id === id)
  const confirmou = r?.status === STATUS.confirmada && valorAPagar(r) === 0

  // pagou (ou a arena confirmou em outra tela): vai direto para o voucher
  useEffect(() => {
    if (confirmou) trocarSheet(() => <VoucherSheet id={id} />)
  }, [confirmou, id, trocarSheet])

  if (!r) return null
  const valor = valorAPagar(r)
  const codigo = pixDaReserva(state.config, r, valor)
  const guardando = r.status === STATUS.aguardando && segura(r, agora)
  const resta = Math.max(0, Math.ceil((Number(r.expiraEm) - agora) / 1000))
  const mm = String(Math.floor(resta / 60)).padStart(2, '0')
  const ss = String(resta % 60).padStart(2, '0')

  const copiar = () => {
    try {
      navigator.clipboard.writeText(codigo).then(
        () => setCopiado(true),
        () => setCopiado(false)
      )
    } catch {
      setCopiado(false)
    }
  }

  const simular = () => {
    const res = pagar(r.id, valor, 'pix')
    if (!res.ok) return setErro(res.erro)
    avisar('Pagamento confirmado')
    trocarSheet(() => <VoucherSheet id={r.id} novo />)
  }

  return (
    <Sheet title="Pague com Pix" subtitle={`Reserva ${fmtCodigo(r.codigo)} · ${descricaoReserva(state.config, r)}`} onClose={() => fecharSheet()}>
      <div className="stack" style={{ textAlign: 'center' }}>
        <div>
          <div className="small muted">Valor</div>
          <div className="voucher-codigo" style={{ letterSpacing: '-0.01em', fontFamily: 'var(--font)' }}>
            {fmtBRL(valor)}
          </div>
          {r.status !== STATUS.confirmada && saldo(r) > valor && <div className="small muted">Sinal · o restante ({fmtBRL(saldo(r) - valor)}) você paga depois do jogo</div>}
        </div>

        {r.status === STATUS.aguardando && guardando && (
          <Alert tone="info">
            <Timer size={15} style={{ verticalAlign: -2 }} /> Seu horário fica guardado por <span className="contagem">{mm}:{ss}</span> esperando o pagamento.
          </Alert>
        )}
        {(r.status === STATUS.expirada || (r.status === STATUS.aguardando && !guardando)) && (
          <Alert tone="warning">O prazo para pagar acabou. Se pagar agora e o horário ainda estiver livre, a reserva é confirmada; se não, a arena devolve o valor.</Alert>
        )}

        {codigo ? (
          <>
            <QrCode texto={codigo} rotulo="QR Code do Pix" />
            <div className="pix-code">{codigo}</div>
            <button className="btn btn-primary" onClick={copiar}>
              {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Código copiado' : 'Copiar Pix copia e cola'}
            </button>
            <ol className="small muted" style={{ textAlign: 'left', margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
              <li>Abra o app do seu banco e escolha Pix.</li>
              <li>Leia o QR Code ou cole o código. Recebedor: {state.config.pix.nome || state.config.nomeArena}.</li>
              <li>Volte aqui: o voucher aparece assim que o pagamento cair.</li>
            </ol>
          </>
        ) : (
          <Alert tone="warning">A arena ainda não cadastrou a chave Pix. Fale com a arena para pagar.</Alert>
        )}

        {erro && <Alert tone="danger">{erro}</Alert>}

        <div className="demo-nota" style={{ textAlign: 'left' }}>
          <b>Demonstração.</b> Na versão final, o banco avisa o app na hora e o voucher aparece sozinho. Aqui, toque abaixo para simular o Pix recebido.
        </div>
        <button className="btn btn-secondary" onClick={simular}>
          Simular pagamento recebido
        </button>
      </div>
    </Sheet>
  )
}
