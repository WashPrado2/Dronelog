// Clientes: quem reserva, quanto deve, crédito, faltas e quem pode pagar depois do jogo.
import { useMemo, useState } from 'react'
import { ChevronRight, Gift, MessageCircle, Repeat, Search, Users } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Avatar, Badge, Chips, Empty, Field, MoneyInput, PageHead, Segmented, Sheet } from '../components/ui.jsx'
import { FIXO, STATUS, clienteLiberado, creditoDe, dividaCliente, extratoCredito, faltasDoCliente, inicioMs, instante, mesmoCliente, proximoJogoFixo, rotuloFixo } from '../lib/reservas.js'
import { fmtBRL, fmtDataCurta, fmtTelefone, horaParaMin, linkWhatsApp, normalizar, soDigitos, toISODate } from '../lib/utils.js'
import { CartaoPacote } from '../cliente/Pacotes.jsx'
import { FixoArena } from './FixoArena.jsx'
import { ItemArena } from './ItemArena.jsx'
import { FORMAS_RECEBER, ReservaArena } from './ReservaArena.jsx'

/** Junta os clientes pelo WhatsApp (reservas, horários fixos, pacotes e lista de espera). */
export function listaClientes(state, agora) {
  const mapa = new Map()
  const add = (cli, quando) => {
    const t = soDigitos(cli?.tel)
    if (t.length < 10) return null
    let c = mapa.get(t)
    if (!c) {
      c = { tel: t, nome: cli.nome, ultimo: 0, jogos: 0, fixos: 0 }
      mapa.set(t, c)
    }
    if (quando >= c.ultimo) {
      c.ultimo = quando
      c.nome = cli.nome
    }
    return c
  }
  for (const r of state.reservas) {
    const c = add(r.cliente, inicioMs(r))
    if (c && r.status === STATUS.confirmada && !r.faltou && !r.chuva && inicioMs(r) <= agora) c.jogos++
  }
  for (const f of state.fixos || []) {
    const ativo = f.status === FIXO.ativo && (!f.fim || f.fim >= toISODate(new Date(agora)))
    const prox = ativo ? proximoJogoFixo(f, agora) : null
    const c = add(f.cliente, prox ? instante(prox, horaParaMin(f.hora)) : f.criadoEm)
    if (c && ativo) c.fixos++
  }
  for (const x of state.compras || []) add(x.cliente, x.criadoEm)
  for (const e of state.espera || []) add(e.cliente, e.criadoEm)
  return [...mapa.values()].map((c) => ({
    ...c,
    faltas: faltasDoCliente(state, c.tel, agora),
    deve: dividaCliente(state, c.tel, agora).total,
    credito: creditoDe(state, c.tel),
    liberado: clienteLiberado(state.config, c.tel)
  }))
}

function VenderPacote({ tel, nome }) {
  const { state, comprarPacote } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const pacotes = state.config.pacotes || []
  const [id, setId] = useState(pacotes[0]?.id)
  const [forma, setForma] = useState('pix')
  const [erro, setErro] = useState('')
  const p = pacotes.find((x) => x.id === id)
  return (
    <Sheet
      title="Vender pacote"
      subtitle={nome}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!p}
            onClick={() => {
              const res = comprarPacote({ pacoteId: id, cliente: { nome, tel } }, { origem: 'balcao', forma })
              if (!res.ok) return setErro(res.erro)
              avisar(`${fmtBRL(p.credito)} de crédito para ${nome}`)
              fecharSheet()
            }}
          >
            Recebi {p ? fmtBRL(p.preco) : ''}
          </button>
        </>
      }
    >
      <div className="stack">
        {pacotes.length ? (
          <div className="pacotes">
            {pacotes.map((x) => (
              <CartaoPacote key={x.id} p={x} on={x.id === id} onClick={() => setId(x.id)} />
            ))}
          </div>
        ) : (
          <Alert tone="info">Cadastre os pacotes em Ajustes → Pacotes de crédito.</Alert>
        )}
        <Field label="Pagou com">
          <Chips options={FORMAS_RECEBER} value={forma} onChange={setForma} />
        </Field>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

