# Loja de copos personalizados — Orbeia Personalizados

Site estático (HTML, CSS e JavaScript puro, sem dependências e sem etapa de build) para venda de copos personalizados.

## O que o site faz

| Página | Arquivo | Para quê |
|---|---|---|
| Início | `index.html` | Vitrine, os 3 jeitos de comprar, destaques, como funciona, prazos e dúvidas |
| Pronta entrega | `pronta-entrega.html` | Copos prontos (com estoque), envio rápido |
| Sob encomenda | `encomenda.html` | Modelos do catálogo produzidos sob pedido, com opção de nome na arte |
| Produto | `produto.html?id=...` | Fotos, escolha entre pronta entrega e encomenda, quantidade, **calculadora de frete** e botão de compartilhar |
| Crie seu copo | `crie-seu-copo.html` | O cliente monta o copo (glitter, tampa, nome, **até 8 imagens**) com **prévia em 3D** e envia a ideia (com frete estimado pelo CEP) |
| Sacola | `sacola.html` | Dados do cliente, **frete automático pelo CEP** com data de chegada, presente e **pagamento no site (Mercado Pago)** ou envio do pedido pelo WhatsApp |
| Confirmação | `pedido.html` | Para onde o cliente volta depois de pagar: aprovado, em processamento ou não concluído |
| Políticas | `politicas.html` | Pedidos, prazos, entrega, trocas e devoluções, privacidade (LGPD) e dados da loja |
| Erro 404 | `404.html` | Página amigável para endereços que não existem |

**Como os pedidos chegam:** com o Mercado Pago configurado, o cliente **paga no site** (Pix ou cartão em até 12x)
e a loja recebe um e-mail quando o pagamento é aprovado; na volta, o cliente ainda envia o resumo pelo WhatsApp.
Sem o Mercado Pago (ou se o cliente escolher "Combinar com a artista"), o site abre o WhatsApp da loja com o pedido
completo já escrito (itens, valores, prazos, endereço, forma de pagamento) e a dona confirma tudo por lá.
No "Crie seu copo", vai a ideia inteira para orçamento e o cliente ainda pode baixar ou compartilhar a imagem da prévia.

Enquanto o número de WhatsApp não estiver configurado, o site mostra a mensagem pronta para copiar e um botão
para o Direct do Instagram — ou seja, funciona desde o primeiro dia.

## Antes de publicar (obrigatório)

Abra `assets/js/config.js` e preencha:

- `contato.whatsapp` — número que recebe os pedidos, só dígitos com DDI e DDD. Ex.: `'5561999998888'`.
- `empresa` — razão social, CNPJ (ou CPF) e endereço. A lei do comércio eletrônico (Decreto 7.962/2013) exige
  que esses dados apareçam no site; eles entram sozinhos no rodapé e na página de políticas.
- `frete.tabela` — **os valores de frete que vêm preenchidos são de referência**. Troque pelos preços reais
  (veja abaixo) ou ative a cotação real pelo Melhor Envio.
- Revise **preços**, **prazos** (em dias úteis), **formas de pagamento**, a **faixa de aviso** do topo (a de
  Natal troca sozinha em `avisoTrocaEm` para o texto de `avisoDepois`) e os textos de **detalhes e cuidados**
  do copo — tudo está nesse mesmo arquivo.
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

### 1. `'tabela'` (reserva — funciona em qualquer hospedagem)

Usada quando não há cotação real (ou com `frete.modo: 'tabela'`). O site descobre o estado pelo CEP e usa a tabela por região: valor para 1 copo, acréscimo por copo a mais e
prazo de transporte. Para montar a tabela, simule nos Correios (ou no Melhor Envio) o envio de um copo embalado
da sua cidade para uma capital de cada região e use esses valores. Dá para definir valores próprios por estado em
`porEstado` e ativar a **entrega local** para uma faixa de CEPs da cidade em `local`.

**Entrega em Palmas (ligada):** para CEPs de Palmas (77000-000 a 77299-999), o site mostra só a opção
**"Entrega em Palmas" por R$ 10,00**, qualquer quantidade, sem Correios nem Melhor Envio. Valor, nome e faixa
ficam em `frete.local` no `config.js`; o pagamento no site cobra o mesmo valor.

### 2. `'melhorenvio'` (cotação real de Correios e transportadoras) — **ligado**

