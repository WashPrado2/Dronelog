import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, Copy, Download, Link2, Minus, Plus, Settings2, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Avatar, Badge, Chips, CopiarSheet, Empty, KV, MonthNav, PageHead, Tabs } from '../components/ui.jsx'
import { BarrasHorizontais, EntradasSaidasMensal } from '../components/charts.jsx'
import { categoriaLabel, formaLabel } from '../lib/constants.js'
import { aReceber, contasDoMes, descricaoAluguel, descricaoExtra, fechamentoDoDia, lancamentosDoMes, receitaMensalPrevista, resumoFinanceiro } from '../lib/domain.js'
import { addMeses, baixarArquivo, competenciaAtual, fmtBRL, fmtBRLCurto, fmtCompetencia, fmtCompetenciaCurta, fmtData, fmtDiaSemanaData, hoje, somar } from '../lib/utils.js'
import { AluguelDetalhe } from '../sheets/Aluguel.jsx'
import { AlunoDetalhe } from '../sheets/Aluno.jsx'
import { BadgeConta, ContaForm, PagarConta } from '../sheets/Conta.jsx'
import { ExtraDetalhe } from '../sheets/Extra.jsx'
import { LancamentoForm } from '../sheets/Lancamento.jsx'
import { BadgeSituacao, BotaoLembrete, ReceberMensalidade } from '../sheets/Mensalidade.jsx'
import { PagamentoSheet } from '../sheets/Pagamento.jsx'

