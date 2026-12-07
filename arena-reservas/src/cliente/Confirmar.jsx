// Último passo: dados do cliente e forma de pagamento.
import { useState } from 'react'
import { CreditCard } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Field, KV, Sheet } from '../components/ui.jsx'
import { TEL_LIBERADO_DEMO } from '../lib/demo.js'
import { TIPO_QUADRA, clienteLiberado, emAberto, formasDePagar, horaFim, precoQuadra, saldo } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, diaDaSemana, fmtBRL, fmtData, fmtTelefone, fmtDuracao, soDigitos, somar } from '../lib/utils.js'
import { PagarPix } from './Pagamento.jsx'
import { VoucherSheet } from './Voucher.jsx'

const NOMES_FORMA = {
  total: ['Pagar tudo agora', 'Pix · a reserva fica 100% paga'],
  sinal: ['Pagar o sinal agora', 'Pix · o restante você paga depois do jogo'],
  depois: ['Pagar depois do jogo', 'Você é cliente liberado pela arena']
}

export function ConfirmarReserva({ quadraId, data, hora, duracao, onReservado }) {
  const { state, agora, cliente, setCliente, reservar } = useReservas()
  const { trocarSheet, abrirSheet, fecharSheet } = useUi()
  const { config } = state
  const [nome, setNome] = useState(cliente.nome || '')
  const [tel, setTel] = useState(cliente.tel ? fmtTelefone(cliente.tel) : '')
  const [forma, setForma] = useState(config.pagamento.modo === 'sinal' ? 'sinal' : 'total')
  const [erro, setErro] = useState('')
  const quadra = config.quadras.find((q) => q.id === quadraId)
  const valor = precoQuadra(config, quadraId, data, hora, duracao)
  const formas = formasDePagar(config, valor, tel)
  const escolhida = formas.find((f) => f.id === forma) || formas[0]
  const devendo = config.pagamento.bloquearDevedor ? emAberto(state, tel, agora) : []
  const telOk = soDigitos(tel).length >= 10

  const confirmar = () => {
    setErro('')
    const c = { nome: nome.trim(), tel: soDigitos(tel) }
    const res = reservar({ quadraId, data, hora, duracao, cliente: c, forma: escolhida.id })
    if (!res.ok) return setErro(res.erro)
    setCliente(c)
    onReservado?.()
    if (res.reserva.valorAgora > 0) trocarSheet(() => <PagarPix id={res.reserva.id} />)
    else trocarSheet(() => <VoucherSheet id={res.reserva.id} novo />)
  }

  return (
    <Sheet
      title="Confirmar reserva"
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" onClick={confirmar} disabled={!nome.trim() || !telOk || devendo.length > 0}>
            {escolhida.valorAgora > 0 ? `Pagar ${fmtBRL(escolhida.valorAgora)}` : 'Confirmar reserva'}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="card card-pad">
          <KV k="Dia" v={`${DIAS_SEMANA_LONGO[diaDaSemana(data)]}, ${fmtData(data)}`} />
          <KV k="Horário" v={`${hora} às ${horaFim({ hora, duracao })} · ${fmtDuracao(duracao)}`} />
          <KV k="Quadra" v={`${quadra?.nome} · ${TIPO_QUADRA[quadra?.tipo]}`} />
          <KV k="Valor" v={<b>{fmtBRL(valor)}</b>} />
        </div>

        <div className="grid-2">
          <Field label="Seu nome" htmlFor="cli-nome">
            <input id="cli-nome" className="input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
          </Field>
          <Field label="WhatsApp" htmlFor="cli-tel" error={tel && !telOk ? 'Com DDD' : ''}>
            <input id="cli-tel" className="input" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => setTel((t) => fmtTelefone(t))} placeholder="(11) 99999-9999" />
          </Field>
        </div>

        {devendo.length > 0 ? (
          <Alert tone="danger">
            Você tem {fmtBRL(somar(devendo, saldo))} em aberto da reserva de {fmtData(devendo[0].data)}.
            Pague o valor para reservar de novo.
            <div style={{ marginTop: 10 }}>
              <button className="btn btn-sm btn-primary" onClick={() => abrirSheet(() => <PagarPix id={devendo[0].id} />)}>
                Pagar agora
              </button>
            </div>
          </Alert>
        ) : (
          <div className="stack-sm">
            <div className="section-title" style={{ margin: '4px 2px 0' }}>
              Como quer pagar?
            </div>
            {formas.map((f) => (
              <button key={f.id} type="button" className={`forma ${escolhida.id === f.id ? 'on' : ''}`} onClick={() => setForma(f.id)} aria-pressed={escolhida.id === f.id}>
                <span className="radio" />
                <span className="grow">
                  <span className="opcao-titulo">{NOMES_FORMA[f.id][0]}</span>
                  <span className="opcao-sub">{NOMES_FORMA[f.id][1]}</span>
                </span>
                <span className="forma-valor">{f.valorAgora > 0 ? fmtBRL(f.valorAgora) : 'R$ 0,00 agora'}</span>
              </button>
            ))}
            {config.pagamento.pagarDepois && !clienteLiberado(config, tel) && (
              <div className="tiny muted" style={{ padding: '0 2px' }}>
                Cliente frequente pode ser liberado pela arena para pagar depois do jogo.
              </div>
            )}
            <button type="button" className="forma" disabled>
              <CreditCard size={18} className="faint" style={{ marginTop: 1 }} />
              <span className="grow">
                <span className="opcao-titulo">Cartão de crédito</span>
                <span className="opcao-sub">Em breve</span>
              </span>
            </button>
          </div>
        )}

        {state.exemplo && (
          <div className="demo-nota">
            <b>Demonstração:</b> com o WhatsApp {fmtTelefone(TEL_LIBERADO_DEMO)} aparece a opção “pagar depois do jogo” (cliente liberado pela arena).
          </div>
        )}
        {erro && <Alert tone="danger">{erro}</Alert>}
        <div className="tiny muted">
          Cancelamento grátis pelo app até {config.cancelamentoHoras}h antes do horário. Depois de reservar, o horário fica guardado por {config.pagamento.prazoPixMin} min esperando o Pix.
        </div>
      </div>
    </Sheet>
  )
}