function AjustarCredito({ tel, nome }) {
  const { state, ajustarCredito } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const [sinal, setSinal] = useState('dar')
  const [valor, setValor] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const saldoAtual = creditoDe(state, tel)
  return (
    <Sheet
      title="Ajustar crédito"
      subtitle={`${nome} · saldo ${fmtBRL(saldoAtual)}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!(Number(valor) > 0)}
            onClick={() => {
              const v = Number(valor) * (sinal === 'dar' ? 1 : -1)
              const res = ajustarCredito({ tel, valor: v, motivo: motivo.trim() })
              if (!res.ok) return setErro(res.erro)
              avisar(sinal === 'dar' ? `${fmtBRL(valor)} de crédito dado` : `${fmtBRL(valor)} de crédito usado`)
              fecharSheet()
            }}
          >
            Confirmar
          </button>
        </>
      }
    >
      <div className="stack">
        <Segmented
          options={[
            { id: 'dar', label: 'Dar crédito' },
            { id: 'usar', label: 'Usar no balcão' }
          ]}
          value={sinal}
          onChange={setSinal}
        />
        <Field label="Valor">
          <MoneyInput value={valor} onChange={setValor} autoFocus />
        </Field>
        <Field label="Motivo" htmlFor="cr-motivo" hint={sinal === 'dar' ? 'Ex.: cortesia, compensação, troca de horário.' : 'Ex.: pagou bebida, aluguel de bola.'}>
          <input id="cr-motivo" className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </Field>
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}

export function ClienteSheet({ tel }) {
  const { state, agora, liberar } = useReservas()
  const { abrirSheet, fecharSheet } = useUi()
  const { config } = state
  const c = listaClientes(state, agora).find((x) => x.tel === soDigitos(tel))
  if (!c) return null
  const reservas = state.reservas.filter((r) => mesmoCliente(r, tel)).sort((a, b) => inicioMs(b) - inicioMs(a))
  const fixos = (state.fixos || []).filter((f) => mesmoCliente(f, tel))
  const extrato = extratoCredito(state, tel).slice(0, 6)
  return (
    <Sheet title={c.nome} subtitle={fmtTelefone(c.tel)} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="mini-kpis">
          <div>
            <span>Jogos</span>
            <b>{c.jogos}</b>
          </div>
          <div>
            <span>Faltas</span>
            <b className={c.faltas >= (config.faltas?.limite || 99) ? 'tone-warning' : ''}>{c.faltas}</b>
          </div>
          <div>
            <span>Deve</span>
            <b className={c.deve > 0 ? 'tone-warning' : ''}>{fmtBRL(c.deve).replace(',00', '')}</b>
          </div>
          <div>
            <span>Crédito</span>
            <b className={c.credito > 0 ? 'tone-success' : ''}>{fmtBRL(c.credito).replace(',00', '')}</b>
          </div>
        </div>
        {c.faltas >= (config.faltas?.limite || 99) && <Alert tone="warning">Faltou {c.faltas} vezes sem avisar nos últimos {config.faltas.dias} dias: só reserva pagando tudo na hora.</Alert>}

        <label className="check">
          <input type="checkbox" checked={c.liberado} onChange={(e) => liberar(c.tel, e.target.checked)} />
          <span>
            Pode reservar e pagar depois do jogo
            <span className="tiny muted" style={{ display: 'block' }}>
              Cliente de confiança: vê a opção “Pagar depois do jogo” no site.
            </span>
          </span>
        </label>

        <div className="grid-2">
          <a className="btn btn-secondary" href={linkWhatsApp(c.tel, `Olá, ${c.nome.split(' ')[0]}! Aqui é da ${config.nomeArena}.`)} target="_blank" rel="noreferrer">
            <MessageCircle size={16} className="tone-success" /> WhatsApp
          </a>
          <button className="btn btn-secondary" onClick={() => abrirSheet(() => <VenderPacote tel={c.tel} nome={c.nome} />)}>
            <Gift size={16} /> Vender pacote
          </button>
          <button className="btn btn-secondary" onClick={() => abrirSheet(() => <AjustarCredito tel={c.tel} nome={c.nome} />)}>
            Ajustar crédito
          </button>
        </div>

        {fixos.length > 0 && (
          <div>
            <div className="section-title">Horário fixo</div>
            <div className="card list">
              {fixos.map((f) => {
                const st = rotuloFixo(f, agora)
                return (
                  <button key={f.id} className="list-item" onClick={() => abrirSheet(() => <FixoArena id={f.id} />)}>
                    <Repeat size={18} className="faint" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="bold ellipsis">{`${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][f.diaSemana]} · ${f.hora}`}</div>
                      <Badge tone={st.tom}>{st.texto}</Badge>
                    </div>
                    <ChevronRight size={18} className="faint" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {reservas.length > 0 && (
          <div>
            <div className="section-title">Reservas</div>
            <div className="card list">
              {reservas.slice(0, 8).map((r) => (
                <ItemArena key={r.id} r={r} config={config} agora={agora} onClick={() => abrirSheet(() => <ReservaArena id={r.id} />)} />
              ))}
            </div>
          </div>
        )}

        {extrato.length > 0 && (
          <div>
            <div className="section-title">Crédito</div>
            <div className="card list">
              {extrato.map((x) => (
                <div key={x.id} className="list-item" style={{ minHeight: 0 }}>
                  <div className="grow small">
                    <b>{x.motivo}</b>
                    <span className="muted"> · {fmtDataCurta(toISODate(new Date(x.em)))}</span>
                  </div>
                  <span className={`num bold ${x.valor > 0 ? 'tone-success' : ''}`}>
                    {x.valor > 0 ? '+' : '−'}
                    {fmtBRL(Math.abs(x.valor))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'deve', label: 'Devendo' },
  { id: 'credito', label: 'Com crédito' },
  { id: 'fixo', label: 'Horário fixo' },
  { id: 'faltas', label: 'Faltaram' },
  { id: 'liberado', label: 'Pagam depois' }
]

export function Clientes() {
  const { state, agora } = useReservas()
  const { abrirSheet } = useUi()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const todos = useMemo(() => listaClientes(state, agora).sort((a, b) => b.ultimo - a.ultimo), [state, agora])
  const termo = normalizar(busca.trim())
  const dig = soDigitos(busca)
  const lista = todos
    .filter((c) => !termo || normalizar(c.nome).includes(termo) || (dig.length >= 4 && c.tel.includes(dig)))
    .filter((c) => filtro === 'todos' || (filtro === 'deve' && c.deve > 0) || (filtro === 'credito' && c.credito > 0) || (filtro === 'fixo' && c.fixos > 0) || (filtro === 'faltas' && c.faltas > 0) || (filtro === 'liberado' && c.liberado))
  const conta = (id) => todos.filter((c) => (id === 'deve' ? c.deve > 0 : id === 'credito' ? c.credito > 0 : id === 'fixo' ? c.fixos > 0 : id === 'faltas' ? c.faltas > 0 : id === 'liberado' ? c.liberado : true)).length

  return (
    <div className="stack-lg">
      <PageHead title="Clientes" sub={`${todos.length} clientes pelo WhatsApp: quem deve, crédito, faltas e quem pode pagar depois.`} />
      <div className="card card-pad stack-sm">
        <div style={{ position: 'relative' }}>
          <Search size={16} className="faint" style={{ position: 'absolute', left: 12, top: 13 }} />
          <input className="input" style={{ paddingLeft: 36 }} placeholder="Nome ou WhatsApp" aria-label="Procurar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Chips scroll options={FILTROS.map((f) => ({ ...f, count: f.id === 'todos' ? null : conta(f.id) || null }))} value={filtro} onChange={setFiltro} />
      </div>
      {lista.length ? (
        <div className="card list">
          {lista.map((c) => (
            <button key={c.tel} className="list-item" onClick={() => abrirSheet(() => <ClienteSheet tel={c.tel} />)}>
              <Avatar nome={c.nome} tone={c.fixos ? 'accent' : undefined} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="bold ellipsis">{c.nome}</div>
                <div className="row wrap" style={{ gap: 6, marginTop: 3 }}>
                  <span className="tiny muted">{fmtTelefone(c.tel)}</span>
                  {c.fixos > 0 && <Badge tone="info">Fixo</Badge>}
                  {c.liberado && <Badge>Paga depois</Badge>}
                  {c.faltas > 0 && <Badge tone="warning">{c.faltas} falta{c.faltas > 1 ? 's' : ''}</Badge>}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                {c.deve > 0 && <div className="small bold tone-warning">deve {fmtBRL(c.deve)}</div>}
                {c.credito > 0 && <div className="small tone-success">crédito {fmtBRL(c.credito)}</div>}
              </div>
              <ChevronRight size={18} className="faint" />
            </button>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty icon={Users} title="Nenhum cliente encontrado" />
        </div>
      )}
    </div>
  )
}
