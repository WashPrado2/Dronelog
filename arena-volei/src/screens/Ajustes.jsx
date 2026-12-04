import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Database, Download, History, Plus, Trash2, Upload } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, ConfirmSheet, CopiarSheet, Field, MoneyInput, Segmented } from '../components/ui.jsx'
import { baixarArquivo, diffDias, emMoldura, fmtData, hoje, newId } from '../lib/utils.js'
import { lerCopia, listarCopias } from '../lib/armazenamento.js'
import { useAcesso } from '../components/Bloqueio.jsx'
import { acessoAtual, conferirSenha, criarSenha, definirBloqueioAutomatico } from '../lib/acesso.js'
import { horariosDoDia } from '../sheets/Aluguel.jsx'
import { PixSheet } from '../sheets/Pix.jsx'
import { MODELOS_LEMBRETE } from '../lib/constants.js'

const CORES_DESTAQUE = [
  { id: 'azul', label: 'Azul', cor: '#1f5fd6' },
  { id: 'verde', label: 'Verde', cor: '#0f7a57' },
  { id: 'laranja', label: 'Laranja', cor: '#c4500c' },
  { id: 'roxo', label: 'Roxo', cor: '#5b45c9' },
  { id: 'grafite', label: 'Grafite', cor: '#1f242d' }
]

