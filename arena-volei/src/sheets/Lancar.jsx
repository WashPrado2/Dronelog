// Botão central "Lançar": primeiro pergunta o que aconteceu (recebi / paguei), depois o quê.
import { useState } from 'react'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, CalendarDays, ChevronRight, FileClock, Plus, Receipt, RotateCcw, Sparkles, Ticket, TrendingUp, UserPlus, Wallet } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Sheet } from '../components/ui.jsx'
import { contasDoMes } from '../lib/domain.js'
import { competenciaAtual, fmtBRL, hoje } from '../lib/utils.js'
import { AluguelForm } from './Aluguel.jsx'
import { AlunoForm } from './Aluno.jsx'
import { BadgeConta, ContaForm, PagarConta } from './Conta.jsx'
import { ExtraForm } from './Extra.jsx'
import { LancamentoForm } from './Lancamento.jsx'
import { ReceberMensalidade } from './Mensalidade.jsx'
import { ReposicaoForm } from './Reposicao.jsx'

function Opcao({ icon: Icon, titulo, sub, tom = 'success', onClick, direita }) {
  const cores = { success: ['var(--success-soft)', 'var(--success)'], danger: ['var(--danger-soft)', 'var(--danger)'], gold: ['var(--gold-soft)', 'var(--gold-text)'], sea: ['var(--sea-soft)', 'var(--sea-text)'] }[tom]
  return (
    <button className="opcao" onClick={onClick}>
      <span className="icon-tile" style={{ background: cores[0], color: cores[1] }}>
        <Icon size={20} />
      </span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="opcao-titulo">{titulo}</span>
        {sub && <span className="opcao-sub">{sub}</span>}
      </span>
      {direita || <ChevronRight size={18} className="faint" />}
    </button>
  )
}

export function Lancar({ passo: passoInicial = 'inicio' }) {
  const { state } = useArena()
  const { trocarSheet, fecharSheet } = useUi()
  const [passo, setPasso] = useState(passoInicial)
  const ir = (render) => () => trocarSheet(render)
  const contas = contasDoMes(state, competenciaAtual(), hoje()).filter((c) => c.status !== 'paga').slice(0, 6)

  if (passo === 'recebi')
    return (
      <Sheet title="Recebi dinheiro de..." onClose={() => fecharSheet()}>
        <div className="stack-sm" style={{ paddingBottom: 8 }}>
          <Opcao icon={Wallet} titulo="Mensalidade" sub="De um aluno mensalista" onClick={ir(() => <ReceberMensalidade />)} />
          <Opcao icon={CalendarDays} titulo="Aluguel de quadra" sub="Quem alugou, quadra e valor" tom="gold" onClick={ir(() => <AluguelForm />)} />
          <Opcao icon={Ticket} titulo="Aula avulsa" sub="Aluno que paga por aula" tom="sea" onClick={ir(() => <ExtraForm inicial={{ tipo: 'avulsa' }} />)} />
          <Opcao icon={TrendingUp} titulo="Outra entrada" sub="Bar, torneio, venda..." onClick={ir(() => <LancamentoForm tipo="entrada" />)} />
          <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPasso('inicio')}>
            <ArrowLeft size={15} /> Voltar
          </button>
        </div>
      </Sheet>
    )

  if (passo === 'paguei')
    return (
      <Sheet title="Paguei..." onClose={() => fecharSheet()}>
        <div className="stack-sm" style={{ paddingBottom: 8 }}>
          {contas.length > 0 && <div className="section-title" style={{ marginTop: 4 }}>Contas deste mês</div>}
          {contas.map((c) => (
            <Opcao
              key={c.conta.id}
              icon={FileClock}
              titulo={c.conta.descricao}
              sub={fmtBRL(c.conta.valor)}
              tom="danger"
              onClick={ir(() => <PagarConta contaId={c.conta.id} competencia={c.competencia} vencimento={c.vencimento} />)}
              direita={<BadgeConta item={c} />}
            />
          ))}
          <div className="section-title" style={{ marginTop: 8 }}>Outros</div>
          <Opcao icon={Receipt} titulo="Outra despesa" sub="Compra, manutenção, material..." tom="danger" onClick={ir(() => <LancamentoForm tipo="saida" />)} />
          <Opcao icon={Plus} titulo="Cadastrar conta fixa" sub="Para avisar todo mês antes de vencer" tom="danger" onClick={ir(() => <ContaForm />)} />
          <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPasso('inicio')}>
            <ArrowLeft size={15} /> Voltar
          </button>
        </div>
      </Sheet>
    )

  return (
    <Sheet title="O que aconteceu?" onClose={() => fecharSheet()}>
      <div className="stack" style={{ paddingBottom: 8 }}>
        <div className="grid-2">
          <button className="escolha entrou" onClick={() => setPasso('recebi')}>
            <ArrowDownLeft size={28} />
            <span className="escolha-titulo">Recebi dinheiro</span>
            <span className="escolha-sub">Mensalidade, aluguel, aula...</span>
          </button>
          <button className="escolha saiu" onClick={() => setPasso('paguei')}>
            <ArrowUpRight size={28} />
            <span className="escolha-titulo">Paguei algo</span>
            <span className="escolha-sub">Conta, despesa, compra...</span>
          </button>
        </div>
        <div className="section-title" style={{ marginTop: 6 }}>Cadastrar</div>
        <Opcao icon={UserPlus} titulo="Novo aluno" tom="sea" onClick={ir(() => <AlunoForm />)} />
        <Opcao icon={Sparkles} titulo="Aula experimental" tom="sea" onClick={ir(() => <ExtraForm inicial={{ tipo: 'experimental' }} />)} />
        <Opcao icon={RotateCcw} titulo="Aluno vai faltar / reposição" tom="sea" onClick={ir(() => <ReposicaoForm aviso />)} />
      </div>
    </Sheet>
  )
}
