// Conferir extrato do banco: lê o arquivo OFX, reconhece quem pagou e dá baixa em lote.
import { useMemo, useRef, useState } from 'react'
import { CheckCircle2, FileUp, Info } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Sheet } from '../components/ui.jsx'
import { lerOFX, sugerirConciliacao } from '../lib/cobranca.js'
import { aReceber, descricaoAluguel, descricaoExtra, indicePagamentos, situacaoAluno } from '../lib/domain.js'
import { centavos, fmtBRL, fmtData, hoje, newId } from '../lib/utils.js'

/** Extrato de exemplo (só nos dados de demonstração), com Pix que batem com o que está em aberto. */
function extratoDeExemplo(state) {
  const h = hoje()
  const idx = indicePagamentos(state.lancamentos)
  const devendo = state.alunos
    .filter((a) => a.status === 'ativo')
    .map((a) => ({ a, s: situacaoAluno(a, state.lancamentos, state.config, h) }))
    .filter((x) => ['vencida', 'hoje'].includes(x.s.status))
    .slice(0, 3)
  const aluguel = aReceber(state, idx, h).alugueis.find((x) => x.a.data <= h)
  const conta = state.contas.find((c) => c.ativa && !c.recorrente)
  const d = h.replaceAll('-', '')
  const mov = (valor, memo) => `<STMTTRN><TRNTYPE>${valor > 0 ? 'CREDIT' : 'DEBIT'}<DTPOSTED>${d}<TRNAMT>${valor.toFixed(2)}<FITID>${newId()}<MEMO>${memo}</STMTTRN>`
  const linhas = [
    ...devendo.map(({ a }) => mov(Number(a.valorMensalidade), `PIX RECEBIDO - ${a.nome.toUpperCase()}`)),
    aluguel ? mov(aluguel.s.restante, `PIX RECEBIDO ${String(aluguel.a.cliente || '').toUpperCase()}`) : '',
    mov(45, 'PIX RECEBIDO JOSE DA SILVA'),
    conta ? mov(-Number(conta.valor), 'PAGAMENTO PIX REDES ESPORTIVAS LTDA') : ''
  ]
  return `<OFX><BANKTRANLIST>${linhas.join('')}</BANKTRANLIST></OFX>`
}

