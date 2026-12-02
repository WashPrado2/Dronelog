import { CalendarDays, FileClock, Receipt, RotateCcw, Sparkles, Ticket, TrendingUp, UserPlus, Wallet } from 'lucide-react'
import { useUi } from '../app-context.jsx'
import { Sheet } from '../components/ui.jsx'
import { AluguelForm } from './Aluguel.jsx'
import { AlunoForm } from './Aluno.jsx'
import { ContaForm } from './Conta.jsx'
import { ExtraForm } from './Extra.jsx'
import { LancamentoForm } from './Lancamento.jsx'
import { ReceberMensalidade } from './Mensalidade.jsx'
import { ReposicaoForm } from './Reposicao.jsx'

const GRUPOS = [
  {
    titulo: 'Entradas',
    acoes: [
      { id: 'mensalidade', label: 'Receber mensalidade', icon: Wallet, tone: 'success', render: () => <ReceberMensalidade /> },
      { id: 'aluguel', label: 'Aluguel de quadra', icon: CalendarDays, tone: 'accent', render: () => <AluguelForm /> },
      { id: 'avulsa', label: 'Aula avulsa', icon: Ticket, tone: 'info', render: () => <ExtraForm inicial={{ tipo: 'avulsa' }} /> },
      { id: 'entrada', label: 'Outra entrada', icon: TrendingUp, tone: 'success', render: () => <LancamentoForm tipo="entrada" /> }
    ]
  },
  {
    titulo: 'Saídas',
    acoes: [
      { id: 'despesa', label: 'Despesa', icon: Receipt, tone: 'danger', render: () => <LancamentoForm tipo="saida" /> },
      { id: 'conta', label: 'Conta a pagar', icon: FileClock, tone: 'danger', render: () => <ContaForm /> }
    ]
  },
  {
    titulo: 'Alunos e aulas',
    acoes: [
      { id: 'aluno', label: 'Novo mensalista', icon: UserPlus, tone: 'primary', render: () => <AlunoForm /> },
      { id: 'experimental', label: 'Aula experimental', icon: Sparkles, tone: 'info', render: () => <ExtraForm inicial={{ tipo: 'experimental' }} /> },
      { id: 'falta', label: 'Aviso de falta / reposição', icon: RotateCcw, tone: 'primary', render: () => <ReposicaoForm aviso /> }
    ]
  }
]

const TONS = {
  accent: ['var(--gold-soft)', 'var(--gold-text)'],
  info: ['var(--info-soft)', 'var(--info)'],
  primary: ['var(--sea-soft)', 'var(--sea-text)'],
  danger: ['var(--danger-soft)', 'var(--danger)'],
  success: ['var(--success-soft)', 'var(--success)']
}

export function NovoRapido() {
  const { trocarSheet, fecharSheet } = useUi()
  return (
    <Sheet title="Lançar" onClose={() => fecharSheet()}>
      <div className="stack-lg" style={{ paddingBottom: 8 }}>
        {GRUPOS.map((g) => (
          <section key={g.titulo}>
            <div className="section-title">{g.titulo}</div>
            <div className="grid-2">
              {g.acoes.map((a) => {
                const [bg, fg] = TONS[a.tone]
                const Icon = a.icon
                return (
                  <button key={a.id} className="card card-pad row" style={{ textAlign: 'left', gap: 10 }} onClick={() => trocarSheet(a.render)}>
                    <div className="icon-tile" style={{ background: bg, color: fg, width: 36, height: 36 }}>
                      <Icon size={18} />
                    </div>
                    <div className="bold" style={{ fontSize: 13.5, lineHeight: 1.25 }}>
                      {a.label}
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </Sheet>
  )
}
