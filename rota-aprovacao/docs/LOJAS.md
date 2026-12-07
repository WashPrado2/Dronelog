# Publicar nas lojas de apps

O app já é um PWA: dá para instalar pelo navegador sem loja nenhuma. As lojas ajudam a ser encontrado, mas têm custo e regras próprias. Faça isso depois de validar com os testadores e com domínio próprio.

## Regra importante sobre pagamento

Nas lojas, assinaturas de conteúdo digital vendidas **dentro do app** precisam usar o sistema de pagamento da loja (Google Play Billing e compras dentro do app da Apple), que cobram comissão (em geral de 15% a 30%). A assinatura pelo Mercado Pago pode continuar no site. Na versão das lojas, esconda o botão "Assinar" (ou troque pelo pagamento da loja) para não ter o app recusado.

## Android (Google Play) com TWA

TWA ("Trusted Web Activity") empacota o PWA como app Android, sem reescrever nada.

1. Tenha o app num **domínio próprio** com HTTPS (ex.: `app.seudominio.com.br`).
2. Instale o Node e o Java (JDK 17) e rode:
   ```bash
   npm i -g @bubblewrap/cli
   bubblewrap init --manifest https://app.seudominio.com.br/manifest.webmanifest
   bubblewrap build
   ```
   O `init` pergunta o id do pacote (ex.: `br.com.seudominio.app`) e cria a chave de assinatura (guarde o arquivo `.keystore` e a senha: sem eles você não consegue atualizar o app).
3. O `bubblewrap` mostra a impressão digital SHA-256 da chave. Copie `docs/assetlinks.exemplo.json` para `public/.well-known/assetlinks.json`, troque o id do pacote e a impressão digital, publique na Vercel e confira em `https://app.seudominio.com.br/.well-known/assetlinks.json`.
4. Crie a conta de desenvolvedor no Google Play Console (taxa única de US$ 25), crie o app e envie o arquivo `.aab` gerado.
5. Preencha a **Segurança dos dados** conforme a Política de Privacidade do app (`#/privacidade`) e informe a URL dela (ex.: `https://app.seudominio.com.br/#/privacidade`).
6. Contas novas de pessoa física precisam de um teste fechado com pelo menos 12 testadores por 14 dias antes da produção: use os seus testadores da fase de validação.

## iPhone (App Store) com Capacitor

A Apple costuma recusar apps que são só um site embrulhado (diretriz 4.2). Para ter chance, a versão iOS precisa de recursos nativos (notificações nativas, funcionamento offline completo, widgets).

1. Requisitos: um Mac com Xcode e a conta Apple Developer (US$ 99/ano).
2. No projeto:
   ```bash
   npm i @capacitor/core @capacitor/cli @capacitor/ios
   npx cap init "Nome do App" br.com.seudominio.app --web-dir dist
   npm run build && npx cap add ios && npx cap open ios
   ```
3. No Xcode: ícones, assinatura e envio pelo App Store Connect. As funções de servidor continuam na Vercel: em `src/lib/api.js`, use o endereço completo (`https://app.seudominio.com.br/api/...`) na versão iOS.
4. Enquanto isso, quem usa iPhone já pode instalar o PWA pelo Safari (Compartilhar → Adicionar à Tela de Início), com notificações a partir do iOS 16.4.
