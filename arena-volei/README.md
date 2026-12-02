# 🏐 Arena Vôlei — Sistema de gestão

Sistema de gestão para arena de vôlei de areia, feito para o **proprietário**: mensalidades com aviso de vencimento,
caixa (entradas, saídas, contas a pagar, fechamento do dia), aulas, chamada e reposições.
Funciona no celular, sem internet, e pode ser instalado na tela inicial.

> A reserva de quadras pelos clientes será um **aplicativo separado**, feito depois deste.
> Aqui o aluguel de quadra entra só como lançamento financeiro (quem alugou, quadra, dia, valor e pagamento).

---

## 🧭 Como o app é organizado

A barra de baixo tem sempre os mesmos 5 botões, com o nome escrito:

| Botão | Para quê |
|---|---|
| **Hoje** | O que fazer hoje: quem **cobrar**, o que **pagar**, as **aulas** do dia e lembretes. Cada item já tem o botão da ação (Receber, Pagar, Chamada). |
| **Alunos** | Lista de mensalistas (Ativos, Atrasados, Inativos). Tocar no aluno abre a página dele, com vencimento, pagamentos, turmas e reposições. |
| **Lançar** (botão dourado do meio) | Pergunta "O que aconteceu?": **Recebi dinheiro** (mensalidade, aluguel de quadra, aula avulsa, outra) ou **Paguei algo** (conta do mês, outra despesa). Também cadastra aluno e aula experimental. |
| **Caixa** | **Movimento** do mês (entrou, saiu, sobrou, dia a dia; toque no dia para o resumo/fechamento), **Contas a pagar** e **Relatório** (gráficos, bruto x líquido, planilha para o contador). |
| **Aulas** | Turmas e chamada, reposições, aulas avulsas/experimentais e pagamento dos professores. |

A engrenagem no topo abre os **Ajustes** (planos, regras de vencimento, taxas, senha, backup).

## 🔐 Acesso só do proprietário

- O app abre com uma **senha** de 4 a 6 números, criada no primeiro uso.
- Bloqueia sozinho depois de alguns minutos parado (5, 10, 30 min ou nunca).
- Trocar a senha ou bloquear na hora: **Ajustes → Acesso do proprietário**.

## 💳 Mensalidades: ciclo de 30 dias

- Cada pagamento vale **30 dias** (configurável). O próximo vencimento é contado **a partir do pagamento**.
  - Pagou em dia ou **adiantado**: o novo período começa no vencimento atual (o aluno não perde dias).
  - Pagou **atrasado**: o novo ciclo começa no dia do pagamento (ou mantém o ciclo original, se você preferir — em Ajustes).
- Pode receber **vários meses de uma vez** (1, 2, 3 ou 6).
- Cada aluno mostra a situação: **em dia**, **vence em X dias**, **vence hoje** ou **vencida há X dias**.
- **Avisos**: a tela Hoje mostra quantas mensalidades estão vencidas, vencem hoje e vencem nos próximos dias (antecedência configurável),
  com botões para **cobrar no WhatsApp** (mensagem pronta) e **receber**.
- Todo pagamento registra **data**, **forma** (Pix, crédito, débito, dinheiro, transferência), **valor** e **período pago**.
- **Recibo numerado** para cada recebimento, para mandar ao aluno pelo WhatsApp ou copiar.
- Apagou um pagamento lançado por engano? O vencimento do aluno volta sozinho para a data anterior.
- Aluno antigo que já pagou fora do app: no cadastro, escolha "Já está paga" e informe o próximo vencimento.

## 💰 Caixa

- **Resumo do mês**: entradas, saídas, **taxas da maquininha** e **resultado** (entradas − taxas − saídas); entradas e saídas por tipo;
  recebido por forma de pagamento com valor **bruto e líquido**; comparação dos últimos 6 meses.
- **Movimento**: tudo que entrou e saiu, dia a dia. Tocando no dia, abre o fechamento do dia por forma de pagamento.
- **Contas a pagar**: contas fixas (aluguel, luz, água, professores, contador...) com dia de vencimento, ou contas únicas.
  Aviso antes de vencer, marcação de paga (com valor real, forma e data) e o que ficou em aberto do mês anterior.
- **Para cobrar** (na tela Hoje): mensalidades vencidas, saldo de aluguéis de quadra e aulas avulsas não pagas.
- **Fechamento do dia**: quanto entrou e saiu em cada forma de pagamento, quanto de dinheiro deve estar na gaveta,
  e um resumo pronto para mandar ao sócio ou ao contador.
- **Relatório**: entradas e saídas por tipo, bruto x líquido por forma, últimos 6 meses e planilha do mês (Excel / Google Planilhas).
- **Aluguel de quadra**: lançamento com quadra, dia, horário, cliente, valor sugerido pela tabela e pagamento (tudo, sinal ou depois).

## 📲 Lembretes de vencimento com Pix

- Todo dia a tela **Hoje** monta a fila de lembretes: **antes de vencer** (uma vez), **no dia** e **depois de vencida** (repete a cada N dias).
- Cada mensagem já vai pronta, com o **Pix copia e cola** da arena no valor certo. É só tocar em "Enviar" e o WhatsApp abre com o texto; o próximo da fila aparece em seguida.
- Os textos são editáveis em **Ajustes → Lembretes de vencimento** (variáveis: `{nome}`, `{valor}`, `{vencimento}`, `{dias}`, `{arena}`).
- O app registra quem já recebeu lembrete, para não mandar duas vezes.

