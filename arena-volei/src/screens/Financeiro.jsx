import { useEffect, useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, FileUp, CalendarClock, ChevronRight, Copy, Download, Plus, Printer, Search, Settings2, Wallet, X } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Chips, CopiarSheet, Empty, KV, MonthNav, PageHead, Segmented, Sheet } from '../components/ui.jsx'
import { BarrasHorizontais, EntradasSaidasMensal } from '../components/charts.jsx'
import { CATEGORIAS_ENTRADA, CATEGORIAS_SAIDA, categoriaLabel, FORMAS_PAGAMENTO, formaLabel } from '../lib/constants.js'
import { contasDoMes, fechamentoDoDia, lancamentosDoMes, receitaMensalPrevista, resumoFinanceiro } from '../lib/domain.js'
import { htmlRelatorioMes, imprimirDocumento } from '../lib/impressao.js'
import { addMeses, baixarArquivo, competenciaAtual, emMoldura, normalizar, fmtBRL, fmtBRLCurto, fmtCompetencia, fmtCompetenciaCurta, fmtData, fmtDiaSemanaData, hoje, somar } from '../lib/utils.js'
import { BadgeConta, ContaForm, PagarConta } from '../sheets/Conta.jsx'
import { LancamentoForm } from '../sheets/Lancamento.jsx'
import { Lancar } from '../sheets/Lancar.jsx'
import { ConferirExtrato } from '../sheets/Extrato.jsx'

