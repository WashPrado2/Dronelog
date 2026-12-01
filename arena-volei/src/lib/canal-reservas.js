// Canal entre o app da arena e a página pública de reservas.
//
// O cliente NUNCA recebe os dados da arena. Ele só enxerga a "vitrine":
// nome da arena, quadras, preços, regras de reserva e os horários ocupados
// (quadra + início + fim, sem nome de quem reservou e sem valores pagos).
// E só consegue fazer uma coisa: deixar um pedido de reserva.
//
// Nesta versão os dois lados conversam pelo armazenamento do navegador (mesmo aparelho).
// Com o servidor na nuvem, a vitrine vira uma consulta pública e os pedidos viram
// uma função de "criar reserva" — alunos, mensalidades e caixa continuam só com o proprietário.

export const CHAVE_VITRINE = 'arena_vitrine_v1'
export const CHAVE_PEDIDOS = 'arena_pedidos_v1'

export function lerJSON(chave, padrao) {
  try {
    const raw = localStorage.getItem(chave)
    return raw ? JSON.parse(raw) : padrao
  } catch {
    return padrao
  }
}

export function gravarJSON(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
    return true
  } catch {
    return false
  }
}
