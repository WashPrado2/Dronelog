// Recepção: o cliente mostra o código (ou fala o nome) e a arena libera a quadra.
import { useState } from 'react'
import { DoorOpen, Repeat, Search, Wallet } from 'lucide-react'
import { useReservas } from '../store.jsx'
import { useUi } from '../app-context.jsx'
import { Alert, Badge, Empty, KV, PageHead } from '../components/ui.jsx'
import { descricaoFixo } from '../lib/mensagens.js'
import { FIXO, STATUS, acharFixoPorCodigo, acharPorCodigo, dividaFixo, fimMs, fixoSegura, fmtCodigo, horaFim, inicioMs, instante, limparCodigo, momento, ocorreEm, proximoJogoFixo, rotuloFixo, saldo } from '../lib/reservas.js'
import { fmtBRL, fmtDataCurta, hoje, horaParaMin, normalizar, soDigitos } from '../lib/utils.js'
import { VoucherCartao } from '../cliente/Voucher.jsx'
import { FixoArena } from './FixoArena.jsx'
import { ItemArena, ItemFixo } from './ItemArena.jsx'
import { ReceberSheet, ReservaArena } from './ReservaArena.jsx'

/** Código de horário fixo: libera a quadra do jogo de hoje. */
function ResultadoFixo({ f }) {
  const { state, agora, checkinFixo } = useReservas()
  const { abrirSheet, avisar } = useUi()
  const { config } = state
  const h = hoje()
  const st = rotuloFixo(f, agora)
  const temHoje = f.status === FIXO.ativo && ocorreEm(f, h)
  const acabou = temHoje && instante(h, horaParaMin(f.hora)) + Number(f.duracao) * 60000 <= agora
  const liberado = f.checkins?.[h]
  const divida = dividaFixo(config, f, agora)
  const prox = proximoJogoFixo(f, agora)
  return (
    <div className="stack">
      {(!temHoje || (acabou && !liberado)) && (
        <Alert tone="info">
          {temHoje ? 'O jogo de hoje deste horário fixo já terminou.' : 'Hoje não tem jogo deste horário fixo.'}
          {prox ? ` Próximo: ${fmtDataCurta(prox)} às ${f.hora}.` : ''}
        </Alert>
      )}
      {divida > 0 && <Alert tone="warning">Deve {fmtBRL(divida)} de jogos anteriores. Pode receber agora.</Alert>}
      <div className="card card-pad stack-sm">
        <div className="row wrap" style={{ gap: 6 }}>
          <Badge tone={st.tom} icon={Repeat}>
            Horário fixo · {st.texto}
          </Badge>
          {liberado && <Badge tone="info">Liberada hoje</Badge>}
        </div>
        <div className="bold" style={{ fontSize: 18 }}>
          {f.cliente.nome}
        </div>
        <KV k="Código" v={fmtCodigo(f.codigo)} />
        <KV k="Quando" v={descricaoFixo(config, f)} />
      </div>
      <div className="grid-2">
        {temHoje && !acabou && !liberado && (
          <button
            className="btn btn-primary btn-lg"
            onClick={() => {
              const res = checkinFixo(f.id, h)
              avisar(res.ok ? 'Quadra liberada. Bom jogo!' : res.erro, res.ok ? 'ok' : 'erro')
            }}
          >
            <DoorOpen size={18} /> Liberar quadra
          </button>
        )}
        <button className="btn btn-secondary btn-lg" onClick={() => abrirSheet(() => <FixoArena id={f.id} data={h} />)}>
          {divida > 0 ? <Wallet size={18} /> : null} {divida > 0 ? 'Receber / detalhes' : 'Ver detalhes'}
        </button>
      </div>
    </div>
  )
}

function Resultado({ r }) {
  const { state, agora, checkin } = useReservas()
  const { abrirSheet, avisar } = useUi()
  const { config } = state
  const confirmada = r.status === STATUS.confirmada
  const quando = momento(r, agora)
  const falta = saldo(r)
  const ehHoje = r.data === hoje()
  const minutosAte = Math.round((inicioMs(r) - agora) / 60000)

  let aviso = null
  if (!confirmada) aviso = <Alert tone="danger">Esta reserva não está confirmada. Veja os detalhes antes de liberar.</Alert>
  else if (quando === 'encerrada') aviso = <Alert tone="warning">O horário desta reserva já terminou.</Alert>
  else if (!ehHoje) aviso = <Alert tone="info">Esta reserva é para outro dia.</Alert>
  else if (minutosAte > 30) aviso = <Alert tone="info">Começa daqui a {minutosAte} minutos.</Alert>

  return (
    <div className="stack">
      {aviso}
      {confirmada && falta > 0 && quando !== 'encerrada' && <Alert tone="warning">Falta receber {fmtBRL(falta)}. Pode receber agora ou depois do jogo.</Alert>}
      <VoucherCartao r={r} config={config} />
      <div className="grid-2">
        {confirmada && !r.checkinEm && quando !== 'encerrada' && (
          <button
            className="btn btn-primary btn-lg"
            onClick={() => {
              checkin(r.id)
              avisar(falta > 0 ? `Quadra liberada · falta ${fmtBRL(falta)}` : 'Quadra liberada. Bom jogo!')
            }}
          >
            <DoorOpen size={18} /> Liberar quadra
          </button>
        )}
        {confirmada && falta > 0 && (
          <button className="btn btn-secondary btn-lg" onClick={() => abrirSheet(() => <ReceberSheet id={r.id} />)}>
            <Wallet size={18} /> Receber {fmtBRL(falta)}
          </button>
        )}
      </div>
      <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'center' }} onClick={() => abrirSheet(() => <ReservaArena id={r.id} />)}>
        Ver detalhes da reserva
      </button>
    </div>
  )
}

