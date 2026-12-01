import { CalendarPlus, Receipt, RotateCcw, Sparkles, Ticket, TrendingUp, UserPlus, Users } from 'lucide-react'
import { useUi } from '../app-context.jsx'
import { Sheet } from '../components/ui.jsx'
import { AluguelForm } from './Aluguel.jsx'
import { AlunoForm } from './Aluno.jsx'
import { ExtraForm } from './Extra.jsx'
import { LancamentoForm } from './Lancamento.jsx'
import { ReposicaoForm } from './Reposicao.jsx'
import { TurmaForm } from './Turma.jsx'

const ACOES = [
  { id: 'aluguel', label: 'Alugar quadra', icon: CalendarPlus, tone: 'accent', render: () => <AluguelForm /> },
  { id: 'experimental', label: 'Aula experimental', icon: Sparkles, tone: 'info', render: () => <ExtraForm inicial={{ tipo: 'experimental' }} /> },
  { id: 'avulsa', label: 'Aula avulsa', icon: Ticket, tone: 'info', render: () => <ExtraForm inicial={{ tipo: 'avulsa' }} /> },
  { id: 'aluno', label: 'Novo mensalista', icon: UserPlus, tone: 'primary', render: () => <AlunoForm /> },
  { id: 'falta', label: 'Aviso de falta / reposição', icon: RotateCcw, tone: 'primary', render: () => <ReposicaoForm aviso /> },
  { id: 'turma', label: 'Nova turma', icon: Users, tone: 'primary', render: () => <TurmaForm /> },
  { id: 'despesa', label: 'Lançar despesa', icon: Receipt, tone: 'danger', render: () => <LancamentoForm tipo="saida" /> },
  { id: 'entrada', label: 'Lançar entrada', icon: TrendingUp, tone: 'success', render: () => <LancamentoForm tipo="entrada" /> }
]

const TONS = {
  accent: ['var(--accent-soft)', 'var(--accent)'],
  info: ['var(--info-soft)', 'var(--info)'],
  primary: ['var(--primary-soft)', 'var(--primary-strong)'],
  danger: ['var(--danger-soft)', 'var(--danger)'],
  success: ['var(--success-soft)', 'var(--success)']
}

export function NovoRapido() {
  const { trocarSheet, fecharSheet } = useUi()
  return (
    <Sheet title="O que você quer lançar?" onClose={() => fecharSheet()}>
      <div className="grid-2" style={{ paddingBottom: 8 }}>
        {ACOES.map((a) => {
          const [bg, fg] = TONS[a.tone]
          const Icon = a.icon
          return (
            <button key={a.id} className="card card-pad" style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10 }} onClick={() => trocarSheet(a.render)}>
              <div className="icon-tile" style={{ background: bg, color: fg }}>
                <Icon size={20} />
              </div>
              <div className="bold" style={{ fontSize: 14 }}>
                {a.label}
              </div>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

