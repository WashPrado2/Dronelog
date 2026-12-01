import { useEffect, useMemo, useState } from 'react'
import { Download, Link2, Minus, Plus, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Badge, Chips, CopiarSheet, Empty, MonthNav, Segmented, WhatsAppButton } from '../components/ui.jsx'
import { BarrasHorizontais, EntradasSaidasMensal } from '../components/charts.jsx'
import { categoriaLabel, formaLabel } from '../lib/constants.js'
import { descricaoAluguel, descricaoExtra, lancamentosDoMes, mensalidadesAGerar, resumoFinanceiro, situacaoMensalidade, situacaoPagamento } from '../lib/domain.js'
import { addMeses, baixarArquivo, competenciaAtual, diasNoMes, fmtBRL, fmtCompetencia, fmtCompetenciaCurta, fmtData, fmtDataCurta, fmtDiaSemanaData, hoje, somar } from '../lib/utils.js'
import { AluguelDetalhe } from '../sheets/Aluguel.jsx'
import { abrirReceberMensalidade, BadgeMensalidade, MensalidadeForm, textoCobranca } from '../sheets/Aluno.jsx'
import { ExtraDetalhe } from '../sheets/Extra.jsx'
import { LancamentoForm } from '../sheets/Lancamento.jsx'
import { PagamentoSheet } from '../sheets/Pagamento.jsx'

export function Financeiro() {
  const { rota } = useUi()
  const [aba, setAba] = useState(rota.params.aba || 'resumo')
  const [comp, setComp] = useState(rota.params.comp || competenciaAtual())
  useEffect(() => {
    if (rota.params.aba) setAba(rota.params.aba)
    if (rota.params.comp) setComp(rota.params.comp)
  }, [rota.params])

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div className="page-title">Financeiro</div>
        <MonthNav value={comp} onChange={setComp} />
      </div>
      <Segmented
        options={[
          { id: 'resumo', label: 'Resumo' },
          { id: 'mensalidades', label: 'Mensalidades' },
          { id: 'receber', label: 'A receber' },
          { id: 'lancamentos', label: 'Lançamentos' }
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'resumo' && <Resumo comp={comp} irPara={setAba} />}
      {aba === 'mensalidades' && <Mensalidades comp={comp} filtroInicial={rota.params.filtro} />}
      {aba === 'receber' && <AReceber comp={comp} />}
      {aba === 'lancamentos' && <Lancamentos comp={comp} />}
    </div>
  )
}

