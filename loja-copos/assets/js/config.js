/* =====================================================================
   CONFIGURAÇÃO DA LOJA
   Tudo o que a dona da loja costuma mudar fica aqui: contato, preços,
   prazos, formas de pagamento e textos. Não é preciso mexer no resto.
   ===================================================================== */
window.LOJA = window.LOJA || {};

LOJA.config = {
  marca: {
    nome: 'Orbeia',
    complemento: 'personalizados',
    nomeCompleto: 'Orbeia Personalizados',
    slogan: 'Não é só um copo. É um sentimento.',
    instagram: 'orbeia_personalizados', // sem o @
    cidade: '' // ex.: 'Brasília – DF' (aparece no rodapé)
  },

  contato: {
    // WhatsApp que recebe os pedidos: DDI + DDD + número, só dígitos.
    // Ex.: '5561999998888'. Enquanto estiver vazio, o site oferece
    // copiar o pedido e enviar pelo Direct do Instagram.
    whatsapp: '',
    email: '' // opcional, aparece no rodapé
  },

  // Opcional: endereço de um serviço de formulários (ex.: Formspree,
  // https://formspree.io) para receber também uma cópia de cada pedido
  // por e-mail. Ex.: 'https://formspree.io/f/abcdwxyz'
  formEndpoint: '',

  precos: {
    prontaEntrega: 149.90,
    encomenda: 149.90,
    personalizadoAPartirDe: 149.90
  },

  // Prazos em DIAS ÚTEIS (fins de semana e feriados não contam)
  prazos: {
    prontaEntrega: 2,      // postagem/entrega dos copos prontos
    encomenda: 10,         // produção de um modelo do catálogo
    personalizadoMin: 15,  // produção de um copo criado pelo cliente
    personalizadoMax: 20
  },

  recebimento: {
    retirada: { ativo: true, texto: 'Retirada combinada pelo WhatsApp' },
    envio: { ativo: true, texto: 'Envio para todo o Brasil · frete calculado no atendimento' }
  },

  pagamentos: ['Pix', 'Cartão de crédito', 'Cartão de débito'],

  // Faixa no topo do site (deixe '' para esconder)
  aviso: 'Encomendas de Natal abertas · Pronta entrega com envio em até 2 dias úteis',

  // Feriados nacionais fixos (MM-DD) e datas extras (AAAA-MM-DD) sem produção
  feriados: ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'],
  diasSemProducao: ['2026-12-24', '2026-12-31'],

  // Permite que o cliente peça um nome na arte ao encomendar um modelo
  nomeNaEncomenda: true,

  // Textos comuns a todos os copos (página de produto)
  copo: {
    detalhes: [
      'Copo de vidro modelo lata, com parede dupla',
      'Glitter flutuante entre as paredes — efeito globo de neve',
      'Tampa transparente com topper de cubos de gelo',
      'Canudo transparente incluso',
      'Arte aplicada artesanalmente, peça por peça'
    ],
    cuidados: [
      'Lave à mão, com esponja macia e detergente neutro',
      'Não use micro-ondas, forno, freezer ou lava-louças',
      'Ideal para bebidas frias — evite líquidos quentes',
      'Evite impactos: é vidro e tem líquido entre as paredes'
    ]
  }
};
