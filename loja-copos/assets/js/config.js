/* =====================================================================
   CONFIGURAÇÃO DA LOJA
   Tudo o que a dona da loja costuma mudar fica aqui: contato, preços,
   prazos, formas de pagamento e textos. Não é preciso mexer no resto.
   ===================================================================== */
var LOJA = globalThis.LOJA = globalThis.LOJA || {}; // (também é lido pelo servidor de pagamento)

LOJA.config = {
  marca: {
    nome: 'Orbeia',
    complemento: 'personalizados',
    nomeCompleto: 'Orbeia Personalizados',
    slogan: 'Não é só um copo. É um sentimento.',
    instagram: 'orbeia_personalizados', // sem o @
    cidade: '' // ex.: 'Brasília – DF' (aparece no rodapé)
  },

  // Dados exigidos por lei para lojas on-line (Decreto 7.962/2013).
  // Aparecem no rodapé e na página de políticas assim que preenchidos.
  empresa: {
    razaoSocial: '',   // ex.: 'Maria Silva Personalizados ME'
    documento: '',     // CNPJ (ou CPF, se for MEI sem CNPJ). Ex.: '00.000.000/0001-00'
    endereco: ''       // ex.: 'Rua X, 123 – Bairro – Cidade/UF – CEP 00000-000'
  },

  contato: {
    // WhatsApp que recebe os pedidos: DDI + DDD + número, só dígitos.
    // Ex.: '5561999998888'. Enquanto estiver vazio, o site oferece
    // copiar o pedido e enviar pelo Direct do Instagram.
    whatsapp: '5563981336151', // (63) 98133-6151
    email: '' // opcional, aparece no rodapé
  },

  /* ---------------------------------------------------------------
     AVISO DE PEDIDO POR E-MAIL
     Cada pedido, ideia do "Crie seu copo" e pagamento aprovado no site
     chega também neste e-mail (serviço gratuito FormSubmit, sem cadastro).
     ⚠️ Na PRIMEIRA vez, chega um e-mail da FormSubmit pedindo para
     confirmar: é só clicar em "Activate Form". Depois disso, todos chegam.
     Dica: o e-mail de confirmação traz um código que pode ficar aqui no
     lugar do endereço, para escondê-lo de robôs de spam.
     --------------------------------------------------------------- */
  emailPedidos: 'orbeiapersonalizados@outlook.com',

  // Avançado (opcional): usar outro serviço de formulários no lugar do
  // FormSubmit, ex.: 'https://formspree.io/f/abcdwxyz'
  formEndpoint: '',

  precos: {
    prontaEntrega: 149.90,
    encomenda: 149.90,
    personalizadoAPartirDe: 149.90
  },

  // Prazos em DIAS ÚTEIS (fins de semana e feriados não contam)
  prazos: {
    prontaEntrega: 2,      // postagem/entrega dos copos prontos
    encomenda: 7,          // produção de um modelo do catálogo
    personalizadoMin: 10,  // produção de um copo criado pelo cliente
    personalizadoMax: 15
  },

  recebimento: {
    retirada: { ativo: true, texto: 'Retirada combinada pelo WhatsApp' },
    envio: { ativo: true, texto: 'Para todo o Brasil · frete calculado pelo CEP' }
  },

  /* ---------------------------------------------------------------
     FRETE AUTOMÁTICO — o cliente digita o CEP e vê o valor na hora.
     modo 'tabela': usa os valores abaixo (funciona em qualquer hospedagem).
     modo 'melhorenvio': cotação real de Correios e transportadoras pelo
       Melhor Envio, a partir do CEP da loja. Liga sozinho quando o token
       do Melhor Envio é cadastrado na hospedagem (passo a passo no README).
       Enquanto não houver token, ou se a cotação falhar, a tabela é usada.
     --------------------------------------------------------------- */
  frete: {
    ativo: true,
    modo: 'melhorenvio',
    cepOrigem: '',          // CEP de onde os copos são enviados (modo melhorenvio)
    gratisAcimaDe: 0,       // ex.: 450 → frete grátis em pedidos a partir de R$ 450 (0 = desligado)
    nomeEnvio: 'Correios',
    detalheEnvio: 'Com código de rastreio',

    // TABELA DE RESERVA — só aparece quando o Melhor Envio não responde (ou
    // enquanto o token não foi cadastrado). Valores para envio a partir do
    // Tocantins: valor para 1 copo, acréscimo por copo a mais e prazo de
    // transporte em dias úteis [mínimo, máximo].
    // ⚠️ Valores de referência — ajuste com os preços reais da agência.
    tabela: {
      'Centro-Oeste': { valor: 32.90, adicional: 8.00,  prazo: [3, 7] },
      'Nordeste':     { valor: 36.90, adicional: 9.00,  prazo: [4, 9] },
      'Norte':        { valor: 39.90, adicional: 9.00,  prazo: [5, 10] },
      'Sudeste':      { valor: 39.90, adicional: 9.00,  prazo: [4, 9] },
      'Sul':          { valor: 44.90, adicional: 10.00, prazo: [5, 10] }
    },
    // Valores específicos para um estado (têm prioridade sobre a região)
    porEstado: {
      TO: { valor: 19.90, adicional: 5.00, prazo: [1, 4] }
    },

    // Entrega local para os CEPs da cidade da loja (valor fixo).
    // exclusivo: true → nesses CEPs só aparece a entrega local (sem Correios).
    local: {
      ativo: true,
      exclusivo: true,
      nome: 'Entrega em Palmas',
      detalhe: 'Entrega local, valor fixo',
      faixas: [['77000-000', '77299-999']],   // Palmas – TO, com Taquaralto e distritos
      valor: 10.00,
      porCopoAdicional: 0,                    // o mesmo valor para qualquer quantidade
      prazo: [1, 2]
    },

    // Modo melhorenvio: 1 copo embalado (média: copo deitado, envolto em
    // plástico-bolha), em cm e kg; acréscimo para embalagem/manuseio somado
    // a cada cotação e máximo de opções exibidas.
    pacote: { largura: 12, altura: 12, comprimento: 18, peso: 0.5 },
    acrescimo: 0,
    maxOpcoes: 4,
    endpoint: '/api/frete'
  },

  // Desconto para pagamento no Pix, em % sobre os produtos (0 = sem desconto)
  descontoPix: 0,

  // Opção de embalagem para presente na finalização do pedido
  presente: {
    ativo: true,
    valor: 0, // 0 = sem custo
    texto: 'Embalagem para presente com cartão escrito à mão'
  },

  // Data especial: na finalização, avisa o cliente quando a previsão de
  // chegada passa desta data (deixe data: '' para desligar)
  alertaData: {
    data: '2026-12-24',
    aviso: 'A previsão de chegada é depois do Natal. Se for presente, conte na mensagem para a artista: ela vê com você a opção mais rápida.'
  },

  // Formas de pagamento aceitas quando o pagamento é combinado com a artista
  pagamentos: ['Pix', 'Cartão de crédito', 'Cartão de débito'],

  /* ---------------------------------------------------------------
     PAGAMENTO NO SITE (Mercado Pago — Checkout Pro)
     O cliente paga com Pix ou cartão numa página segura do Mercado Pago
     e volta para o site com o pedido confirmado. Liga sozinho quando o
     token do Mercado Pago é cadastrado na hospedagem (passo a passo no README).
     Enquanto não estiver configurado, o site esconde a opção sozinho.
     --------------------------------------------------------------- */
  mercadoPago: {
    ativo: true,
    parcelas: 12,                 // máximo de parcelas no cartão de crédito (1 a 36)
    boleto: false,                // aceitar boleto? (compensa em até 3 dias úteis)
    combinarPeloWhatsApp: true,   // manter também a opção de combinar o pagamento com a artista
    nomeNaFatura: 'ORBEIA',       // até 13 letras, aparece na fatura do cartão do cliente
    endpoint: '/api/pagamento'
  },

  // Depoimentos de clientes (aparecem na página inicial quando houver).
  // Use só depoimentos reais, com autorização. Ex.:
  // { nome: 'Ana', cidade: 'Goiânia – GO', texto: 'Chegou perfeito!', copo: 'Grinch Vibes' }
  depoimentos: [],

  // Faixa no topo do site (deixe '' para esconder)
  aviso: 'Encomendas de Natal abertas · Pronta entrega com envio em até 2 dias úteis',
  // A partir deste dia, a faixa troca sozinha para o texto de avisoDepois
  // (deixe avisoTrocaEm: '' para não trocar; avisoDepois: '' esconde a faixa)
  avisoTrocaEm: '2026-12-26',
  avisoDepois: 'Encomendas abertas · Pronta entrega com envio em até 2 dias úteis',

  /* ---------------------------------------------------------------
     PAUSA NOS ENVIOS (viagem, férias, recesso)
     De 'inicio' a 'fim' (os dois dias incluídos) não há produção nem
     postagem: as datas de envio e de chegada mostradas no site, no
     "Crie seu copo" e na mensagem do pedido já pulam esses dias. O site
     continua recebendo pedidos normalmente e não fala em viagem.
     Depois do dia 'fim', tudo volta ao normal sozinho.
     aviso: texto opcional para a faixa do topo até o fim da pausa,
       ex.: 'Recesso de fim de ano: envios de 19 a 27/12 voltam no dia 28/12'.
       Deixe '' para não mostrar nada (só as datas mudam).
     Para desligar a pausa: inicio: '' e fim: ''.
     --------------------------------------------------------------- */
  pausa: {
    inicio: '',   // ex.: '2026-12-19'
    fim: '',      // ex.: '2026-12-27'
    aviso: ''
  },

  /* ---------------------------------------------------------------
     PAUSAR E REABRIR OS PEDIDOS
     O jeito fácil é pelo painel do site (endereço-do-site/painel), com a
     senha da loja: um toque pausa, outro reabre. Com os pedidos pausados,
     o cliente vê a loja e os copos, mas não consegue pôr na sacola, enviar
     pedido, pagar nem enviar ideia do "Crie seu copo".
     abertos: false aqui também pausa (sem o painel), até voltar a true.
     mensagemPausa: texto padrão mostrado ao cliente (o painel pode trocar).
     --------------------------------------------------------------- */
  pedidos: {
    abertos: true,
    mensagemPausa: 'Estamos com os pedidos pausados no momento. Voltamos em breve! ✨',
    endpoint: '/api/status'
  },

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
