# 🎯 Rota da Aprovação — app de estudos para concursos

App (PWA: funciona no navegador, offline e pode ser instalado no celular) para estudar para concursos públicos:

O app é organizado como um **sistema de metrô**: cada concurso é um destino, cada matéria é uma linha colorida, cada assunto é uma estação, e todas as linhas terminam no terminal "PROVA".

1. **Escolha os concursos** (bilhetes) que você vai prestar (INSS, Banco do Brasil, Caixa, PF, PRF, Correios, Receita, TJ-SP, Tribunais…) ou crie um sob medida com as matérias do seu edital.
2. **Mapa da rota**: o início mostra o painel de partida (contagem até a prova), a próxima estação recomendada e o mapa do edital em linhas. A ordem considera o peso da matéria na prova, o que falta estudar e seus erros nos simulados.
3. **Edital marcado**: o conteúdo programático no formato do edital impresso, com os assuntos estudados grifados de marca-texto.
4. **Em cada estação (assunto)**, três plataformas:
   - 🎥 **Vídeos para assistir**, com link: atalhos para o YouTube já filtrados pelo assunto, pela banca e pelo canal preferido (Estratégia, Gran, AlfaCon, Qconcursos, Direção). Com a chave do YouTube ativada, o app lista os vídeos com miniatura e um player dentro do app.
   - 📄 **Para ler**: link da **lei seca oficial** (planalto.gov.br) com os artigos mais cobrados, além de buscas de resumos em PDF, mapas mentais e questões da banca.
   - ✅ Treino só daquele assunto, no formato da banca.
   - 🧠 **Cartões de revisão** que viram (Certo ou Errado?) com os pontos que a banca cobra.
5. **Prova no formato da banca** (com folha de rosto, caderno e cartão-resposta):
   - **Cebraspe**: itens **Certo/Errado**, com **uma errada anulando uma certa** (nota líquida).
   - **FGV, FCC, Cesgranrio, Vunesp, AOCP**: múltipla escolha com 5 alternativas (A–E).
   - **IBFC**: 4 alternativas (A–D).
   - Distribuição de questões proporcional ao peso das matérias no edital, cronômetro com o ritmo da banca, modo **Prova** (gabarito no fim) ou **Treino** (corrige na hora), foco em **pontos fracos**.
   - **Gabarito comentado** e lista de assuntos para estudar a partir dos seus erros.
6. **Evolução**: quadro de resultados, gráfico de acerto, acerto por matéria e estações com menos de 60%.
7. **(Opcional) Questões inéditas com IA**: gera questões novas no estilo da banca escolhida, para qualquer assunto, usando o Claude (Anthropic).
8. **Cronograma automático**: você informa as horas de cada dia e o app monta a semana em blocos (aula, lei seca, questões), na proporção do peso das matérias, com blocos de revisão e um simulado semanal. Mostra se, no ritmo atual, dá para cobrir o edital antes da prova. A semana se refaz sozinha toda segunda-feira.
9. **Revisão espaçada (1, 7 e 30 dias)**: toda questão errada (na prova ou nos cartões, com os botões *Acertei/Errei*) volta para revisão no dia seguinte; acertando, volta em 7 e depois em 30 dias. Assuntos concluídos entram na mesma escada.
10. **Redação no critério da banca**: temas por área, folha pautada com contador de palavras e linhas e correção por IA com nota por critério (Cebraspe, FGV e demais), correções no texto e parágrafo reescrito. Sem IA configurada, há uma autoavaliação guiada.
11. **Aulas selecionadas por assunto**: cada estação mostra primeiro vídeos escolhidos a dedo (sem gastar a cota da API do YouTube). Na **Sala de revisão** dá para adicionar novos vídeos e exportar a lista.
12. **Sequência de dias e meta diária**, calendário de constância em *Evolução*, lembrete no calendário do celular (arquivo .ics que repete nos dias escolhidos) e, opcionalmente, notificações push.
13. **Conteúdo revisado**: botão **Reportar erro** em toda correção de questão e **Sala de revisão** (menu → rodapé) para professores aprovarem ou rejeitarem as questões geradas por IA, corrigirem gabaritos, resolverem os reportes e exportarem/importarem questões aprovadas. Em *Ajustes* é possível usar nas provas só as questões aprovadas.
14. **Validação do produto**: página **Planos** com lista de espera (com consentimento LGPD), teste de preço A/B/C (R$ 14,90 / 19,90 / 29,90 sorteado por aparelho), pesquisa de satisfação (NPS) depois da 3ª prova e estatísticas anônimas de uso (só com permissão), tudo enviado para uma planilha Google.

