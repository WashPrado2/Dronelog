// Pagamento pelo Pix (QR Code + copia e cola): reserva, parte de quem dividiu, horário fixo e pacote de crédito.
import { useEffect, useState } from 'react'
import { Check, Copy, Timer } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Sheet } from '../components/ui.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { descricaoFixo, descricaoReserva, pixDaCompra, pixDaReserva, pixDoFixo } from '../lib/mensagens.js'
import { FIXO, STATUS, contaFixo, fixoSegura, fmtCodigo, pago, proximoJogoFixo, saldo, segura } from '../lib/reservas.js'
import { centavos, fmtBRL, fmtCompetencia } from '../lib/utils.js'
import { FixoSheet } from './Fixo.jsx'
import { VoucherSheet } from './Voucher.jsx'

function useRelogio() {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return agora
}

/** Quanto falta pagar agora: o valor pedido na reserva (sinal, parte ou total) ou o restante. */
export function valorAPagar(r) {
  if (r.status === STATUS.aguardando || r.status === STATUS.expirada) return Math.max(0, centavos(Number(r.valorAgora) - pago(r)))
  return saldo(r)
}

/** Quanto o horário fixo pede agora: o 1º mês (esperando o Pix) ou o que falta até o fim do mês do próximo jogo. */
export function valorDoFixo(config, f, agora = Date.now()) {
  if (f.status !== FIXO.ativo) return Math.max(0, centavos(Number(f.valorAgora) - pago(f)))
  const prox = proximoJogoFixo(f, agora)
  const comp = (prox || new Date(agora).toISOString().slice(0, 10)).slice(0, 7)
  const c = contaFixo(config, f, comp, agora)
  return Math.max(c.aPagar, c.divida)
}

