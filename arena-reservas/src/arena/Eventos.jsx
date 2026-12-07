// Eventos e confraternizações: a arena aprova (ajustando quadras e valor) ou recusa os pedidos.
import { useState } from 'react'
import { Check, MessageCircle, PartyPopper, X } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, Empty, Field, MoneyInput, PageHead, Sheet } from '../components/ui.jsx'
import { descricaoReserva, textoEvento } from '../lib/mensagens.js'
import { STATUS, TIPOS_EVENTO, fmtCodigo, inicioMs, momento, nomesQuadras, precoReserva, quadraLivre, valorSinal } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, diaDaSemana, fmtBRL, fmtData, fmtTelefone, linkWhatsApp, primeiroNome } from '../lib/utils.js'
import { ItemArena } from './ItemArena.jsx'
import { ReservaArena } from './ReservaArena.jsx'

const nomeTipo = (r) => TIPOS_EVENTO.find((t) => t.id === r.evento?.tipo)?.label || 'Evento'

function AvisarCliente({ titulo, texto, tel }) {
  const { fecharSheet } = useUi()
  return (
    <Sheet
      title={titulo}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Fechar
          </button>
          {tel && (
            <a className="btn btn-primary" href={linkWhatsApp(tel, texto)} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => fecharSheet(), 300)}>
              <MessageCircle size={16} /> Avisar no WhatsApp
            </a>
          )}
        </>
      }
    >
      <div className="stack">
        <div className="small muted">Mensagem pronta para o cliente:</div>
        <div className="card card-pad small" style={{ whiteSpace: 'pre-wrap', background: 'var(--surface-2)' }}>
          {texto}
        </div>
      </div>
    </Sheet>
  )
}

