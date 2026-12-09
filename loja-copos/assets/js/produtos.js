/* =====================================================================
   CATÁLOGO
   Para adicionar um copo: copie um bloco { ... }, troque os dados e
   coloque as fotos em assets/img/produtos/.

   estoque   → quantas unidades existem PRONTAS (0 = esgotado na pronta entrega)
   encomenda → true se o modelo pode ser produzido sob encomenda
   destaque  → aparece na página inicial
   preco     → opcional; sem ele vale o preço padrão do config.js
   imagens   → fotos do copo, na ordem da galeria (a primeira é a capa)
   legendas  → opcional; o nome de cada foto, na mesma ordem (Frente, Verso…)
   ===================================================================== */
var LOJA = globalThis.LOJA = globalThis.LOJA || {};

LOJA.produtos = [
  {
    id: 'grinch-vibes',
    nome: 'Grinch Vibes',
    colecao: 'Natal',
    resumo: 'Glitter vermelho, verde e dourado com a arte “Grinch Vibes”.',
    descricao: 'O Natal não é o mesmo sem o Grinch. Glitter vermelho, verde e dourado flutuando entre as paredes, a arte “Grinch Vibes” com luzinhas e presente de um lado e, do outro, a bola de Natal, o cachecol, o gorro e a plaquinha “Feliz Natal”. Tampa de cubos de gelo com glitter dourado e enfeites natalinos. Para quem ama o Natal — e para quem finge que não.',
    imagens: [
      'assets/img/produtos/grinch-vibes-frente.jpg',
      'assets/img/produtos/grinch-vibes-lado.jpg',
      'assets/img/produtos/grinch-vibes-verso.jpg',
      'assets/img/produtos/grinch-vibes-tampa.jpg'
    ],
    legendas: ['Frente', 'Lado', 'Verso', 'Tampa'],
    estoque: 3,
    encomenda: true,
    destaque: true
  },
  {
    id: 'natal-animado',
    nome: 'Merry Christmas · Animações',
    colecao: 'Animações',
    resumo: 'Colagem de animações de Natal com efeito neve e flocos por todo o copo.',
    descricao: 'Uma colagem com personagens de animação queridos em clima de Natal e a frase “Merry Christmas”, com flocos de neve por todo o copo e efeito neve no fundo, salpicado de estrelinhas azuis. Tampa de cubos de gelo. Divertido para todas as idades.',
    imagens: [
      'assets/img/produtos/natal-animado-frente.jpg',
      'assets/img/produtos/natal-animado-lado.jpg',
      'assets/img/produtos/natal-animado-verso.jpg',
      'assets/img/produtos/natal-animado-tampa.jpg'
    ],
    legendas: ['Frente', 'Lado', 'Verso', 'Tampa'],
    estoque: 1,
    encomenda: true,
    destaque: false // já aparece na foto principal da página inicial
  },
  {
    id: 'esqueceram-de-mim-kevin',
    nome: 'Esqueceram de Mim',
    colecao: 'Clássicos do cinema',
    resumo: 'Kevin de um lado, os ladrões do outro, com glitter vermelho e verde.',
    descricao: 'O filme inteiro num copo só. De um lado, a cena mais famosa do Natal: Kevin diante da árvore iluminada. Do outro, Harry e Marv com o letreiro “Esqueceram de Mim” e laço vermelho, a armadilha, o gorro de tricô e a lanterna. Glitter vermelho e verde flutuando entre as paredes e tampa de cubos de gelo com luzinhas de Natal. Para quem cresceu assistindo ao filme todo fim de ano.',
    imagens: [
      'assets/img/produtos/kevin-frente.jpg',
      'assets/img/produtos/ladroes-frente.jpg',
      'assets/img/produtos/kevin-tampa.jpg'
    ],
    legendas: ['Lado do Kevin', 'Lado dos ladrões', 'Tampa'],
    estoque: 2,
    encomenda: true,
    destaque: true
  },
  {
    id: 'vingadores-doomsday',
    nome: 'Vingadores: Doomsday',
    colecao: 'Super-heróis',
    resumo: 'Doutor Destino e os símbolos dos heróis, com tampa de glitter verde.',
    descricao: 'Para os fãs da Marvel: o Doutor Destino em destaque de um lado e, do outro, os símbolos de Vingadores: Doomsday, X-Men e Quarteto Fantástico, com o escudo do Capitão América, as garras do Wolverine e o visor do Ciclope. Fundo verde e tampa recheada de glitter verde holográfico.',
    imagens: [
      'assets/img/produtos/doomsday-frente.jpg',
      'assets/img/produtos/doomsday-verso.jpg',
      'assets/img/produtos/doomsday-tampa.jpg'
    ],
    legendas: ['Frente', 'Verso', 'Tampa'],
    estoque: 1,
    encomenda: true,
    destaque: true
  },
  {
    id: 'bts-army',
    nome: 'BTS · Army',
    colecao: 'K-pop',
    resumo: 'BTS em letras grandes, fotos do grupo e glitter vermelho.',
    descricao: 'Para quem é ARMY de coração. Na frente, “BTS” em letras grandes com “ARMY”. Na lateral, a arte “BTS World Tour Arirang” com os rostos dos integrantes marcados por estrelinhas vermelhas. No verso, a foto do grupo. Glitter vermelho e holográfico flutuando entre as paredes: é só virar o copo para tudo girar. Tampa de cubos de gelo com glitter prateado.',
    imagens: [
      'assets/img/produtos/bts-frente.jpg',
      'assets/img/produtos/bts-lado.jpg',
      'assets/img/produtos/bts-verso.jpg',
      'assets/img/produtos/bts-tampa.jpg'
    ],
    legendas: ['Frente', 'Lado', 'Verso', 'Tampa'],
    estoque: 1,
    encomenda: true,
    destaque: true
  }
];