export function ConferirExtrato() {
  const { state, receberMensalidade, registrarPagamento, pagarConta, salvarLancamento } = useArena()
  const { fecharSheet, avisar } = useUi()
  const arquivo = useRef(null)
  const [transacoes, setTransacoes] = useState(null)
  const [escolhas, setEscolhas] = useState({})
  const [erro, setErro] = useState('')
  const [feitas, setFeitas] = useState(0)

  const itens = useMemo(() => (transacoes ? sugerirConciliacao(state, transacoes, hoje()) : []), [state, transacoes])
  const alunosAtivos = state.alunos.filter((a) => a.status === 'ativo').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const escolhaDe = (it) => escolhas[it.t.id] ?? (it.sugestao ? `${it.sugestao.tipo}:${it.sugestao.id}` : 'ignorar')
  const marcados = itens.filter((it) => escolhaDe(it) !== 'ignorar')

  const carregar = (texto) => {
    const lista = lerOFX(texto)
    if (!lista.length) {
      setErro('Não encontrei movimentos neste arquivo. Exporte o extrato no formato OFX (Money) pelo app ou site do banco.')
      return
    }
    setErro('')
    setEscolhas({})
    setFeitas(0)
    setTransacoes(lista)
  }

  const lerArquivo = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => carregar(String(reader.result || ''))
    reader.readAsText(f, 'latin1')
  }

  const darBaixa = () => {
    let n = 0
    for (const it of marcados) {
      const { t } = it
      const [tipo, id] = escolhaDe(it).split(':')
      const base = { forma: t.forma, data: t.data, extratoId: t.id }
      if (tipo === 'mensalidade') {
        const aluno = state.alunos.find((a) => a.id === id)
        const sug = it.opcoes.find((o) => o.tipo === 'mensalidade' && o.id === id)
        const meses = sug?.meses || Math.max(1, Math.round(t.valor / (Number(aluno?.valorMensalidade) || t.valor)))
        receberMensalidade({ alunoId: id, valor: t.valor, meses, ...base })
      } else if (tipo === 'aluguel') {
        const a = state.alugueis.find((x) => x.id === id)
        registrarPagamento({ ref: { tipo: 'aluguel', id }, valor: t.valor, categoria: 'aluguel', descricao: descricaoAluguel(a, state.config), ...base })
      } else if (tipo === 'extra') {
        const e = state.extras.find((x) => x.id === id)
        registrarPagamento({ ref: { tipo: 'extra', id }, valor: t.valor, categoria: e?.tipo === 'experimental' ? 'experimental' : 'avulsa', descricao: descricaoExtra(e), ...base })
      } else if (tipo === 'conta') {
        const sug = it.opcoes.find((o) => o.tipo === 'conta' && o.id === id)
        pagarConta({ contaId: id, competencia: sug?.competencia || t.data.slice(0, 7), valor: -t.valor, ...base })
      } else if (tipo === 'outra') {
        salvarLancamento({ tipo: t.valor > 0 ? 'entrada' : 'saida', categoria: t.valor > 0 ? 'outra_entrada' : 'outra_saida', valor: centavos(Math.abs(t.valor)), descricao: t.memo || 'Movimento do extrato', ...base })
      } else continue
      n++
    }
    setFeitas((x) => x + n)
    setEscolhas({})
    avisar(`${n} baixa(s) feita(s) pelo extrato`)
  }

  return (
    <Sheet
      title="Conferir extrato do banco"
      subtitle="O app reconhece quem pagou e dá baixa sozinho"
      onClose={() => fecharSheet()}
      footer={
        transacoes && marcados.length > 0 ? (
          <button className="btn btn-success" onClick={darBaixa}>
            Dar baixa em {marcados.length} movimento(s)
          </button>
        ) : null
      }
    >
      <div className="stack">
        {!transacoes && (
          <>
            <div className="card card-pad stack-sm small">
              <div className="row bold" style={{ gap: 6 }}>
                <Info size={16} /> Como fazer
              </div>
              <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }} className="muted">
                <li>No app ou site do banco, abra o extrato e escolha <b>exportar / salvar extrato</b>.</li>
                <li>Escolha o formato <b>OFX</b> (às vezes aparece como "Money" ou "Quicken").</li>
                <li>Abra o arquivo aqui. O app mostra cada Pix e diz de quem é a mensalidade, aluguel ou conta.</li>
              </ol>
            </div>
            <button className="btn btn-primary" onClick={() => arquivo.current?.click()}>
              <FileUp size={17} /> Escolher arquivo do extrato (.ofx)
            </button>
            {state.exemplo && (
              <button className="btn btn-secondary" onClick={() => carregar(extratoDeExemplo(state))}>
                Testar com um extrato de exemplo
              </button>
            )}
          </>
        )}
        <input ref={arquivo} type="file" accept=".ofx,.OFX,application/x-ofx,text/plain" style={{ display: 'none' }} onChange={lerArquivo} />
        {erro && <Alert tone="danger">{erro}</Alert>}

        {transacoes && (
          <>
            {feitas > 0 && (
              <div className="tudo-certo">
                <CheckCircle2 size={18} /> {feitas} movimento(s) lançado(s) no caixa.
              </div>
            )}
            <div className="small muted">
              {itens.length
                ? `${itens.length} movimento(s) ainda não lançado(s) · ${itens.filter((i) => i.sugestao).length} reconhecido(s) automaticamente. Confira e ajuste se precisar.`
                : 'Todos os movimentos deste extrato já estão no caixa.'}
            </div>
            <div className="stack-sm">
              {itens.map((it) => {
                const { t } = it
                const valorAluno = (a) => (Math.round(t.valor / (Number(a.valorMensalidade) || t.valor)) || 1)
                return (
                  <div key={t.id} className={`card card-pad stack-sm extrato-item ${escolhaDe(it) !== 'ignorar' ? 'marcado' : ''}`}>
                    <div className="row-between" style={{ alignItems: 'flex-start' }}>
                      <div className="grow">
                        <div className="bold ellipsis">{t.memo || 'Movimento'}</div>
                        <div className="tiny muted">{fmtData(t.data)}</div>
                      </div>
                      <div className={`num bold ${t.valor > 0 ? 'tone-success' : 'tone-danger'}`}>
                        {t.valor > 0 ? '+' : '−'} {fmtBRL(Math.abs(t.valor))}
                      </div>
                    </div>
                    <select
                      className="input"
                      value={escolhaDe(it)}
                      onChange={(e) => setEscolhas((x) => ({ ...x, [t.id]: e.target.value }))}
                      aria-label="O que é este movimento"
                    >
                      {it.opcoes.length > 0 && (
                        <optgroup label="Sugestões">
                          {it.opcoes.map((o) => (
                            <option key={o.tipo + o.id} value={`${o.tipo}:${o.id}`}>
                              {o.rotulo}
                              {o.meses > 1 ? ` (${o.meses} meses)` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {t.valor > 0 && (
                        <optgroup label="Mensalidade de outro aluno">
                          {alunosAtivos
                            .filter((a) => !it.opcoes.some((o) => o.tipo === 'mensalidade' && o.id === a.id))
                            .map((a) => (
                              <option key={a.id} value={`mensalidade:${a.id}`}>
                                {a.nome}
                                {valorAluno(a) > 1 ? ` (${valorAluno(a)} meses)` : ''}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      <option value="outra">{t.valor > 0 ? 'Outra entrada' : 'Outra despesa'}</option>
                      <option value="ignorar">Não lançar</option>
                    </select>
                  </div>
                )
              })}
            </div>
            <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => arquivo.current?.click()}>
              <FileUp size={15} /> Abrir outro extrato
            </button>
          </>
        )}
      </div>
    </Sheet>
  )
}