export function Ajustes() {
  const { state, salvarConfig, importar, resetar, carregarExemplo, marcarBackup } = useArena()
  const { rota, navegar, abrirSheet, avisar } = useUi()
  const secaoBackup = useRef(null)
  useEffect(() => {
    if (rota.params?.secao === 'backup') secaoBackup.current?.scrollIntoView({ block: 'start' })
  }, [rota.params?.secao])
  const { config } = state
  const arquivo = useRef(null)
  const todasHoras = horariosDoDia({ abertura: '00:00', fechamento: '23:59' }, 60)

  const setQuadra = (id, patch) => salvarConfig({ quadras: config.quadras.map((q) => (q.id === id ? { ...q, ...patch } : q)) })
  const setPlano = (id, patch) => salvarConfig({ planos: config.planos.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  const setPreco = (tipo, dia, v) => salvarConfig({ precoAluguel: { ...config.precoAluguel, [tipo]: { ...config.precoAluguel[tipo], [dia]: v } } })
  const setRepo = (patch) => salvarConfig({ reposicao: { ...config.reposicao, ...patch } })
  const men = config.mensalidade
  const setMen = (patch) => salvarConfig({ mensalidade: { ...config.mensalidade, ...patch } })
  const setPix = (patch) => salvarConfig({ pix: { ...config.pix, ...patch } })
  const setLemb = (patch) => salvarConfig({ lembretes: { ...config.lembretes, ...patch } })

  const exportar = () => {
    const json = JSON.stringify({ ...state, ultimoBackup: hoje() }, null, 2)
    marcarBackup()
    if (baixarArquivo(`backup-${config.nomeArena.replace(/\W+/g, '-').toLowerCase()}-${hoje()}.json`, json, 'application/json')) return avisar('Backup baixado. Guarde o arquivo fora do celular.')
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
        <button className="icon-btn so-celular" onClick={() => navegar('inicio')} aria-label="Voltar">
          <ArrowLeft size={18} />
        </button>
        <div>
          <div className="eyebrow">Configurações</div>
          <div className="page-title">Ajustes</div>
        </div>
      </div>

      <div className="ajustes-grid">
      <section className="card card-pad stack">
        <div className="card-title">Arena</div>
        <Field label="Nome da arena">
          <input className="input" value={config.nomeArena} onChange={(e) => salvarConfig({ nomeArena: e.target.value })} />
        </Field>
        <div className="grid-2">
          <Field label="CNPJ ou CPF" hint="Sai no recibo">
            <input id="cfg-doc" className="input" inputMode="numeric" value={config.documento || ''} onChange={(e) => salvarConfig({ documento: e.target.value })} placeholder="00.000.000/0001-00" />
          </Field>
          <Field label="Telefone da arena">
            <input id="cfg-tel" className="input" inputMode="tel" value={config.telefoneArena || ''} onChange={(e) => salvarConfig({ telefoneArena: e.target.value })} placeholder="(11) 99999-9999" />
          </Field>
        </div>
        <Field label="Endereço">
          <input id="cfg-end" className="input" value={config.endereco || ''} onChange={(e) => salvarConfig({ endereco: e.target.value })} placeholder="Rua, número, bairro, cidade" />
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
        <Field label="Cor de destaque" hint="Usada nos botões principais e no menu.">
          <div className="cores" role="radiogroup" aria-label="Cor de destaque">
            {CORES_DESTAQUE.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={(config.corDestaque || 'azul') === c.id} className={`cor ${(config.corDestaque || 'azul') === c.id ? 'on' : ''}`} onClick={() => salvarConfig({ corDestaque: c.id })}>
                <i style={{ background: c.cor }} /> {c.label}
              </button>
            ))}
          </div>
        </Field>
      </section>

      <AcessoProprietario />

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
        <div className="card-title">Preço do aluguel de quadra (por hora)</div>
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
        <div className="small muted">Sugerido ao lançar um aluguel; pode ser alterado em cada um.</div>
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

        <div className="small muted">Mudar o valor do plano não altera a mensalidade de quem já é aluno.</div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Vencimento da mensalidade</div>
        <div className="small muted">Cada pagamento vale um ciclo de dias. O próximo vencimento é contado a partir do pagamento.</div>
        <div className="grid-2">
          <Field label="Ciclo (dias)">
            <input id="cfg-ciclo" className="input num" type="number" min={7} max={92} inputMode="numeric" value={men.cicloDias} onChange={(e) => setMen({ cicloDias: Number(e.target.value) || 30 })} />
          </Field>
          <Field label="Avisar com antecedência de (dias)">
            <input id="cfg-aviso" className="input num" type="number" min={0} max={15} inputMode="numeric" value={men.avisoDias} onChange={(e) => setMen({ avisoDias: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Quando o aluno paga atrasado">
          <Segmented
            options={[
              { id: 'pagamento', label: 'Ciclo recomeça no pagamento' },
              { id: 'manter', label: 'Mantém o ciclo' }
            ]}
            value={men.regraAtraso}
            onChange={(v) => setMen({ regraAtraso: v })}
          />
        </Field>
        <div className="small muted">
          {men.regraAtraso === 'manter'
            ? 'Ex.: venceu dia 10 e pagou dia 15 → o próximo vencimento continua sendo 30 dias depois do dia 10.'
            : `Ex.: venceu dia 10 e pagou dia 15 → o próximo vencimento passa a ser ${men.cicloDias} dias depois do dia 15. Quem paga adiantado não perde dias.`}
        </div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Pix da arena</div>
        <div className="small muted">Vai junto nas cobranças e gera o QR Code para o aluno pagar na hora. O dinheiro cai direto na sua conta.</div>
        <Field label="Chave Pix">
          <input id="cfg-pix-chave" className="input" value={config.pix?.chave || ''} onChange={(e) => setPix({ chave: e.target.value.trim() })} placeholder="CNPJ, CPF, e-mail, celular ou chave aleatória" />
        </Field>
        <div className="grid-2">
          <Field label="Nome do recebedor">
            <input id="cfg-pix-nome" className="input" value={config.pix?.nome || ''} onChange={(e) => setPix({ nome: e.target.value })} placeholder={config.nomeArena} />
          </Field>
          <Field label="Cidade">
            <input id="cfg-pix-cidade" className="input" value={config.pix?.cidade || ''} onChange={(e) => setPix({ cidade: e.target.value })} placeholder="São Paulo" />
          </Field>
        </div>
        {config.pix?.chave && (
          <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => abrirSheet(() => <PixSheet valor={1} titulo="Testar Pix" subtitulo="Pague R$ 1,00 para conferir se cai na conta certa" />)}>
            Testar com R$ 1,00
          </button>
        )}
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Lembretes de vencimento</div>
        <div className="small muted">
          Todo dia a tela Hoje separa quem precisa de lembrete: {config.mensalidade.avisoDias} dia(s) antes de vencer, no dia, e depois de vencida (repetindo). Você manda com um toque cada.
        </div>
        <div className="grid-2">
          <Field label="Cobrar atrasados de novo a cada (dias)">
            <input id="cfg-repetir" className="input num" type="number" min={1} max={30} inputMode="numeric" value={config.lembretes?.repetirAtrasadoDias ?? 3} onChange={(e) => setLemb({ repetirAtrasadoDias: Number(e.target.value) || 3 })} />
          </Field>
          <label className="check" style={{ alignSelf: 'end', paddingBottom: 12 }}>
            <input type="checkbox" checked={config.lembretes?.incluirPix !== false} onChange={(e) => setLemb({ incluirPix: e.target.checked })} />
            <span>Mandar o Pix junto</span>
          </label>
        </div>
        {[
          ['antes', 'Antes de vencer'],
          ['hoje', 'No dia do vencimento'],
          ['atrasado', 'Depois de vencida']
        ].map(([tipo, rotulo]) => (
          <Field
            key={tipo}
            label={rotulo}
            hint={
              config.lembretes?.modelos?.[tipo] !== MODELOS_LEMBRETE[tipo] ? (
                <button className="btn btn-ghost btn-sm" style={{ padding: '2px 0' }} onClick={() => setLemb({ modelos: { ...config.lembretes.modelos, [tipo]: MODELOS_LEMBRETE[tipo] } })}>
                  Voltar ao texto padrão
                </button>
              ) : undefined
            }
          >
            <textarea id={`cfg-modelo-${tipo}`} className="input" rows={3} value={config.lembretes?.modelos?.[tipo] || ''} onChange={(e) => setLemb({ modelos: { ...config.lembretes.modelos, [tipo]: e.target.value } })} />
          </Field>
        ))}
        <div className="tiny muted">Use no texto: {'{nome}'}, {'{valor}'}, {'{vencimento}'}, {'{dias}'} e {'{arena}'}.</div>
      </section>

      <section className="card card-pad stack">
        <div className="card-title">Taxas da maquininha</div>
        <div className="small muted">Percentual que a maquininha/banco desconta. Usado para mostrar o valor líquido no caixa.</div>
        <div className="grid-3">
          {[
            ['credito', 'Crédito %'],
            ['debito', 'Débito %'],
            ['pix', 'Pix %']
          ].map(([id, label]) => (
            <Field key={id} label={label}>
              <input id={`cfg-taxa-${id}`} className="input num" type="number" min={0} max={20} step="0.1" inputMode="decimal" value={config.taxas?.[id] ?? 0} onChange={(e) => salvarConfig({ taxas: { ...config.taxas, [id]: Number(String(e.target.value).replace(',', '.')) || 0 } })} />
            </Field>
          ))}
        </div>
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

      <section className="card card-pad stack" ref={secaoBackup} style={{ scrollMarginTop: 80 }}>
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
        <div className="small muted">
          {state.ultimoBackup ? <>Último backup: <b>{fmtData(state.ultimoBackup)}</b>{diffDias(state.ultimoBackup, hoje()) >= 7 ? ' · já passou de 7 dias' : ''}</> : 'Nenhum backup feito ainda.'}
        </div>
        <input ref={arquivo} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={lerArquivo} />
        {emMoldura && <ColarBackup onRestaurar={restaurarDeTexto} />}
        <CopiasAutomaticas />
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
      </div>
      <div className="tiny faint center">Arena Vôlei · versão 1.1</div>
    </div>
  )
}

/** Cópias que o app guarda sozinho, uma por dia (últimos 14 dias), para voltar atrás em caso de erro. */
function CopiasAutomaticas() {
  const { importar } = useArena()
  const { abrirSheet, avisar } = useUi()
  const [copias, setCopias] = useState(null)
  const [aberto, setAberto] = useState(false)

  useEffect(() => {
    if (aberto) listarCopias().then(setCopias)
  }, [aberto])

  if (!aberto)
    return (
      <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAberto(true)}>
        <History size={15} /> Cópias automáticas (últimos 14 dias)
      </button>
    )

  const restaurar = (c) =>
    abrirSheet(() => (
      <ConfirmSheet
        title={`Voltar para ${fmtData(c.dia)}?`}
        message={`Os dados voltam a ser como estavam no começo do dia ${fmtData(c.dia)} (${c.alunos} alunos ativos, ${c.lancamentos} lançamentos). O que foi lançado depois disso será perdido. Se tiver dúvida, faça um backup antes.`}
        confirmLabel="Voltar para esta cópia"
        danger
        onConfirm={async () => {
          const estado = await lerCopia(c.dia)
          if (!estado) return avisar('Não foi possível ler esta cópia.', 'erro')
          importar(estado)
          avisar(`Dados de ${fmtData(c.dia)} restaurados`, 'ok', { desfazer: true })
        }}
      />
    ))

  return (
    <div className="stack-sm">
      <div className="small muted">O app guarda sozinho uma cópia por dia neste aparelho. Use só se algo foi apagado ou lançado errado e você quer voltar atrás.</div>
      {copias === null ? (
        <div className="small faint">Carregando...</div>
      ) : copias.length === 0 ? (
        <div className="small faint">Nenhuma cópia ainda. A primeira é feita ao abrir o app.</div>
      ) : (
        <div className="card list">
          {copias.map((c) => (
            <div key={c.dia} className="list-item">
              <div className="grow">
                <div className="bold">{fmtData(c.dia)}{c.dia === hoje() ? ' · hoje' : ''}</div>
                <div className="small muted">
                  {c.alunos} alunos ativos · {c.lancamentos} lançamentos
                </div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => restaurar(c)}>
                Restaurar
              </button>
            </div>
          ))}
        </div>
      )}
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
