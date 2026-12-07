/* =====================================================================
   CATÁLOGO
   Para adicionar um copo: copie um bloco { ... }, troque os dados e
   coloque as fotos em assets/img/produtos/.

   estoque   → quantas unidades existem PRONTAS (0 = esgotado na pronta entrega)
   encomenda → true se o modelo pode ser produzido sob encomenda
   destaque  → aparece na página inicial
   preco     → opcional; sem ele vale o preço padrão do config.js
   ===================================================================== */
var LOJA = globalThis.LOJA = globalThis.LOJA || {};

LOJA.produtos = [
  {
    id: 'grinch-vibes',
    nome: 'Grinch Vibes',
    colecao: 'Natal',
    resumo: 'Glitter vermelho, verde e dourado com a arte “Grinch Vibes”.',
    descricao: 'O Natal não é o mesmo sem o Grinch. Glitter vermelho, verde e dourado flutuando entre as paredes, arte “Grinch Vibes” com luzinhas e presente, e tampa de cubos de gelo. Para quem ama o Natal — e para quem finge que não.',
    imagens: ['assets/img/produtos/grinch-vibes-1.jpg', 'assets/img/produtos/grinch-vibes-2.jpg'],
    estoque: 3,
    encomenda: true,
    destaque: true
  },
  {
    id: 'esqueceram-de-mim-kevin',
    nome: 'Esqueceram de Mim · Kevin',
    colecao: 'Clássicos do cinema',
    resumo: 'Kevin diante da árvore iluminada, em arte que envolve o copo.',
    descricao: 'A cena mais famosa do Natal: Kevin diante da árvore iluminada, em uma arte que envolve o copo inteiro, com glitter verde no fundo. Para quem cresceu assistindo ao filme todo fim de ano.',
    imagens: ['assets/img/produtos/kevin-1.jpg', 'assets/img/produtos/kevin-2.jpg'],
    estoque: 2,
    encomenda: true,
    destaque: true
  },
  {
    id: 'esqueceram-de-mim-ladroes',
    nome: 'Esqueceram de Mim · Os Ladrões',
    colecao: 'Clássicos do cinema',
    resumo: 'Harry e Marv, laço vermelho, gorro de tricô e lanterna.',
    descricao: 'Harry e Marv em uma arte cheia de detalhes — laço vermelho, gorro de tricô e lanterna — com glitter verde e vermelho e tampa de cubos de gelo com luzinhas de Natal.',
    imagens: ['assets/img/produtos/ladroes-1.jpg'],
    estoque: 0,
    encomenda: true,
    destaque: true
  },
  {
    id: 'natal-animado',
    nome: 'Merry Christmas · Animações',
    colecao: 'Animações',
    resumo: 'Colagem de animações de Natal sobre fundo branco efeito neve.',
    descricao: 'Uma colagem com personagens de animação queridos em clima de Natal e a frase “Merry Christmas”, sobre fundo branco com efeito de neve. Divertido para todas as idades.',
    imagens: ['assets/img/produtos/natal-animado-1.jpg'],
    estoque: 1,
    encomenda: true,
    destaque: true
  }
];
