// Último passo: dados do cliente, extras, crédito e forma de pagamento.
import { useState } from 'react'
import { CreditCard, Tag } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Field, KV, Sheet, Stepper } from '../components/ui.jsx'
import { TEL_CREDITO_DEMO, TEL_FALTAS_DEMO, TEL_LIBERADO_DEMO } from '../lib/demo.js'
import { TIPO_QUADRA, clienteLiberado, creditoDe, dividaCliente, exigePagamentoTotal, faltasDoCliente, formasDePagar, horaFim, montarExtras, precoCheio, precoQuadra, promocaoDoHorario, valorCota, valorExtras } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, centavos, diaDaSemana, fmtBRL, fmtData, fmtDuracao, fmtTelefone, soDigitos } from '../lib/utils.js'
import { AvisoDivida } from './Fixo.jsx'
import { PagarPix } from './Pagamento.jsx'
import { VoucherSheet } from './Voucher.jsx'

const NOMES_FORMA = {
  total: ['Pagar tudo agora', 'Pix · a reserva fica 100% paga'],
  sinal: ['Pagar o sinal agora', 'Pix · o restante você paga depois do jogo'],
  dividir: ['Dividir entre os jogadores', 'Você paga a sua parte e manda o Pix para o grupo'],
  depois: ['Pagar depois do jogo', 'Você é cliente liberado pela arena']
}

