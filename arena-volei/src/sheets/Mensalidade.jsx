// Mensalidades: receber pagamento, recibo e lembrete de vencimento.
import { useMemo, useState } from 'react'
import { Check, Copy, MessageCircle, Printer, Search } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Avatar, Badge, Chips, Field, KV, MoneyInput, Sheet } from '../components/ui.jsx'
import { categoriaLabel, FORMAS_PAGAMENTO, formaLabel } from '../lib/constants.js'
import { periodoDoPagamento, situacaoAluno, taxaDe } from '../lib/domain.js'
import { montarMensagem, tipoLembrete } from '../lib/cobranca.js'
import { addDias, centavos, emMoldura, fmtBRL, fmtData, hoje, linkWhatsApp, normalizar } from '../lib/utils.js'
import { htmlRecibo, imprimirDocumento } from '../lib/impressao.js'

export function textoSituacao(s) {
  if (s.status === 'inativo') return 'Inativo'
  if (s.status === 'trancado') return s.trancamento?.ate ? `Trancado até ${fmtData(s.trancamento.ate).slice(0, 5)}` : 'Matrícula trancada'
  if (s.status === 'vencida') return s.atraso === 1 ? 'Vencida há 1 dia' : `Vencida há ${s.atraso} dias`
  if (s.status === 'hoje') return 'Vence hoje'
  if (s.dias === 1) return 'Vence amanhã'
  return s.status === 'breve' ? `Vence em ${s.dias} dias` : `Em dia · vence ${fmtData(s.vencimento).slice(0, 5)}`
}

export function BadgeSituacao({ s }) {
  const tone = { vencida: 'danger', hoje: 'warning', breve: 'warning', em_dia: 'success', inativo: 'neutral', trancado: 'info' }[s.status]
  return <Badge tone={tone}>{textoSituacao(s)}</Badge>
}

/** Mensagem do lembrete de acordo com a situação (usa os modelos e o Pix da arena). */
export function textoLembrete(config, aluno, s) {
  return montarMensagem(config, tipoLembrete(s), aluno, s)
}

export function BotaoLembrete({ aluno, s, small = true, compacto = false }) {
  const { state, registrarLembrete } = useArena()
  const href = linkWhatsApp(aluno.telefone, textoLembrete(state.config, aluno, s))
  if (!href) return null
  const rotulo = s.status === 'vencida' ? 'Cobrar' : 'Lembrar'
  const marcar = () => registrarLembrete(aluno.id, tipoLembrete(s), s.vencimento)
  if (compacto)
    return (
      <a className="round-btn whats" href={href} target="_blank" rel="noreferrer" onClick={marcar} aria-label={`${rotulo} no WhatsApp`} title={`${rotulo} no WhatsApp`}>
        <MessageCircle size={18} />
      </a>
    )
  return (
    <a className={`btn btn-whats ${small ? 'btn-sm' : ''}`} href={href} target="_blank" rel="noreferrer" onClick={marcar}>
      <MessageCircle size={small ? 15 : 18} /> {rotulo}
    </a>
  )
}

function EscolherAluno({ onEscolher }) {
  const { state } = useArena()
  const [busca, setBusca] = useState('')
  const h = hoje()
  const lista = state.alunos
    .filter((a) => a.status === 'ativo' && normalizar(a.nome).includes(normalizar(busca)))
    .map((a) => ({ a, s: situacaoAluno(a, state.lancamentos, state.config, h) }))
    .sort((x, y) => x.s.dias - y.s.dias)
  return (
    <div className="stack">
      <div style={{ position: 'relative' }}>
        <Search size={18} className="faint" style={{ position: 'absolute', left: 14, top: 15 }} />
        <input id="busca-aluno" className="input" style={{ paddingLeft: 42, borderRadius: 999 }} placeholder="Buscar aluno" value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
      </div>
      <div className="card list">
        {lista.length === 0 && <div className="list-item small muted">Nenhum aluno encontrado</div>}
        {lista.map(({ a, s }) => (
          <button key={a.id} className="list-item" onClick={() => onEscolher(a.id)}>
            <Avatar nome={a.nome} />
            <div className="grow">
              <div className="bold ellipsis">{a.nome}</div>
              <div className="small muted num">{fmtBRL(a.valorMensalidade)}</div>
            </div>
            <BadgeSituacao s={s} />
          </button>
        ))}
      </div>
    </div>
  )
}

