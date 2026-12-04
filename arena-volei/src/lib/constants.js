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
  { id: 'internet', label: 'Internet e telefone' },
  { id: 'manutencao', label: 'Manutenção (areia, redes)' },
  { id: 'material', label: 'Material esportivo' },
  { id: 'limpeza', label: 'Limpeza' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'contador', label: 'Contador' },
  { id: 'impostos', label: 'Impostos e taxas' },
  { id: 'outra_saida', label: 'Outra saída' }
]

export function categoriaLabel(id) {
  const c = [...CATEGORIAS_ENTRADA, ...CATEGORIAS_SAIDA].find((x) => x.id === id)
  return c ? c.label : id
}

export const FORMAS_PAGAMENTO = [
  { id: 'pix', label: 'Pix' },
  { id: 'credito', label: 'Crédito' },
  { id: 'debito', label: 'Débito' },
  { id: 'dinheiro', label: 'Dinheiro' },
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

export function tipoQuadraLabel(tipo) {
  return tipo === 'externa' ? 'Externa' : 'Coberta'
}

// Modelos das mensagens de lembrete. Variáveis: {nome}, {valor}, {vencimento}, {dias}, {arena}
export const MODELOS_LEMBRETE = {
  antes: 'Olá {nome}! Passando para lembrar que sua mensalidade na {arena} vence em {vencimento} ({valor}). Obrigado! 🏐',
  hoje: 'Olá {nome}! Sua mensalidade na {arena} vence hoje ({valor}). Obrigado! 🏐',
  atrasado: 'Olá {nome}! Tudo bem? Sua mensalidade na {arena} venceu em {vencimento} ({valor}). Consegue acertar hoje? Se já pagou, me manda o comprovante, por favor. Obrigado! 🏐'
}

export const DEFAULT_CONFIG = {
  nomeArena: 'Arena Vôlei',
  // dados que aparecem no recibo impresso (opcionais)
  documento: '',
  endereco: '',
  telefoneArena: '',
  tema: 'light',
  // cor de destaque dos botões e do menu: azul, verde, laranja, roxo ou grafite
  corDestaque: 'azul',
  visual: 2,
  quadras: [
    { id: 'q1', nome: 'Quadra 1', tipo: 'interna' },
    { id: 'q2', nome: 'Quadra 2', tipo: 'interna' },
    { id: 'q3', nome: 'Quadra 3', tipo: 'externa' },
    { id: 'q4', nome: 'Quadra 4', tipo: 'externa' }
  ],
  abertura: '06:00',
  fechamento: '23:00',
  // Preço por hora de aluguel (sugestão ao lançar um aluguel), por tipo de quadra e dia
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
  // Mensalidade vale por um ciclo de dias a partir do pagamento
  mensalidade: {
    cicloDias: 30,
    avisoDias: 5, // avisa quando faltam estes dias para vencer
    regraAtraso: 'pagamento' // 'pagamento': quem paga atrasado começa o novo ciclo no dia do pagamento; 'manter': mantém o ciclo original
  },
  // Taxa da maquininha (%) para calcular o valor líquido
  taxas: { credito: 0, debito: 0, pix: 0 },
  // Chave Pix da arena: vai junto nas cobranças e gera o QR Code
  pix: { chave: '', nome: '', cidade: '' },
  lembretes: {
    incluirPix: true,
    repetirAtrasadoDias: 3, // atrasados recebem novo lembrete a cada N dias
    modelos: { ...MODELOS_LEMBRETE }
  },
  // Pagamento de professores: contar todas as aulas da grade ou só as que tiveram chamada
  professores: { contar: 'todas' },
  reposicao: {
    validadeDias: 30,
    gerarAoMarcarFalta: true,
    limitePorMes: 2 // 0 = sem limite
  }
}
