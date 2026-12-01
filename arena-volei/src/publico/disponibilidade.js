// Cálculos da página pública, feitos só com a vitrine (horários ocupados, sem dados da arena).
import { centavos, horaParaMin, isFimDeSemana, minParaHora } from '../lib/utils.js'

export function precoQuadra(arena, quadraId, data, duracao) {
  const quadra = arena.quadras.find((q) => q.id === quadraId)
  if (!quadra || !data) return 0
  const tabela = arena.precoAluguel[quadra.tipo] || arena.precoAluguel.interna
  const porHora = isFimDeSemana(data) ? tabela.fimDeSemana : tabela.semana
  return centavos(((Number(porHora) || 0) * (Number(duracao) || 60)) / 60)
}

export function valorAgora(arena, valor) {
  const r = arena.reservas
  if (r.cobranca === 'sinal') return centavos((Number(valor) * (Number(r.sinalPct) || 0)) / 100)
  return centavos(valor)
}

/** Pedido que ainda segura o horário: esperando pagamento dentro do prazo, ou confirmado. */
export function pedidoSegura(p, agora = Date.now()) {
  if (p.status === 'confirmada') return true
  return p.status === 'aguardando' && p.expiraEm > agora
}

/** Para cada início (de 30 em 30 min), as quadras livres durante toda a duração. */
export function horariosLivres(vitrine, pedidos, data, duracao, agora = Date.now()) {
  const { arena } = vitrine
  const abre = horaParaMin(arena.abertura)
  const fecha = horaParaMin(arena.fechamento)
  const limite = agora + (Number(arena.reservas.antecedenciaMinHoras) || 0) * 3600000
  const ocupados = [
    ...vitrine.ocupados.filter((o) => o.data === data),
    ...(pedidos || []).filter((p) => p.data === data && pedidoSegura(p, agora)).map((p) => ({ quadraId: p.quadraId, ini: horaParaMin(p.hora), fim: horaParaMin(p.hora) + Number(p.duracao) }))
  ]
  const [y, m, d] = data.split('-').map(Number)
  const out = []
  for (let ini = abre; ini + duracao <= fecha; ini += 30) {
    if (new Date(y, m - 1, d, Math.floor(ini / 60), ini % 60).getTime() < limite) continue
    const livres = arena.quadras.filter((q) => !ocupados.some((o) => o.quadraId === q.id && ini < o.fim && o.ini < ini + duracao))
    if (livres.length) out.push({ hora: minParaHora(ini), inicio: ini, quadras: livres.map((q) => ({ ...q, valor: precoQuadra(arena, q.id, data, duracao) })) })
  }
  return out
}