Mostra as opções reais (PAC, SEDEX, Jadlog etc.) com preço e prazo, usando a conta do Melhor Envio da loja.
O token da conta fica guardado com segurança na hospedagem, nunca no site. **Enquanto não houver token, ou se
a cotação falhar por qualquer motivo, o site usa a tabela** — o cliente nunca fica sem frete. A conta é grátis:
o Melhor Envio só cobra quando a loja compra uma etiqueta.

1. Crie a conta (grátis) em [melhorenvio.com.br](https://melhorenvio.com.br). No painel, na barra da esquerda,
   vá em **Integrações → Permissões de Acesso** e clique em **Gerar novo token**. Marque "Li e concordo" →
   **Avançar**, dê um nome (ex.: `Site Orbeia`) e marque só a permissão de **cotação de frete**
   (`shipping-calculate`) — é a única que o site usa. Clique em **Gerar token** e depois em **Copiar token**:
   ele só aparece uma vez (se perder, é só gerar outro e trocar na hospedagem).
2. Na hospedagem (Cloudflare Pages: **Settings → Variables and Secrets**, ambiente **Production**; Netlify:
   **Project configuration → Environment variables**), crie:
   - `MELHOR_ENVIO_TOKEN` — o token do passo 1 (na Cloudflare, tipo **Secret**)
   - `MELHOR_ENVIO_EMAIL` — um e-mail de contato técnico (exigido pela API)
   - `MELHOR_ENVIO_CEP_ORIGEM` — o CEP de onde os copos saem
3. Confira `frete.pacote` no `config.js`: medidas em cm e peso em kg **do copo já embalado** (isso muda o preço).
   Em `frete.acrescimo` dá para somar um valor fixo de embalagem a cada cotação.
4. Publique de novo (Cloudflare: **Deployments → … → Retry deployment**) e teste com um CEP de outro estado.

## Pagamento no site (Mercado Pago)

O botão **"Pagar"** leva o cliente ao ambiente seguro do Mercado Pago (Checkout Pro), onde ele paga com Pix
(aprovado na hora) ou cartão de crédito em até 12x. Os dados do cartão nunca passam pelo site. Depois, ele volta
para `pedido.html`, que confere a situação do pagamento direto no Mercado Pago.

**Segurança:** o preço de cada copo, o estoque da pronta entrega, o desconto do Pix, a embalagem de presente e o
frete são **recalculados no servidor** a partir do `config.js` e do `produtos.js`. Mesmo que alguém altere a página
no navegador, o valor cobrado é sempre o certo.

**Enquanto não estiver configurado, o site esconde a opção sozinho** e continua funcionando pelo WhatsApp.

1. Tenha uma conta no [Mercado Pago](https://www.mercadopago.com.br) com a identidade validada
   (conta de vendedor; se tiver CNPJ/MEI, de preferência no CNPJ da loja).
2. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), crie uma aplicação
   (**Pagamentos online → Checkout Pro**). Em **Credenciais de produção**, ative as credenciais (o painel pede o
   ramo e o endereço do site) e copie o **Access Token** (começa com `APP_USR-`).
3. Na hospedagem (Cloudflare Pages: **Settings → Variables and Secrets**, ambiente **Production**, tipo
   **Secret**; Netlify: **Project configuration → Environment variables**), crie `MP_ACCESS_TOKEN` com o token
   e publique de novo. A opção "Pagar agora no site" aparece sozinha. É preciso endereço `https://` (os dois têm).
4. **Aviso de pagamento aprovado por e-mail:** já vai para o `emailPedidos` (veja "Aviso de cada pedido por e-mail").
   Na aplicação do Mercado Pago, em **Webhooks → Configurar notificações**, cadastre a URL de produção
   `https://SEU-ENDERECO/api/mp-webhook`, marque o evento **Pagamentos**, salve e copie a **assinatura secreta**
   para a variável `MP_WEBHOOK_SECRET` (assim o site só aceita avisos verdadeiros do Mercado Pago). Publique de novo.
5. Teste antes de vender: faça uma compra de valor baixo com Pix e devolva pelo painel do Mercado Pago, ou use as
   credenciais e os usuários de teste (na [documentação do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs),
   em Checkout Pro → testar a integração).

Opções em `mercadoPago`, no `config.js`:

| Opção | O que faz |
|---|---|
| `ativo` | `false` desliga o pagamento no site (volta a ser só pelo WhatsApp). |
| `parcelas` | Máximo de parcelas no cartão (ex.: `12`). Juros e "sem juros" seguem a configuração da conta no Mercado Pago. |
| `boleto` | `true` libera boleto (o copo só sai depois da compensação, em até 3 dias úteis). |
| `combinarPeloWhatsApp` | `true` deixa o cliente escolher entre pagar no site ou combinar com a artista. `false` = só pagamento no site. |
| `nomeNaFatura` | Nome que aparece na fatura do cartão (até 13 letras). |

Com `descontoPix` acima de 0, quem escolhe Pix paga com desconto e o Mercado Pago mostra **só** o Pix.

**Importante:** o estoque não diminui sozinho. Depois de cada venda aprovada, atualize o `estoque` em
`produtos.js` (veja abaixo). Até lá, dois clientes podem comprar o último copo pronto ao mesmo tempo — se
acontecer, ofereça a versão sob encomenda ou devolva o valor pelo painel do Mercado Pago.

## Prévia em 3D do "Crie seu copo"

A prévia mostra o copo em 3D: o cliente gira com o dedo ou o mouse, aproxima (pinça, botões + e − ou roda
do mouse), escolhe as vistas **Frente, Lado, Verso e Tampa** e abre em **tela cheia**. O glitter (ou a neve) se
move entre as paredes e assenta no fundo; a tampa, o gelo, as luzinhas, o canudo, o nome e as imagens aparecem
em volta do copo, inclusive a arte da frente vista por trás através do vidro.

- **Até 8 imagens.** Elas se arrumam sozinhas em volta do copo sem se sobrepor (até 4 numa fileira, de 5 a 8
  em duas fileiras alternadas; fotos em pé, como prints de celular, ficam mais estreitas para caber).
- **Ajuste direto no copo.** Tocando numa imagem (na miniatura ou no próprio copo), abre o modo de ajuste — em
  tela cheia no celular e no tablet, na própria prévia no computador: o cliente arrasta a imagem para mover,
  usa pinça, roda do mouse ou − e + para o tamanho, leva para Frente, Lado ou Verso com um toque e passa para a
  próxima imagem pelas setas. A imagem em ajuste fica destacada e as outras esmaecidas; se ela encostar em
  outra, aparece o aviso "Está por cima da imagem N". Também dá para marcar uma imagem como "só referência".
  A mensagem para a artista diz onde cada imagem fica, na ordem em que o cliente vai enviá-las na conversa.
- **"Salvar prévia"** baixa uma imagem com o copo de frente, de lado e de verso.
- A biblioteca 3D ([three.js](https://threejs.org), gratuita) é carregada do CDN jsDelivr (com unpkg de reserva)
  só nessa página. Em aparelhos sem suporte a 3D (WebGL) ou se o CDN não responder, a página mostra a prévia 2D
  de antes (com réguas para tamanho e posição das imagens), sem erro para o cliente.

## Identidade visual

- **Logo:** o nome ORBEIA com a letra da marca, vetorizado da arte enviada pela dona (fica nítido em qualquer
  tamanho). Aparece em marrom tostado no cabeçalho e em creme no rodapé, com "personalizados" embaixo. O
  arquivo solto está em `assets/img/logo-orbeia.svg` (serve para redes sociais e etiquetas). O ícone da aba e da
  tela inicial do celular usa o "O" do logo.
- **Cores (paleta da marca):** creme quente `#FDD8AE` no fundo, oliva bem escuro `#343111` e verde-oliva
  escuro `#484817` nos textos, verde-folha escuro `#36471A` nos botões, faixa do topo, rodapé e blocos de
  destaque, cobre alaranjado `#E76D2A` nos ícones e números, marrom tostado `#813812` nos destaques de texto e
  links, verde-sálvia `#829F71` nos selos e no bloco do Instagram, âmbar dourado `#C79D44` na etiqueta
  "Exclusivo". Os textos seguem o contraste recomendado para leitura (WCAG AA). Tudo fica no topo de
  `assets/css/styles.css`, em `:root`.

## Atualizar o catálogo e o estoque

Tudo fica em `assets/js/produtos.js`. Cada copo é um bloco:

```js
{
  id: 'grinch-vibes',                 // usado no link da página (sem espaços ou acentos)
  nome: 'Grinch Vibes',
  colecao: 'Natal',                   // vira filtro na pronta entrega
  resumo: 'Frase curta…',
  descricao: 'Texto completo…',
  imagens: ['assets/img/produtos/grinch-vibes-frente.jpg', 'assets/img/produtos/grinch-vibes-verso.jpg'],
  legendas: ['Frente', 'Verso'],      // opcional: o nome de cada foto na galeria
  estoque: 3,                         // unidades PRONTAS (0 = esgotado na pronta entrega)
  encomenda: true,                    // pode ser produzido sob encomenda?
  destaque: true                      // aparece na página inicial
}
```

- Vendeu um copo pronto? Diminua o `estoque`. Com `0`, ele sai da pronta entrega e continua disponível sob encomenda.
- Fotos: proporção **4:5** (ex.: 900×1125 px), em JPG, dentro de `assets/img/produtos/`. A primeira é a capa;
  as outras aparecem na galeria da página do copo, com o nome de `legendas` (Frente, Lado, Verso, Tampa…).
  Ao trocar uma foto, use um nome de arquivo novo, para o navegador não mostrar a antiga guardada.

## Pausar e reabrir os pedidos (férias, viagem)

No endereço **`/painel`** do site (ex.: `https://orbeia.pages.dev/painel`), a dona entra com a
senha da loja e pausa os pedidos com um toque. Com os pedidos pausados, os clientes continuam vendo a loja e
os copos, mas **não conseguem pôr na sacola, enviar pedido, pagar no site nem enviar ideia do "Crie seu copo"**.
A faixa do topo mostra a mensagem escolhida no painel (não precisa falar em viagem). Quando ela voltar, entra
no painel de novo e toca em **Reabrir os pedidos**. Leva até 1 minuto para valer em todos os aparelhos.

Configuração (uma vez só, na Cloudflare Pages — grátis):

1. No painel da Cloudflare, **Storage & databases → Workers KV → Create** (ou **Create namespace**): nome
   `orbeia-loja`.
2. No projeto do site: **Settings → Bindings → Add → KV namespace**. *Variable name*: `LOJA`; *KV namespace*:
   `orbeia-loja`. Salve.
3. **Settings → Variables and Secrets → Add**, tipo **Secret**, nome `ADMIN_SENHA`, valor: a senha do painel
   (pelo menos 8 caracteres; use uma senha forte, que não seja usada em outro lugar).
4. **Deployments → … → Retry deployment.**

Sem isso, o site funciona normalmente com os pedidos abertos. Também dá para pausar sem o painel, mudando
`pedidos.abertos` para `false` no `config.js` (e de volta para `true` depois). O painel só funciona na
Cloudflare; na Netlify, use o `config.js`.

## Aviso de cada pedido por e-mail

Cada pedido, cada ideia do "Crie seu copo" e, com o Mercado Pago configurado, cada **pagamento aprovado**
chegam no e-mail de `emailPedidos` no `config.js` (hoje `orbeiapersonalizados@outlook.com`), em forma de
tabela: código, itens, total, nome, WhatsApp, endereço, observações. Responder ao e-mail responde direto ao
cliente, quando ele informou o e-mail dele. Usa o [FormSubmit](https://formsubmit.co), gratuito e sem cadastro.

1. Depois de publicar, faça **um pedido de teste** no site.
2. Chega um e-mail da FormSubmit pedindo confirmação: clique em **Activate Form**. Esse primeiro pedido serve
   só para ativar; dali em diante, todos chegam. Se não aparecer, olhe em **Lixo eletrônico / Spam** e marque
   como "não é spam".
3. Opcional: o e-mail de confirmação traz um código aleatório. Colocado em `emailPedidos` no lugar do
   endereço, ele esconde o e-mail de robôs de spam.

O e-mail é uma cópia: o pedido continua chegando pelo WhatsApp (ou pelo Direct). Na prévia de demonstração,
nenhum e-mail é enviado. Para usar outro serviço de formulários (ex.: Formspree), cole o endereço dele em
`formEndpoint`.

## Publicar (grátis)

### Cloudflare Pages (recomendado)

Grátis, sem limite de visitas nem de tráfego para as páginas e fotos, uso comercial permitido e com `https`.
As funções de pagamento e frete usam a cota grátis de 100 mil chamadas por dia, muito acima do que uma loja usa.
Diferente do plano grátis da Netlify, que **pausa o site inteiro** quando os créditos do mês acabam.

1. Crie a conta em [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) (não pede cartão).
2. Abra **https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/pages** (no painel novo, o botão
   **Create application** só mostra opções de *Worker*, que não servem para este site) **→ Import an existing
   Git repository →** conecte o GitHub e escolha o repositório.
3. Em **Set up builds and deployments**:
   - **Project name:** o endereço do site, ex.: `orbeia` → `https://orbeia.pages.dev`
   - **Production branch:** a branch onde o site está salvo
   - **Framework preset:** `None`
   - **Build command:** `sh publicar.sh`
   - **Build output directory:** `publicar`
   - **Root directory (advanced) → Path:** `loja-copos`
4. **Save and Deploy.** Em cerca de 1 minuto o site está no ar. Cada alteração salva no GitHub entra sozinha.
5. Tokens (Mercado Pago e Melhor Envio): **Settings → Variables and Secrets → Add**, tipo **Secret**, ambiente
   **Production**. Depois de mudar uma variável, publique de novo em **Deployments → … → Retry deployment**.

### Outras opções

- **Netlify + GitHub** — também roda o pagamento e o frete (o `netlify.toml` já liga tudo; *Base directory*
  `loja-copos`, sem comando de build). Atenção: no plano grátis, quando os créditos do mês acabam (cada publicação
  e cada GB de tráfego gastam créditos), **todos os sites da conta ficam fora do ar** até o mês seguinte.
- **GitHub Pages** — só as páginas: sem pagamento no site e com frete por tabela (os pedidos chegam pelo WhatsApp).

Na Cloudflare, o `publicar.sh` coloca sozinho o endereço completo do site na foto de compartilhamento (a que
aparece quando o link é enviado no WhatsApp ou no Instagram) e cria o `sitemap.xml` e o `robots.txt` para o Google.

Depois, se quiser, conecte um domínio próprio (ex.: `orbeia.com.br`, pago à parte) pelo painel da hospedagem e
crie a variável `SITE_URL` com o endereço novo (ex.: `https://orbeia.com.br`). A página `404.html` usa endereços
a partir da raiz do domínio: funciona em domínio próprio, Cloudflare e Netlify.

O site funciona em celular, tablet e computador (testado de 320 px a 1920 px de largura, em pé e deitado) e
pode ser adicionado à tela inicial do celular como um app (ícone e `site.webmanifest` incluídos).

Para testar no computador: `python3 -m http.server` dentro da pasta e abra http://localhost:8000 (sem as
funções), ou `npx wrangler pages dev publicar` depois de `sh publicar.sh` (com as funções).

## Estrutura

```
loja-copos/
├── index.html, pronta-entrega.html, encomenda.html, produto.html, crie-seu-copo.html, sacola.html
├── politicas.html, pedido.html, 404.html, site.webmanifest
├── painel.html                pausar e reabrir os pedidos (com senha)
├── publicar.sh                monta a pasta publicar/ (Cloudflare Pages)
├── functions/api/             liga /api/* às funções do servidor na Cloudflare Pages
├── netlify.toml               liga /api/* às funções do servidor na Netlify
├── netlify/
│   ├── functions/
│   │   ├── pagamento.mjs      cria o pagamento no Mercado Pago e confere a situação
│   │   ├── mp-webhook.mjs     recebe o aviso de pagamento aprovado e manda o e-mail
│   │   └── frete.mjs          cotação real pelo Melhor Envio
│   └── lib/                   cálculo do pedido no servidor (usa config.js e produtos.js) e variáveis
└── assets/
    ├── css/styles.css         visual completo (cores e fontes no topo, em :root)
    ├── img/                   fotos, logo, favicon e imagem de compartilhamento
    └── js/
        ├── config.js          ← configurações da loja
        ├── produtos.js        ← catálogo e estoque
        ├── app.js             cabeçalho, rodapé, sacola, envio para o WhatsApp
        ├── cup.js             desenho e animação da prévia do copo (2D)
        ├── cup3d.js           prévia em 3D do "Crie seu copo" (three.js)
        ├── catalogo.js        vitrines (início, pronta entrega, encomenda)
        ├── produto.js         página de produto
        ├── frete.js           frete automático pelo CEP (tabela ou Melhor Envio)
        ├── sacola.js          finalização do pedido e pagamento
        ├── pedido.js          página de confirmação do pagamento
        ├── politicas.js       dados da loja e "apagar meus dados"
        └── criar.js           "Crie seu copo"
```