function AprovarSheet({ id }) {
  const { state, agora, aprovarEvento } = useReservas()
  const { fecharSheet, trocarSheet } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  const [quadras, setQuadras] = useState(r?.quadraIds || [])
  const [valor, setValor] = useState('')
  const [erro, setErro] = useState('')
  if (!r) return null
  const { config } = state
  const livres = config.quadras.filter((q) => quadraLivre(state, q.id, r.data, r.hora, r.duracao, agora, r.id)).map((q) => q.id)
  const escolhidas = quadras.filter((q) => livres.includes(q))
  const tabela = escolhidas.length ? precoReserva(config, escolhidas, r.data, r.hora, r.duracao) : 0
  const total = valor === '' ? tabela : Number(valor)
  const sinal = valorSinal(total, config.evento.sinalPct)

  const aprovar = () => {
    setErro('')
    const res = aprovarEvento(r.id, { quadraIds: escolhidas, valor: valor === '' ? null : valor })
    if (!res.ok) return setErro(res.erro)
    trocarSheet(() => <AvisarCliente titulo="Evento aprovado" texto={textoEvento(config, res.reserva, true)} tel={r.cliente.tel} />)
  }

  return (
    <Sheet
      title="Aprovar evento"
      subtitle={`${r.cliente.nome} · ${nomeTipo(r)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" disabled={!escolhidas.length} onClick={aprovar}>
            Aprovar · {fmtBRL(total)}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="small muted">
          {DIAS_SEMANA_LONGO[diaDaSemana(r.data)]}, {fmtData(r.data)} · {r.hora}, {r.duracao / 60} horas
        </div>
        <Field label="Quadras" hint="Só aparecem as quadras livres nesse horário.">
          <Chips multiple options={config.quadras.filter((q) => livres.includes(q.id)).map((q) => ({ id: q.id, label: q.nome }))} value={escolhidas} onChange={setQuadras} />
        </Field>
        <Field label="Valor do evento" hint={valor === '' ? `Pela tabela de preços (${fmtBRL(tabela)}). Pode dar um valor de pacote.` : `Tabela: ${fmtBRL(tabela)}`}>
          <MoneyInput value={valor === '' ? tabela : valor} onChange={setValor} />
        </Field>
        <Alert tone="info">
          O cliente paga o sinal de {config.evento.sinalPct}% ({fmtBRL(sinal)}) pelo Pix em até {config.evento.prazoSinalHoras} horas para garantir. O restante é pago no dia.
        </Alert>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

const MOTIVOS = ['Horário já ocupado', 'Arena fechada nesse dia', 'Não atendemos esse tipo de evento']

function RecusarSheet({ id }) {
  const { state, recusarEvento } = useReservas()
  const { fecharSheet, trocarSheet } = useUi()
  const r = state.reservas.find((x) => x.id === id)
  const [motivo, setMotivo] = useState(MOTIVOS[0])
  const [outro, setOutro] = useState('')
  if (!r) return null
  const { config } = state
  const texto = motivo === 'outro' ? outro.trim() : motivo

  const recusar = () => {
    const res = recusarEvento(r.id, texto)
    if (!res.ok) return
    const msg = `Olá, ${primeiroNome(r.cliente.nome)}! Infelizmente não conseguimos atender o pedido de evento para ${descricaoReserva(config, r)}${texto ? ` (${texto.toLowerCase()})` : ''}. Se quiser, podemos ver outra data. 🙂`
    trocarSheet(() => <AvisarCliente titulo="Pedido recusado" texto={msg} tel={r.cliente.tel} />)
  }

  return (
    <Sheet
      title="Recusar pedido"
      subtitle={r.cliente.nome}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-danger" disabled={motivo === 'outro' && !outro.trim()} onClick={recusar}>
            Recusar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Motivo">
          <Chips options={[...MOTIVOS.map((m) => ({ id: m, label: m })), { id: 'outro', label: 'Outro' }]} value={motivo} onChange={setMotivo} />
        </Field>
        {motivo === 'outro' && <input className="input" value={outro} onChange={(e) => setOutro(e.target.value)} placeholder="Escreva o motivo" autoFocus aria-label="Motivo" />}
      </div>
    </Sheet>
  )
}

function CartaoPedido({ r }) {
  const { state } = useReservas()
  const { abrirSheet } = useUi()
  const { config } = state
  return (
    <div className="card card-pad pedido-evento">
      <div className="row-between" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div className="bold">{r.cliente.nome}</div>
          <div className="small muted">
            {nomeTipo(r)} · pedido {fmtCodigo(r.codigo)}
          </div>
        </div>
        <div className="num bold" style={{ whiteSpace: 'nowrap' }}>
          {fmtBRL(r.valor)}
        </div>
      </div>
      <div className="kv-linha">
        <span>
          <b>
            {DIAS_SEMANA_LONGO[diaDaSemana(r.data)]}, {fmtData(r.data)}
          </b>
        </span>
        <span>
          {r.hora} · {r.duracao / 60} horas
        </span>
        <span>{nomesQuadras(config, r.quadraIds)}</span>
        {r.evento?.pessoas && <span>{r.evento.pessoas} pessoas</span>}
        {r.cliente.tel && <span>{fmtTelefone(r.cliente.tel)}</span>}
      </div>
      {r.obs && <div className="small" style={{ background: 'var(--surface-2)', borderRadius: 10, padding: '8px 12px' }}>“{r.obs}”</div>}
      <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
        {r.cliente.tel && (
          <a className="btn btn-ghost btn-sm" href={linkWhatsApp(r.cliente.tel, `Olá, ${primeiroNome(r.cliente.nome)}! Recebemos o pedido do seu evento (${descricaoReserva(config, r)}).`)} target="_blank" rel="noreferrer">
            <MessageCircle size={15} className="tone-success" /> Conversar
          </a>
        )}
        <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <RecusarSheet id={r.id} />)}>
          <X size={15} /> Recusar
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => abrirSheet(() => <AprovarSheet id={r.id} />)}>
          <Check size={15} /> Aprovar
        </button>
      </div>
    </div>
  )
}

export function Eventos({ semTitulo }) {
  const { state, agora } = useReservas()
  const { abrirSheet } = useUi()
  const { config } = state
  const eventos = state.reservas.filter((r) => r.tipo === 'evento').sort((a, b) => inicioMs(a) - inicioMs(b))
  const pedidos = eventos.filter((r) => r.status === STATUS.pedido)
  const proximos = eventos.filter((r) => [STATUS.aguardando, STATUS.confirmada].includes(r.status) && momento(r, agora) !== 'encerrada')

  return (
    <div className="stack-lg">
      {!semTitulo && <PageHead title="Eventos" sub="Confraternizações, aniversários e eventos de empresa pedidos pelo site." />}
      <div className="arena-dupla">
        <div>
          <div className="section-title">Pedidos esperando resposta</div>
          {pedidos.length ? (
            <div className="stack">
              {pedidos.map((r) => (
                <CartaoPedido key={r.id} r={r} />
              ))}
            </div>
          ) : (
            <div className="card">
              <Empty icon={PartyPopper} title="Nenhum pedido novo">
                Quando alguém pedir um evento pelo site, ele aparece aqui.
              </Empty>
            </div>
          )}
        </div>
        <div>
          <div className="section-title">Próximos eventos</div>
          {proximos.length ? (
            <div className="card list">
              {proximos.map((r) => (
                <ItemArena key={r.id} r={r} config={config} agora={agora} onClick={() => abrirSheet(() => <ReservaArena id={r.id} />)} extra={<span className="tiny muted">{nomeTipo(r)}</span>} />
              ))}
            </div>
          ) : (
            <div className="card card-pad small muted">Nenhum evento marcado.</div>
          )}
          <div className="tiny muted" style={{ marginTop: 8 }}>
            Evento aprovado segura as quadras por {config.evento.prazoSinalHoras} horas esperando o sinal. Sem o sinal, as quadras voltam a ficar livres.
          </div>
        </div>
      </div>
    </div>
  )
}
