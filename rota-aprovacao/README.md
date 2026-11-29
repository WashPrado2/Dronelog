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

O app já vem com um **banco próprio de ~210 questões comentadas** (19 matérias), escritas para o app no estilo das bancas, com a base legal no comentário.

> ⚠️ A banca e a distribuição das matérias seguem o **último edital** de cada concurso. Quando sair edital novo, troque a banca na tela do concurso. Confira sempre o edital oficial e a lei atualizada.

---

## 🚀 Como publicar online (grátis, na Vercel)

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

Os dois recursos abaixo funcionam pelas funções da pasta `api/` (rodam na Vercel). Sem eles, o app funciona normalmente com o banco de questões próprio e os atalhos de busca.

Para ativar, na Vercel: **Project → Settings → Environment Variables**, adicione a variável e depois faça **Redeploy**.

| Variável | Para quê | Onde conseguir |
|---|---|---|
| `ANTHROPIC_API_KEY` | Gerar questões inéditas com IA no estilo da banca | https://console.anthropic.com → API Keys (uso pago por consumo) |
| `YOUTUBE_API_KEY` | Mostrar a lista de vídeos com miniatura e player dentro do app | Google Cloud Console → ative a **YouTube Data API v3** → Credenciais → Chave de API (gratuita, com cota diária) |
| `APP_SENHA` | (Opcional) Exigir uma senha para gerar questões com IA, se você compartilhar o link | Invente uma senha; cada pessoa digita a senha em **Ajustes** |

Dicas:
- A geração por IA usa o modelo Claude Opus 5.5 e cria até 6 questões por matéria em cada pedido (um simulado com IA gera até 30). As questões geradas ficam salvas no aparelho e passam a fazer parte do seu banco.
- Sem configurar a Vercel, também é possível colar uma chave pessoal do YouTube em **Ajustes** (fica salva só no aparelho).

---

## 💾 Seus dados

Tudo (concursos escolhidos, progresso, simulados) fica salvo **no próprio aparelho**. Em **Ajustes** dá para **exportar e importar um backup** e levar os dados para outro celular ou computador.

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
- `api/` — funções da Vercel: `gerar-questoes` (Claude), `videos` (YouTube) e `status`.

Para adicionar questões, siga o formato descrito no topo de `src/data/questoes/portugues.js` (a 1ª alternativa é a correta; o app embaralha) e rode `npm test`.
