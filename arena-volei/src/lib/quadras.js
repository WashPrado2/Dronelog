// Padrões das quadras e das reservas, usados tanto pelo app da arena quanto pela página pública.
export const QUADRAS_PADRAO = [
  { id: 'q1', nome: 'Quadra 1', tipo: 'interna' },
  { id: 'q2', nome: 'Quadra 2', tipo: 'interna' },
  { id: 'q3', nome: 'Quadra 3', tipo: 'externa' },
  { id: 'q4', nome: 'Quadra 4', tipo: 'externa' }
]

// Preço por hora de aluguel, por tipo de quadra e dia (semana x fim de semana)
export const PRECO_ALUGUEL_PADRAO = {
  interna: { semana: 120, fimDeSemana: 150 },
  externa: { semana: 90, fimDeSemana: 120 }
}

// Página pública onde o cliente reserva e paga a quadra
export const RESERVA_ONLINE_PADRAO = {
  ativa: true,
  antecedenciaMinHoras: 2, // não deixa reservar em cima da hora
  diasAFrente: 14,
  duracoes: [60, 90, 120],
  cobranca: 'total', // 'total' ou 'sinal'
  sinalPct: 50,
  prazoPagamentoMin: 15, // tempo que o horário fica segurado esperando o Pix
  pixChave: '',
  pixNome: '',
  pixCidade: '',
  cartaoAtivo: false // cartão depende de uma conta no Mercado Pago (ou similar)
}

export function tipoQuadraLabel(tipo) {
  return tipo === 'externa' ? 'Externa' : 'Coberta'
}
