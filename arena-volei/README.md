# 🏐 Arena Vôlei — Sistema de gestão

Sistema de gestão para arena de vôlei de areia, feito para o **proprietário**: mensalidades com aviso de vencimento,
caixa (entradas, saídas, contas a pagar, fechamento do dia), aulas, chamada e reposições.
Funciona no **celular** e no **computador**, sem internet, e pode ser instalado como aplicativo nos dois.

> A reserva de quadras pelos clientes será um **aplicativo separado**, feito depois deste.
> Aqui o aluguel de quadra entra só como lançamento financeiro (quem alugou, quadra, dia, valor e pagamento).

---

## 🧭 Como o app é organizado

No celular, a barra de baixo tem sempre os mesmos 5 botões, com o nome escrito.
No computador (tela a partir de 1024 px), os mesmos itens ficam num **menu à esquerda**, com o botão **Lançar** no topo:

| Botão | Para quê |
|---|---|
| **Hoje** | O que fazer hoje: quem **cobrar**, o que **pagar**, as **aulas** do dia e lembretes. Cada item já tem o botão da ação (Receber, Pagar, Chamada). |
| **Alunos** | Lista de mensalistas (Ativos, Atrasados, Inativos). Tocar no aluno abre a página dele, com vencimento, pagamentos, turmas e reposições. |
| **Lançar** (botão do meio) | Pergunta "O que aconteceu?": **Recebi dinheiro** (mensalidade, aluguel de quadra, aula avulsa, outra) ou **Paguei algo** (conta do mês, outra despesa). Também cadastra aluno e aula experimental. |
| **Caixa** | **Movimento** do mês (entrou, saiu, sobrou, dia a dia; toque no dia para o resumo/fechamento), **Contas a pagar** e **Relatório** (gráficos, bruto x líquido, planilha para o contador). |
| **Aulas** | Turmas e chamada, reposições, aulas avulsas/experimentais e pagamento dos professores. |

A engrenagem no topo (no computador, **Ajustes** no pé do menu) abre os **Ajustes**: planos, regras de vencimento, taxas, senha,
backup e **aparência** (claro, escuro ou automático, e a cor de destaque: azul, verde, laranja, roxo ou grafite).

## 🖥️ Versão para computador

O mesmo link abre no computador com uma tela pensada para monitor:

- **Hoje** com os números do dia e do mês lado a lado (entrou hoje, resultado do mês, em atraso, contas a pagar)
  e duas colunas: o que cobrar e pagar à esquerda, aulas e lembretes à direita.
- **Alunos** em tabela (turma, mensalidade, situação, vencimento) com os botões Lembrete e Receber na própria linha.
- **Ficha do aluno** em duas colunas: vencimento e dados à esquerda, pagamentos, turmas e reposições à direita.
- **Caixa** com o resumo e os filtros fixos à esquerda e os lançamentos à direita.
- Janelas (receber, pagar, cadastrar) abrem no centro da tela; **Esc** fecha. A senha pode ser digitada no teclado.

Os dados ficam em cada aparelho: o que for lançado no computador não aparece no celular (e vice-versa) até termos a nuvem.
Use um aparelho como principal e mantenha o backup em dia.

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
  **Busca** por nome do aluno, descrição, valor ou nº do recibo, com filtros por forma de pagamento e categoria, no mês ou em todos os meses, e os totais do que foi filtrado.
- **Contas a pagar**: contas fixas (aluguel, luz, água, professores, contador...) com dia de vencimento, ou contas únicas.
  Aviso antes de vencer, marcação de paga (com valor real, forma e data) e o que ficou em aberto do mês anterior.
- **Para cobrar** (na tela Hoje): mensalidades vencidas, saldo de aluguéis de quadra e aulas avulsas não pagas.
- **Fechamento do dia**: quanto entrou e saiu em cada forma de pagamento, quanto de dinheiro deve estar na gaveta,
  e um resumo pronto para mandar ao sócio ou ao contador.
