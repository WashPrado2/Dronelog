// Pedido de evento ou confraternização: várias quadras e mais horas, a arena confirma o valor.
import { useMemo, useState } from 'react'
import { Send } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, Field, PageHead, Segmented } from '../components/ui.jsx'
import { TIPOS_EVENTO, montarExtras, nomesQuadras, precoReserva, sugerirQuadras, valorExtras } from '../lib/reservas.js'
import { addDias, fmtBRL, fmtTelefone, horaParaMin, hoje, minParaHora, soDigitos } from '../lib/utils.js'
import { VoucherSheet } from './Voucher.jsx'

export function Evento() {
  const { state, agora, cliente, setCliente, pedirEvento } = useReservas()
  const { abrirSheet, avisar } = useUi()
  const { config } = state
  const ev = config.evento
  const [tipoEvento, setTipoEvento] = useState('confraternizacao')
  const [data, setData] = useState(addDias(hoje(), 7))
  const [duracao, setDuracao] = useState(Math.max(ev.minHoras, 3) * 60)
  const [hora, setHora] = useState('14:00')
  const [qtd, setQtd] = useState(2)
  const [pessoas, setPessoas] = useState('')
  const [obs, setObs] = useState('')
  const [extrasIds, setExtrasIds] = useState([])
  const extrasOpcoes = config.extras || []
  const extras = montarExtras(config, extrasIds)
  const [nome, setNome] = useState(cliente.nome || '')
  const [tel, setTel] = useState(cliente.tel ? fmtTelefone(cliente.tel) : '')
  const [erro, setErro] = useState('')

  const inicios = useMemo(() => {
    const out = []
    for (let m = horaParaMin(config.abertura); m + duracao <= (horaParaMin(config.fechamento) || 1440); m += 60) out.push(minParaHora(m))
    return out
  }, [config.abertura, config.fechamento, duracao])
  const horaValida = inicios.includes(hora) ? hora : inicios[0]
  const sugeridas = data && horaValida ? sugerirQuadras(state, data, horaValida, duracao, qtd, agora) : null
  const estimativa = sugeridas ? precoReserva(config, sugeridas, data, horaValida, duracao) + valorExtras(extras) : 0
  const duracoes = []
  for (let hh = ev.minHoras; hh <= ev.maxHoras; hh++) duracoes.push(hh * 60)

  const enviar = () => {
    setErro('')
    const c = { nome: nome.trim(), tel: soDigitos(tel) }
    const res = pedirEvento({ data, hora: horaValida, duracao, qtdQuadras: qtd, cliente: c, pessoas, tipoEvento, obs, extras: extrasIds })
    if (!res.ok) return setErro(res.erro)
    setCliente(c)
    avisar('Pedido enviado para a arena')
    abrirSheet(() => <VoucherSheet id={res.reserva.id} novo />)
  }

  return (
    <div className="stack-lg">
      <PageHead title="Eventos e confraternizações" sub="Reserve várias quadras de uma vez para o seu grupo. A arena confirma o valor e você paga o sinal pelo Pix para garantir a data." />
      <div className="reservar-grid">
        <div className="card card-pad stack">
          <Field label="Tipo de evento">
            <Chips options={TIPOS_EVENTO} value={tipoEvento} onChange={setTipoEvento} />
          </Field>
          <div className="grid-2">
            <Field label="Dia" htmlFor="ev-data">
              <input id="ev-data" type="date" className="input" min={hoje()} max={addDias(hoje(), ev.diasAFrente)} value={data} onChange={(e) => setData(e.target.value)} />
            </Field>
            <Field label="Começa às" htmlFor="ev-hora">
              <select id="ev-hora" className="input" value={horaValida} onChange={(e) => setHora(e.target.value)}>
                {inicios.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid-2">
            <Field label="Duração" htmlFor="ev-dur">
              <select id="ev-dur" className="input" value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
                {duracoes.map((d) => (
                  <option key={d} value={d}>
                    {d / 60} horas
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Pessoas (aprox.)" htmlFor="ev-pessoas">
              <input id="ev-pessoas" className="input" inputMode="numeric" placeholder="Ex.: 24" value={pessoas} onChange={(e) => setPessoas(e.target.value.replace(/\D/g, ''))} />
            </Field>
          </div>
          <Field label="Quantas quadras">
            <Segmented options={config.quadras.map((_, i) => ({ id: i + 1, label: String(i + 1) }))} value={qtd} onChange={setQtd} />
          </Field>
          {extrasOpcoes.length > 0 && (
            <Field label="Vai precisar de algo?" hint="A arena confirma a disponibilidade junto com o evento.">
              <Chips multiple options={extrasOpcoes.map((x) => ({ id: x.id, label: `${x.nome} · ${fmtBRL(x.preco).replace(',00', '')}` }))} value={extrasIds} onChange={setExtrasIds} />
            </Field>
          )}
          <Field label="Observações" htmlFor="ev-obs" hint="Horário de chegada, o que vocês precisam, se vão levar comida...">
            <textarea id="ev-obs" className="input" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
          </Field>
          <div className="grid-2">
            <Field label="Seu nome" htmlFor="ev-nome">
              <input id="ev-nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e sobrenome" />
            </Field>
            <Field label="WhatsApp" htmlFor="ev-tel">
              <input id="ev-tel" className="input" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => setTel((t) => fmtTelefone(t))} placeholder="(11) 99999-9999" />
            </Field>
          </div>
          {erro && <Alert tone="danger">{erro}</Alert>}
          <button className="btn btn-primary so-celular" disabled={!sugeridas || !nome.trim() || soDigitos(tel).length < 10} onClick={enviar}>
            <Send size={16} /> Enviar pedido
          </button>
        </div>

        <aside className="card card-pad stack" style={{ position: 'sticky', top: 88 }}>
          <div className="card-title">Estimativa</div>
          {sugeridas ? (
            <>
              <div className="num bold" style={{ fontSize: 26, letterSpacing: '-0.02em' }}>
                {fmtBRL(estimativa)}
              </div>
              <div className="small muted">
                {qtd} quadra{qtd > 1 ? 's' : ''} × {duracao / 60}h · livres agora: {nomesQuadras(config, sugeridas)}.{extras.length > 0 && ` Inclui ${extras.map((x) => x.nome.toLowerCase()).join(', ')}.`} Sinal de {ev.sinalPct}% ({fmtBRL((estimativa * ev.sinalPct) / 100)}) para garantir depois da aprovação.
              </div>
            </>
          ) : (
            <Alert tone="warning">Não há {qtd} quadras livres nesse horário. Tente outro horário, outro dia ou menos quadras.</Alert>
          )}
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
            <li>Você envia o pedido.</li>
            <li>A arena confere e confirma quadras e valor (pode ter pacote especial).</li>
            <li>Você paga o sinal pelo Pix e recebe o voucher do evento.</li>
          </ol>
          <button className="btn btn-primary so-pc" disabled={!sugeridas || !nome.trim() || soDigitos(tel).length < 10} onClick={enviar}>
            <Send size={16} /> Enviar pedido
          </button>
        </aside>
      </div>
    </div>
  )
}
