# Passo a passo para colocar o app no ar

Siga na ordem. Cada etapa diz o que fazer e como conferir. Ao final, **Ajustes → Recursos online** deve mostrar "Ativo" em tudo que você ligou.

> Custo de referência (com uso de teste, poucos alunos): Vercel Hobby grátis (Pro, para uso comercial: US$ 20/mês), Upstash grátis, IA entre US$ 50 e 100/mês nas primeiras semanas (cai para algo entre US$ 30 e 60 depois que os editais pendentes forem lidos), Mercado Pago cobra uma taxa por pagamento.

## 1. Publicar na Vercel (10 min)

1. Entre em https://vercel.com com a conta do GitHub.
2. **Add New → Project** → repositório **Dronelog** → **Root Directory: `rota-aprovacao`** → **Deploy**.
3. Anote o endereço (ex.: `https://rota-aprovacao.vercel.app`).
4. Confira: o app abre no celular e dá para instalar na tela inicial.

> O projeto usa 9 funções de servidor (o plano grátis aceita até 12) e funções de até 300 s, que precisam do **Fluid Compute** (ligado por padrão nos projetos novos: Settings → Functions). Se o deploy reclamar de `maxDuration`, ligue o Fluid Compute ou reduza para 60 em `vercel.json`.

## 2. Banco de dados gratuito (Upstash Redis) (5 min)

1. Em https://upstash.com crie um banco **Redis** (região São Paulo, se houver).
2. Na aba **REST API**, copie `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
3. Na Vercel: **Settings → Environment Variables**, adicione as duas.

Liga: sincronização entre aparelhos, lista de editais guardada, ranking, notificações e cotas.

## 3. Chave da IA (Anthropic) (5 min)

1. Em https://console.anthropic.com → **API Keys** → crie a chave. Coloque um limite de gasto mensal em **Billing → Limits**.
2. Na Vercel: `ANTHROPIC_API_KEY`.
3. Opcional: `APP_SENHA` (uma senha para proteger a IA enquanto o app está em teste). Cada pessoa digita em Ajustes.
4. Opcional, para gastar menos na lista diária: `MODELO_EXTRACAO` = `claude-haiku-5-5` (modelo mais barato só para organizar a lista de editais; o padrão é o Claude Opus 5.5).

Liga: questões inéditas, correção de redação, tutor, leitura de edital, lista diária de editais e requisitos de formação.

## 4. Tarefas diárias (2 min)

1. Na Vercel: `CRON_SECRET` = um texto longo inventado por você.
2. Confira em **Settings → Cron Jobs**: `/api/concursos?atualizar=1` (6h), `/api/editais?requisitos=1` (6h30) e `/api/push?enviar=1` (19h), horário de Brasília.
3. Para a primeira lista sem esperar o dia seguinte: no app, **Sala de revisão → Editais → Atualizar agora** (precisa da `APP_SENHA` salva em Ajustes).

## 5. Notificações no celular (5 min)

1. No computador: `npx web-push generate-vapid-keys`.
2. Na Vercel: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_ASSUNTO` (`mailto:seu-email`).
3. No app: **Cronograma → Lembretes → Ativar notificações**. No iPhone, instale o app na tela de início antes.

## 6. Planilha da lista de espera e das opiniões (10 min)

Siga a seção "Planilha de validação" do README (script em `docs/planilha-apps-script.gs`) e defina `PLANILHA_WEBHOOK_URL` (e, se quiser, `PLANILHA_SEGREDO`).

## 7. Assinatura Premium (Mercado Pago) (20 min)

1. Crie uma conta de vendedor em https://www.mercadopago.com.br e uma aplicação em **Suas integrações**.
2. Copie o **Access Token de produção** → na Vercel: `MP_ACCESS_TOKEN`. Para testar antes, use o token de teste e usuários de teste do Mercado Pago.
3. Em **Webhooks**, cadastre a URL `https://SEU-ENDERECO/api/conta?acao=webhook` com o evento **Planos e assinaturas** (`subscription_preapproval`). Copie a **assinatura secreta** → `MP_WEBHOOK_SECRET`.
4. Preços: `PRECO_MENSAL` (ex.: `19.90`) e `PRECO_ANUAL` (ex.: `199.00`). Escolha o preço com base no teste A/B da lista de espera (aba `lista_espera` da planilha, coluna `variante`).
5. `APP_URL` = o endereço público do app (para o retorno do pagamento).
6. Quando quiser começar a limitar o plano grátis: `COBRANCA_ATIVA` = `1`. Limites atuais (em `api/_cota.js`): 5 questões com IA por semana, 1 correção de redação por mês, 10 perguntas ao tutor por dia e 2 leituras de edital por mês. Quem é Premium não tem limite.

Confira: em **Planos** aparece "Assinar o Premium"; depois de pagar, volta para o app e aparece "Você é Premium".

## 8. Antes de vender

- [ ] **Nome próprio**: "Rota da Aprovação" já é usado por outros produtos de concurso. Escolha outro, pesquise no INPI (classes 41, 9 e 42) e troque em `src/marca.js`, `index.html` e `vite.config.js`.
- [ ] Preencha `responsavel`, `documento`, `contato` e `cidade` em `src/marca.js`: eles aparecem na Política de Privacidade e nos Termos (telas `#/privacidade` e `#/termos`). Peça a um advogado para revisar os textos.
- [ ] Mude a Vercel para o plano **Pro** (exigido para uso comercial).
- [ ] Domínio próprio (Vercel → Settings → Domains).

## 9. Teste com 30 a 50 pessoas (2 a 4 semanas)

1. Mande o link para candidatos de áreas diferentes (inclua quem é de agronomia, saúde e educação física, para testar o filtro por formação).
2. Peça que permitam as estatísticas anônimas (aparece na tela inicial).
3. Acompanhe na planilha: quantos voltam no dia seguinte e na semana seguinte (aba `uso`), nota NPS (aba `nps`), preço que mais converte (aba `lista_espera`) e erros de conteúdo (aba `reporte`, também na Sala de revisão).
4. Meta para seguir em frente: pelo menos 30% voltando na semana seguinte e NPS acima de 30.