15. **Radar de editais (concursos abertos, atualizado todo dia)**: a tela **Editais abertos** lista os concursos com inscrições abertas, edital publicado ou em andamento em 13 bancas (Cebraspe, FGV, Cesgranrio, FCC, Vunesp, IBFC, Instituto AOCP, Quadrix, Fundatec, Consulplan, IDECAN, Fundep e Ibade) e nos diários oficiais municipais (Querido Diário), para pegar concursos de prefeituras e câmaras, com vagas, salário, estado, prazo de inscrição e link da página oficial. Busca e filtros por banca, área e estado; selo **Novo** para o que apareceu desde a sua última visita. Com um toque, o concurso vira um destino de estudo (usa a trilha pronta quando existe, como PF, INSS e Banco do Brasil, ou monta uma com as matérias típicas da área). No destino, **Ler edital com IA** abre a página ou o PDF do edital e traz as matérias do cargo, o número de questões e a data da prova.
16. **Filtro pela sua formação**: informe seu curso (Agronomia, Educação Física, Direito… ou curso técnico, ou só ensino médio) e veja só os concursos que aceitam você, em três níveis: **pedem o seu curso**, **aceitam qualquer graduação** e **nível médio**. Cada cartaz diz com quais cargos você pode concorrer e mostra a lista de cargos com os requisitos do edital. Os requisitos são lidos dos editais pela IA (alguns por dia, começando pelos que estão com inscrições abertas, ou na hora, no botão **Ler agora com IA**).
17. **Matérias específicas**: além das 19 matérias gerais, o app traz **Conhecimentos de Agronomia**, **Conhecimentos de Educação Física**, **Saúde Pública e SUS** e **Legislação e Fundamentos da Educação**, com assuntos, lei seca e questões, e trilhas-modelo para a área agrária, para professor de Educação Física e para a saúde. Quando a leitura do edital encontra uma matéria que o app não tem (ex.: Defesa Sanitária Vegetal), ela vira uma linha nova no mapa, com os assuntos do edital, e a IA gera questões dela.
18. **Alertas personalizados**: quadro de avisos na tela inicial e notificação diária no celular com o que importa para você: edital novo que pede o seu curso (ou aceita qualquer graduação), inscrições acabando nos concursos que você **salvou** e prova chegando.
19. **Conta e sincronização entre aparelhos** sem e-mail nem senha: o app gera um código secreto, criptografa os dados no próprio aparelho e o servidor guarda só o pacote cifrado. No outro aparelho, basta colar o código.
20. **Premium por assinatura** (Mercado Pago), com limites do plano grátis para os recursos com IA (ligados com `COBRANCA_ATIVA=1`) e tela de Planos coerente com o que o servidor aplica.
21. **Simulado da semana com ranking**: a mesma prova de 20 questões para todos que estudam para o mesmo concurso e banca, com ranking por apelido (vale a primeira tentativa; desempate pelo tempo).
22. **Tutor**: botão **Tirar dúvida** em toda questão corrigida, para conversar com a IA sobre o gabarito.
23. **Política de privacidade e Termos de uso** (telas `#/privacidade` e `#/termos`), para revisar com um advogado e preencher em `src/marca.js`.

O app já vem com um **banco próprio de ~290 questões comentadas** (23 matérias: 19 gerais, com no mínimo 12 questões cada, e 4 de conhecimentos específicos), escritas para o app no estilo das bancas, com a base legal no comentário.

> ⚠️ A banca e a distribuição das matérias seguem o **último edital** de cada concurso. Quando sair edital novo, troque a banca na tela do concurso. Confira sempre o edital oficial e a lei atualizada.

---

## 🚀 Como publicar online (grátis, na Vercel)

