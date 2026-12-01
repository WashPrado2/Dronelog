# 🏐 Arena Vôlei — Gestão e reservas para arena de vôlei de areia

App para celular (funciona offline e pode ser instalado na tela inicial) para administrar uma arena de vôlei de areia:
aulas dos mensalistas, reposições, aulas experimentais e avulsas, aluguel das quadras e o financeiro.

Já vem configurado com **4 quadras de areia — 2 cobertas e 2 externas**. Nomes, preços e regras podem ser alterados em **Ajustes** (engrenagem no topo).

---

## 🔐 Dois apps separados

| | App da arena | Página de reservas |
|---|---|---|
| Endereço | `https://sua-arena.vercel.app/` | `https://sua-arena.vercel.app/reservar/` |
| Quem usa | Só o proprietário (abre com **senha**) | Qualquer cliente |
| O que mostra | Agenda, aulas, reposições, alunos, caixa, ajustes | Quadras, preços e **horários livres** |
| O que faz | Tudo | Só reserva e paga |

- A página de reservas é um **app à parte**: o código dela não tem nenhuma tela da arena (nem caixa, nem alunos) e não tem botão para entrar no app da arena.
- O cliente só recebe a "vitrine": nome da arena, quadras, preços, regras e os horários ocupados (quadra, início e fim — **sem nome de quem reservou e sem valores pagos**). Há um teste automático que garante isso.
- O cliente só consegue **criar um pedido de reserva**. A arena recalcula o preço e recusa o pedido se o horário já estiver ocupado.
- O app da arena pede a **senha do proprietário** (4 a 6 números) ao abrir, bloqueia sozinho depois de alguns minutos parado e tem botão de cadeado para bloquear na hora.

> Nesta versão os dados ficam no aparelho, então a página de reservas só enxerga a vitrine quando aberta no mesmo navegador do app da arena.
> Para os clientes reservarem do celular deles, o próximo passo é o servidor na nuvem (ver "Para ativar cartão e confirmação automática").
> Lá, a separação passa a ser garantida pelo próprio servidor: a página pública só tem permissão para ler os horários ocupados e criar pedidos; o resto exige o login do proprietário.

## ✅ O que o app faz

### Agenda das quadras
- Grade do dia com as 4 quadras lado a lado: aulas (azul-esverdeado) e aluguéis (areia).
- Aluguel ainda não pago aparece listrado.
- Toque num horário vazio para alugar; toque numa aula para fazer a chamada.
- Faixa da semana com pontinhos mostrando quantos aluguéis há em cada dia (ótimo para ver o fim de semana).

### Aluguel de quadras
- Cliente, telefone, data, horário, duração e quadra.
- **Preço sugerido automaticamente** pela tabela (coberta/externa × semana/fim de semana), podendo alterar.
- **Bloqueia choque de horário** com outro aluguel ou com aula, e mostra quais quadras estão livres.
- **Horário fixo semanal** (ex.: todo sábado às 8h por 8 semanas), pulando datas que já estiverem ocupadas.
- Sinal/pagamento antecipado, pagamento em partes e controle do que falta receber.
- Botão para enviar a confirmação da reserva pelo **WhatsApp**.

### Aulas dos mensalistas
- Turmas com nível, professor, quadra, dias da semana, horário e número de vagas.
- **Chamada** com um toque (P / F) e botão "Todos presentes".
- Cancelar uma aula (chuva nas quadras externas, feriado...) e dar crédito de reposição para a turma inteira.

### Reposição de aula
- Marcou **F** na chamada → o aluno ganha automaticamente um **crédito de reposição** (validade configurável, padrão 30 dias).
- Aluno avisou antes que vai faltar? Registre o aviso: a falta já fica marcada e o crédito disponível.
- Para agendar, o app lista as aulas disponíveis até o fim da validade, de preferência do mesmo nível, mostrando as vagas
  (quem avisou que vai faltar libera a vaga).
- Limite de reposições por mês (opcional), créditos que vencem e histórico.
- Na chamada da aula, aparece quem está repondo nela, e dá para encaixar um aluno com reposição pendente.

### Aula experimental e aula avulsa
- Agendamento numa turma e data, valor (experimental pode ser grátis) e "como conheceu a arena".
- Presença, pagamento e mensagem de confirmação/retorno pelo WhatsApp.
- **Converter a experimental em mensalista** com os dados já preenchidos.
- Indicadores do mês: quantas experimentais, quantos vieram e quantos se matricularam.

### Alunos e mensalidades
- Cadastro com plano (1x, 2x, 3x por semana...), turmas, valor com desconto e dia de vencimento.
- Gera as mensalidades do mês com um toque; mostra pagas, a vencer e **atrasadas**.
- Cobrança pelo WhatsApp com mensagem pronta.
- Ficha do aluno: frequência dos últimos 30 dias, reposições e histórico de mensalidades.

