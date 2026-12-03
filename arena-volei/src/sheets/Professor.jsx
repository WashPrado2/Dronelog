// Professores: cadastro (como recebem) e pagamento do mês pelas aulas dadas.
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useArena } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Chips, ConfirmSheet, Field, KV, MoneyInput, Segmented, Sheet } from '../components/ui.jsx'
import { FORMAS_PAGAMENTO } from '../lib/constants.js'
import { calculoProfessor } from '../lib/professores.js'
import { fmtBRL, fmtCompetencia, fmtCompetenciaCurta, fmtDataCurta, hoje } from '../lib/utils.js'

export function ProfessorForm({ professorId, nomeInicial = '' }) {
  const { state, salvarProfessor, excluirProfessor } = useArena()
  const { fecharSheet, abrirSheet, avisar } = useUi()
  const existente = professorId ? state.professores.find((p) => p.id === professorId) : null
  const [f, setF] = useState(() => (existente ? { ...existente } : { nome: nomeInicial, telefone: '', modo: 'aula', valorAula: '', valorHora: '', fixoMensal: '', chavePix: '' }))
  const [erro, setErro] = useState('')
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const salvar = () => {
    if (!f.nome.trim()) return setErro('Informe o nome (igual ao que aparece nas turmas).')
    salvarProfessor({ ...f, nome: f.nome.trim(), valorAula: Number(f.valorAula) || 0, valorHora: Number(f.valorHora) || 0, fixoMensal: Number(f.fixoMensal) || 0 })
    avisar(existente ? 'Professor atualizado' : 'Professor cadastrado')
    fecharSheet()
  }

  return (
    <Sheet
      title={existente ? 'Editar professor' : 'Novo professor'}
      onClose={() => fecharSheet()}
      footer={
        <>
          {existente ? (
            <button
              className="btn btn-danger-ghost"
              onClick={() =>
                abrirSheet(() => (
                  <ConfirmSheet
                    title="Excluir professor?"
                    message="Os pagamentos já feitos continuam no caixa. As turmas continuam com o nome dele."
                    confirmLabel="Excluir"
                    danger
                    fechar={2}
                    onConfirm={() => {
                      excluirProfessor(existente.id)
                      avisar('Professor excluído', 'ok', { desfazer: true })
                    }}
                  />
                ))
              }
            >
              <Trash2 size={16} /> Excluir
            </button>
          ) : (
            <button className="btn btn-secondary" onClick={() => fecharSheet()}>
              Cancelar
            </button>
          )}
          <button className="btn btn-primary" onClick={salvar}>
            Salvar
          </button>
        </>
      }
    >
      <div className="stack">
        <Field label="Nome" error={erro} hint="Use o mesmo nome que está nas turmas para o app contar as aulas.">
          <input id="prof-nome" className="input" value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Prof. Carla" list="lista-professores" />
        </Field>
        <Field label="Como recebe">
          <Segmented
            options={[
              { id: 'aula', label: 'Por aula' },
              { id: 'hora', label: 'Por hora de aula' }
            ]}
            value={f.modo}
            onChange={(v) => set('modo', v)}
          />
        </Field>
        <div className="grid-2">
          {f.modo === 'hora' ? (
            <Field label="Valor da hora">
              <MoneyInput value={f.valorHora} onChange={(v) => set('valorHora', v)} />
            </Field>
          ) : (
            <Field label="Valor por aula">
              <MoneyInput value={f.valorAula} onChange={(v) => set('valorAula', v)} />
            </Field>
          )}
          <Field label="Fixo por mês" hint="Opcional">
            <MoneyInput value={f.fixoMensal} onChange={(v) => set('fixoMensal', v)} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="WhatsApp">
            <input id="prof-tel" className="input" inputMode="tel" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(11) 99999-9999" />
          </Field>
          <Field label="Chave Pix">
            <input id="prof-pix" className="input" value={f.chavePix} onChange={(e) => set('chavePix', e.target.value)} placeholder="Para lembrar na hora de pagar" />
          </Field>
        </div>
      </div>
    </Sheet>
  )
}

export function textoResumoProfessor(config, p, c, comp) {
  const linhas = [`Olá ${p.nome.replace(/^prof\.?\s*/i, '')}! Resumo das suas aulas na ${config.nomeArena} em ${fmtCompetencia(comp).toLowerCase()}:`, '']
  linhas.push(`Aulas dadas: ${c.dadas}${p.modo === 'hora' ? ` (${String(c.horas).replace('.', ',')}h)` : ''}`)
  if (c.canceladas) linhas.push(`Canceladas: ${c.canceladas}`)
  linhas.push(`Valor das aulas: ${fmtBRL(c.valorAulas)}`)
  if (c.fixo) linhas.push(`Fixo: ${fmtBRL(c.fixo)}`)
  linhas.push(`*Total: ${fmtBRL(c.total)}*`)
  if (c.pagamento) linhas.push('', `Pago em ${fmtDataCurta(c.pagamento.data)}. Obrigado! 🏐`)
  return linhas.join('\n')
}

export function PagarProfessor({ professorId, comp }) {
  const { state, pagarProfessor } = useArena()
  const { fecharSheet, avisar } = useUi()
  const p = state.professores.find((x) => x.id === professorId)
  const c = p ? calculoProfessor(state, p, comp) : null
  const [valor, setValor] = useState(c?.total ?? '')
  const [forma, setForma] = useState('pix')
  const [data, setData] = useState(hoje())
  if (!p) return null

  return (
    <Sheet
      title={`Pagar ${p.nome}`}
      subtitle={`Aulas de ${fmtCompetencia(comp).toLowerCase()}`}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!(Number(valor) > 0)) return
              pagarProfessor({ professorId: p.id, competencia: comp, valor, forma, data, descricao: `${p.nome} — ${c.dadas} aula(s) de ${fmtCompetenciaCurta(comp)}` })
              avisar('Pagamento do professor lançado no caixa')
              fecharSheet()
            }}
          >
            Confirmar {fmtBRL(valor)}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="card card-pad">
          <KV k="Aulas dadas" v={`${c.dadas}${p.modo === 'hora' ? ` · ${String(c.horas).replace('.', ',')}h` : ''}`} />
          {c.canceladas > 0 && <KV k="Canceladas (não contam)" v={c.canceladas} />}
          <KV k={p.modo === 'hora' ? `Horas × ${fmtBRL(p.valorHora)}` : `Aulas × ${fmtBRL(p.valorAula)}`} v={fmtBRL(c.valorAulas)} />
          {c.fixo > 0 && <KV k="Fixo do mês" v={fmtBRL(c.fixo)} />}
          <KV k="Total calculado" v={<b>{fmtBRL(c.total)}</b>} />
          {p.chavePix && <KV k="Chave Pix" v={p.chavePix} />}
        </div>
        <Field label="Valor pago" hint="Ajuste se houver substituição, bônus ou desconto.">
          <MoneyInput value={valor} onChange={setValor} />
        </Field>
        <Field label="Forma de pagamento">
          <Chips options={FORMAS_PAGAMENTO} value={forma} onChange={setForma} />
        </Field>
        <Field label="Data do pagamento">
          <input id="prof-data-pag" type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
