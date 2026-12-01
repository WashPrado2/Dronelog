// Listas fixas usadas no app (categorias, formas de pagamento, níveis...).

export const CATEGORIAS_ENTRADA = [
  { id: 'mensalidade', label: 'Mensalidade' },
  { id: 'aluguel', label: 'Aluguel de quadra' },
  { id: 'avulsa', label: 'Aula avulsa' },
  { id: 'experimental', label: 'Aula experimental' },
  { id: 'evento', label: 'Torneio / evento' },
  { id: 'loja', label: 'Bar / loja' },
  { id: 'outra_entrada', label: 'Outra entrada' }
]

export const CATEGORIAS_SAIDA = [
  { id: 'professores', label: 'Professores' },
  { id: 'funcionarios', label: 'Funcionários' },
  { id: 'aluguel_imovel', label: 'Aluguel do imóvel' },
  { id: 'energia', label: 'Energia' },
  { id: 'agua', label: 'Água' },
  { id: 'manutencao', label: 'Manutenção (areia, redes)' },
  { id: 'material', label: 'Material esportivo' },
  { id: 'limpeza', label: 'Limpeza' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'impostos', label: 'Impostos e taxas' },
  { id: 'outra_saida', label: 'Outra saída' }
]

export function categoriaLabel(id) {
  const c = [...CATEGORIAS_ENTRADA, ...CATEGORIAS_SAIDA].find((x) => x.id === id)
  return c ? c.label : id
}

export const FORMAS_PAGAMENTO = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
  { id: 'transferencia', label: 'Transferência' }
]

export function formaLabel(id) {
  return FORMAS_PAGAMENTO.find((f) => f.id === id)?.label || id || '—'
}

export const NIVEIS = [
  { id: 'iniciante', label: 'Iniciante' },
  { id: 'intermediario', label: 'Intermediário' },
  { id: 'avancado', label: 'Avançado' },
  { id: 'kids', label: 'Kids' },
  { id: 'misto', label: 'Misto' }
]

export function nivelLabel(id) {
  return NIVEIS.find((n) => n.id === id)?.label || id || ''
}

export const ORIGENS_LEAD = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'indicacao', label: 'Indicação' },
  { id: 'google', label: 'Google' },
  { id: 'passou_na_frente', label: 'Passou na frente' },
  { id: 'outro', label: 'Outro' }
]

export const MOTIVOS_REPOSICAO = [
  { id: 'falta', label: 'Falta do aluno' },
  { id: 'aula_cancelada', label: 'Aula cancelada pela arena' },
  { id: 'outro', label: 'Outro motivo' }
]

export function motivoReposicaoLabel(id) {
  return MOTIVOS_REPOSICAO.find((m) => m.id === id)?.label || id
}

export const DEFAULT_CONFIG = {
  nomeArena: 'Arena Vôlei',
  tema: 'dark',
  quadras: [
    { id: 'q1', nome: 'Quadra 1', tipo: 'interna' },
    { id: 'q2', nome: 'Quadra 2', tipo: 'interna' },
    { id: 'q3', nome: 'Quadra 3', tipo: 'externa' },
    { id: 'q4', nome: 'Quadra 4', tipo: 'externa' }
  ],
  abertura: '06:00',
  fechamento: '23:00',
  // Preço por hora de aluguel, por tipo de quadra e dia (semana x fim de semana)
  precoAluguel: {
    interna: { semana: 120, fimDeSemana: 150 },
    externa: { semana: 90, fimDeSemana: 120 }
  },
  precoAulaAvulsa: 50,
  precoAulaExperimental: 0,
  planos: [
    { id: 'p1', nome: '1x por semana', aulasSemana: 1, valor: 180 },
    { id: 'p2', nome: '2x por semana', aulasSemana: 2, valor: 280 },
    { id: 'p3', nome: '3x por semana', aulasSemana: 3, valor: 360 }
  ],
  diaVencimentoPadrao: 10,
  contato: { whatsapp: '', endereco: '', instagram: '' },
  // Página pública onde o cliente reserva e paga a quadra
  reservaOnline: {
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
  },
  reposicao: {
    validadeDias: 30,
    gerarAoMarcarFalta: true,
    limitePorMes: 2 // 0 = sem limite
  }
}