/** Receber a mensalidade de um aluno (calcula o período e o próximo vencimento). */
export function ReceberMensalidade({ alunoId: inicial }) {
  const { state, receberMensalidade } = useArena()
  const { fecharSheet, trocarSheet } = useUi()
  const [alunoId, setAlunoId] = useState(inicial || '')
  const aluno = state.alunos.find((a) => a.id === alunoId)
  const [meses, setMeses] = useState(1)
  const [valor, setValor] = useState(aluno ? aluno.valorMensalidade : '')
  const [valorManual, setValorManual] = useState(false)
  const [forma, setForma] = useState('pix')
  const [data, setData] = useState(hoje())
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')

  const s = aluno ? situacaoAluno(aluno, state.lancamentos, state.config, hoje()) : null
  const periodo = aluno && data ? periodoDoPagamento(state.config, s.vencimento, data, meses) : null
  const valorFinal = valorManual ? valor : aluno ? centavos(aluno.valorMensalidade * meses) : 0
  const taxa = taxaDe(state.config, forma, valorFinal)

  if (!aluno)
    return (
      <Sheet title="Receber mensalidade" subtitle="Escolha o aluno" onClose={() => fecharSheet()}>
        <EscolherAluno
          onEscolher={(id) => {
            setAlunoId(id)
            setValor(state.alunos.find((a) => a.id === id)?.valorMensalidade ?? '')
          }}
        />
      </Sheet>
    )

  const confirmar = () => {
    if (!(Number(valorFinal) > 0)) return setErro('Informe o valor recebido.')
    if (!data) return setErro('Informe a data do pagamento.')
    const l = receberMensalidade({ alunoId: aluno.id, valor: valorFinal, forma, data, meses, obs })
    if (l) trocarSheet(() => <ReciboSheet lancamentoId={l.id} novo />)
    else fecharSheet()
  }

  return (
    <Sheet
      title="Receber mensalidade"
      subtitle={aluno.nome}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button className="btn btn-success" onClick={confirmar}>
            Confirmar {fmtBRL(valorFinal)}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="card card-pad row-between">
          <div>
            <div className="stat-label">Vencimento atual</div>
            <div className="stat-value sm">{fmtData(s.vencimento)}</div>
          </div>
          <BadgeSituacao s={s} />
        </div>
        <Field label="Quantos meses?">
          <Chips options={[1, 2, 3, 6].map((n) => ({ id: n, label: n === 1 ? '1 mês' : `${n} meses` }))} value={meses} onChange={(n) => { setMeses(n); setValorManual(false) }} />
        </Field>
        <Field label="Valor recebido" error={erro} hint={valorManual ? 'Valor alterado (desconto, juros ou acerto)' : `Mensalidade de ${fmtBRL(aluno.valorMensalidade)}${meses > 1 ? ` × ${meses}` : ''}`}>
          <MoneyInput value={valorFinal} onChange={(v) => { setValor(v); setValorManual(true); setErro('') }} />
        </Field>
        <Field label="Forma de pagamento">
          <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />
        </Field>
        <Field label="Data do pagamento">
          <input id="data-pagamento" type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
        {periodo && (
          <div className="alert alert-gold">
            <div>
              Período pago: <b>{fmtData(periodo.de)}</b> a <b>{fmtData(addDias(periodo.ate, -1))}</b>.<br />
              Próximo vencimento: <b>{fmtData(periodo.ate)}</b>.
              {data > s.vencimento && state.config.mensalidade.regraAtraso !== 'manter' && <div className="tiny" style={{ marginTop: 4 }}>Pagamento atrasado: o novo ciclo começa na data do pagamento.</div>}
              {taxa > 0 && <div className="tiny" style={{ marginTop: 4 }}>Taxa da maquininha estimada: {fmtBRL(taxa)} · líquido {fmtBRL(valorFinal - taxa)}</div>}
            </div>
          </div>
        )}
        <Field label="Observação (opcional)">
          <input id="obs-pagamento" className="input" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: desconto de aniversário" />
        </Field>
      </div>
    </Sheet>
  )
}