> 📋 Passo a passo completo, com todas as chaves, o Mercado Pago, o checklist antes de vender e o plano de teste com 30 a 50 pessoas: [`docs/PUBLICAR.md`](docs/PUBLICAR.md). Para Google Play e App Store: [`docs/LOJAS.md`](docs/LOJAS.md).

O app fica na pasta `rota-aprovacao/` deste repositório.

1. Acesse https://vercel.com e entre com sua conta do GitHub.
2. Clique em **Add New → Project** e escolha o repositório **Dronelog**.
3. Em **Root Directory**, clique em **Edit** e selecione a pasta **`rota-aprovacao`**.
4. A Vercel detecta o Vite sozinha (Build: `npm run build`, Output: `dist`). Clique em **Deploy**.
5. Pronto: você recebe um link do tipo `https://rota-aprovacao.vercel.app`.

> Se o projeto estiver em outro branch, escolha o branch em **Settings → Git** ou faça o merge para o branch principal.

### 📱 Instalar no celular
- **Android (Chrome):** abra o link → menu ⋮ → **Adicionar à tela inicial**.
- **iPhone (Safari):** abra o link → Compartilhar □↑ → **Adicionar à Tela de Início**.

---

## ✨ Recursos opcionais (ative quando quiser)

Os recursos abaixo funcionam pelas funções da pasta `api/` (rodam na Vercel). Sem eles, o app funciona normalmente com o banco de questões próprio, as aulas selecionadas, a autoavaliação de redação e o lembrete de calendário. A tela **Ajustes → Recursos online** mostra o que está ativo.

Para ativar, na Vercel: **Project → Settings → Environment Variables**, adicione a variável e depois faça **Redeploy**.

| Variável | Para quê | Onde conseguir |
|---|---|---|
| `ANTHROPIC_API_KEY` | Gerar questões inéditas com IA e corrigir redações no critério da banca | https://console.anthropic.com → API Keys (uso pago por consumo) |
| `YOUTUBE_API_KEY` | Mostrar a lista de vídeos com miniatura e player dentro do app | Google Cloud Console → ative a **YouTube Data API v3** → Credenciais → Chave de API (gratuita, com cota diária) |
| `APP_SENHA` | (Opcional) Exigir uma senha para usar a IA (questões e redação), se você compartilhar o link | Invente uma senha; cada pessoa digita a senha em **Ajustes** |
| `PLANILHA_WEBHOOK_URL` | Receber lista de espera, NPS, uso anônimo, cliques de preço e erros reportados numa planilha | Veja "Planilha de validação" abaixo |
| `PLANILHA_SEGREDO` | (Opcional) Senha que o script da planilha confere, para ninguém mais escrever nela | Invente uma; use a mesma no script |
| `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` | Notificações push de lembrete | Rode `npx web-push generate-vapid-keys` no computador |
| `VAPID_ASSUNTO` | Contato exigido pelo push (ex.: `mailto:seu-email@dominio.com`) | Seu e-mail de contato |
| `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` | Guardar as inscrições das notificações | https://upstash.com → crie um banco Redis grátis → aba **REST API** (ou Vercel → Storage → Upstash) |
| `CRON_SECRET` | Proteger as tarefas diárias (lembretes e atualização dos editais) | Invente um texto longo; a Vercel envia esse valor ao chamar o cron |
| `MODELO_EXTRACAO` | (Opcional) Modelo mais barato só para organizar a lista diária de editais (ex.: `claude-haiku-5-5`); o padrão é o Claude Opus 5.5 | — |
| `REQUISITOS_POR_DIA` | (Opcional) Quantos editais a IA lê por dia para o filtro por formação (padrão 8) | — |
| `MP_ACCESS_TOKEN` | Assinatura Premium pelo Mercado Pago | Mercado Pago → Suas integrações → credenciais de produção |
| `MP_WEBHOOK_SECRET` | (Recomendado) Conferir a assinatura dos avisos do Mercado Pago | Mercado Pago → Webhooks (evento "Planos e assinaturas", URL `/api/conta?acao=webhook`) |
| `PRECO_MENSAL` e `PRECO_ANUAL` | Preço do Premium em reais (ex.: `19.90` e `199.00`) | Decida com o teste de preço da lista de espera |
| `APP_URL` | Endereço público do app, para voltar do pagamento | Ex.: `https://seuapp.vercel.app` |
| `COBRANCA_ATIVA` | `1` liga os limites do plano grátis nos recursos com IA e na sincronização | — |