### Financeiro
- Entradas, saídas e saldo do mês.
- Todo recebimento (mensalidade, aluguel, aula) entra no financeiro automaticamente.
- Despesas da arena: professores, aluguel do imóvel, energia, água, manutenção da areia e redes, material etc.
- Gráficos por tipo de entrada/saída, por forma de pagamento (Pix, dinheiro, cartão) e comparação dos últimos 6 meses.
- Lista do que ainda falta receber (inclusive atrasados de meses anteriores).
- Exporta os lançamentos do mês em planilha (CSV, abre no Excel / Google Planilhas).

### Reserva online pelo cliente
- Página pública em **`/reservar/`** (ex.: `https://sua-arena.vercel.app/reservar/`). Copie o link em *Ajustes → Reservas online* e coloque no Instagram e no WhatsApp.
- O cliente escolhe o **dia**, a **duração**, vê só os **horários livres**, escolhe a **quadra** (com o preço) e informa nome e WhatsApp.
- **Pix:** o app gera o QR Code e o "copia e cola" no padrão do Banco Central, direto na **chave Pix da arena** (sem taxa de intermediário).
  O horário fica separado por alguns minutos (configurável) esperando o pagamento; a arena confirma no app quando o dinheiro cai.
- Pode cobrar o **valor total** ou só um **sinal** (%), com antecedência mínima e limite de dias à frente.
- A reserva aparece na agenda da arena como "Pix pendente" e, depois de confirmada, entra no caixa automaticamente.
- **Cartão e confirmação automática do Pix** dependem de uma conta num serviço de pagamentos (ex.: Mercado Pago) ligada a um servidor — ver abaixo.

### Tela inicial
- O que acontece hoje na arena, resumo do mês e alertas: mensalidades atrasadas, aluguéis jogados e não pagos,
  reposições para agendar, experimentais para dar retorno e reservas do próximo fim de semana.

---

## ⚠️ Importante: onde ficam os dados

Nesta versão os dados ficam **salvos no próprio aparelho** (no navegador). Isso significa:

- Funciona sem internet e não tem custo de servidor.
- **Cada celular tem os seus próprios dados.** Se a recepção e o dono usarem celulares diferentes, um não vê o que o outro lançou.
- Faça **backup** com frequência em *Ajustes → Fazer backup* e guarde o arquivo (Drive, e-mail, WhatsApp).
  Para passar para outro aparelho, use *Restaurar* nele.

Se mais de uma pessoa precisar lançar ao mesmo tempo, o próximo passo é ligar o app a um banco de dados na nuvem
(por exemplo Supabase ou Firebase, que têm plano gratuito). O código já está organizado para essa troca.

---

## 💳 Para ativar cartão e confirmação automática

Hoje o Pix cai direto na chave da arena e a confirmação é feita no app. Para o cliente pagar com **cartão** e a reserva
se confirmar **sozinha** quando o pagamento for aprovado, faltam duas peças:

1. **Banco de dados na nuvem** (ex.: Supabase, plano gratuito): para a reserva feita no celular do cliente aparecer na hora no celular da arena.
2. **Conta num serviço de pagamentos** (ex.: Mercado Pago, Asaas, Pagar.me) em nome da arena (CPF ou CNPJ). O app abre o checkout seguro
   deles para cartão, e eles avisam o servidor quando o pagamento é aprovado. Cada serviço cobra uma taxa por transação.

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

Na primeira vez, o app oferece **"Ver o app com dados de exemplo"**, com turmas, alunos, aluguéis e lançamentos fictícios para você conhecer tudo.
Depois é só ir em *Ajustes → Apagar todos os dados* e começar com os dados reais:

1. Ajuste nome da arena, quadras, preços, planos e regras de reposição em **Ajustes**.
2. Cadastre as **turmas**.
3. Cadastre os **alunos** e coloque cada um na sua turma.
4. Use o botão **+ Novo** para alugar quadras, agendar experimentais/avulsas e lançar despesas.

---

## 🛠️ Para desenvolvedores

```bash
cd arena-volei
npm install
npm run dev      # servidor local
npm test         # testes das regras de negócio
npm run build    # versão de produção em dist/
npm run build:teste  # versões de teste (app da arena e página de reservas) em dist-teste/
```

- React 18 + Vite + `vite-plugin-pwa` (offline / instalável). Ícones: `lucide-react`.
- Regras de negócio (pagamentos, conflitos de quadra, reposições, mensalidades) em `src/lib/domain.js`, com testes em `src/lib/domain.test.js`.
- Estado e persistência em `src/store.jsx` (localStorage, chave `arena_volei_v1`) — é o ponto a trocar para usar um banco na nuvem.
- Telas em `src/screens/`, janelas de cadastro em `src/sheets/`.
- Página pública em `src/publico/` (entrada `reservar/index.html`), conversando com a arena só por `src/lib/canal-reservas.js` (vitrine e pedidos).
