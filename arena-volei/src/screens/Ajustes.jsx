import { useRef, useState } from 'react'
import { ArrowLeft, Copy, Database, Download, Globe, Plus, Trash2, Upload } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, ConfirmSheet, CopiarSheet, Field, MoneyInput, Segmented } from '../components/ui.jsx'
import { baixarArquivo, emMoldura, fmtDuracao, hoje, newId } from '../lib/utils.js'
import { linkPaginaPublica } from '../lib/rotas.js'
import { useAcesso } from '../components/Bloqueio.jsx'
import { acessoAtual, conferirSenha, criarSenha, definirBloqueioAutomatico } from '../lib/acesso.js'
import { horariosDoDia } from '../sheets/Aluguel.jsx'

export function Ajustes() {
  const { state, salvarConfig, importar, resetar, carregarExemplo } = useArena()
  const { navegar, abrirSheet, avisar } = useUi()
  const { config } = state
  const arquivo = useRef(null)
  const todasHoras = horariosDoDia({ abertura: '00:00', fechamento: '23:59' }, 60)

  const setQuadra = (id, patch) => salvarConfig({ quadras: config.quadras.map((q) => (q.id === id ? { ...q, ...patch } : q)) })
  const setPlano = (id, patch) => salvarConfig({ planos: config.planos.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  const setPreco = (tipo, dia, v) => salvarConfig({ precoAluguel: { ...config.precoAluguel, [tipo]: { ...config.precoAluguel[tipo], [dia]: v } } })
  const setRepo = (patch) => salvarConfig({ reposicao: { ...config.reposicao, ...patch } })
  const ro = config.reservaOnline
  const setRo = (patch) => salvarConfig({ reservaOnline: { ...config.reservaOnline, ...patch } })
  const setContato = (patch) => salvarConfig({ contato: { ...config.contato, ...patch } })

  const exportar = () => {
    const json = JSON.stringify(state, null, 2)
    if (baixarArquivo(`backup-${config.nomeArena.replace(/\W+/g, '-').toLowerCase()}-${hoje()}.json`, json, 'application/json')) return avisar('Backup baixado')
    abrirSheet(() => (
      <CopiarSheet title="Backup dos dados" texto={json} dica="Nesta versão de teste não dá para baixar arquivos. Copie o texto abaixo e guarde (por exemplo, numa conversa sua no WhatsApp). Para restaurar, cole o texto num arquivo .json." />
    ))
  }

  const restaurarDeTexto = (texto) => {
    try {
      const obj = JSON.parse(texto)
      if (!obj || typeof obj !== 'object' || !obj.config) throw new Error('formato')
      importar(obj)
      avisar('Backup restaurado')
      return true
    } catch {
      avisar('Texto inválido. Cole o backup completo gerado pelo app.', 'erro')
      return false
    }
  }

  const lerArquivo = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result)
        if (!obj || typeof obj !== 'object' || !obj.config) throw new Error('formato')
        abrirSheet(() => (
          <ConfirmSheet
            title="Restaurar backup?"
            message={`Os dados atuais deste aparelho serão substituídos pelo backup (${(obj.alunos || []).length} alunos, ${(obj.alugueis || []).length} aluguéis, ${(obj.lancamentos || []).length} lançamentos).`}
            confirmLabel="Restaurar"
            danger
            onConfirm={() => {
              importar(obj)
              avisar('Backup restaurado')
            }}
          />
        ))
      } catch {
        avisar('Arquivo inválido. Escolha um backup .json gerado pelo app.', 'erro')
      }
    }
    reader.readAsText(f)
  }

  return (
    <div className="stack-lg">
      <div className="row">
        <button className="icon-btn" onClick={() => navegar('inicio')} aria-label="Voltar">
          <ArrowLeft size={18} />
        </button>
        <div>
          <div className="eyebrow">Configurações</div>
          <div className="page-title">Ajustes</div>
        </div>
      </div>

      <section className="card card-pad stack">
        <div className="card-title">Arena</div>
        <Field label="Nome da arena">
          <input className="input" value={config.nomeArena} onChange={(e) => salvarConfig({ nomeArena: e.target.value })} />
        </Field>
        <div className="grid-2">
          <Field label="Abre às">
            <select className="input" value={config.abertura} onChange={(e) => salvarConfig({ abertura: e.target.value })}>
              {todasHoras.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
          <Field label="Fecha às">
            <select className="input" value={config.fechamento} onChange={(e) => salvarConfig({ fechamento: e.target.value })}>
              {[...todasHoras.slice(1), '23:59'].map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
        </div>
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
      </section>

      <section className="card card-pad stack" style={{ borderColor: 'var(--gold-line)' }}>
        <div className="card-title">Reservas online (página do cliente)</div>
        <div className="small muted">
          É um endereço separado deste app. O cliente vê só as quadras, os preços e os horários livres, e faz o pagamento. Ele não vê nomes de outros clientes, alunos nem nada do caixa.
        </div>
        <div className="pix-code" style={{ fontFamily: 'var(--font)' }}>{linkPaginaPublica()}</div>
        <div className="grid-2">
          <a className="btn btn-primary btn-sm" href={linkPaginaPublica()} target="_blank" rel="noreferrer">
            <Globe size={15} /> Abrir página
          </a>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const link = linkPaginaPublica()
              try {
                navigator.clipboard.writeText(link).then(() => avisar('Link copiado'), () => abrirSheet(() => <CopiarSheet title="Link de reservas" texto={link} />))
              } catch {
                abrirSheet(() => <CopiarSheet title="Link de reservas" texto={link} />)
              }
            }}
          >
            <Copy size={15} /> Copiar link
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={ro.ativa} onChange={(e) => setRo({ ativa: e.target.checked })} />
          <span>Aceitar reservas pela página</span>
        </label>
        <div className="grid-2">
          <Field label="Chave Pix da arena">
            <input className="input" value={ro.pixChave} onChange={(e) => setRo({ pixChave: e.target.value })} placeholder="CNPJ, e-mail, celular..." />
          </Field>
          <Field label="Nome do recebedor">
            <input className="input" value={ro.pixNome} onChange={(e) => setRo({ pixNome: e.target.value })} placeholder={config.nomeArena} />
          </Field>
        </div>
        <Field label="Cidade (aparece no Pix)">
          <input className="input" value={ro.pixCidade} onChange={(e) => setRo({ pixCidade: e.target.value })} placeholder="São Paulo" />
        </Field>
        {!ro.pixChave && <Alert>Sem chave Pix cadastrada, a página não aceita reservas (fica só o botão do WhatsApp).</Alert>}
        <Field label="O cliente paga na reserva">
          <Segmented
            options={[
              { id: 'total', label: 'Valor total' },
              { id: 'sinal', label: 'Só o sinal' }
            ]}
            value={ro.cobranca}
            onChange={(v) => setRo({ cobranca: v })}
          />
        </Field>
        <div className="grid-2">
          {ro.cobranca === 'sinal' && (
            <Field label="Sinal (%)">
              <input className="input num" type="number" min={10} max={100} inputMode="numeric" value={ro.sinalPct} onChange={(e) => setRo({ sinalPct: Number(e.target.value) })} />
            </Field>
          )}
          <Field label="Prazo para pagar (min)">
            <input className="input num" type="number" min={5} inputMode="numeric" value={ro.prazoPagamentoMin} onChange={(e) => setRo({ prazoPagamentoMin: Number(e.target.value) })} />
          </Field>
          <Field label="Antecedência mínima (h)">
            <input className="input num" type="number" min={0} inputMode="numeric" value={ro.antecedenciaMinHoras} onChange={(e) => setRo({ antecedenciaMinHoras: Number(e.target.value) })} />
          </Field>
          <Field label="Reservar até (dias)">
            <input className="input num" type="number" min={1} inputMode="numeric" value={ro.diasAFrente} onChange={(e) => setRo({ diasAFrente: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Durações oferecidas">
          <Chips multiple options={[60, 90, 120, 180].map((m) => ({ id: m, label: fmtDuracao(m) }))} value={ro.duracoes} onChange={(v) => v.length && setRo({ duracoes: [...v].sort((a, b) => a - b) })} />
        </Field>
        <Alert tone="info">
          <b>Pix:</b> o cliente paga direto na sua chave e você confirma no app quando o dinheiro cair. <b>Cartão e confirmação automática</b> precisam de uma conta no Mercado Pago (ou similar) ligada ao app.
        </Alert>
      </section>

      <AcessoProprietario />

      <section className="card card-pad stack">
        <div className="card-title">Contato (aparece para o cliente)</div>
        <div className="grid-2">
          <Field label="WhatsApp da arena">
            <input className="input" inputMode="tel" value={config.contato?.whatsapp || ''} onChange={(e) => setContato({ whatsapp: e.target.value })} placeholder="(11) 99999-9999" />
          </Field>
          <Field label="Instagram">
            <input className="input" value={config.contato?.instagram || ''} onChange={(e) => setContato({ instagram: e.target.value })} placeholder="@suaarena" />
          </Field>
        </div>
        <Field label="Endereço">
          <input className="input" value={config.contato?.endereco || ''} onChange={(e) => setContato({ endereco: e.target.value })} placeholder="Rua, número, bairro, cidade" />
        </Field>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Quadras</div>
        {config.quadras.map((q) => (
          <div key={q.id} className="row">
            <input className="input grow" value={q.nome} onChange={(e) => setQuadra(q.id, { nome: e.target.value })} aria-label="Nome da quadra" />
            <div style={{ width: 170 }}>
              <Segmented
                options={[
                  { id: 'interna', label: 'Coberta' },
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
        <div className="card-title">Preço do aluguel (por hora)</div>
        <div className="grid-2">
          <Field label="Coberta · seg a sex">
            <MoneyInput value={config.precoAluguel.interna.semana} onChange={(v) => setPreco('interna', 'semana', v)} />
          </Field>
          <Field label="Coberta · sáb e dom">
            <MoneyInput value={config.precoAluguel.interna.fimDeSemana} onChange={(v) => setPreco('interna', 'fimDeSemana', v)} />
          </Field>
          <Field label="Externa · seg a sex">
            <MoneyInput value={config.precoAluguel.externa.semana} onChange={(v) => setPreco('externa', 'semana', v)} />
          </Field>
          <Field label="Externa · sáb e dom">
            <MoneyInput value={config.precoAluguel.externa.fimDeSemana} onChange={(v) => setPreco('externa', 'fimDeSemana', v)} />
          </Field>
        </div>
        <div className="small muted">O valor é sugerido ao reservar e pode ser alterado em cada aluguel.</div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Planos de mensalidade</div>
        {config.planos.map((p) => (
          <div key={p.id} className="stack-sm" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
            <div className="row">
              <input className="input grow" value={p.nome} onChange={(e) => setPlano(p.id, { nome: e.target.value })} aria-label="Nome do plano" />
              <button className="icon-btn plain" aria-label="Remover plano" onClick={() => salvarConfig({ planos: config.planos.filter((x) => x.id !== p.id) })}>
                <Trash2 size={17} />
              </button>
            </div>
            <div className="grid-2">
              <Field label="Aulas por semana">
                <input className="input num" type="number" min={1} max={7} inputMode="numeric" value={p.aulasSemana} onChange={(e) => setPlano(p.id, { aulasSemana: Number(e.target.value) })} />
              </Field>
              <Field label="Valor mensal">
                <MoneyInput value={p.valor} onChange={(v) => setPlano(p.id, { valor: v })} />
              </Field>
            </div>
          </div>
        ))}
        <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => salvarConfig({ planos: [...config.planos, { id: newId(), nome: 'Novo plano', aulasSemana: 1, valor: 0 }] })}>
          <Plus size={15} /> Adicionar plano
        </button>
        <Field label="Dia de vencimento padrão">
          <input className="input num" type="number" min={1} max={31} inputMode="numeric" value={config.diaVencimentoPadrao} onChange={(e) => salvarConfig({ diaVencimentoPadrao: Number(e.target.value) })} />
        </Field>
        <div className="small muted">Mudar o valor do plano não altera a mensalidade de quem já é aluno.</div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Aulas avulsa e experimental</div>
        <div className="grid-2">
          <Field label="Aula avulsa">
            <MoneyInput value={config.precoAulaAvulsa} onChange={(v) => salvarConfig({ precoAulaAvulsa: v })} />
          </Field>
          <Field label="Aula experimental" hint="0 = gratuita">
            <MoneyInput value={config.precoAulaExperimental} onChange={(v) => salvarConfig({ precoAulaExperimental: v })} />
          </Field>
        </div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Regras de reposição</div>
        <label className="check">
          <input type="checkbox" checked={config.reposicao.gerarAoMarcarFalta} onChange={(e) => setRepo({ gerarAoMarcarFalta: e.target.checked })} />
          <span>Gerar crédito de reposição automaticamente quando marcar falta na chamada</span>
        </label>
        <div className="grid-2">
          <Field label="Validade (dias)">
            <input className="input num" type="number" min={1} inputMode="numeric" value={config.reposicao.validadeDias} onChange={(e) => setRepo({ validadeDias: Number(e.target.value) })} />
          </Field>
          <Field label="Limite por mês" hint="0 = sem limite">
            <input className="input num" type="number" min={0} inputMode="numeric" value={config.reposicao.limitePorMes} onChange={(e) => setRepo({ limitePorMes: Number(e.target.value) })} />
          </Field>
        </div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Dados e backup</div>
        <Alert tone="info">
          {emMoldura && <><b>Versão de teste:</b> o que você lançar aqui fica só neste navegador e pode se perder. </>}
          Os dados ficam salvos <b>neste aparelho</b>. Faça backup com frequência e guarde o arquivo (Google Drive, e-mail, WhatsApp). Para usar em outro celular, restaure o backup lá.
        </Alert>
        <div className="grid-2">
          <button className="btn btn-secondary" onClick={exportar}>
            <Download size={16} /> Fazer backup
          </button>
          <button className="btn btn-secondary" onClick={() => arquivo.current?.click()}>
            <Upload size={16} /> Restaurar
          </button>
        </div>
        <input ref={arquivo} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={lerArquivo} />
        {emMoldura && <ColarBackup onRestaurar={restaurarDeTexto} />}
        <button
          className="btn btn-ghost"
          onClick={() =>
            abrirSheet(() => (
              <ConfirmSheet
                title="Carregar dados de exemplo?"
                message="Substitui TODOS os dados deste aparelho por alunos, turmas e aluguéis fictícios. Faça backup antes se já tiver dados reais."
                confirmLabel="Carregar exemplo"
                danger
                onConfirm={() => {
                  carregarExemplo()
                  avisar('Dados de exemplo carregados')
                }}
              />
            ))
          }
        >
          <Database size={16} /> Carregar dados de exemplo
        </button>
        <button
          className="btn btn-danger-ghost"
          onClick={() =>
            abrirSheet(() => (
              <ConfirmSheet
                title="Apagar tudo?"
                message="Remove alunos, turmas, aluguéis, reposições e lançamentos deste aparelho e volta as configurações ao padrão. Não dá para desfazer."
                confirmLabel="Apagar tudo"
                danger
                onConfirm={() => {
                  resetar()
                  avisar('Dados apagados')
                  navegar('inicio')
                }}
              />
            ))
          }
        >
          <Trash2 size={16} /> Apagar todos os dados
        </button>
      </section>
      <div className="tiny faint center">Arena Vôlei · versão 1.0</div>
    </div>
  )
}

function ColarBackup({ onRestaurar }) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  if (!aberto)
    return (
      <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAberto(true)}>
        Colar um backup copiado
      </button>
    )
  return (
    <div className="stack-sm">
      <textarea id="colar-backup" className="input" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole aqui o texto do backup" />
      <div className="row">
        <button className="btn btn-secondary btn-sm" onClick={() => setAberto(false)}>
          Cancelar
        </button>
        <button
          className="btn btn-primary btn-sm"
          disabled={!texto.trim()}
          onClick={() => {
            if (onRestaurar(texto)) {
              setTexto('')
              setAberto(false)
            }
          }}
        >
          Restaurar este backup
        </button>
      </div>
    </div>
  )
}

function AcessoProprietario() {
  const { bloquear, atualizarAcesso } = useAcesso()
  const { avisar } = useUi()
  const [aberto, setAberto] = useState(false)
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [conf, setConf] = useState('')
  const [erro, setErro] = useState('')
  const acesso = acessoAtual()
  const so = (v) => v.replace(/\D/g, '').slice(0, 6)

  const trocar = async () => {
    if (!(await conferirSenha(atual))) return setErro('A senha atual está errada.')
    if (nova.length < 4) return setErro('A nova senha precisa ter de 4 a 6 números.')
    if (nova !== conf) return setErro('A confirmação não confere.')
    await criarSenha(nova, acesso?.autoMin ?? 10)
    atualizarAcesso()
    setAberto(false)
    setAtual('')
    setNova('')
    setConf('')
    setErro('')
    avisar('Senha alterada')
  }

  return (
    <section className="card card-pad stack">
      <div className="card-title">Acesso do proprietário</div>
      <div className="small muted">Este app (agenda, alunos, caixa e ajustes) só abre com a sua senha.</div>
      <Field label="Bloquear sozinho depois de">
        <Chips
          options={[
            { id: 5, label: '5 min' },
            { id: 10, label: '10 min' },
            { id: 30, label: '30 min' },
            { id: 0, label: 'Nunca' }
          ]}
          value={acesso?.autoMin ?? 10}
          onChange={(v) => {
            definirBloqueioAutomatico(v)
            atualizarAcesso()
          }}
        />
      </Field>
      {aberto ? (
        <div className="stack-sm">
          <input id="senha-atual" className="input num" type="password" inputMode="numeric" placeholder="Senha atual" value={atual} onChange={(e) => setAtual(so(e.target.value))} />
          <input id="senha-nova" className="input num" type="password" inputMode="numeric" placeholder="Nova senha (4 a 6 números)" value={nova} onChange={(e) => setNova(so(e.target.value))} />
          <input id="senha-conf" className="input num" type="password" inputMode="numeric" placeholder="Repita a nova senha" value={conf} onChange={(e) => setConf(so(e.target.value))} />
          {erro && <div className="field-error">{erro}</div>}
          <div className="row">
            <button className="btn btn-secondary btn-sm" onClick={() => setAberto(false)}>
              Cancelar
            </button>
            <button className="btn btn-primary btn-sm" onClick={trocar}>
              Salvar nova senha
            </button>
          </div>
        </div>
      ) : (
        <div className="grid-2">
          <button className="btn btn-secondary btn-sm" onClick={() => setAberto(true)}>
            Trocar senha
          </button>
          <button className="btn btn-secondary btn-sm" onClick={bloquear}>
            Bloquear agora
          </button>
        </div>
      )}
    </section>
  )
}
