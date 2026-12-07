// Reserva feita por telefone/no balcão, ou bloqueio de horário (manutenção, torneio...).
import { useMemo, useState } from 'react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Chips, Field, MoneyInput, Segmented, Sheet } from '../components/ui.jsx'
import { FIXO, contaFixo, precoFixoDia, precoQuadra, valorSinal } from '../lib/reservas.js'
import { DIAS_SEMANA_LONGO, diaDaSemana, fmtBRL, fmtCompetencia, fmtData, fmtDuracao, horaParaMin, minParaHora, soDigitos } from '../lib/utils.js'
import { FORMAS_RECEBER } from './ReservaArena.jsx'

export function NovaNoBalcao({ data, quadraId: q0, hora: h0, modo: m0 }) {
  const { state, agora, reservarNoBalcao, bloquear, criarFixo } = useReservas()
  const { fecharSheet, avisar } = useUi()
  const { config } = state
  const [modo, setModo] = useState(m0 || 'reserva')
  const [quadraId, setQuadraId] = useState(q0 || config.quadras[0].id)
  const [quadrasBloq, setQuadrasBloq] = useState(q0 ? [q0] : [])
  const [hora, setHora] = useState(h0 || config.abertura)
  const [duracao, setDuracao] = useState(60)
  const [nome, setNome] = useState('')
  const [tel, setTel] = useState('')
  const [valor, setValor] = useState('')
  const [pagou, setPagou] = useState('nada')
  const [forma, setForma] = useState('pix')
  const [motivo, setMotivo] = useState('Manutenção')
  const [erro, setErro] = useState('')

  const fecha = horaParaMin(config.fechamento) || 1440
  const horas = useMemo(() => {
    const out = []
    for (let m = horaParaMin(config.abertura); m < fecha; m += Number(config.intervalo) || 60) out.push(minParaHora(m))
    return out
  }, [config.abertura, fecha, config.intervalo])
  const duracoes = [60, 90, 120, 180, 240, 300, 360].filter((d) => horaParaMin(hora) + d <= fecha)
  const calculado = precoQuadra(config, quadraId, data, hora, duracao)
  const total = valor === '' ? calculado : Number(valor)
  const pagoAgora = pagou === 'tudo' ? total : pagou === 'sinal' ? valorSinal(total, config.pagamento.sinalPct) : 0
  // horário fixo: valor de cada jogo e do primeiro mês
  const previa = { quadraId, diaSemana: diaDaSemana(data), hora, duracao, inicio: data, fim: null, descontoPct: Number(config.fixo?.descontoPct) || 0, excecoes: [], pagamentos: [], status: FIXO.ativo }
  const porJogo = precoFixoDia(config, previa, data)
  const mes = contaFixo(config, previa, data.slice(0, 7), agora)

  const salvar = () => {
    setErro('')
    const cliente = { nome, tel: soDigitos(tel) }
    const res =
      modo === 'reserva'
        ? reservarNoBalcao({ quadraId, data, hora, duracao, cliente, valor: total, pagoAgora, forma })
        : modo === 'fixo'
          ? criarFixo({ quadraId, data, hora, duracao, cliente }, { origem: 'balcao', pagoAgora: pagou === 'tudo' ? mes.valorMes : 0, forma })
          : bloquear({ quadraIds: quadrasBloq, data, hora, duracao, motivo })
    if (!res.ok) return setErro(res.erro)
    avisar(modo === 'reserva' ? 'Reserva lançada' : modo === 'fixo' ? 'Horário fixo criado' : 'Horário bloqueado')
    fecharSheet()
  }

  return (
    <Sheet
      title={modo === 'reserva' ? 'Reserva no balcão' : modo === 'fixo' ? 'Novo horário fixo' : 'Bloquear horário'}
      subtitle={fmtData(data)}
      onClose={() => fecharSheet()}
      footer={
        <>
          <button className="btn btn-secondary" onClick={() => fecharSheet()}>
            Voltar
          </button>
          <button className="btn btn-primary" onClick={salvar} disabled={modo === 'bloqueio' ? !quadrasBloq.length : !nome.trim()}>
            {modo === 'reserva' ? 'Lançar reserva' : modo === 'fixo' ? 'Criar horário fixo' : 'Bloquear'}
          </button>
        </>
      }
    >
      <div className="stack">
        <Segmented
          options={[
            { id: 'reserva', label: 'Reserva' },
            { id: 'fixo', label: 'Horário fixo' },
            { id: 'bloqueio', label: 'Bloquear' }
          ]}
          value={modo}
          onChange={(m) => {
            setModo(m)
            setPagou('nada')
          }}
        />
        <div className="grid-2">
          <Field label="Começa às" htmlFor="b-hora">
            <select id="b-hora" className="input" value={hora} onChange={(e) => setHora(e.target.value)}>
              {horas.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </Field>
          <Field label="Duração" htmlFor="b-dur">
            <select id="b-dur" className="input" value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
              {duracoes.map((d) => (
                <option key={d} value={d}>
                  {fmtDuracao(d)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {modo === 'fixo' ? (
          <>
            <Field label="Quadra" htmlFor="b-quadra-f">
              <select id="b-quadra-f" className="input" value={quadraId} onChange={(e) => setQuadraId(e.target.value)}>
                {config.quadras.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.nome}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid-2">
              <Field label="Cliente" htmlFor="b-nome-f">
                <input id="b-nome-f" className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do responsável" autoFocus />
              </Field>
              <Field label="WhatsApp" htmlFor="b-tel-f" hint="Para mandar a mensalidade.">
                <input id="b-tel-f" className="input" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} />
              </Field>
            </div>
            <Alert tone="info">
              Toda {DIAS_SEMANA_LONGO[diaDaSemana(data)].toLowerCase()} às {hora}, a partir de {fmtData(data)}. Cada jogo {fmtBRL(porJogo)} ({config.fixo?.descontoPct}% de desconto). {fmtCompetencia(data.slice(0, 7))}: {mes.jogos.length} jogo(s), {fmtBRL(mes.valorMes)}.
            </Alert>
            <Field label="Já pagou o primeiro mês?">
              <Chips
                options={[
                  { id: 'nada', label: 'Paga depois' },
                  { id: 'tudo', label: `Pagou ${fmtBRL(mes.valorMes)}` }
                ]}
                value={pagou}
                onChange={setPagou}
              />
            </Field>
            {pagou !== 'nada' && (
              <Field label="Forma">
                <Chips options={FORMAS_RECEBER} value={forma} onChange={setForma} />
              </Field>
            )}
          </>
        ) : modo === 'reserva' ? (
          <>
            <Field label="Quadra" htmlFor="b-quadra">
              <select id="b-quadra" className="input" value={quadraId} onChange={(e) => setQuadraId(e.target.value)}>
                {config.quadras.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.nome}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid-2">
              <Field label="Cliente" htmlFor="b-nome">
                <input id="b-nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome ou grupo" autoFocus />
              </Field>
              <Field label="WhatsApp (opcional)" htmlFor="b-tel">
                <input id="b-tel" className="input" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} />
              </Field>
            </div>
            <Field label="Valor" hint={valor === '' ? 'Pela tabela de preços' : `Tabela: ${fmtBRL(calculado)}`}>
              <MoneyInput value={valor === '' ? calculado : valor} onChange={setValor} />
            </Field>
            <Field label="Já pagou?">
              <Chips
                options={[
                  { id: 'nada', label: 'Paga depois' },
                  { id: 'sinal', label: `Sinal (${fmtBRL(valorSinal(total, config.pagamento.sinalPct))})` },
                  { id: 'tudo', label: 'Pagou tudo' }
                ]}
                value={pagou}
                onChange={setPagou}
              />
            </Field>
            {pagou !== 'nada' && (
              <Field label="Forma">
                <Chips options={FORMAS_RECEBER} value={forma} onChange={setForma} />
              </Field>
            )}
          </>
        ) : (
          <>
            <Field label="Quadras">
              <Chips multiple options={config.quadras.map((q) => ({ id: q.id, label: q.nome }))} value={quadrasBloq} onChange={setQuadrasBloq} />
            </Field>
            <Field label="Motivo">
              <Chips options={['Manutenção', 'Torneio', 'Aula extra', 'Evento da arena'].map((m) => ({ id: m, label: m }))} value={motivo} onChange={setMotivo} />
            </Field>
          </>
        )}
        {erro && <Alert tone="danger">{erro}</Alert>}
      </div>
    </Sheet>
  )
}