export function Conferir() {
  const { state, agora } = useReservas()
  const { abrirSheet } = useUi()
  const { config } = state
  const [busca, setBusca] = useState('')

  const codigo = limparCodigo(busca)
  const porCodigo = codigo.length === 6 ? acharPorCodigo(state, codigo) : null
  const fixoCodigo = codigo.length === 6 && !porCodigo ? acharFixoPorCodigo(state, codigo) : null
  const termo = normalizar(busca.trim())
  const digitos = soDigitos(busca)
  const ativas = [STATUS.confirmada, STATUS.aguardando, STATUS.pedido]
  const porNome =
    !porCodigo && termo.length >= 3
      ? state.reservas
          .filter((r) => ativas.includes(r.status) && r.data >= hoje())
          .filter((r) => normalizar(r.cliente.nome).includes(termo) || (digitos.length >= 4 && soDigitos(r.cliente.tel).includes(digitos)) || r.codigo.startsWith(codigo))
          .sort((a, b) => inicioMs(a) - inicioMs(b))
          .slice(0, 8)
      : []

  // quem chega nas próximas 2 horas e quem já está jogando
  const doDia = state.reservas.filter((r) => r.data === hoje() && r.status === STATUS.confirmada).sort((a, b) => inicioMs(a) - inicioMs(b))
  const chegando = doDia.filter((r) => !r.checkinEm && fimMs(r) > agora && inicioMs(r) - agora < 2 * 3600000)
  const jogando = doDia.filter((r) => r.checkinEm && momento(r, agora) === 'agora')
  const h = hoje()
  const fixosHoje = (state.fixos || []).filter((f) => fixoSegura(f, agora) && f.status === FIXO.ativo && ocorreEm(f, h))
  const iniFixo = (f) => instante(h, horaParaMin(f.hora))
  const fixosChegando = fixosHoje.filter((f) => !f.checkins?.[h] && iniFixo(f) + f.duracao * 60000 > agora && iniFixo(f) - agora < 2 * 3600000)

  return (
    <div className="stack-lg">
      <PageHead title="Conferir voucher" sub="Digite o código que o cliente mostrar, ou procure pelo nome ou WhatsApp." />
      <div className="arena-dupla">
        <div className="stack">
          <div className="card card-pad stack">
            <label htmlFor="cod" className="card-title">
              Código ou nome
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="cod"
                className={`input ${/^[A-Za-z0-9-]*$/.test(busca) ? 'codigo-input' : ''}`}
                placeholder="ABC-123"
                autoComplete="off"
                autoCapitalize="characters"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                autoFocus
              />
            </div>
            {codigo.length === 6 && !porCodigo && !fixoCodigo && porNome.length === 0 && <Alert tone="danger">Nenhuma reserva com o código {fmtCodigo(codigo)}. Confira as letras com o cliente.</Alert>}
            {busca && !porCodigo && termo.length >= 3 && porNome.length === 0 && codigo.length !== 6 && <div className="small muted">Nenhuma reserva ativa encontrada.</div>}
          </div>
          {porCodigo && <Resultado r={porCodigo} />}
          {fixoCodigo && <ResultadoFixo f={fixoCodigo} />}
          {porNome.length > 0 && (
            <div className="card list">
              {porNome.map((r) => (
                <ItemArena key={r.id} r={r} config={config} agora={agora} onClick={() => setBusca(r.codigo)} />
              ))}
            </div>
          )}
        </div>

        <div className="stack">
          <div>
            <div className="section-title">Chegando agora</div>
            {chegando.length + fixosChegando.length ? (
              <div className="card list">
                {fixosChegando.map((f) => (
                  <ItemFixo key={f.id} f={f} config={config} onClick={() => setBusca(f.codigo)} extra={dividaFixo(config, f, agora) > 0 ? <span className="tiny tone-warning">deve {fmtBRL(dividaFixo(config, f, agora))}</span> : <span className="tiny muted">horário fixo · {f.hora}–{horaFim(f)}</span>} />
                ))}
                {chegando.map((r) => (
                  <ItemArena
                    key={r.id}
                    r={r}
                    config={config}
                    agora={agora}
                    onClick={() => setBusca(r.codigo)}
                    semStatus
                    extra={saldo(r) > 0 ? <span className="tiny tone-warning">falta {fmtBRL(saldo(r))}</span> : <span className="tiny tone-success">pago</span>}
                  />
                ))}
              </div>
            ) : (
              <div className="card">
                <Empty icon={Search} title="Ninguém chegando nas próximas 2 horas" />
              </div>
            )}
          </div>
          {jogando.length > 0 && (
            <div>
              <div className="section-title">Em quadra agora</div>
              <div className="card list">
                {jogando.map((r) => (
                  <ItemArena
                    key={r.id}
                    r={r}
                    config={config}
                    agora={agora}
                    onClick={() => abrirSheet(() => <ReservaArena id={r.id} />)}
                    semStatus
                    extra={saldo(r) > 0 ? <span className="tiny tone-warning">falta {fmtBRL(saldo(r))}</span> : <span className="tiny tone-success">pago</span>}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
