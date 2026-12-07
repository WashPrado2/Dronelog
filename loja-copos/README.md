# Loja de copos personalizados — Orbeia Personalizados

Site estático (HTML, CSS e JavaScript puro, sem dependências e sem etapa de build) para venda de copos personalizados.

## O que o site faz

| Página | Arquivo | Para quê |
|---|---|---|
| Início | `index.html` | Vitrine, os 3 jeitos de comprar, destaques, como funciona, prazos e dúvidas |
| Pronta entrega | `pronta-entrega.html` | Copos prontos (com estoque), envio rápido |
| Sob encomenda | `encomenda.html` | Modelos do catálogo produzidos sob pedido, com opção de nome na arte |
| Produto | `produto.html?id=...` | Fotos, escolha entre pronta entrega e encomenda, quantidade, **calculadora de frete** e botão de compartilhar |
| Crie seu copo | `crie-seu-copo.html` | O cliente monta o copo (glitter, tampa, nome, imagens) com prévia ao vivo e envia a ideia (com frete estimado pelo CEP) |
| Sacola | `sacola.html` | Dados do cliente, **frete automático pelo CEP** com data de chegada, presente, pagamento e envio do pedido |
| Políticas | `politicas.html` | Pedidos, prazos, entrega, trocas e devoluções, privacidade (LGPD) e dados da loja |
| Erro 404 | `404.html` | Página amigável para endereços que não existem |

**Como os pedidos chegam:** ao finalizar, o site abre o WhatsApp da loja com o pedido completo já escrito
(itens, valores, prazos, endereço, forma de pagamento). No "Crie seu copo", vai a ideia inteira e o cliente
ainda pode baixar ou compartilhar a imagem da prévia para mandar na conversa. Nenhum pagamento é feito no site:
a dona confirma tudo pelo WhatsApp.

Enquanto o número de WhatsApp não estiver configurado, o site mostra a mensagem pronta para copiar e um botão
para o Direct do Instagram — ou seja, funciona desde o primeiro dia.

## Antes de publicar (obrigatório)

Abra `assets/js/config.js` e preencha:

- `contato.whatsapp` — número que recebe os pedidos, só dígitos com DDI e DDD. Ex.: `'5561999998888'`.
- `empresa` — razão social, CNPJ (ou CPF) e endereço. A lei do comércio eletrônico (Decreto 7.962/2013) exige
  que esses dados apareçam no site; eles entram sozinhos no rodapé e na página de políticas.
- `frete.tabela` — **os valores de frete que vêm preenchidos são de referência**. Troque pelos preços reais
  (veja abaixo) ou ative a cotação real pelo Melhor Envio.
- Revise **preços**, **prazos** (em dias úteis), **formas de pagamento**, a **faixa de aviso** do topo e os
  textos de **detalhes e cuidados** do copo — tudo está nesse mesmo arquivo.
- Leia `politicas.html`: é um modelo pronto, mas confira se as regras de troca e devolução são as que a loja pratica.

### Outras opções do `config.js`

| Opção | O que faz |
|---|---|
| `descontoPix` | Desconto em % para pagamento no Pix (ex.: `5`). Aparece no produto, na escolha do pagamento e no total. `0` desliga. |
| `presente` | Caixa "Embalar para presente" + mensagem do cartão na finalização. `valor: 0` = sem custo; `ativo: false` esconde. |
| `alertaData` | Avisa o cliente, na finalização, quando a chegada prevista passa de uma data (vem com o Natal). `data: ''` desliga. |
| `depoimentos` | Depoimentos reais de clientes (com autorização). Quando houver pelo menos um, aparece uma seção na página inicial. |
| `frete.gratisAcimaDe` | Frete grátis a partir de um valor (ex.: `450`). Mostra uma barra "faltam R$ X para frete grátis" na sacola. |

## Frete automático

O cliente digita o CEP e vê **na hora** o valor do frete e a **data estimada de chegada** — na página do copo,
na finalização do pedido e no "Crie seu copo". O frete escolhido entra no total e na mensagem do pedido.
A data de chegada soma o prazo de produção/postagem do pedido ao prazo de transporte (só dias úteis).