export function ConfirmarReserva({ quadraId, data, hora, duracao, onReservado }) {
  const { state, agora, cliente, setCliente, reservar } = useReservas()
  const { trocarSheet, fecharSheet } = useUi()
  const { config } = state
  const [nome, setNome] = useState(cliente.nome || '')
  const [tel, setTel] = useState(cliente.tel ? fmtTelefone(cliente.tel) : '')
  const [forma, setForma] = useState(config.pagamento.modo === 'sinal' ? 'sinal' : 'total')
  const [pessoas, setPessoas] = useState(4)
  const [extrasIds, setExtrasIds] = useState([])
  const [usarCredito, setUsarCredito] = useState(true)
  const [erro, setErro] = useState('')
  const quadra = config.quadras.find((q) => q.id === quadraId)
  const telOk = soDigitos(tel).length >= 10

  const promo = promocaoDoHorario(config, data, hora, agora)
  const cheio = precoCheio(config, quadraId, data, hora, duracao)
  const valorQuadra = precoQuadra(config, quadraId, data, hora, duracao, agora)
  const extrasDisponiveis = (config.extras || []).filter((x) => x.onde === 'todas')
  const extras = montarExtras(config, extrasIds)
  const valor = centavos(valorQuadra + valorExtras(extras))

  const exigeTotal = telOk && exigePagamentoTotal(state, tel, agora)
  const formas = formasDePagar(config, valor, tel, { exigeTotal })
  const escolhida = formas.find((f) => f.id === forma) || formas[0]
  const maxPessoas = Number(config.dividir?.maxPessoas) || 12
  const cota = valorCota(valor, pessoas)
  const exigido = escolhida.id === 'dividir' ? cota : escolhida.valorAgora
  const divida = telOk && config.pagamento.bloquearDevedor ? dividaCliente(state, tel, agora) : { total: 0, reservas: [], fixos: [] }
  const credito = telOk ? creditoDe(state, tel) : 0
  const usado = usarCredito && credito > 0 ? Math.min(credito, valor) : 0
  const agoraPagar = Math.max(0, centavos(exigido - usado))

  const confirmar = () => {
    setErro('')
    const c = { nome: nome.trim(), tel: soDigitos(tel) }
    const res = reservar({ quadraId, data, hora, duracao, cliente: c, forma: escolhida.id, pessoas, extras: extrasIds, usarCredito: usado > 0 })
    if (!res.ok) return setErro(res.erro)
    setCliente(c)
    onReservado?.()
    if (res.reserva.status !== 'confirmada') trocarSheet(() => <PagarPix id={res.reserva.id} />)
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
          <button className="btn btn-primary" onClick={confirmar} disabled={!nome.trim() || !telOk || divida.total > 0}>
            {agoraPagar > 0 ? `Pagar ${fmtBRL(agoraPagar)}` : 'Confirmar reserva'}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="card card-pad">
          <KV k="Dia" v={`${DIAS_SEMANA_LONGO[diaDaSemana(data)]}, ${fmtData(data)}`} />
          <KV k="Horário" v={`${hora} às ${horaFim({ hora, duracao })} · ${fmtDuracao(duracao)}`} />
          <KV k="Quadra" v={`${quadra?.nome} · ${TIPO_QUADRA[quadra?.tipo]}`} />
          <KV
            k={extras.length ? 'Aluguel da quadra' : 'Valor'}
            v={
              promo ? (
                <span>
                  <s className="muted" style={{ marginRight: 6 }}>
                    {fmtBRL(cheio)}
                  </s>
                  {fmtBRL(valorQuadra)}
                </span>
              ) : (
                fmtBRL(valorQuadra)
              )
            }
          />
          {extras.map((x) => (
            <KV key={x.id} k={x.nome} v={fmtBRL(x.preco)} />
          ))}
          {extras.length > 0 && <KV k="Total" v={<b>{fmtBRL(valor)}</b>} />}
        </div>
        {promo && (
          <div className="promo-linha">
            <Tag size={14} /> {promo.nome}: {promo.pct}% de desconto neste horário
          </div>
        )}

        {extrasDisponiveis.length > 0 && (
          <Field label="Precisa de algo?">
            <div className="stack-sm">
              {extrasDisponiveis.map((x) => (
                <label key={x.id} className="check">
                  <input type="checkbox" checked={extrasIds.includes(x.id)} onChange={(e) => setExtrasIds(e.target.checked ? [...extrasIds, x.id] : extrasIds.filter((i) => i !== x.id))} />
                  <span className="grow">Alugar {x.nome.toLowerCase()}</span>
                  <span className="num muted">+ {fmtBRL(x.preco)}</span>
                </label>
              ))}
            </div>
          </Field>
        )}

        <div className="grid-2">
          <Field label="Seu nome" htmlFor="cli-nome">
            <input id="cli-nome" className="input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
          </Field>
          <Field label="WhatsApp" htmlFor="cli-tel" error={tel && !telOk ? 'Com DDD' : ''}>
            <input id="cli-tel" className="input" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => setTel((t) => fmtTelefone(t))} placeholder="(11) 99999-9999" />
          </Field>
        </div>

        {divida.total > 0 ? (
          <AvisoDivida divida={divida} />
        ) : (
          <div className="stack-sm">
            {exigeTotal && (
              <Alert tone="warning">
                Você não compareceu a {faltasDoCliente(state, tel, agora)} reservas nos últimos {config.faltas.dias} dias sem avisar. Por isso, esta reserva precisa ser paga inteira agora.
              </Alert>
            )}
            <div className="section-title" style={{ margin: '4px 2px 0' }}>
              Como quer pagar?
            </div>
            {formas.map((f) => (
              <div key={f.id} className={`forma-bloco ${escolhida.id === f.id ? 'on' : ''}`}>
                <button type="button" className={`forma ${escolhida.id === f.id ? 'on' : ''}`} onClick={() => setForma(f.id)} aria-pressed={escolhida.id === f.id}>
                  <span className="radio" />
                  <span className="grow">
                    <span className="opcao-titulo">{NOMES_FORMA[f.id][0]}</span>
                    <span className="opcao-sub">{NOMES_FORMA[f.id][1]}</span>
                  </span>
                  <span className="forma-valor">{f.id === 'dividir' ? `${fmtBRL(cota)} cada` : f.valorAgora > 0 ? fmtBRL(f.valorAgora) : 'R$ 0,00 agora'}</span>
                </button>
                {f.id === 'dividir' && escolhida.id === 'dividir' && (
                  <div className="forma-extra">
                    <span className="small">Quantas pessoas?</span>
                    <Stepper value={pessoas} onChange={setPessoas} min={2} max={maxPessoas} label="Quantas pessoas vão dividir" />
                  </div>
                )}
              </div>
            ))}
            {escolhida.id === 'dividir' && (
              <div className="tiny muted" style={{ padding: '0 2px' }}>
                A reserva fica garantida com a sua parte. Depois, mande o Pix de {fmtBRL(cota)} no grupo: cada um paga a sua parte e o app mostra quem já pagou. O que faltar é pago no dia.
              </div>
            )}
            {credito > 0 && (
              <label className="check" style={{ marginTop: 4 }}>
                <input type="checkbox" checked={usarCredito} onChange={(e) => setUsarCredito(e.target.checked)} />
                <span>
                  Usar meu crédito de {fmtBRL(credito)}
                  <span className="tiny muted" style={{ display: 'block' }}>
                    {usado >= exigido ? `Desconta ${fmtBRL(usado)} e não precisa de Pix agora.` : `Desconta ${fmtBRL(usado)} e você paga ${fmtBRL(agoraPagar)} pelo Pix.`}
                  </span>
                </span>
              </label>
            )}
            {config.pagamento.pagarDepois && !clienteLiberado(config, tel) && !exigeTotal && (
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
            <b>Demonstração:</b> {fmtTelefone(TEL_LIBERADO_DEMO)} pode pagar depois do jogo; {fmtTelefone(TEL_CREDITO_DEMO)} tem crédito de pacote; {fmtTelefone(TEL_FALTAS_DEMO)} faltou duas vezes e paga tudo na hora.
          </div>
        )}
        {erro && <Alert tone="danger">{erro}</Alert>}
        <div className="tiny muted">
          Cancelamento ou remarcação grátis pelo app até {config.cancelamentoHoras}h antes. Depois de reservar, o horário fica guardado por {config.pagamento.prazoPixMin} min esperando o Pix.
        </div>
      </div>
    </Sheet>
  )
}
