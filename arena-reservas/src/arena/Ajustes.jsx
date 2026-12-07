// Ajustes da arena: preços, horários, regras de pagamento, clientes que pagam depois, aulas fixas e eventos.
import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, ConfirmSheet, Field, MoneyInput, PageHead, Segmented, Sheet } from '../components/ui.jsx'
import { nomesQuadras } from '../lib/reservas.js'
import { DIAS_SEMANA, fmtBRL, fmtDuracao, fmtTelefone, minParaHora, newId, soDigitos } from '../lib/utils.js'

const CORES_DESTAQUE = [
  { id: 'azul', label: 'Azul', cor: '#1f5fd6' },
  { id: 'verde', label: 'Verde', cor: '#0f7a57' },
  { id: 'laranja', label: 'Laranja', cor: '#c4500c' },
  { id: 'roxo', label: 'Roxo', cor: '#5b45c9' },
  { id: 'grafite', label: 'Grafite', cor: '#1f242d' }
]
const HORAS = Array.from({ length: 24 }, (_, i) => minParaHora(i * 60))
const nomeHora = (h) => (h === '00:00' ? 'Meia-noite' : h)

function NovaAula() {
  const { state, salvarConfig } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const [nome, setNome] = useState('')
  const [dias, setDias] = useState([1, 3])
  const [hora, setHora] = useState('19:00')
  const [duracao, setDuracao] = useState(60)
  const [quadraIds, setQuadraIds] = useState([config.quadras[0].id])
  const ok = nome.trim() && dias.length && quadraIds.length
  return (
    <Sheet
      title="Nova aula fixa"
      subtitle="O horário fica bloqueado toda semana para as reservas."
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!ok}
            onClick={() => {
              salvarConfig({ aulasFixas: [...config.aulasFixas, { id: newId(), nome: nome.trim(), dias: [...dias].sort(), hora, duracao, quadraIds }] })
              avisar('Aula fixa adicionada')
              fecharSheet()
            }}
          >
            Adicionar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Nome" htmlFor="aula-nome">
          <input id="aula-nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Aula iniciante" autoFocus />
        </Field>
        <Field label="Dias">
          <div className="dias-semana">
            {DIAS_SEMANA.map((d, i) => (
              <button key={d} type="button" className={dias.includes(i) ? 'on' : ''} aria-pressed={dias.includes(i)} onClick={() => setDias(dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i])}>
                {d}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid-2">
          <Field label="Começa às" htmlFor="aula-hora">
            <select id="aula-hora" className="input" value={hora} onChange={(e) => setHora(e.target.value)}>
              {HORAS.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
          <Field label="Duração" htmlFor="aula-dur">
            <select id="aula-dur" className="input" value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
              {[60, 90, 120].map((d) => (
                <option key={d} value={d}>
                  {fmtDuracao(d)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Quadras">
          <Chips multiple options={config.quadras.map((q) => ({ id: q.id, label: q.nome }))} value={quadraIds} onChange={setQuadraIds} />
        </Field>
      </div>
    </Sheet>
  )
}

const nomeDias = (dias) => {
  const d = [...dias].sort()
  if (d.join() === '1,2,3,4,5') return 'Seg a sex'
  if (d.join() === '0,6') return 'Sáb e dom'
  if (d.length === 7) return 'Todos os dias'
  return d.map((x) => DIAS_SEMANA[x]).join(', ')
}

function NovaPromocao() {
  const { state, salvarConfig } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const [nome, setNome] = useState('')
  const [dias, setDias] = useState([1, 2, 3, 4, 5])
  const [de, setDe] = useState('07:00')
  const [ate, setAte] = useState('12:00')
  const [pct, setPct] = useState(20)
  const ok = nome.trim() && dias.length && (Number(ate.slice(0, 2)) || 24) > Number(de.slice(0, 2))
  return (
    <Sheet
      title="Nova promoção"
      subtitle="Desconto automático para quem reserva nesses horários."
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!ok}
            onClick={() => {
              salvarConfig({ promocoes: [...(config.promocoes || []), { id: newId(), nome: nome.trim(), dias: [...dias].sort(), de, ate, descontoPct: pct, ativo: true }] })
              avisar('Promoção criada')
              fecharSheet()
            }}
          >
            Criar promoção
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Nome" htmlFor="pr-nome" hint="Aparece para o cliente. Ex.: Manhã de semana, Almoço, Domingo à noite.">
          <input id="pr-nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        </Field>
        <Field label="Dias">
          <div className="dias-semana">
            {DIAS_SEMANA.map((d, i) => (
              <button key={d} type="button" className={dias.includes(i) ? 'on' : ''} aria-pressed={dias.includes(i)} onClick={() => setDias(dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i])}>
                {d}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid-3">
          <Field label="Começando de" htmlFor="pr-de">
            <select id="pr-de" className="input" value={de} onChange={(e) => setDe(e.target.value)}>
              {HORAS.slice(5).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
          <Field label="Até" htmlFor="pr-ate">
            <select id="pr-ate" className="input" value={ate} onChange={(e) => setAte(e.target.value)}>
              {[...HORAS.slice(6), '00:00'].map((h) => (
                <option key={h} value={h}>
                  {nomeHora(h)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Desconto" htmlFor="pr-pct">
            <select id="pr-pct" className="input" value={pct} onChange={(e) => setPct(Number(e.target.value))}>
              {[10, 15, 20, 25, 30, 40, 50].map((p) => (
                <option key={p} value={p}>
                  {p}%
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
    </Sheet>
  )
}

function NovoPacote() {
  const { state, salvarConfig } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const [preco, setPreco] = useState(900)
  const [credito, setCredito] = useState(1000)
  const ok = Number(preco) > 0 && Number(credito) >= Number(preco)
  const nome = `Pacote ${fmtBRL(credito).replace('R$ ', '').replace(',00', '')}`
  return (
    <Sheet
      title="Novo pacote de crédito"
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!ok}
            onClick={() => {
              salvarConfig({ pacotes: [...(config.pacotes || []), { id: newId(), nome, preco: Number(preco), credito: Number(credito) }].sort((a, b) => a.preco - b.preco) })
              avisar('Pacote criado')
              fecharSheet()
            }}
          >
            Criar pacote
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-2">
          <Field label="O cliente paga">
            <MoneyInput value={preco} onChange={setPreco} autoFocus />
          </Field>
          <Field label="E ganha de crédito">
            <MoneyInput value={credito} onChange={setCredito} />
          </Field>
        </div>
        {ok && Number(credito) > Number(preco) && (
          <Alert tone="success">
            Bônus de {fmtBRL(credito - preco)} ({Math.round(((credito - preco) / preco) * 100)}%). O dinheiro entra antes e o cliente volta mais vezes.
          </Alert>
        )}
        {!ok && <Alert tone="warning">O crédito precisa ser igual ou maior que o valor pago.</Alert>}
      </div>
    </Sheet>
  )
}

function NovoExtra() {
  const { state, salvarConfig } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('')
  const [onde, setOnde] = useState('todas')
  const ok = nome.trim() && Number(preco) > 0
  return (
    <Sheet
      title="Novo item para alugar"
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            disabled={!ok}
            onClick={() => {
              salvarConfig({ extras: [...(config.extras || []), { id: newId(), nome: nome.trim(), preco: Number(preco), onde }] })
              avisar('Item adicionado')
              fecharSheet()
            }}
          >
            Adicionar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Item" htmlFor="ex-nome">
          <input id="ex-nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Rede de vôlei, Coletes, Freezer" autoFocus />
        </Field>
        <Field label="Preço">
          <MoneyInput value={preco} onChange={setPreco} />
        </Field>
        <Field label="Oferecer em">
          <Segmented
            options={[
              { id: 'todas', label: 'Todas as reservas' },
              { id: 'evento', label: 'Só eventos' }
            ]}
            value={onde}
            onChange={setOnde}
          />
        </Field>
      </div>
    </Sheet>
  )
}

/** Linha de lista com botão de remover (promoções, pacotes, extras). */
function LinhaRemover({ titulo, sub, onRemover, extra }) {
  return (
    <div className="list-item" style={{ minHeight: 0 }}>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="bold ellipsis">{titulo}</div>
        <div className="small muted">{sub}</div>
      </div>
      {extra}
      <button className="icon-btn" aria-label={`Remover ${titulo}`} onClick={onRemover}>
        <Trash2 size={16} />
      </button>
    </div>
  )
}

export function Ajustes() {
  const { state, salvarConfig, carregarExemplo, zerar } = useReservas()
  const { rota, abrirSheet, avisar } = useUi()
  const { config } = state
  const pg = config.pagamento
  const ev = config.evento
  const [tel, setTel] = useState('')
  const secaoPagamento = useRef(null)
  useEffect(() => {
    if (rota.params?.secao === 'pagamento') secaoPagamento.current?.scrollIntoView({ block: 'start' })
  }, [rota.params?.secao])

  const setPg = (patch) => salvarConfig({ pagamento: { ...pg, ...patch } })
  const setEv = (patch) => salvarConfig({ evento: { ...ev, ...patch } })
  const setSub = (chave, patch) => salvarConfig({ [chave]: { ...config[chave], ...patch } })
  const remover = (chave, id, nome) =>
    abrirSheet(() => <ConfirmSheet title={`Remover ${nome}?`} message="Deixa de aparecer para os clientes. O que já foi vendido ou reservado continua valendo." confirmLabel="Remover" danger onConfirm={() => salvarConfig({ [chave]: (config[chave] || []).filter((x) => x.id !== id) })} />)
  const setPix = (patch) => salvarConfig({ pix: { ...config.pix, ...patch } })
  const setPreco = (tipo, faixa, v) => salvarConfig({ precos: { ...config.precos, [tipo]: { ...config.precos[tipo], [faixa]: v } } })
  const setQuadra = (id, patch) => salvarConfig({ quadras: config.quadras.map((q) => (q.id === id ? { ...q, ...patch } : q)) })

  const addLiberado = () => {
    const d = soDigitos(tel)
    if (d.length < 10) return avisar('Digite o WhatsApp com DDD', 'erro')
    if (config.liberados.includes(d)) return avisar('Esse número já está na lista', 'erro')
    salvarConfig({ liberados: [...config.liberados, d] })
    setTel('')
  }

  return (
    <div className="stack-lg">
      <PageHead title="Ajustes" sub="Tudo que muda aqui vale na hora para quem reserva pelo site." />
      <div className="ajustes-grid">
        <section className="card card-pad stack">
          <div className="card-title">Arena</div>
          <Field label="Nome" htmlFor="aj-nome">
            <input id="aj-nome" className="input" value={config.nomeArena} onChange={(e) => salvarConfig({ nomeArena: e.target.value })} />
          </Field>
          <Field label="Endereço" htmlFor="aj-end" hint="Aparece no voucher.">
            <input id="aj-end" className="input" value={config.endereco} onChange={(e) => salvarConfig({ endereco: e.target.value })} />
          </Field>
          <Field label="WhatsApp da arena" htmlFor="aj-whats">
            <input id="aj-whats" className="input" inputMode="tel" value={fmtTelefone(config.whatsapp)} onChange={(e) => salvarConfig({ whatsapp: soDigitos(e.target.value) })} />
          </Field>
          <Field label="Aparência">
            <Segmented
              options={[
                { id: 'auto', label: 'Automático' },
                { id: 'light', label: 'Claro' },
                { id: 'dark', label: 'Escuro' }
              ]}
              value={config.tema || 'auto'}
              onChange={(v) => salvarConfig({ tema: v })}
            />
          </Field>
          <Field label="Cor de destaque">
            <div className="cores" role="radiogroup" aria-label="Cor de destaque">
              {CORES_DESTAQUE.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={(config.corDestaque || 'azul') === c.id} className={`cor ${(config.corDestaque || 'azul') === c.id ? 'on' : ''}`} onClick={() => salvarConfig({ corDestaque: c.id })}>
                  <i style={{ background: c.cor }} /> {c.label}
                </button>
              ))}
            </div>
          </Field>
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Pix para receber</div>
          <Field label="Chave Pix" htmlFor="aj-chave" hint="CNPJ, e-mail, celular ou chave aleatória da conta da arena.">
            <input id="aj-chave" className="input" value={config.pix.chave} onChange={(e) => setPix({ chave: e.target.value.trim() })} />
          </Field>
          <div className="grid-2">
            <Field label="Nome do recebedor" htmlFor="aj-pixnome">
              <input id="aj-pixnome" className="input" value={config.pix.nome} onChange={(e) => setPix({ nome: e.target.value })} placeholder={config.nomeArena} />
            </Field>
            <Field label="Cidade" htmlFor="aj-pixcid">
              <input id="aj-pixcid" className="input" value={config.pix.cidade} onChange={(e) => setPix({ cidade: e.target.value })} />
            </Field>
          </div>
          {!config.pix.chave && <Alert tone="warning">Sem chave Pix o cliente não consegue pagar pelo site.</Alert>}
          <div className="small muted">Na versão final, o Pix é gerado pela conta da arena no banco ou no Mercado Pago/Asaas, e a confirmação chega sozinha.</div>
        </section>

        <section className="card card-pad stack" ref={secaoPagamento} style={{ scrollMarginTop: 24 }}>
          <div className="card-title">Pagamento da reserva</div>
          <Field label="Ao reservar, o cliente paga">
            <Segmented
              options={[
                { id: 'total', label: 'Tudo na hora' },
                { id: 'sinal', label: 'Sinal ou tudo' }
              ]}
              value={pg.modo}
              onChange={(v) => setPg({ modo: v })}
            />
          </Field>
          <div className="grid-2">
            {pg.modo === 'sinal' && (
              <Field label="Sinal" htmlFor="aj-sinal">
                <select id="aj-sinal" className="input" value={pg.sinalPct} onChange={(e) => setPg({ sinalPct: Number(e.target.value) })}>
                  {[20, 30, 40, 50, 60].map((p) => (
                    <option key={p} value={p}>
                      {p}% do valor
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Prazo para pagar o Pix" htmlFor="aj-prazo">
              <select id="aj-prazo" className="input" value={pg.prazoPixMin} onChange={(e) => setPg({ prazoPixMin: Number(e.target.value) })}>
                {[10, 15, 20, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} minutos
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Cancelar com devolução até" htmlFor="aj-cancel">
              <select id="aj-cancel" className="input" value={config.cancelamentoHoras} onChange={(e) => salvarConfig({ cancelamentoHoras: Number(e.target.value) })}>
                {[2, 6, 12, 24, 48].map((h) => (
                  <option key={h} value={h}>
                    {h} horas antes
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" checked={pg.bloquearDevedor} onChange={(e) => setPg({ bloquearDevedor: e.target.checked })} />
            <span>
              Quem jogou e não pagou só reserva de novo depois de pagar
              <span className="tiny muted" style={{ display: 'block' }}>
                O site mostra o valor em aberto e o Pix para quitar.
              </span>
            </span>
          </label>
          <label className="check">
            <input type="checkbox" checked={pg.pagarDepois} onChange={(e) => setPg({ pagarDepois: e.target.checked })} />
            <span>
              Clientes de confiança podem reservar e pagar depois do jogo
              <span className="tiny muted" style={{ display: 'block' }}>
                Só os números da lista abaixo veem a opção "Pagar depois".
              </span>
            </span>
          </label>
          {pg.pagarDepois && (
            <>
              <div className="row" style={{ gap: 8 }}>
                <input
                  className="input grow"
                  inputMode="tel"
                  placeholder="WhatsApp com DDD"
                  aria-label="WhatsApp do cliente de confiança"
                  value={tel}
                  onChange={(e) => setTel(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addLiberado()}
                />
                <button className="btn btn-secondary" onClick={addLiberado}>
                  <Plus size={16} /> Adicionar
                </button>
              </div>
              {config.liberados.length ? (
                <div className="lista-telefones">
                  {config.liberados.map((t) => (
                    <span key={t} className="tel-chip">
                      {fmtTelefone(t)}
                      <button aria-label={`Tirar ${fmtTelefone(t)} da lista`} onClick={() => salvarConfig({ liberados: config.liberados.filter((x) => x !== t) })}>
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="small muted">Nenhum cliente na lista ainda.</div>
              )}
            </>
          )}
          <div className="small muted">Pagamento com cartão (com garantia no cartão para quem paga depois) fica para a versão final, com a conta da arena no Mercado Pago ou Asaas.</div>
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Preço por hora</div>
          {['interna', 'externa'].map((tipo) => (
            <div key={tipo} className="stack" style={{ gap: 8 }}>
              <div className="small bold">{tipo === 'interna' ? 'Quadras internas' : 'Quadras externas'}</div>
              <div className="grid-3">
                <Field label="Dia">
                  <MoneyInput value={config.precos[tipo].dia} onChange={(v) => setPreco(tipo, 'dia', v)} />
                </Field>
                <Field label={`Noite (${config.inicioNoite}+)`}>
                  <MoneyInput value={config.precos[tipo].noite} onChange={(v) => setPreco(tipo, 'noite', v)} />
                </Field>
                <Field label="Sáb e dom">
                  <MoneyInput value={config.precos[tipo].fimDeSemana} onChange={(v) => setPreco(tipo, 'fimDeSemana', v)} />
                </Field>
              </div>
            </div>
          ))}
          <Field label="Preço de noite a partir de" htmlFor="aj-noite">
            <select id="aj-noite" className="input" value={config.inicioNoite} onChange={(e) => salvarConfig({ inicioNoite: e.target.value })}>
              {HORAS.slice(12, 22).map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
        </section>

        <section className="card card-pad stack">
          <div className="row-between">
            <div className="card-title">Promoções</div>
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <NovaPromocao />)}>
              <Plus size={15} /> Nova
            </button>
          </div>
          <div className="small muted">Desconto automático nos horários que costumam ficar vazios. O cliente vê a etiqueta no horário.</div>
          {(config.promocoes || []).length > 0 && (
            <div className="list lista-config" style={{ margin: '0 -16px' }}>
              {config.promocoes.map((p) => (
                <LinhaRemover
                  key={p.id}
                  titulo={`${p.nome} · −${p.descontoPct}%`}
                  sub={`${nomeDias(p.dias)}, ${p.de} às ${nomeHora(p.ate)}`}
                  onRemover={() => remover('promocoes', p.id, p.nome)}
                  extra={
                    <label className="check" style={{ marginRight: 4 }}>
                      <input type="checkbox" checked={p.ativo !== false} onChange={(e) => salvarConfig({ promocoes: config.promocoes.map((x) => (x.id === p.id ? { ...x, ativo: e.target.checked } : x)) })} aria-label={`${p.nome} ativa`} />
                      <span className="small">Ativa</span>
                    </label>
                  }
                />
              ))}
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={!!config.ultimaHora?.ativo} onChange={(e) => setSub('ultimaHora', { ativo: e.target.checked })} />
            <span>
              Promoção de última hora
              <span className="tiny muted" style={{ display: 'block' }}>
                Horário livre que começa daqui a pouco sai mais barato, em vez de ficar vazio.
              </span>
            </span>
          </label>
          {config.ultimaHora?.ativo && (
            <div className="grid-2">
              <Field label="Começa nas próximas" htmlFor="aj-uh-h">
                <select id="aj-uh-h" className="input" value={config.ultimaHora.horas} onChange={(e) => setSub('ultimaHora', { horas: Number(e.target.value) })}>
                  {[1, 2, 3, 4, 6].map((h) => (
                    <option key={h} value={h}>
                      {h} hora{h > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Desconto" htmlFor="aj-uh-pct">
                <select id="aj-uh-pct" className="input" value={config.ultimaHora.descontoPct} onChange={(e) => setSub('ultimaHora', { descontoPct: Number(e.target.value) })}>
                  {[10, 15, 20, 25, 30, 40].map((p) => (
                    <option key={p} value={p}>
                      {p}%
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
          <div className="tiny muted">Promoções não somam: vale o maior desconto. Eventos e horário fixo têm preço próprio.</div>
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Horário fixo (toda semana)</div>
          <label className="check">
            <input type="checkbox" checked={!!config.fixo?.ativo} onChange={(e) => setSub('fixo', { ativo: e.target.checked })} />
            <span>
              Oferecer no site
              <span className="tiny muted" style={{ display: 'block' }}>
                O grupo escolhe o horário, paga o primeiro mês pelo Pix e joga toda semana. A arena também pode lançar no balcão.
              </span>
            </span>
          </label>
          <div className="grid-2">
            <Field label="Desconto em cada jogo" htmlFor="aj-fx-pct">
              <select id="aj-fx-pct" className="input" value={config.fixo?.descontoPct ?? 10} onChange={(e) => setSub('fixo', { descontoPct: Number(e.target.value) })}>
                {[0, 5, 10, 15, 20].map((p) => (
                  <option key={p} value={p}>
                    {p === 0 ? 'Sem desconto' : `${p}%`}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Livre nas próximas" htmlFor="aj-fx-sem" hint="Para aceitar, a quadra precisa estar livre nessas semanas.">
              <select id="aj-fx-sem" className="input" value={config.fixo?.semanasMin ?? 4} onChange={(e) => setSub('fixo', { semanasMin: Number(e.target.value) })}>
                {[2, 4, 8, 12].map((n) => (
                  <option key={n} value={n}>
                    {n} semanas
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="tiny muted">O desconto novo vale para horários fixos criados a partir de agora.</div>
        </section>

        <section className="card card-pad stack">
          <div className="row-between">
            <div className="card-title">Pacotes de crédito</div>
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <NovoPacote />)}>
              <Plus size={15} /> Novo
            </button>
          </div>
          <div className="small muted">O cliente paga menos e ganha crédito em reais para usar em qualquer reserva. Crédito em reais funciona com preços diferentes de dia, noite e fim de semana.</div>
          {(config.pacotes || []).length ? (
            <div className="list lista-config" style={{ margin: '0 -16px -16px' }}>
              {config.pacotes.map((p) => (
                <LinhaRemover key={p.id} titulo={p.nome} sub={`Paga ${fmtBRL(p.preco)} · ganha ${fmtBRL(p.credito)}${p.credito > p.preco ? ` (+${Math.round(((p.credito - p.preco) / p.preco) * 100)}%)` : ''}`} onRemover={() => remover('pacotes', p.id, p.nome)} />
              ))}
            </div>
          ) : (
            <div className="small muted">Nenhum pacote à venda.</div>
          )}
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Regras do dia a dia</div>
          <label className="check">
            <input type="checkbox" checked={!!config.dividir?.ativo} onChange={(e) => setSub('dividir', { ativo: e.target.checked })} />
            <span>
              Dividir o valor entre os jogadores
              <span className="tiny muted" style={{ display: 'block' }}>
                Quem reserva paga a sua parte e manda o Pix da parte de cada um no grupo.
              </span>
            </span>
          </label>
          {config.dividir?.ativo && (
            <Field label="Dividir entre até" htmlFor="aj-div">
              <select id="aj-div" className="input" value={config.dividir.maxPessoas} onChange={(e) => setSub('dividir', { maxPessoas: Number(e.target.value) })}>
                {[4, 6, 8, 10, 12, 16, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} pessoas
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="grid-2">
            <Field label="Quem falta sem avisar" htmlFor="aj-faltas" hint="Depois disso, só reserva pagando tudo na hora.">
              <select id="aj-faltas" className="input" value={config.faltas?.limite ?? 2} onChange={(e) => setSub('faltas', { limite: Number(e.target.value) })}>
                <option value={0}>Não usar esta regra</option>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n} falta{n > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Contando os últimos" htmlFor="aj-faltas-d">
              <select id="aj-faltas-d" className="input" value={config.faltas?.dias ?? 90} onChange={(e) => setSub('faltas', { dias: Number(e.target.value) })}>
                {[30, 60, 90, 180].map((d) => (
                  <option key={d} value={d}>
                    {d} dias
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" checked={!!config.chuva?.ativo} onChange={(e) => setSub('chuva', { ativo: e.target.checked })} />
            <span>
              Regra de chuva nas quadras externas
              <span className="tiny muted" style={{ display: 'block' }}>
                Na agenda, “Choveu?” fecha as externas no período. O cliente remarca sem custo ou fica com crédito; no horário fixo, o jogo sai da conta.
              </span>
            </span>
          </label>
        </section>

        <section className="card card-pad stack">
          <div className="row-between">
            <div className="card-title">Aluguel e extras</div>
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <NovoExtra />)}>
              <Plus size={15} /> Novo
            </button>
          </div>
          <div className="small muted">Bola, churrasqueira, mesas, som... O cliente escolhe ao reservar e o valor entra na reserva.</div>
          {(config.extras || []).length ? (
            <div className="list lista-config" style={{ margin: '0 -16px -16px' }}>
              {config.extras.map((x) => (
                <LinhaRemover key={x.id} titulo={x.nome} sub={`${fmtBRL(x.preco)} · ${x.onde === 'evento' ? 'só eventos' : 'todas as reservas'}`} onRemover={() => remover('extras', x.id, x.nome)} />
              ))}
            </div>
          ) : (
            <div className="small muted">Nenhum item.</div>
          )}
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Horários</div>
          <div className="grid-2">
            <Field label="Abre às" htmlFor="aj-abre">
              <select id="aj-abre" className="input" value={config.abertura} onChange={(e) => salvarConfig({ abertura: e.target.value })}>
                {HORAS.slice(5, 13).map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </Field>
            <Field label="Fecha às" htmlFor="aj-fecha">
              <select id="aj-fecha" className="input" value={config.fechamento} onChange={(e) => salvarConfig({ fechamento: e.target.value })}>
                {[...HORAS.slice(18), '00:00'].map((h) => (
                  <option key={h} value={h}>
                    {nomeHora(h)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reservas começam" htmlFor="aj-int">
              <select id="aj-int" className="input" value={config.intervalo} onChange={(e) => salvarConfig({ intervalo: Number(e.target.value) })}>
                <option value={60}>De hora em hora</option>
                <option value={30}>De 30 em 30 min</option>
              </select>
            </Field>
            <Field label="Reservar com até" htmlFor="aj-dias">
              <select id="aj-dias" className="input" value={config.diasAFrente} onChange={(e) => salvarConfig({ diasAFrente: Number(e.target.value) })}>
                {[7, 14, 21, 30, 60].map((d) => (
                  <option key={d} value={d}>
                    {d} dias antes
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Antecedência mínima" htmlFor="aj-antec">
              <select id="aj-antec" className="input" value={config.antecedenciaMin} onChange={(e) => salvarConfig({ antecedenciaMin: Number(e.target.value) })}>
                {[0, 30, 60, 120, 180].map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? 'Até a hora do jogo' : `${fmtDuracao(m)} antes`}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Tempos de reserva oferecidos">
            <Chips
              multiple
              options={[60, 90, 120, 180, 240].map((d) => ({ id: d, label: fmtDuracao(d) }))}
              value={config.duracoes}
              onChange={(v) => (v.length ? salvarConfig({ duracoes: [...v].sort((a, b) => a - b) }) : avisar('Deixe pelo menos um tempo', 'erro'))}
            />
          </Field>
        </section>

        <section className="card card-pad stack">
          <div className="row-between">
            <div className="card-title">Aulas fixas</div>
            <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <NovaAula />)}>
              <Plus size={15} /> Nova
            </button>
          </div>
          <div className="small muted">Horários das aulas não aparecem para reserva.</div>
          {config.aulasFixas.length ? (
            <div className="list" style={{ margin: '0 -16px -16px' }}>
              {config.aulasFixas.map((a) => (
                <div key={a.id} className="list-item" style={{ minHeight: 0 }}>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="bold ellipsis">{a.nome}</div>
                    <div className="small muted ellipsis">
                      {a.dias.map((d) => DIAS_SEMANA[d]).join(', ')} · {a.hora} · {fmtDuracao(a.duracao)} · {nomesQuadras(config, a.quadraIds)}
                    </div>
                  </div>
                  <button
                    className="icon-btn"
                    aria-label={`Remover ${a.nome}`}
                    onClick={() =>
                      abrirSheet(() => (
                        <ConfirmSheet
                          title="Remover aula fixa?"
                          message={`${a.nome}: o horário volta a ficar livre para reservas.`}
                          confirmLabel="Remover"
                          danger
                          onConfirm={() => salvarConfig({ aulasFixas: config.aulasFixas.filter((x) => x.id !== a.id) })}
                        />
                      ))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="small muted">Nenhuma aula fixa.</div>
          )}
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Eventos</div>
          <div className="grid-2">
            <Field label="Mínimo" htmlFor="aj-evmin">
              <select id="aj-evmin" className="input" value={ev.minHoras} onChange={(e) => setEv({ minHoras: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((h) => (
                  <option key={h} value={h}>
                    {h} hora{h > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Máximo" htmlFor="aj-evmax">
              <select id="aj-evmax" className="input" value={ev.maxHoras} onChange={(e) => setEv({ maxHoras: Number(e.target.value) })}>
                {[4, 6, 8, 10, 12].map((h) => (
                  <option key={h} value={h}>
                    {h} horas
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Sinal do evento" htmlFor="aj-evsinal">
              <select id="aj-evsinal" className="input" value={ev.sinalPct} onChange={(e) => setEv({ sinalPct: Number(e.target.value) })}>
                {[20, 30, 50, 100].map((p) => (
                  <option key={p} value={p}>
                    {p}%
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Prazo para o sinal" htmlFor="aj-evprazo">
              <select id="aj-evprazo" className="input" value={ev.prazoSinalHoras} onChange={(e) => setEv({ prazoSinalHoras: Number(e.target.value) })}>
                {[12, 24, 48, 72].map((h) => (
                  <option key={h} value={h}>
                    {h} horas
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Quadras</div>
          {config.quadras.map((q) => (
            <div key={q.id} className="row">
              <input className="input grow" value={q.nome} onChange={(e) => setQuadra(q.id, { nome: e.target.value })} aria-label="Nome da quadra" />
              <div style={{ width: 170 }}>
                <Segmented
                  options={[
                    { id: 'interna', label: 'Interna' },
                    { id: 'externa', label: 'Externa' }
                  ]}
                  value={q.tipo}
                  onChange={(v) => setQuadra(q.id, { tipo: v })}
                />
              </div>
            </div>
          ))}
        </section>

        <section className="card card-pad stack">
          <div className="card-title">Dados desta demonstração</div>
          <div className="small muted">Neste protótipo as reservas ficam guardadas só neste aparelho. Na versão final ficam no servidor da arena e todos veem a mesma agenda.</div>
          <div className="grid-2">
            <button
              className="btn btn-secondary"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Recarregar o exemplo?"
                    message="As reservas de exemplo voltam ao estado inicial. O que foi feito na demonstração é apagado."
                    confirmLabel="Recarregar"
                    onConfirm={() => {
                      carregarExemplo()
                      avisar('Exemplo recarregado')
                    }}
                  />
                ))
              }
            >
              Recarregar exemplo
            </button>
            <button
              className="btn btn-danger-ghost"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Começar do zero?"
                    message="Apaga todas as reservas e bloqueios. Os preços, horários e aulas fixas continuam."
                    confirmLabel="Apagar reservas"
                    danger
                    onConfirm={() => {
                      zerar()
                      avisar('Reservas apagadas')
                    }}
                  />
                ))
              }
            >
              Começar do zero
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