export function Financeiro() {
  const { rota } = useUi()
  const [aba, setAba] = useState(rota.params.aba || 'movimento')
  const [comp, setComp] = useState(rota.params.comp || competenciaAtual())
  useEffect(() => {
    if (rota.params.aba) setAba(rota.params.aba)
    if (rota.params.comp) setComp(rota.params.comp)
  }, [rota.params])

  return (
    <div className="stack">
      <PageHead title="Caixa">
        <MonthNav value={comp} onChange={setComp} />
      </PageHead>
      <Segmented
        options={[
          { id: 'movimento', label: 'Movimento' },
          { id: 'contas', label: 'Contas a pagar' },
          { id: 'relatorio', label: 'Relatório' }
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'movimento' && <Movimento comp={comp} />}
      {aba === 'contas' && <Contas comp={comp} />}
      {aba === 'relatorio' && <Resumo comp={comp} />}
    </div>
  )
}

function Resumo({ comp }) {
  const { state } = useArena()
  const { config } = state
  const r = resumoFinanceiro(state.lancamentos, comp, config)
  const prevista = receitaMensalPrevista(state)
  const mensalidades = somar(r.porCategoriaEntrada.filter((c) => c.id === 'mensalidade'), (c) => c.total)
  const contas = contasDoMes(state, comp, hoje())
  const contasAbertas = contas.filter((c) => c.status !== 'paga')

  const meses = useMemo(() => {
    const atual = competenciaAtual()
    return Array.from({ length: 6 }, (_, i) => {
      const c = addMeses(comp, i - 5)
      const x = resumoFinanceiro(state.lancamentos, c, config)
      return { comp: c, label: fmtCompetenciaCurta(c), labelLongo: fmtCompetencia(c), entradas: x.entradas, saidas: x.saidas, atual: c === atual }
    })
  }, [state.lancamentos, comp, config])

  return (
    <div className="stack-lg">
      <div className="grid-2">
        <div className="card card-pad stack-sm">
          <div className="stat-label">Mensalidades no mês</div>
          <div className="stat-value sm">{fmtBRL(mensalidades)}</div>
          {prevista > 0 && (
            <>
              <div className="progress">
                <div style={{ width: `${Math.min(100, (mensalidades / prevista) * 100)}%` }} />
              </div>
              <div className="tiny muted">de ~{fmtBRL(prevista)} esperados</div>
            </>
          )}
        </div>
        <div className="card card-pad stack-sm">
          <div className="stat-label">Contas do mês</div>
          <div className="stat-value sm">{fmtBRL(somar(contas, (c) => c.pagamento?.valor ?? c.conta.valor))}</div>
          <div className="tiny muted">{contasAbertas.length ? `${contasAbertas.length} em aberto · ${fmtBRL(somar(contasAbertas, (c) => c.conta.valor))}` : contas.length ? 'Todas pagas' : 'Nenhuma cadastrada'}</div>
        </div>
      </div>

      <section className="card card-pad stack">
        <div className="card-title">Entradas por tipo</div>
        <BarrasHorizontais itens={r.porCategoriaEntrada.map((c) => ({ ...c, label: categoriaLabel(c.id) }))} cor="var(--series-1)" vazio="Nenhuma entrada neste mês" />
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Saídas por tipo</div>
        <BarrasHorizontais itens={r.porCategoriaSaida.map((c) => ({ ...c, label: categoriaLabel(c.id) }))} cor="var(--series-2)" vazio="Nenhuma despesa neste mês" />
      </section>

      {r.porForma.length > 0 && (
        <section className="card card-pad stack-sm">
          <div className="card-title">Recebido por forma de pagamento</div>
          <table className="tbl">
            <thead>
              <tr>
                <th>Forma</th>
                <th>Bruto</th>
                <th>Taxa</th>
                <th>Líquido</th>
              </tr>
            </thead>
            <tbody>
              {r.porForma.map((f) => (
                <tr key={f.id}>
                  <td>{formaLabel(f.id)}</td>
                  <td>{fmtBRL(f.total)}</td>
                  <td>{f.taxa ? fmtBRL(f.taxa) : '—'}</td>
                  <td>{fmtBRL(f.total - f.taxa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!Object.values(config.taxas || {}).some((x) => Number(x) > 0) && <div className="tiny muted">Cadastre as taxas da maquininha em Ajustes para ver o valor líquido.</div>}
        </section>
      )}

      <section className="card card-pad stack">
        <div className="card-title">Últimos 6 meses</div>
        <EntradasSaidasMensal meses={meses} />
      </section>
      <BotaoExportar comp={comp} />
    </div>
  )
}

function BotaoExportar({ comp }) {
  const { state } = useArena()
  const { abrirSheet, avisar } = useUi()
  const doMes = lancamentosDoMes(state.lancamentos, comp)
  if (!doMes.length) return null
  const imprimir = () => {
    const r = resumoFinanceiro(state.lancamentos, comp, state.config)
    const html = htmlRelatorioMes(state.config, comp, r, contasDoMes(state, comp, hoje()), doMes)
    if (!imprimirDocumento(`Relatório ${fmtCompetencia(comp)} - ${state.config.nomeArena}`, html)) avisar('Permita janelas (pop-ups) para imprimir.', 'erro')
  }
  const exportar = () => {
    const csv = gerarCSV(doMes, state.config)
    if (baixarArquivo(`${state.config.nomeArena.replace(/\W+/g, '-').toLowerCase()}-caixa-${comp}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8')) return
    abrirSheet(() => <CopiarSheet title="Lançamentos do mês" texto={csv} dica="Nesta versão de teste não dá para baixar arquivos. Copie e cole numa planilha (Excel ou Google Planilhas)." />)
  }
  return (
    <div className="stack-sm">
      {!emMoldura && (
        <button className="btn btn-secondary" onClick={imprimir}>
          <Printer size={16} /> Relatório do mês em PDF
        </button>
      )}
      <button className="btn btn-secondary" onClick={exportar}>
        <Download size={16} /> Exportar planilha do mês (para o contador)
      </button>
    </div>
  )
}

function gerarCSV(lancamentos, config) {
  const linhas = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Forma', 'Valor', 'Taxa estimada', 'Recibo']]
  for (const l of [...lancamentos].sort((a, b) => a.data.localeCompare(b.data))) {
    const valor = (l.tipo === 'saida' ? -1 : 1) * Number(l.valor)
    const taxa = l.tipo === 'entrada' ? ((Number(config.taxas?.[l.forma]) || 0) * Number(l.valor)) / 100 : 0
    linhas.push([fmtData(l.data), l.tipo === 'saida' ? 'Saída' : 'Entrada', categoriaLabel(l.categoria), l.descricao || '', formaLabel(l.forma), valor.toFixed(2).replace('.', ','), taxa.toFixed(2).replace('.', ','), l.recibo || ''])
  }
  return linhas.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
}

function Movimento({ comp }) {
  const { state } = useArena()
  const { abrirSheet } = useUi()
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')
  const [forma, setForma] = useState('')
  const [categoria, setCategoria] = useState('')
  const [todosMeses, setTodosMeses] = useState(false)
  const r = resumoFinanceiro(state.lancamentos, comp, state.config)
  const doMes = lancamentosDoMes(state.lancamentos, comp)
  const filtrando = !!(busca.trim() || forma || categoria)
  const base = filtrando && todosMeses ? state.lancamentos : doMes
  const lista = useMemo(() => {
    const q = normalizar(busca.trim())
    const valorBusca = /^[\d.,]+$/.test(busca.trim()) ? Number(busca.trim().replace(/\./g, '').replace(',', '.')) : null
    const nomes = new Map(state.alunos.map((a) => [a.id, normalizar(a.nome)]))
    return base
      .filter((l) => filtro === 'todos' || l.tipo === filtro)
      .filter((l) => !forma || l.forma === forma)
      .filter((l) => !categoria || l.categoria === categoria)
      .filter((l) => {
        if (!q) return true
        if (valorBusca !== null && (Number(l.valor) === valorBusca || String(l.recibo || '') === busca.trim().replace(/^0+/, ''))) return true
        return normalizar(l.descricao).includes(q) || normalizar(categoriaLabel(l.categoria)).includes(q) || (l.ref?.alunoId && nomes.get(l.ref.alunoId)?.includes(q))
      })
      .sort((a, b) => b.data.localeCompare(a.data) || (b.criadoEm || '').localeCompare(a.criadoEm || ''))
  }, [base, filtro, forma, categoria, busca, state.alunos])
  const totalEnt = somar(lista.filter((l) => l.tipo === 'entrada'), (l) => l.valor)
  const totalSai = somar(lista.filter((l) => l.tipo === 'saida'), (l) => l.valor)
  const categorias = filtro === 'saida' ? CATEGORIAS_SAIDA : filtro === 'entrada' ? CATEGORIAS_ENTRADA : [...CATEGORIAS_ENTRADA, ...CATEGORIAS_SAIDA]
  const limpar = () => {
    setBusca('')
    setForma('')
    setCategoria('')
    setTodosMeses(false)
  }
  const porDia = []
  for (const l of lista) {
    const g = porDia.find((x) => x.data === l.data)
    if (g) g.itens.push(l)
    else porDia.push({ data: l.data, itens: [l] })
  }

  return (
    <div className="mov">
      <div className="mov-side">
      <div className="card card-pad stack">
        <div className="resumo-mes">
          <div>
            <div className="stat-label">Entrou</div>
            <div className="stat-value sm tone-success">{fmtBRLCurto(r.entradas)}</div>
          </div>
          <div>
            <div className="stat-label">Saiu</div>
            <div className="stat-value sm tone-danger">{fmtBRLCurto(r.saidas)}</div>
          </div>
          <div>
            <div className="stat-label">Sobrou</div>
            <div className={`stat-value sm ${r.resultado < 0 ? 'tone-danger' : 'tone-primary'}`}>{fmtBRLCurto(r.resultado)}</div>
          </div>
        </div>
        {r.taxas > 0 && <div className="tiny muted">"Sobrou" já desconta {fmtBRL(r.taxas)} de taxas da maquininha.</div>}
        <div className="grid-2">
          <button className="btn btn-secondary" onClick={() => abrirSheet(() => <Lancar passo="recebi" />)}>
            <ArrowDownLeft size={17} className="ico-entrada" /> Recebi
          </button>
          <button className="btn btn-secondary" onClick={() => abrirSheet(() => <Lancar passo="paguei" />)}>
            <ArrowUpRight size={17} className="ico-saida" /> Paguei
          </button>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <ConferirExtrato />)}>
          <FileUp size={15} /> Conferir extrato do banco (baixa automática)
        </button>
      </div>

      <div className="stack-sm">
        <div style={{ position: 'relative' }}>
          <Search size={17} className="faint" style={{ position: 'absolute', left: 13, top: 13 }} />
          <input id="busca-caixa" className="input" style={{ paddingLeft: 38, paddingRight: 40 }} placeholder="Buscar nome, valor ou recibo" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {busca && (
            <button className="icon-btn plain" style={{ position: 'absolute', right: 4, top: 3 }} onClick={() => setBusca('')} aria-label="Limpar busca">
              <X size={16} />
            </button>
          )}
        </div>
        <Chips
          options={[
            { id: 'todos', label: 'Tudo', count: filtrando ? undefined : doMes.length },
            { id: 'entrada', label: 'Entrou' },
            { id: 'saida', label: 'Saiu' }
          ]}
          value={filtro}
          onChange={(v) => {
            setFiltro(v)
            setCategoria('')
          }}
        />
        <div className="grid-2">
          <select id="filtro-forma" className="input input-sm" value={forma} onChange={(e) => setForma(e.target.value)} aria-label="Forma de pagamento">
            <option value="">Forma: todas</option>
            {FORMAS_PAGAMENTO.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <select id="filtro-categoria" className="input input-sm" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoria">
            <option value="">Categoria: todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        {filtrando && (
          <div className="card card-pad stack-sm filtro-resumo">
            <div className="row-between">
              <span className="small bold">
                {lista.length} lançamento(s) {todosMeses ? 'em todos os meses' : `em ${fmtCompetencia(comp)}`}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={limpar}>
                Limpar
              </button>
            </div>
            <div className="row wrap small num" style={{ gap: 14 }}>
              {totalEnt > 0 && <span className="tone-success bold">+ {fmtBRL(totalEnt)}</span>}
              {totalSai > 0 && <span className="tone-danger bold">− {fmtBRL(totalSai)}</span>}
            </div>
            <label className="check small">
              <input type="checkbox" checked={todosMeses} onChange={(e) => setTodosMeses(e.target.checked)} /> Procurar em todos os meses
            </label>
          </div>
        )}
      </div>
      </div>
      <div className="mov-lista">
      {porDia.length === 0 && (
        <div className="card">
          <Empty icon={filtrando ? Search : Wallet} title={filtrando ? 'Nada encontrado' : 'Nada lançado neste mês'}>
            {filtrando ? 'Tente outro nome ou valor, ou marque "Procurar em todos os meses".' : 'Use os botões Recebi e Paguei sempre que entrar ou sair dinheiro.'}
          </Empty>
        </div>
      )}
      {porDia.map((g) => {
        const ent = somar(g.itens.filter((l) => l.tipo === 'entrada'), (l) => l.valor)
        const sai = somar(g.itens.filter((l) => l.tipo === 'saida'), (l) => l.valor)
        return (
          <section key={g.data}>
            <button className="dia-head" onClick={() => abrirSheet(() => <FechamentoDia data={g.data} />)}>
              <span className="section-title" style={{ margin: 0 }}>
                {g.data === hoje() ? 'Hoje' : fmtDiaSemanaData(g.data)}
                {todosMeses && filtrando && g.data.slice(0, 7) !== comp ? ` · ${g.data.slice(0, 4)}` : ''}
              </span>
              <span className="tiny num">
                {ent > 0 && <span className="tone-success">+{fmtBRL(ent)}</span>} {sai > 0 && <span className="tone-danger">−{fmtBRL(sai)}</span>}
              </span>
              <span className="dia-fechar">
                Resumo do dia <ChevronRight size={14} />
              </span>
            </button>
            <div className="card list">
              {g.itens.map((l) => (
                <button key={l.id} className="list-item" onClick={() => abrirSheet(() => <LancamentoForm lancamentoId={l.id} />)}>
                  <div className="grow">
                    <div className="bold ellipsis">{l.descricao || categoriaLabel(l.categoria)}</div>
                    <div className="small muted">
                      {categoriaLabel(l.categoria)} · {formaLabel(l.forma)}
                    </div>
                  </div>
                  <div className={`num bold ${l.tipo === 'entrada' ? 'tone-success' : 'tone-danger'}`}>
                    {l.tipo === 'entrada' ? '+' : '−'} {fmtBRL(l.valor)}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )
      })}
      </div>
    </div>
  )
}

function Contas({ comp }) {
  const { state } = useArena()
  const { abrirSheet } = useUi()
  const h = hoje()
  const lista = contasDoMes(state, comp, h, Number(state.config.mensalidade?.avisoDias ?? 5))
  const abertas = lista.filter((c) => c.status !== 'paga')
  const pagas = lista.filter((c) => c.status === 'paga')
  // contas que ficaram sem pagar no mês anterior
  const anteriores = comp === competenciaAtual() ? contasDoMes(state, addMeses(comp, -1), h).filter((c) => c.status === 'vencida') : []

  const Linha = ({ c }) => (
    <div className="list-item">
      <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minWidth: 0 }} onClick={() => abrirSheet(() => <ContaForm contaId={c.conta.id} />)}>
        <div className="bold ellipsis">{c.conta.descricao}</div>
        <div className="small muted">
          {categoriaLabel(c.conta.categoria)} · vence {fmtData(c.vencimento)}
          {c.pagamento ? ` · paga em ${fmtData(c.pagamento.data).slice(0, 5)} (${formaLabel(c.pagamento.forma)})` : ''}
        </div>
        <div style={{ marginTop: 4 }}>
          <BadgeConta item={c} />
        </div>
      </button>
      <div className="stack-sm" style={{ alignItems: 'flex-end', gap: 6 }}>
        <div className="bold num">{fmtBRL(c.pagamento?.valor ?? c.conta.valor)}</div>
        {c.status !== 'paga' && (
          <button className="btn btn-secondary btn-sm" onClick={() => abrirSheet(() => <PagarConta contaId={c.conta.id} competencia={c.competencia} vencimento={c.vencimento} />)}>
            Pagar
          </button>
        )}
      </div>
    </div>
  )

  return (
    <div className="stack-lg">
      <div className="grid-2">
        <div className="card stat">
          <div className="stat-label">A pagar</div>
          <div className="stat-value sm tone-danger">{fmtBRL(somar([...abertas, ...anteriores], (c) => c.conta.valor))}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Já pago</div>
          <div className="stat-value sm tone-success">{fmtBRL(somar(pagas, (c) => c.pagamento.valor))}</div>
        </div>
      </div>

      {anteriores.length > 0 && (
        <section>
          <div className="section-title">Ficaram do mês passado</div>
          <div className="card list">
            {anteriores.map((c) => (
              <Linha key={c.conta.id + c.competencia} c={c} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="row-between">
          <div className="section-title">{fmtCompetencia(comp)}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <ContaForm />)}>
            <Plus size={15} /> Nova conta
          </button>
        </div>
        {lista.length === 0 ? (
          <div className="card">
            <Empty icon={CalendarClock} title="Nenhuma conta neste mês" action={<button className="btn btn-primary" onClick={() => abrirSheet(() => <ContaForm />)}>Cadastrar conta</button>}>
              Cadastre as contas fixas (aluguel, luz, água, professores) e receba aviso antes de vencer.
            </Empty>
          </div>
        ) : (
          <div className="card list">
            {[...abertas, ...pagas].map((c) => (
              <Linha key={c.conta.id + c.competencia} c={c} />
            ))}
          </div>
        )}
      </section>

      {state.contas.some((c) => !c.ativa) && (
        <section>
          <div className="section-title">Contas desativadas</div>
          <div className="card list">
            {state.contas
              .filter((c) => !c.ativa)
              .map((c) => (
                <button key={c.id} className="list-item" onClick={() => abrirSheet(() => <ContaForm contaId={c.id} />)}>
                  <Settings2 size={16} className="faint" />
                  <div className="grow muted">{c.descricao}</div>
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  )
}

function textoFechamento(config, data, f) {
  const linhas = [`*${config.nomeArena}* — fechamento de ${fmtData(data)}`, '', '*Entradas*']
  for (const x of f.porForma) linhas.push(`${formaLabel(x.id)}: ${fmtBRL(x.total)}${x.taxa ? ` (líquido ${fmtBRL(x.total - x.taxa)})` : ''}`)
  linhas.push(`Total: ${fmtBRL(f.entradas)}`, '', '*Saídas*')
  for (const x of f.porFormaSaida) linhas.push(`${formaLabel(x.id)}: ${fmtBRL(x.total)}`)
  linhas.push(`Total: ${fmtBRL(f.saidas)}`, '', `*Saldo do dia: ${fmtBRL(f.saldo)}*`)
  return linhas.join('\n')
}

/** Fechamento de um dia: quanto entrou e saiu em cada forma de pagamento. */
export function FechamentoDia({ data }) {
  const { state } = useArena()
  const { fecharSheet } = useUi()
  const [copiado, setCopiado] = useState(false)
  const f = fechamentoDoDia(state.lancamentos, data, state.config)
  const dinheiro = (f.porForma.find((x) => x.id === 'dinheiro')?.total || 0) - (f.porFormaSaida.find((x) => x.id === 'dinheiro')?.total || 0)
  const texto = textoFechamento(state.config, data, f)

  return (
    <Sheet title={`Resumo de ${fmtDiaSemanaData(data)}`} onClose={() => fecharSheet()}>
      <div className="stack">
        <div className="card card-pad">
          <KV k="Entrou" v={<span className="tone-success num">{fmtBRL(f.entradas)}</span>} />
          <KV k="Saiu" v={<span className="tone-danger num">{fmtBRL(f.saidas)}</span>} />
          <KV k="Saldo do dia" v={<span className="num">{fmtBRL(f.saldo)}</span>} />
        </div>
        <div>
          <div className="section-title">Por forma de pagamento</div>
          <div className="card card-pad">
            {f.porForma.length === 0 && <div className="small muted">Nenhuma entrada.</div>}
            {f.porForma.map((x) => (
              <KV key={x.id} k={formaLabel(x.id)} v={<span className="num">{fmtBRL(x.total)}{x.taxa ? <span className="muted small"> · líquido {fmtBRL(x.total - x.taxa)}</span> : null}</span>} />
            ))}
          </div>
        </div>
        {(f.porForma.some((x) => x.id === 'dinheiro') || f.porFormaSaida.some((x) => x.id === 'dinheiro')) && (
          <div className="alert alert-gold">
            <div>
              Dinheiro que deve estar na gaveta: <b className="num">{fmtBRL(dinheiro)}</b>
            </div>
          </div>
        )}
        <button
          className="btn btn-secondary"
          onClick={() => {
            try {
              navigator.clipboard.writeText(texto).then(() => setCopiado(true), () => setCopiado(false))
            } catch {
              setCopiado(false)
            }
          }}
        >
          <Copy size={16} /> {copiado ? 'Resumo copiado' : 'Copiar resumo para o WhatsApp'}
        </button>
      </div>
    </Sheet>
  )
}