/** Painel do Pix: valor, contagem do prazo, QR, copia e cola e o botão de simular (demonstração). */
function PixPainel({ valor, nota, codigo, guardaAte, venceu, recebedor, onSimular, simularLabel = 'Simular pagamento recebido', depois = 'o voucher aparece assim que o pagamento cair', erro, children }) {
  const agora = useRelogio()
  const [copiado, setCopiado] = useState(false)
  const resta = guardaAte ? Math.max(0, Math.ceil((Number(guardaAte) - agora) / 1000)) : 0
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
  return (
    <div className="stack" style={{ textAlign: 'center' }}>
      <div>
        <div className="small muted">Valor</div>
        <div className="voucher-codigo" style={{ letterSpacing: '-0.01em', fontFamily: 'var(--font)' }}>
          {fmtBRL(valor)}
        </div>
        {nota && <div className="small muted">{nota}</div>}
      </div>
      {guardaAte && resta > 0 && (
        <Alert tone="info">
          <Timer size={15} style={{ verticalAlign: -2 }} /> Seu horário fica guardado por <span className="contagem">{mm}:{ss}</span> esperando o pagamento.
        </Alert>
      )}
      {venceu && <Alert tone="warning">O prazo para pagar acabou. Se pagar agora e o horário ainda estiver livre, fica confirmado; se não, a arena devolve o valor.</Alert>}
      {children}
      {codigo ? (
        <>
          <QrCode texto={codigo} rotulo="QR Code do Pix" />
          <div className="pix-code">{codigo}</div>
          <button className="btn btn-primary" onClick={copiar}>
            {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Código copiado' : 'Copiar Pix copia e cola'}
          </button>
          <ol className="small muted" style={{ textAlign: 'left', margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
            <li>Abra o app do seu banco e escolha Pix.</li>
            <li>Leia o QR Code ou cole o código. Recebedor: {recebedor}.</li>
            <li>Volte aqui: {depois}.</li>
          </ol>
        </>
      ) : (
        <Alert tone="warning">A arena ainda não cadastrou a chave Pix. Fale com a arena para pagar.</Alert>
      )}
      {erro && <Alert tone="danger">{erro}</Alert>}
      <div className="demo-nota" style={{ textAlign: 'left' }}>
        <b>Demonstração.</b> Na versão final, o banco avisa o app na hora. Aqui, toque abaixo para simular o Pix recebido.
      </div>
      <button className="btn btn-secondary" onClick={onSimular}>
        {simularLabel}
      </button>
    </div>
  )
}

/** Pix da reserva. Com `parte`, é a parte de um amigo na reserva dividida. */
export function PagarPix({ id, parte }) {
  const { state, agora, pagar } = useReservas()
  const { trocarSheet, fecharSheet, avisar } = useUi()
  const [erro, setErro] = useState('')
  const r = state.reservas.find((x) => x.id === id)
  const confirmou = !parte && r?.status === STATUS.confirmada && valorAPagar(r) === 0

  // pagou (ou a arena confirmou em outra tela): vai direto para o voucher
  useEffect(() => {
    if (confirmou) trocarSheet(() => <VoucherSheet id={id} />)
  }, [confirmou, id, trocarSheet])

  if (!r) return null
  const valor = parte ? Math.min(r.divisao.cota, saldo(r)) : valorAPagar(r)
  const guardando = r.status === STATUS.aguardando && segura(r, agora)
  let nota = null
  if (parte) nota = `A parte de cada um (${r.divisao.pessoas} pessoas)`
  else if (r.divisao && r.status !== STATUS.confirmada) nota = `A sua parte · cada amigo paga ${fmtBRL(r.divisao.cota)} pelo link do grupo`
  else if (r.status !== STATUS.confirmada && saldo(r) > valor) nota = `Sinal · o restante (${fmtBRL(saldo(r) - valor)}) você paga depois do jogo`
  else if (pago(r) > 0 && r.pagamentos.some((p) => p.forma === 'credito') && r.status !== STATUS.confirmada) nota = `Já descontado o seu crédito de ${fmtBRL(pago(r))}`

  const simular = () => {
    const res = pagar(r.id, valor, 'pix')
    if (!res.ok) return setErro(res.erro)
    avisar(parte ? 'Parte do amigo recebida' : 'Pagamento confirmado')
    // a parte de um amigo volta para o voucher que já está aberto embaixo
    if (parte) fecharSheet()
    else trocarSheet(() => <VoucherSheet id={r.id} novo />)
  }

  return (
    <Sheet title={parte ? 'Pix da parte de cada um' : 'Pague com Pix'} subtitle={`Reserva ${fmtCodigo(r.codigo)} · ${descricaoReserva(state.config, r)}`} onClose={() => fecharSheet()}>
      <PixPainel
        valor={valor}
        nota={nota}
        codigo={pixDaReserva(state.config, r, valor)}
        guardaAte={guardando ? r.expiraEm : null}
        venceu={r.status === STATUS.expirada || (r.status === STATUS.aguardando && !guardando)}
        recebedor={state.config.pix.nome || state.config.nomeArena}
        onSimular={simular}
        simularLabel={parte ? 'Simular Pix de um amigo' : undefined}
        depois={parte ? 'cada parte paga aparece na reserva' : undefined}
        erro={erro}
      />
    </Sheet>
  )
}

/** Pix do horário fixo: 1º mês (para garantir), mensalidade ou atrasado. */
export function PagarFixo({ id }) {
  const { state, agora, pagarFixo } = useReservas()
  const { trocarSheet, fecharSheet, avisar } = useUi()
  const [erro, setErro] = useState('')
  const f = (state.fixos || []).find((x) => x.id === id)
  if (!f) return null
  const valor = valorDoFixo(state.config, f, agora)
  const guardando = f.status === FIXO.aguardando && fixoSegura(f, agora)
  const prox = proximoJogoFixo(f, agora)
  const nota = f.status !== FIXO.ativo ? `Primeiro mês (${fmtCompetencia(f.inicio.slice(0, 7))}) · ${Number(f.descontoPct) || 0}% de desconto em cada jogo` : prox ? `Até o fim de ${fmtCompetencia(prox.slice(0, 7))}` : null
  const simular = () => {
    const res = pagarFixo(f.id, valor, 'pix')
    if (!res.ok) return setErro(res.erro)
    avisar('Pagamento confirmado')
    trocarSheet(() => <FixoSheet id={f.id} novo={f.status !== FIXO.ativo} />)
  }
  return (
    <Sheet title="Pague com Pix" subtitle={`Horário fixo ${fmtCodigo(f.codigo)} · ${descricaoFixo(state.config, f)}`} onClose={() => fecharSheet()}>
      <PixPainel
        valor={valor}
        nota={nota}
        codigo={pixDoFixo(state.config, f, valor)}
        guardaAte={guardando ? f.expiraEm : null}
        venceu={f.status === STATUS.expirada || (f.status === FIXO.aguardando && !guardando)}
        recebedor={state.config.pix.nome || state.config.nomeArena}
        onSimular={simular}
        depois="o horário fixo fica garantido assim que o pagamento cair"
        erro={erro}
      />
    </Sheet>
  )
}

/** Pix do pacote de crédito. */
export function PagarCompra({ id }) {
  const { state, pagarCompra } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const [erro, setErro] = useState('')
  const c = (state.compras || []).find((x) => x.id === id)
  if (!c) return null
  const valor = Math.max(0, centavos(c.preco - pago(c)))
  const simular = () => {
    const res = pagarCompra(c.id, valor, 'pix')
    if (!res.ok) return setErro(res.erro)
    avisar(`${fmtBRL(c.credito)} de crédito liberado`)
    fecharSheet()
  }
  return (
    <Sheet title="Pague com Pix" subtitle={`${c.nome} · você ganha ${fmtBRL(c.credito)} em crédito`} onClose={() => fecharSheet()}>
      <PixPainel
        valor={valor}
        nota={`Crédito de ${fmtBRL(c.credito)} para usar nas reservas`}
        codigo={valor > 0 ? pixDaCompra(state.config, c) : null}
        venceu={c.status === STATUS.expirada}
        recebedor={state.config.pix.nome || state.config.nomeArena}
        onSimular={simular}
        depois="o crédito aparece em Minhas reservas assim que o pagamento cair"
        erro={erro}
      />
    </Sheet>
  )
}
