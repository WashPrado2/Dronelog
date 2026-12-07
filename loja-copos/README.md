# Loja de copos personalizados — Orbeia Personalizados

Site estático (HTML, CSS e JavaScript puro, sem dependências e sem etapa de build) para venda de copos personalizados.

## O que o site faz

| Página | Arquivo | Para quê |
|---|---|---|
| Início | `index.html` | Vitrine, os 3 jeitos de comprar, destaques, como funciona, prazos e dúvidas |
| Pronta entrega | `pronta-entrega.html` | Copos prontos (com estoque), envio rápido |
| Sob encomenda | `encomenda.html` | Modelos do catálogo produzidos sob pedido, com opção de nome na arte |
| Produto | `produto.html?id=...` | Fotos, escolha entre pronta entrega e encomenda, quantidade |
| Crie seu copo | `crie-seu-copo.html` | O cliente monta o copo (glitter, tampa, nome, imagens) com prévia ao vivo e envia a ideia |
| Sacola | `sacola.html` | Dados do cliente, entrega (com busca de CEP), pagamento e envio do pedido |

**Como os pedidos chegam:** ao finalizar, o site abre o WhatsApp da loja com o pedido completo já escrito
(itens, valores, prazos, endereço, forma de pagamento). No "Crie seu copo", vai a ideia inteira e o cliente
ainda pode baixar ou compartilhar a imagem da prévia para mandar na conversa. Nenhum pagamento é feito no site:
a dona confirma tudo pelo WhatsApp.

Enquanto o número de WhatsApp não estiver configurado, o site mostra a mensagem pronta para copiar e um botão
para o Direct do Instagram — ou seja, funciona desde o primeiro dia.

## Antes de publicar (obrigatório)

Abra `assets/js/config.js` e preencha:

- `contato.whatsapp` — número que recebe os pedidos, só dígitos com DDI e DDD. Ex.: `'5561999998888'`.
- Revise **preços**, **prazos** (em dias úteis), **formas de pagamento**, a **faixa de aviso** do topo e os
  textos de **detalhes e cuidados** do copo — tudo está nesse mesmo arquivo.

## Atualizar o catálogo e o estoque

Tudo fica em `assets/js/produtos.js`. Cada copo é um bloco:

```js
{
  id: 'grinch-vibes',                 // usado no link da página (sem espaços ou acentos)
  nome: 'Grinch Vibes',
  colecao: 'Natal',                   // vira filtro na pronta entrega
  resumo: 'Frase curta…',
  descricao: 'Texto completo…',
  imagens: ['assets/img/produtos/grinch-vibes-1.jpg', 'assets/img/produtos/grinch-vibes-2.jpg'],
  estoque: 3,                         // unidades PRONTAS (0 = esgotado na pronta entrega)
  encomenda: true,                    // pode ser produzido sob encomenda?
  destaque: true                      // aparece na página inicial
}
```

- Vendeu um copo pronto? Diminua o `estoque`. Com `0`, ele sai da pronta entrega e continua disponível sob encomenda.
- Fotos: proporção **4:5** (ex.: 900×1125 px), em JPG, dentro de `assets/img/produtos/`.

## Receber uma cópia por e-mail (opcional)

Crie um formulário grátis em [formspree.io](https://formspree.io) e cole o endereço em `formEndpoint` no
`config.js`. Cada pedido e cada ideia do "Crie seu copo" também chegará no e-mail.

## Publicar

Qualquer hospedagem de site estático serve. As mais simples:

- **Netlify Drop** — arraste a pasta `loja-copos` em https://app.netlify.com/drop.
- **Vercel** ou **Cloudflare Pages** — aponte para esta pasta; não há comando de build.
- **GitHub Pages** — publique o conteúdo desta pasta na raiz (ou em `/docs`) de um repositório.

Depois, conecte um domínio próprio (ex.: `orbeia.com.br`) pelo painel da hospedagem.

Para testar no computador: `python3 -m http.server` dentro da pasta e abra http://localhost:8000.

## Estrutura

```
loja-copos/
├── index.html, pronta-entrega.html, encomenda.html, produto.html, crie-seu-copo.html, sacola.html
└── assets/
    ├── css/styles.css         visual completo (cores e fontes no topo, em :root)
    ├── img/                   fotos, favicon e imagem de compartilhamento
    └── js/
        ├── config.js          ← configurações da loja
        ├── produtos.js        ← catálogo e estoque
        ├── app.js             cabeçalho, rodapé, sacola, envio para o WhatsApp
        ├── cup.js             desenho e animação da prévia do copo
        ├── catalogo.js        vitrines (início, pronta entrega, encomenda)
        ├── produto.js         página de produto
        ├── sacola.js          finalização do pedido
        └── criar.js           "Crie seu copo"
```