export function Financeiro() {
  const { rota } = useUi()
  const [aba, setAba] = useState(rota.params.aba || 'resumo')
  const [comp, setComp] = useState(rota.params.comp || competenciaAtual())
  useEffect(() => {
    if (rota.params.aba) setAba(rota.params.aba)
    if (rota.params.comp) setComp(rota.params.comp)
  }, [rota.params])
  const usaMes = ['resumo', 'lancamentos', 'contas'].includes(aba)

  return (
    <div className="stack">
      <PageHead eyebrow="Financeiro" title="Caixa">
        {usaMes && <MonthNav value={comp} onChange={setComp} />}
      </PageHead>
      <Tabs
        options={[
          { id: 'resumo', label: 'Resumo' },
          { id: 'lancamentos', label: 'Lançamentos' },
          { id: 'contas', label: 'Contas a pagar' },
          { id: 'receber', label: 'A receber' },
          { id: 'dia', label: 'Fechamento do dia' }
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'resumo' && <Resumo comp={comp} />}
      {aba === 'lancamentos' && <Lancamentos comp={comp} />}
      {aba === 'contas' && <Contas comp={comp} />}
      {aba === 'receber' && <AReceber />}
      {aba === 'dia' && <Fechamento />}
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
      <div className="card card-pad stack">
        <div>
          <div className="stat-label">Resultado do mês</div>
          <div className={`stat-value lg ${r.resultado < 0 ? 'tone-danger' : ''}`}>{fmtBRL(r.resultado)}</div>
          <div className="small muted">Entradas, menos taxas de cartão, menos saídas.</div>
        </div>
        <div className="grid-3">
          <div>
            <div className="stat-label">Entradas</div>
            <div className="stat-value sm tone-success">{fmtBRLCurto(r.entradas)}</div>
          </div>
          <div>
            <div className="stat-label">Taxas</div>
            <div className="stat-value sm">{fmtBRLCurto(r.taxas)}</div>
          </div>
          <div>
            <div className="stat-label">Saídas</div>
            <div className="stat-value sm tone-danger">{fmtBRLCurto(r.saidas)}</div>
          </div>
        </div>
      </div>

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

function Lancamentos({ comp }) {
  const { state } = useArena()
  const { abrirSheet } = useUi()
  const [filtro, setFiltro] = useState('todos')
  const doMes = lancamentosDoMes(state.lancamentos, comp)
  const lista = doMes.filter((l) => filtro === 'todos' || l.tipo === filtro).sort((a, b) => b.data.localeCompare(a.data) || (b.criadoEm || '').localeCompare(a.criadoEm || ''))
  const exportar = () => {
    const csv = gerarCSV(doMes, state.config)
    if (baixarArquivo(`${state.config.nomeArena.replace(/\W+/g, '-').toLowerCase()}-caixa-${comp}.csv`, '﻿' + csv, 'text/csv;charset=utf-8')) return
    abrirSheet(() => <CopiarSheet title="Lançamentos do mês" texto={csv} dica="Nesta versão de teste não dá para baixar arquivos. Copie e cole numa planilha (Excel ou Google Planilhas)." />)
  }
  const porDia = []
  for (const l of lista) {
    const g = porDia.find((x) => x.data === l.data)
    if (g) g.itens.push(l)
    else porDia.push({ data: l.data, itens: [l] })
  }

  return (
    <div className="stack">
      <div className="grid-2">
        <button className="btn btn-secondary" onClick={() => abrirSheet(() => <LancamentoForm tipo="saida" />)}>
          <Minus size={16} /> Despesa
        </button>
        <button className="btn btn-secondary" onClick={() => abrirSheet(() => <LancamentoForm tipo="entrada" />)}>
          <Plus size={16} /> Entrada
        </button>
      </div>
      <div className="row-between">
        <Chips
          options={[
            { id: 'todos', label: 'Todos', count: doMes.length },
            { id: 'entrada', label: 'Entradas' },
            { id: 'saida', label: 'Saídas' }
          ]}
          value={filtro}
          onChange={setFiltro}
        />
        {doMes.length > 0 && (
          <button className="icon-btn" onClick={exportar} aria-label="Exportar planilha (CSV)" title="Exportar planilha (CSV)">
            <Download size={18} />
          </button>
        )}
      </div>
      {porDia.length === 0 && (
        <div className="card">
          <Empty icon={Wallet} title="Nenhum lançamento neste mês">
            Mensalidades, aluguéis e aulas recebidos entram aqui sozinhos. Lance também as despesas da arena.
          </Empty>
        </div>
      )}
      {porDia.map((g) => {
        const ent = somar(g.itens.filter((l) => l.tipo === 'entrada'), (l) => l.valor)
        const sai = somar(g.itens.filter((l) => l.tipo === 'saida'), (l) => l.valor)
        return (
          <section key={g.data}>
            <div className="row-between">
              <div className="section-title">{fmtDiaSemanaData(g.data)}</div>
              <div className="tiny muted num" style={{ marginBottom: 10 }}>
                {ent > 0 && <span className="tone-success">+{fmtBRL(ent)}</span>} {sai > 0 && <span className="tone-danger">−{fmtBRL(sai)}</span>}
              </div>
            </div>
            <div className="card list">
              {g.itens.map((l) => (
                <button key={l.id} className="list-item" onClick={() => abrirSheet(() => <LancamentoForm lancamentoId={l.id} />)}>
                  <div className="grow">
                    <div className="bold ellipsis">{l.descricao || categoriaLabel(l.categoria)}</div>
                    <div className="small muted row" style={{ gap: 4 }}>
                      {l.ref && <Link2 size={12} />}
                      {categoriaLabel(l.categoria)} · {formaLabel(l.forma)}
                      {l.recibo ? ` · nº ${l.recibo}` : ''}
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

function AReceber() {
  const { state, idx } = useArena()
  const { abrirSheet } = useUi()
  const h = hoje()
  const r = aReceber(state, idx, h)

  return (
    <div className="stack-lg">
      <div className="card stat">
        <div className="stat-label">Total em aberto hoje</div>
        <div className="stat-value lg tone-warning">{fmtBRL(r.total)}</div>
      </div>
      {r.total === 0 && (
        <div className="card">
          <Empty icon={Wallet} title="Tudo recebido! 🎉" />
        </div>
      )}

      {r.mensalidades.length > 0 && (
        <section>
          <div className="section-title">Mensalidades vencidas ({r.mensalidades.length})</div>
          <div className="card list">
            {r.mensalidades.map(({ aluno, s }) => (
              <div key={aluno.id} className="list-item">
                <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', gap: 12, minWidth: 0 }} onClick={() => abrirSheet(() => <AlunoDetalhe id={aluno.id} />)}>
                  <Avatar nome={aluno.nome} />
                  <div className="grow">
                    <div className="bold ellipsis">{aluno.nome}</div>
                    <div className="row" style={{ gap: 6, marginTop: 3 }}>
                      <BadgeSituacao s={s} />
                      <span className="small num muted">{fmtBRL(s.valorEmAberto)}</span>
                    </div>
                  </div>
                </button>
                <div className="row" style={{ gap: 6 }}>
                  {aluno.telefone && <BotaoLembrete aluno={aluno} s={s} compacto />}
                  <button className="btn btn-success btn-sm" onClick={() => abrirSheet(() => <ReceberMensalidade alunoId={aluno.id} />)}>
                    Receber
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {r.alugueis.length > 0 && (
        <section>
          <div className="section-title">Aluguéis de quadra ({r.alugueis.length})</div>
          <div className="card list">
            {r.alugueis.map(({ a, s }) => {
              const q = state.config.quadras.find((x) => x.id === a.quadraId)
              return (
                <div key={a.id} className="list-item">
                  <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minWidth: 0 }} onClick={() => abrirSheet(() => <AluguelDetalhe id={a.id} />)}>
                    <div className="bold ellipsis">{a.cliente || 'Aluguel'}</div>
                    <div className="small muted">
                      {fmtDiaSemanaData(a.data)}
                      {a.hora ? ` ${a.hora}` : ''} · {q?.nome}
                    </div>
                    {s.pago > 0 && (
                      <div style={{ marginTop: 4 }}>
                        <Badge tone="warning">Sinal {fmtBRL(s.pago)}</Badge>
                      </div>
                    )}
                  </button>
                  <button
                    className="btn btn-success btn-sm"
                    onClick={() =>
                      abrirSheet(() => <PagamentoSheet titulo="Receber aluguel" subtitulo={a.cliente} valorSugerido={s.restante} restante={s.restante} refItem={{ tipo: 'aluguel', id: a.id }} categoria="aluguel" descricao={descricaoAluguel(a, state.config)} />)
                    }
                  >
                    {fmtBRL(s.restante)}
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {r.extras.length > 0 && (
        <section>
          <div className="section-title">Aulas avulsas / experimentais ({r.extras.length})</div>
          <div className="card list">
            {r.extras.map(({ e, s }) => (
              <div key={e.id} className="list-item">
                <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => abrirSheet(() => <ExtraDetalhe id={e.id} />)}>
                  <div className="bold">{e.nome}</div>
                  <div className="small muted">
                    {e.tipo === 'experimental' ? 'Experimental' : 'Avulsa'} · {fmtDiaSemanaData(e.data)}
                  </div>
                </button>
                <button
                  className="btn btn-success btn-sm"
                  onClick={() =>
                    abrirSheet(() => <PagamentoSheet titulo="Receber aula" subtitulo={e.nome} valorSugerido={s.restante} restante={s.restante} refItem={{ tipo: 'extra', id: e.id }} categoria={e.tipo === 'experimental' ? 'experimental' : 'avulsa'} descricao={descricaoExtra(e)} />)
                  }
                >
                  {fmtBRL(s.restante)}
                </button>
              </div>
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

function Fechamento() {
  const { state } = useArena()
  const { abrirSheet } = useUi()
  const [data, setData] = useState(hoje())
  const f = fechamentoDoDia(state.lancamentos, data, state.config)
  const dinheiro = (f.porForma.find((x) => x.id === 'dinheiro')?.total || 0) - (f.porFormaSaida.find((x) => x.id === 'dinheiro')?.total || 0)

  return (
    <div className="stack-lg">
      <div className="row" style={{ gap: 10 }}>
        <input id="data-fechamento" type="date" className="input" value={data} onChange={(e) => e.target.value && setData(e.target.value)} style={{ maxWidth: 200 }} />
        <span className="small muted">{fmtDiaSemanaData(data)}</span>
      </div>

      <div className="card card-pad stack">
        <div>
          <div className="stat-label">Saldo do dia</div>
          <div className={`stat-value lg ${f.saldo < 0 ? 'tone-danger' : ''}`}>{fmtBRL(f.saldo)}</div>
        </div>
        <div className="grid-2">
          <div>
            <div className="stat-label">Entradas</div>
            <div className="stat-value sm tone-success">{fmtBRL(f.entradas)}</div>
          </div>
          <div>
            <div className="stat-label">Saídas</div>
            <div className="stat-value sm tone-danger">{fmtBRL(f.saidas)}</div>
          </div>
        </div>
      </div>

      <section className="card card-pad stack-sm">
        <div className="card-title">Conferência por forma de pagamento</div>
        {f.porForma.length === 0 && f.porFormaSaida.length === 0 && <div className="small muted">Nenhum lançamento neste dia.</div>}
        {f.porForma.map((x) => (
          <KV key={x.id} k={formaLabel(x.id)} v={<span className="num">{fmtBRL(x.total)}{x.taxa ? <span className="muted small"> · líquido {fmtBRL(x.total - x.taxa)}</span> : null}</span>} />
        ))}
        {(f.porForma.some((x) => x.id === 'dinheiro') || f.porFormaSaida.some((x) => x.id === 'dinheiro')) && (
          <div className="alert alert-gold" style={{ marginTop: 6 }}>
            <div>
              Dinheiro que deve estar na gaveta: <b className="num">{fmtBRL(dinheiro)}</b>
            </div>
          </div>
        )}
      </section>

      {f.lista.length > 0 && (
        <section>
          <div className="row-between">
            <div className="section-title">Movimentos do dia ({f.lista.length})</div>
            <button className="btn btn-ghost btn-sm" onClick={() => abrirSheet(() => <CopiarSheet title="Fechamento do dia" texto={textoFechamento(state.config, data, f)} dica="Copie e mande para o sócio ou o contador." />)}>
              <Copy size={15} /> Copiar resumo
            </button>
          </div>
          <div className="card list">
            {f.lista.map((l) => (
              <button key={l.id} className="list-item" onClick={() => abrirSheet(() => <LancamentoForm lancamentoId={l.id} />)}>
                <div className="grow">
                  <div className="bold ellipsis">{l.descricao || categoriaLabel(l.categoria)}</div>
                  <div className="small muted">{formaLabel(l.forma)}</div>
                </div>
                <div className={`num bold ${l.tipo === 'entrada' ? 'tone-success' : 'tone-danger'}`}>
                  {l.tipo === 'entrada' ? '+' : '−'} {fmtBRL(l.valor)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