Dicas:
- A geração por IA usa o modelo Claude Opus 5.5 e cria até 6 questões por matéria em cada pedido (um simulado com IA gera até 30). As questões geradas ficam salvas no aparelho e passam a fazer parte do seu banco.
- Sem configurar a Vercel, também é possível colar uma chave pessoal do YouTube em **Ajustes** (fica salva só no aparelho).

### 📊 Planilha de validação (lista de espera, NPS e uso)

1. Crie uma planilha no Google Planilhas.
2. Menu **Extensões → Apps Script**, apague o conteúdo e cole o arquivo [`docs/planilha-apps-script.gs`](docs/planilha-apps-script.gs). Se usar `PLANILHA_SEGREDO`, coloque o mesmo valor na constante `SEGREDO` do script.
3. **Implantar → Nova implantação → Tipo: App da Web**; *Executar como:* você; *Quem pode acessar:* qualquer pessoa. Copie a URL gerada.
4. Na Vercel, crie `PLANILHA_WEBHOOK_URL` com essa URL e faça **Redeploy**.

Cada tipo de registro vai para uma aba (`lista_espera`, `nps`, `uso`, `evento`, `reporte`). Com isso você mede, com 30 a 50 testadores: quantos voltam no dia seguinte e na semana seguinte (aba `uso`, um registro por aparelho por dia), qual preço converte mais (aba `lista_espera`, coluna `variante`), a nota NPS e os erros de conteúdo. Enquanto o servidor não estiver configurado, o app guarda os registros numa fila no aparelho e envia depois.

### 📡 Radar de editais (atualização diária dos concursos)

Precisa de `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` e `CRON_SECRET` (o mesmo Redis gratuito das notificações).

- Todo dia às **6h (horário de Brasília)** a Vercel chama `/api/concursos?atualizar=1` (`vercel.json` → `crons`). O servidor baixa a página oficial de cada banca e compara com a da véspera: **se não mudou, a IA nem é chamada**. Se mudou, a IA organiza o texto na lista padronizada. Se o site bloquear o servidor (ou a página só aparecer com JavaScript), a IA abre a página com a ferramenta de leitura. Os diários oficiais municipais vêm da API pública do Querido Diário. Links que não sejam do site da banca são descartados. Se uma banca falhar (site fora do ar, bloqueio), a lista anterior dela é mantida e o erro aparece em **Sala de revisão → Editais**.
- O app busca a lista em `/api/concursos` (com cache de 15 minutos na Vercel) e guarda uma cópia no aparelho para funcionar sem internet. Sem a configuração, o app mostra a lista salva em 29/11/2026, copiada das páginas oficiais.
- Para atualizar na hora: **Sala de revisão → Editais → Atualizar agora** (exige `APP_SENHA` salva em Ajustes).
- **Custo:** a IA só é chamada para as páginas que mudaram desde a véspera. No pior caso (todas as 14 fontes mudando todo dia), algo entre US$ 2 e 4 por dia com o Claude Opus 5.5; com `MODELO_EXTRACAO=claude-haiku-5-5`, bem menos. Para gastar menos, tire fontes da lista `FONTES` em `src/lib/abertos.js`. **Ler edital com IA** é feito sob demanda; um edital grande (PDF de 100 páginas) custa em torno de US$ 0,50.
- As funções `concursos`, `editais` e `ia` usam até 300 s (`maxDuration`). Isso funciona com o Fluid Compute da Vercel, que já vem ligado nos projetos novos; se o deploy reclamar do limite, reduza para 60 em `vercel.json`.
- **Requisitos de formação:** às 6h30 a Vercel chama `/api/editais?requisitos=1`, que lê os editais ainda não lidos (padrão: 8 por dia, variável `REQUISITOS_POR_DIA`), começando pelos que estão com inscrições abertas, e guarda os cargos com os cursos aceitos. Custa por volta de US$ 0,20 por edital (≈ US$ 1,60 por dia no padrão). Edital que falhar é tentado de novo depois de 7 dias.
- Para incluir outra banca, acrescente em `FONTES` (`src/lib/abertos.js`) o id da banca, as páginas em que ela lista os concursos e o domínio do site.