function Resumo({ comp, irPara }) {
  const { state, idx } = useArena()
  const r = resumoFinanceiro(state.lancamentos, comp)
  const h = hoje()
  const mens = state.mensalidades.filter((m) => m.competencia === comp).map((m) => situacaoMensalidade(m, idx, h))
  const previsto = somar(mens, (s) => s.valor)
  const recebidoMens = somar(mens, (s) => s.pago)

  const meses = useMemo(() => {
    const atual = competenciaAtual()
    return Array.from({ length: 6 }, (_, i) => {
      const c = addMeses(comp, i - 5)
      const x = resumoFinanceiro(state.lancamentos, c)
      return { comp: c, label: fmtCompetenciaCurta(c), labelLongo: fmtCompetencia(c), entradas: x.entradas, saidas: x.saidas, atual: c === atual }
    })
  }, [state.lancamentos, comp])

  return (
    <div className="stack-lg">
      <div className="grid-3">
        <div className="card stat">
          <div className="stat-label">Entradas</div>
          <div className="stat-value sm num tone-success">{fmtBRL(r.entradas)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Saídas</div>
          <div className="stat-value sm num tone-danger">{fmtBRL(r.saidas)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Saldo</div>
          <div className={`stat-value sm num ${r.saldo < 0 ? 'tone-danger' : ''}`}>{fmtBRL(r.saldo)}</div>
        </div>
      </div>

      {previsto > 0 && (
        <button className="card card-pad stack-sm" style={{ textAlign: 'left' }} onClick={() => irPara('mensalidades')}>
          <div className="row-between">
            <div className="bold">Mensalidades do mês</div>
            <div className="num small">
              <b>{fmtBRL(recebidoMens)}</b> <span className="muted">de {fmtBRL(previsto)}</span>
            </div>
          </div>
          <div className="progress" role="progressbar" aria-valuenow={Math.round((recebidoMens / previsto) * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${Math.min(100, (recebidoMens / previsto) * 100)}%` }} />
          </div>
          <div className="small muted">
            {mens.filter((s) => s.status === 'paga').length} paga(s) · {mens.filter((s) => s.status === 'atrasada').length} atrasada(s) · {mens.filter((s) => ['aberta', 'parcial'].includes(s.status)).length} a vencer
          </div>
        </button>
      )}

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
          {r.porForma.map((f) => (
            <div key={f.id} className="kv">
              <span>{formaLabel(f.id)}</span>
              <span className="num">{fmtBRL(f.total)}</span>
            </div>
          ))}
        </section>
      )}

      <section className="card card-pad stack">
        <div className="card-title">Últimos 6 meses</div>
        <EntradasSaidasMensal meses={meses} />
      </section>
    </div>
  )
}

function Mensalidades({ comp, filtroInicial }) {
  const { state, idx, gerarMensalidades } = useArena()
  const { abrirSheet, avisar } = useUi()
  const [filtro, setFiltro] = useState(filtroInicial || 'todas')
  const h = hoje()
  const aGerar = mensalidadesAGerar(state, comp).length
  const linhas = state.mensalidades
    .filter((m) => m.competencia === comp)
    .map((m) => ({ m, s: situacaoMensalidade(m, idx, h), aluno: state.alunos.find((a) => a.id === m.alunoId) }))
    .sort((x, y) => x.m.vencimento.localeCompare(y.m.vencimento) || (x.aluno?.nome || '').localeCompare(y.aluno?.nome || ''))
  const grupos = {
    todas: linhas,
    aberto: linhas.filter((l) => ['aberta', 'parcial'].includes(l.s.status)),
    atrasada: linhas.filter((l) => l.s.status === 'atrasada'),
    paga: linhas.filter((l) => l.s.status === 'paga')
  }
  const lista = grupos[filtro] || linhas

  return (
    <div className="stack">
      <div className="grid-3">
        <div className="card stat">
          <div className="stat-label">Previsto</div>
          <div className="stat-value sm num">{fmtBRL(somar(linhas, (l) => l.s.valor))}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Recebido</div>
          <div className="stat-value sm num tone-success">{fmtBRL(somar(linhas, (l) => l.s.pago))}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Falta</div>
          <div className="stat-value sm num tone-danger">{fmtBRL(somar(linhas, (l) => l.s.restante))}</div>
        </div>
      </div>

      {aGerar > 0 && (
        <div className="card card-pad row-between">
          <div className="small">
            <b>{aGerar} aluno(s) ativo(s)</b> ainda sem mensalidade de {fmtCompetencia(comp)}.
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              const n = gerarMensalidades(comp)
              avisar(`${n} mensalidade(s) gerada(s)`)
            }}
          >
            Gerar
          </button>
        </div>
      )}

      <Chips
        scroll
        options={[
          { id: 'todas', label: 'Todas', count: grupos.todas.length },
          { id: 'aberto', label: 'A vencer', count: grupos.aberto.length },
          { id: 'atrasada', label: 'Atrasadas', count: grupos.atrasada.length },
          { id: 'paga', label: 'Pagas', count: grupos.paga.length }
        ]}
        value={filtro}
        onChange={setFiltro}
      />

      {lista.length === 0 ? (
        <div className="card">
          <Empty icon={Wallet} title="Nenhuma mensalidade">
            {linhas.length === 0 ? 'Use o botão "Gerar" para criar as cobranças dos alunos ativos neste mês.' : 'Nenhuma neste filtro.'}
          </Empty>
        </div>
      ) : (
        <div className="card list">
          {lista.map(({ m, s, aluno }) => (
            <div key={m.id} className="list-item">
              <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minWidth: 0 }} onClick={() => abrirSheet(() => <MensalidadeForm id={m.id} />)}>
                <div className="bold ellipsis">{aluno?.nome || 'Aluno removido'}</div>
                <div className="small muted num">
                  {fmtBRL(m.valor)} · vence {fmtDataCurta(m.vencimento)}
                  {s.status === 'parcial' || (s.status === 'atrasada' && s.pago > 0) ? ` · pago ${fmtBRL(s.pago)}` : ''}
                </div>
                <div style={{ marginTop: 4 }}>
                  <BadgeMensalidade status={s.status} />
                </div>
              </button>
              {s.restante > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  {aluno?.telefone && s.status === 'atrasada' && <WhatsAppButton telefone={aluno.telefone} texto={textoCobranca(state.config, aluno, m, s)} label="Cobrar" />}
                  <button className="btn btn-success btn-sm" onClick={() => abrirReceberMensalidade(abrirSheet, m, aluno, s)}>
                    Receber
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function AReceber({ comp }) {
  const { state, idx } = useArena()
  const { abrirSheet } = useUi()
  const h = hoje()
  const fimMes = `${comp}-${String(diasNoMes(comp)).padStart(2, '0')}`

  const mens = state.mensalidades
    .filter((m) => m.competencia <= comp)
    .map((m) => ({ m, s: situacaoMensalidade(m, idx, h), aluno: state.alunos.find((a) => a.id === m.alunoId) }))
    .filter((x) => x.s.restante > 0)
    .sort((a, b) => a.m.vencimento.localeCompare(b.m.vencimento))
  const alug = state.alugueis
    .filter((a) => a.status !== 'cancelado' && a.data <= fimMes)
    .map((a) => ({ a, s: situacaoPagamento(a.valor, idx.get(a.id) || 0) }))
    .filter((x) => x.s.restante > 0)
    .sort((x, y) => x.a.data.localeCompare(y.a.data) || x.a.hora.localeCompare(y.a.hora))
  const ext = state.extras
    .filter((e) => e.status !== 'cancelada' && e.data <= fimMes)
    .map((e) => ({ e, s: situacaoPagamento(e.valor, idx.get(e.id) || 0) }))
    .filter((x) => x.s.restante > 0)
  const total = somar(mens, (x) => x.s.restante) + somar(alug, (x) => x.s.restante) + somar(ext, (x) => x.s.restante)

  return (
    <div className="stack-lg">
      <div className="card stat">
        <div className="stat-label">Total a receber até o fim de {fmtCompetencia(comp)}</div>
        <div className="stat-value num tone-warning">{fmtBRL(total)}</div>
        <div className="small muted">Inclui valores atrasados de meses anteriores.</div>
      </div>

      {total === 0 && (
        <div className="card">
          <Empty icon={Wallet} title="Tudo recebido! 🎉" />
        </div>
      )}

      {alug.length > 0 && (
        <section>
          <div className="section-title">Aluguéis de quadra ({alug.length})</div>
          <div className="card list">
            {alug.map(({ a, s }) => {
              const q = state.config.quadras.find((x) => x.id === a.quadraId)
              return (
                <div key={a.id} className="list-item">
                  <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minWidth: 0 }} onClick={() => abrirSheet(() => <AluguelDetalhe id={a.id} />)}>
                    <div className="bold ellipsis">{a.cliente}</div>
                    <div className="small muted">
                      {fmtDiaSemanaData(a.data)} {a.hora} · {q?.nome}
                    </div>
                    <div className="row" style={{ gap: 6, marginTop: 4 }}>
                      {a.data < h ? <Badge tone="danger">Já jogou</Badge> : <Badge tone="info">Futuro</Badge>}
                      {s.pago > 0 && <Badge tone="warning">Sinal {fmtBRL(s.pago)}</Badge>}
                    </div>
                  </button>
                  <button
                    className="btn btn-success btn-sm"
                    onClick={() =>
                      abrirSheet(() => (
                        <PagamentoSheet titulo="Receber aluguel" subtitulo={a.cliente} valorSugerido={s.restante} restante={s.restante} refItem={{ tipo: 'aluguel', id: a.id }} categoria="aluguel" descricao={descricaoAluguel(a, state.config)} />
                      ))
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

      {mens.length > 0 && (
        <section>
          <div className="section-title">Mensalidades ({mens.length})</div>
          <div className="card list">
            {mens.map(({ m, s, aluno }) => (
              <div key={m.id} className="list-item">
                <div className="grow">
                  <div className="bold ellipsis">{aluno?.nome || 'Aluno removido'}</div>
                  <div className="small muted">
                    {fmtCompetenciaCurta(m.competencia)} · vence {fmtData(m.vencimento)}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <BadgeMensalidade status={s.status} />
                  </div>
                </div>
                <button className="btn btn-success btn-sm" onClick={() => abrirReceberMensalidade(abrirSheet, m, aluno, s)}>
                  {fmtBRL(s.restante)}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {ext.length > 0 && (
        <section>
          <div className="section-title">Aulas avulsas / experimentais ({ext.length})</div>
          <div className="card list">
            {ext.map(({ e, s }) => (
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
                    abrirSheet(() => (
                      <PagamentoSheet titulo="Receber aula" subtitulo={e.nome} valorSugerido={s.restante} restante={s.restante} refItem={{ tipo: 'extra', id: e.id }} categoria={e.tipo === 'experimental' ? 'experimental' : 'avulsa'} descricao={descricaoExtra(e)} />
                    ))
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

function gerarCSV(lancamentos) {
  const linhas = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Forma', 'Valor']]
  for (const l of [...lancamentos].sort((a, b) => a.data.localeCompare(b.data))) {
    const valor = (l.tipo === 'saida' ? -1 : 1) * Number(l.valor)
    linhas.push([fmtData(l.data), l.tipo === 'saida' ? 'Saída' : 'Entrada', categoriaLabel(l.categoria), l.descricao || '', formaLabel(l.forma), valor.toFixed(2).replace('.', ',')])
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
    const csv = gerarCSV(doMes)
    if (baixarArquivo(`${state.config.nomeArena.replace(/\W+/g, '-').toLowerCase()}-lancamentos-${comp}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8')) return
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
            Pagamentos recebidos (mensalidades, aluguéis, aulas) entram aqui automaticamente. Lance também as despesas da arena.
          </Empty>
        </div>
      )}
      {porDia.map((g) => (
        <section key={g.data}>
          <div className="section-title">{fmtDiaSemanaData(g.data)}</div>
          <div className="card list">
            {g.itens.map((l) => (
              <button key={l.id} className="list-item" onClick={() => abrirSheet(() => <LancamentoForm lancamentoId={l.id} />)}>
                <div className="grow">
                  <div className="bold ellipsis">{l.descricao || categoriaLabel(l.categoria)}</div>
                  <div className="small muted row" style={{ gap: 4 }}>
                    {l.ref && <Link2 size={12} />}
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
      ))}
    </div>
  )
}