export function textoRecibo(config, l) {
  const linhas = [
    `*${config.nomeArena}*`,
    config.documento ? `CNPJ/CPF ${config.documento}` : null,
    `Recibo nº ${String(l.recibo || '').padStart(5, '0')}`,
    '',
    `${l.descricao || categoriaLabel(l.categoria)}`,
    l.ref?.tipo === 'mensalidade' ? `Período: ${fmtData(l.ref.de)} a ${fmtData(addDias(l.ref.ate, -1))}` : null,
    l.ref?.tipo === 'mensalidade' ? `Próximo vencimento: ${fmtData(l.ref.ate)}` : null,
    `Valor: ${fmtBRL(l.valor)}`,
    `Pago em ${fmtData(l.data)} via ${formaLabel(l.forma)}`,
    '',
    'Obrigado! 🏐'
  ]
  return linhas.filter((x) => x !== null).join('\n')
}

/** Recibo de um pagamento recebido, para mandar ao aluno/cliente. */
export function ReciboSheet({ lancamentoId, novo }) {
  const { state } = useArena()
  const { fecharSheet, avisar } = useUi()
  const [copiado, setCopiado] = useState(false)
  const l = state.lancamentos.find((x) => x.id === lancamentoId)
  const aluno = l?.ref?.tipo === 'mensalidade' ? state.alunos.find((a) => a.id === l.ref.alunoId) : null
  const aluguel = l?.ref?.tipo === 'aluguel' ? state.alugueis.find((a) => a.id === l.ref.id) : null
  const extra = l?.ref?.tipo === 'extra' ? state.extras.find((e) => e.id === l.ref.id) : null
  const telefone = aluno?.telefone || aluguel?.telefone || extra?.telefone
  const pagador = aluno?.nome || aluguel?.cliente || extra?.nome
  const texto = useMemo(() => (l ? textoRecibo(state.config, l) : ''), [l, state.config])
  if (!l) return <Sheet title="Recibo" onClose={() => fecharSheet()}><p className="muted">Pagamento não encontrado.</p></Sheet>
  const zap = linkWhatsApp(telefone, texto)

  return (
    <Sheet title={novo ? 'Pagamento registrado' : 'Recibo'} onClose={() => fecharSheet()}>
      <div className="stack">
        {novo && <Alert tone="success">Recebido! O pagamento já está no caixa.</Alert>}
        <div className="recibo">
          <div className="row-between">
            <div>
              <div className="eyebrow">{state.config.nomeArena}</div>
              <div className="recibo-titulo">Recibo</div>
            </div>
            <div className="recibo-num">Nº {String(l.recibo || '—').padStart(5, '0')}</div>
          </div>
          <div className="recibo-valor">{fmtBRL(l.valor)}</div>
          {pagador && <KV k="Recebido de" v={pagador} />}
          <KV k="Referente a" v={l.ref?.tipo === 'mensalidade' ? 'Mensalidade' : l.descricao || categoriaLabel(l.categoria)} />
          {l.ref?.tipo === 'mensalidade' && (
            <>
              <KV k="Período" v={`${fmtData(l.ref.de)} a ${fmtData(addDias(l.ref.ate, -1))}`} />
              <KV k="Próximo vencimento" v={fmtData(l.ref.ate)} />
            </>
          )}
          <KV k="Pago em" v={fmtData(l.data)} />
          <KV k="Forma" v={formaLabel(l.forma)} />
          {l.obs && <KV k="Obs." v={l.obs} />}
        </div>
        <div className="grid-2">
          {zap ? (
            <a className="btn btn-whats" href={zap} target="_blank" rel="noreferrer">
              <MessageCircle size={17} /> Enviar
            </a>
          ) : (
            <span />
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
            {copiado ? <Check size={17} /> : <Copy size={17} />} {copiado ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        {!emMoldura && (
          <button
            className="btn btn-secondary"
            onClick={() => {
              if (!imprimirDocumento(`Recibo ${String(l.recibo || '').padStart(5, '0')} - ${pagador || state.config.nomeArena}`, htmlRecibo(state.config, l, pagador))) avisar('Permita janelas (pop-ups) para imprimir.', 'erro')
            }}
          >
            <Printer size={17} /> Imprimir ou salvar PDF
          </button>
        )}
        <button className="btn btn-primary" onClick={() => fecharSheet()}>
          Concluir
        </button>
      </div>
    </Sheet>
  )
}