- **Relatório**: entradas e saídas por tipo, bruto x líquido por forma, últimos 6 meses, **relatório do mês em PDF** (para o contador ou o sócio)
  e planilha do mês (Excel / Google Planilhas).
- **Recibo em PDF / impressão**, com nome, CNPJ/CPF, endereço e telefone da arena (preencha em Ajustes).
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

## 🗂️ Ficha do aluno, trancamento e lista de espera

- **Ficha completa** (opcional): CPF (conferido), e-mail, contato de emergência (com botão de ligar) e **saúde**
  (lesões, alergias, remédios), que aparece em destaque no topo da ficha. A busca de alunos também acha por CPF e e-mail.
- **Trancar matrícula** (viagem, lesão...): o aluno sai das chamadas e das cobranças, e os **dias já pagos ficam guardados**.
  Ao destrancar, o vencimento passa a ser o dia da volta + os dias guardados. Com a volta prevista, o app lembra na tela Hoje.
- **Lista de espera por turma**: anote quem quer entrar numa turma cheia; quando abrir vaga, a tela Hoje avisa.
  Um toque manda a mensagem "abriu vaga" no WhatsApp e outro já matricula a pessoa.
- **Alunos faltando**: quem faltou as 3 últimas chamadas aparece na tela Hoje, com uma mensagem pronta de
  "sentimos sua falta" (quem falta seguido costuma cancelar no mês seguinte).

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

Os dados ficam **salvos no próprio aparelho** (IndexedDB do navegador, que aguenta anos de dados de uma arena grande).

- **Desfazer**: depois de excluir um aluno, pagamento, conta, turma etc., aparece o botão **Desfazer** por alguns segundos.
- **Cópias automáticas**: o app guarda sozinho uma cópia por dia dos últimos 14 dias (*Ajustes → Dados e backup → Cópias automáticas*),
  para voltar atrás se algo foi apagado ou lançado errado.
- **Backup**: faça em *Ajustes → Fazer backup* e guarde o arquivo fora do celular. A tela Hoje lembra quando passar de 7 dias sem backup.
- Com o app aberto em duas abas do mesmo aparelho, as duas ficam sincronizadas.
Para usar em mais de um aparelho ao mesmo tempo, o próximo passo é guardar os dados na nuvem (ex.: Supabase), com login por e-mail.

## 🚀 Como publicar online (grátis)

Este app fica na pasta `arena-volei` do repositório.

1. Acesse https://vercel.com e entre com sua conta do GitHub.
2. Clique em **Add New → Project** e escolha este repositório.
3. Em **Root Directory**, clique em **Edit** e escolha a pasta **`arena-volei`**.
4. Clique em **Deploy**. Em cerca de 2 minutos você terá um link do tipo `https://arena-volei.vercel.app`.

## 📱 Como instalar no celular e no computador

**Android (Chrome):** abra o link → menu (⋮) → **Adicionar à tela inicial**.
**iPhone (Safari):** abra o link → Compartilhar (□↑) → **Adicionar à Tela de Início**.
**Computador (Chrome ou Edge):** abra o link → clique no ícone de instalar na barra de endereço (ou menu ⋮ → **Instalar o app**).
O app ganha atalho na área de trabalho e abre em janela própria, como um programa.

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
- Estado em `src/store.jsx`; persistência em `src/lib/armazenamento.js` (IndexedDB com cópia diária, e localStorage `arena_volei_v3` como reserva
  e migração das versões anteriores). Impressão/PDF em `src/lib/impressao.js`.
- `src/lib/volume.test.js` confere o desempenho com 600 alunos e mais de 15 mil lançamentos.
- Senha do proprietário em `src/lib/acesso.js` e `src/components/Bloqueio.jsx`.
- Telas em `src/screens/`, janelas de cadastro em `src/sheets/`.