### 🔔 Notificações de lembrete

Com as variáveis de push configuradas, o botão **Ativar notificações** aparece em *Cronograma → Lembretes*. A Vercel chama `/api/push-enviar` uma vez por dia às **19h (horário de Brasília)** (`vercel.json` → `crons`), e só envia nos dias que cada pessoa escolheu. No plano grátis da Vercel o cron roda no máximo uma vez por dia. No iPhone, as notificações só funcionam com o app instalado na Tela de Início (iOS 16.4 ou superior). Sem push, o botão **Adicionar ao calendário** cria um lembrete que repete nos dias escolhidos.

> 💼 Para uso comercial, a Vercel exige o plano **Pro** (o plano Hobby é só para uso pessoal).

---

## 🏷️ Marca

O nome e o slogan ficam em `src/marca.js`; trocar ali muda o app inteiro (cabeçalho, menu, telas). O nome do manifesto do PWA fica em `vite.config.js` e o título em `index.html`.

> ⚠️ Uma busca na web (nov/2026) encontrou o nome **"Rota da Aprovação"** já em uso por outros produtos de concursos (mentorias, plataformas e perfis em redes sociais). Antes de vender, escolha um nome próprio (sugestão sem uso encontrado na busca: **"Estação Posse"**), pesquise no INPI (https://busca.inpi.gov.br/pePI/) nas classes **41** (educação), **9** (aplicativos) e **42** (software como serviço) e registre a marca. Os nomes de bancas, órgãos, cursinhos e canais aparecem no app só como referência, com aviso de que não há vínculo com eles.

---

## 💾 Seus dados

Tudo (concursos escolhidos, progresso, simulados, cronograma, revisões, redações) fica salvo **no próprio aparelho**. Em **Ajustes** dá para **exportar e importar um backup** e levar os dados para outro celular ou computador.

---

## 🛠️ Para desenvolvedores

```bash
cd rota-aprovacao
npm install
npm run dev      # servidor local (as funções /api só rodam na Vercel ou com `vercel dev`)
npm test         # testes do banco de questões e da montagem/correção dos simulados
npm run build
```

Estrutura:
- `src/data/` — bancas (formato de prova), concursos (matérias e pesos), disciplinas/tópicos/leis e o banco de questões (`questoes/`).
- `src/lib/simulado.js` — monta a prova no formato da banca (converte questões em itens Certo/Errado para o Cebraspe, ajusta o número de alternativas) e corrige.
- `src/lib/plano.js` — progresso e priorização dos assuntos.
- `src/lib/links.js` — links de vídeos, leituras e editais.
- `src/lib/cronograma.js`, `revisao.js`, `atividade.js`, `redacao.js`, `ics.js`, `registro.js` — cronograma semanal, revisão espaçada, sequência/meta, critérios de redação, lembrete .ics e validação dos registros.
- `src/data/videos.js` — aulas selecionadas por assunto; `src/data/temas.js` — propostas de redação; `src/data/questoes/ampliacao.js` — ampliação do banco.
- `src/lib/abertos.js` — fontes oficiais, formato da lista de concursos, normalização e conversão em destino de estudo; `src/data/abertos-snapshot.js` — lista inicial.
- `src/lib/requisitos.js`, `alertas.js`, `semanal.js`, `sync.js`, `planos.js`, `textoPagina.js` — filtro por formação, alertas, simulado da semana, sincronização criptografada, limites do plano grátis e leitura do texto das páginas.
- `api/` — 9 funções da Vercel (o plano grátis aceita até 12): `ia` (questões, redação e tutor), `concursos` (lista e atualização diária), `editais` (requisitos e leitura de edital), `conta` (sincronização, Premium, assinatura e avisos do Mercado Pago), `ranking`, `push` (inscrição e envio diário), `registrar` (planilha), `videos` (YouTube) e `status`. Os arquivos com `_` no início são módulos internos.

Para adicionar questões, siga o formato descrito no topo de `src/data/questoes/portugues.js` (a 1ª alternativa é a correta; o app embaralha) e rode `npm test`.