Há dois modos (em `frete.modo`, no `config.js`):

### 1. `'tabela'` (padrão — funciona em qualquer hospedagem)

O site descobre o estado pelo CEP e usa a tabela por região: valor para 1 copo, acréscimo por copo a mais e
prazo de transporte. Para montar a tabela, simule nos Correios (ou no Melhor Envio) o envio de um copo embalado
da sua cidade para uma capital de cada região e use esses valores. Dá para definir valores próprios por estado em
`porEstado` e ativar a **entrega local** (motoboy) para uma faixa de CEPs da cidade em `local`.

### 2. `'melhorenvio'` (cotação real de Correios e transportadoras)

Mostra as opções reais (PAC, SEDEX, Jadlog etc.) com preço e prazo, usando a conta do Melhor Envio da loja.
O token da conta fica guardado com segurança na hospedagem, nunca no site. Se a cotação falhar por qualquer
motivo, o site usa a tabela automaticamente — o cliente nunca fica sem frete.

1. Crie a conta grátis em [melhorenvio.com.br](https://melhorenvio.com.br) e, no painel, gere um token em
   **Integrações → Permissões de acesso** com a permissão **shipping-calculate** (cálculo de fretes).
2. Publique o site na **Netlify conectada ao GitHub** (ou pela Netlify CLI). Se o site estiver nesta pasta
   do repositório, use `loja-copos` como *Base directory*. O `netlify.toml` já liga o endereço `/api/frete`
   à função `netlify/functions/frete.mjs`. (O "arrastar e soltar" da Netlify Drop não publica funções.)
3. Na Netlify, em **Site configuration → Environment variables**, crie:
   - `MELHOR_ENVIO_TOKEN` — o token do passo 1
   - `MELHOR_ENVIO_EMAIL` — um e-mail de contato técnico (exigido pela API)
   - `MELHOR_ENVIO_CEP_ORIGEM` — o CEP de onde os copos saem
   - opcional: `MELHOR_ENVIO_AMBIENTE=sandbox` para testar com a conta de testes
4. No `config.js`: `frete.modo: 'melhorenvio'`, `frete.cepOrigem` e confira `frete.pacote`
   (medidas em cm e peso em kg **do copo já embalado** — isso muda o preço). Em `frete.acrescimo` dá para somar
   um valor fixo de embalagem a cada cotação.
5. Faça um novo deploy e teste com o seu próprio CEP.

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

- **Netlify Drop** — arraste a pasta `loja-copos` em https://app.netlify.com/drop (frete por tabela).
- **Netlify + GitHub** — necessário para a cotação real do Melhor Envio (veja "Frete automático").
- **Vercel** ou **Cloudflare Pages** — aponte para esta pasta; não há comando de build.
- **GitHub Pages** — publique o conteúdo desta pasta na raiz (ou em `/docs`) de um repositório.

Depois, conecte um domínio próprio (ex.: `orbeia.com.br`) pelo painel da hospedagem. A página `404.html`
usa endereços a partir da raiz do domínio: ela funciona em domínio próprio, Netlify, Vercel e Cloudflare.

O site funciona em celular, tablet e computador (testado de 320 px a 1920 px de largura, em pé e deitado) e
pode ser adicionado à tela inicial do celular como um app (ícone e `site.webmanifest` incluídos).

Para testar no computador: `python3 -m http.server` dentro da pasta e abra http://localhost:8000.

## Estrutura

```
loja-copos/
├── index.html, pronta-entrega.html, encomenda.html, produto.html, crie-seu-copo.html, sacola.html
├── politicas.html, 404.html, site.webmanifest
├── netlify.toml               liga /api/frete à função de frete (só na Netlify)
├── netlify/functions/frete.mjs cotação real pelo Melhor Envio (token fica na Netlify)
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
        ├── frete.js           frete automático pelo CEP (tabela ou Melhor Envio)
        ├── sacola.js          finalização do pedido
        ├── politicas.js       dados da loja e "apagar meus dados"
        └── criar.js           "Crie seu copo"
```