> Para o envio sair **sozinho**, sem tocar em nada, é preciso um serviço pago de WhatsApp (API) e um servidor ligado o tempo todo
> — o que depende dos dados estarem na nuvem.

## 💠 Pix e baixa automática pelo extrato

- Cadastre a **chave Pix da arena** em Ajustes. Ela vai nos lembretes e gera **QR Code** na página do aluno (botão "Pix"), para pagar na hora.
- **Conferir extrato do banco** (Caixa → Movimento): exporte o extrato em **OFX** no app/site do banco e abra no sistema.
  Ele lê cada Pix recebido e pagamento feito e **reconhece sozinho** de quem é (pelo valor e pelo nome que aparece no extrato):
  mensalidade, aluguel de quadra, aula avulsa ou conta a pagar. Você confere e toca em **"Dar baixa"** — tudo entra no caixa de uma vez.
- O mesmo movimento nunca é lançado duas vezes (o app guarda o código de cada movimento do extrato).

> A baixa **instantânea**, no momento em que o Pix cai, precisa de uma conta num serviço de cobrança (Mercado Pago, Asaas...) e do servidor.

## 👩‍🏫 Pagamento dos professores

- Em **Aulas → Professores**, cadastre como cada professor recebe: **por aula** ou **por hora de aula**, mais um **fixo** mensal se houver.
- O app conta as **aulas dadas no mês** pela grade das turmas (aulas canceladas não contam). Opção de contar **só as aulas com chamada feita**.
- Mostra o valor de cada um, registra o pagamento no caixa e manda o **resumo pelo WhatsApp** para o professor.

## 📊 Relatório de alunos

Em **Alunos → ícone de gráfico**: alunos ativos e a variação no mês, quem **entrou** e quem **saiu**, % de **atrasados**,
**presença** nas aulas, mensalidade média, **evolução dos últimos 6 meses**, conversão das **aulas experimentais**,
**ocupação das turmas**, alunos por plano e **aniversariantes do mês** (com mensagem de parabéns pronta).

## 🏐 Aulas

- Turmas com nível, professor, quadra, dias, horário e vagas; chamada com P/F.
- Falta gera **crédito de reposição** (validade e limite por mês configuráveis); aviso de falta antecipado libera a vaga.
- Cancelamento de aula (chuva, feriado) com reposição para a turma inteira.
- Aulas **experimentais** e **avulsas**, com conversão da experimental em mensalista.

---

## ⚠️ Onde ficam os dados

Os dados ficam **salvos no próprio aparelho**. Faça **backup** com frequência em *Ajustes → Fazer backup* e guarde o arquivo.
Para usar em mais de um aparelho ao mesmo tempo, o próximo passo é guardar os dados na nuvem (ex.: Supabase), com login por e-mail.

## 🚀 Como publicar online (grátis)

Este app fica na pasta `arena-volei` do repositório.

1. Acesse https://vercel.com e entre com sua conta do GitHub.
2. Clique em **Add New → Project** e escolha este repositório.
3. Em **Root Directory**, clique em **Edit** e escolha a pasta **`arena-volei`**.
4. Clique em **Deploy**. Em cerca de 2 minutos você terá um link do tipo `https://arena-volei.vercel.app`.

## 📱 Como instalar no celular

**Android (Chrome):** abra o link → menu (⋮) → **Adicionar à tela inicial**.
**iPhone (Safari):** abra o link → Compartilhar (□↑) → **Adicionar à Tela de Início**.

## 🧪 Primeiro uso

1. Crie a **senha do proprietário**.
2. Se quiser conhecer o app, toque em **"Ver o app com dados de exemplo"**. Depois apague em *Ajustes → Apagar todos os dados*.
3. Em **Ajustes**, confira planos, regras de vencimento, taxas da maquininha, preços e quadras.
4. Cadastre as **turmas**, os **alunos** (registrando a primeira mensalidade) e as **contas fixas** (Lançar → Paguei algo → Cadastrar conta fixa).
5. No dia a dia, abra a tela **Hoje** e use o botão **Lançar** sempre que entrar ou sair dinheiro.

---

## 🛠️ Para desenvolvedores

```bash
cd arena-volei
npm install
npm run dev          # servidor local
npm test             # testes das regras de negócio
npm run build        # versão de produção em dist/
npm run build:teste  # versão de teste num único HTML (com dados de exemplo) em dist-teste/
```

- React 18 + Vite + `vite-plugin-pwa` (offline / instalável). Ícones: `lucide-react`. Fontes: Unbounded e Manrope.
- Regras de negócio em `src/lib/domain.js` (ciclo de mensalidade, contas a pagar, fechamento, taxas, reposições), `src/lib/cobranca.js` (lembretes, extrato OFX),
  `src/lib/pix.js` (BR Code), `src/lib/professores.js` e `src/lib/relatorios.js`, com testes em `src/lib/*.test.js`.
- Estado e persistência em `src/store.jsx` (localStorage, chave `arena_volei_v3`, com migração das versões anteriores).
- Senha do proprietário em `src/lib/acesso.js` e `src/components/Bloqueio.jsx`.
- Telas em `src/screens/`, janelas de cadastro em `src/sheets/`.
