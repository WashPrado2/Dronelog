// Lembretes de vencimento do dia: mensagens prontas (com Pix) para mandar pelo WhatsApp, uma atrás da outra.
import { CheckCircle2, MessageCircle, Settings } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Avatar, Badge, Sheet } from '../components/ui.jsx'
import { lembretesDoDia, TIPOS_LEMBRETE } from '../lib/cobranca.js'
import { hoje, linkWhatsApp } from '../lib/utils.js'

export function EnviarLembretes() {
  const { state, registrarLembrete } = useArena()
  const { fecharSheet, fecharTodas, navegar } = useUi()
  const fila = lembretesDoDia(state, hoje())
  const enviadosHoje = state.alunos.filter((a) => (a.lembretes || []).some((l) => l.data === hoje()))
  const proximo = fila[0]

  return (
    <Sheet title="Lembretes de hoje" subtitle={fila.length ? `${fila.length} para enviar · ${enviadosHoje.length} enviados` : `${enviadosHoje.length} enviado(s) hoje`} onClose={() => fecharSheet()}>
      <div className="stack">
        {!state.config.pix?.chave && (
          <Alert tone="info">
            Cadastre a chave Pix da arena em Ajustes para o Pix copia e cola ir junto na mensagem.
          </Alert>
        )}
        {proximo ? (
          <div className="card card-pad stack-sm" style={{ borderColor: 'var(--gold-line)' }}>
            <div className="row" style={{ gap: 10 }}>
              <Avatar nome={proximo.aluno.nome} />
              <div className="grow">
                <div className="bold">{proximo.aluno.nome}</div>
                <Badge tone={proximo.tipo === 'atrasado' ? 'danger' : 'warning'}>{TIPOS_LEMBRETE[proximo.tipo]}</Badge>
              </div>
            </div>
            <div className="msg-preview">{proximo.mensagem}</div>
            <a
              className="btn btn-whats btn-block"
              href={linkWhatsApp(proximo.aluno.telefone, proximo.mensagem)}
              target="_blank"
              rel="noreferrer"
              onClick={() => registrarLembrete(proximo.aluno.id, proximo.tipo, proximo.s.vencimento)}
            >
              <MessageCircle size={18} /> Enviar para {proximo.aluno.nome.split(' ')[0]}
            </a>
            <div className="tiny muted center">Depois de enviar, volte aqui: o próximo já aparece.</div>
          </div>
        ) : (
          <div className="tudo-certo">
            <CheckCircle2 size={18} /> Nenhum lembrete pendente para hoje.
          </div>
        )}

        {fila.length > 1 && (
          <div>
            <div className="section-title">Na fila</div>
            <div className="card list">
              {fila.slice(1).map((x) => (
                <div key={x.aluno.id} className="list-item">
                  <Avatar nome={x.aluno.nome} />
                  <div className="grow">
                    <div className="bold ellipsis">{x.aluno.nome}</div>
                    <div className="tiny muted">{TIPOS_LEMBRETE[x.tipo]}</div>
                  </div>
                  <a
                    className="round-btn whats"
                    href={linkWhatsApp(x.aluno.telefone, x.mensagem)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => registrarLembrete(x.aluno.id, x.tipo, x.s.vencimento)}
                    aria-label={`Enviar para ${x.aluno.nome}`}
                  >
                    <MessageCircle size={18} />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
        <button
          className="btn btn-ghost btn-sm"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => {
            fecharTodas()
            navegar('ajustes')
          }}
        >
          <Settings size={15} /> Mudar textos e regras dos lembretes
        </button>
      </div>
    </Sheet>
  )
}
