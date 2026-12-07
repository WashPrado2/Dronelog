# 🏐 Arena Vôlei — Reserva de quadras

Aplicativo para os **clientes da arena reservarem quadra**, pagarem pelo **Pix** e receberem um **voucher** para mostrar
na recepção. Tem também a **área da arena** (com senha), onde a equipe vê a agenda, confere vouchers, libera a quadra,
recebe o restante e aprova eventos.

Funciona no **celular** e no **computador** e pode ser instalado como aplicativo. É separado do sistema de gestão
(`arena-volei/`).

> **Esta versão é um protótipo para apresentar.** As reservas ficam guardadas só no aparelho onde foram feitas e o
> pagamento do Pix é simulado por um botão. Para uso de verdade, veja [O que falta para a versão final](#-o-que-falta-para-a-versão-final).

---

## 👤 O que o cliente faz

| Tela | Para quê |
|---|---|
| **Início** | Mapa das 4 quadras (2 internas, 2 externas) com o que está livre agora, horários livres do dia, como funciona, tabela de preços. |
| **Reservar** | Escolhe **só uma vez** ou **toda semana** (horário fixo), o **dia**, **quanto tempo** (1h, 2h, 3h ou 4h — a arena escolhe quais tempos oferecer), quadra interna, externa ou qualquer, e o **horário**. Só aparecem horários livres, já sem as aulas fixas e os bloqueios; os horários em promoção aparecem com o preço riscado. Horário lotado tem o botão **Avise-me** (lista de espera). |
| **Confirmar e pagar** | Nome e WhatsApp, e como quer pagar: **tudo agora**, **só o sinal** (ex.: 50%) ou **dividir entre os jogadores**, pelo Pix. Pode alugar **bola** e usar o **crédito** que tiver. O horário fica **guardado por 15 minutos** esperando o Pix; sem pagamento, volta a ficar livre. |
| **Voucher** | Assim que o Pix é confirmado, aparece o voucher com **código** (ex.: `NB7-UH2`) e **QR Code**, dia, horário, quadra e quanto falta pagar. Dá para mandar no grupo do WhatsApp, abrir o **Como chegar** e **remarcar**. Na reserva dividida, mostra quem já pagou a sua parte. |
| **Eventos** | Confraternização, aniversário, torneio entre amigos, evento de empresa: várias quadras e mais horas, com **churrasqueira, mesas e som** se quiser. O cliente pede, a arena confirma quadras e valor (pode dar preço de pacote) e o cliente paga o sinal para garantir. |
| **Minhas reservas** | Pelo WhatsApp: próximas e anteriores, voucher, pagar o restante, remarcar, cancelar (com devolução até 24h antes, ou como crédito), **crédito** e extrato, **horário fixo** (conta do mês, avisar folga) e **lista de espera**. |
| **Pacotes de crédito** | Paga R$ 450 e ganha R$ 500 para gastar em reservas (os valores a arena define). |

## 🏟️ Área da arena

O link **Área da arena** fica no rodapé do site. Pede uma senha de 4 dígitos (criada no primeiro acesso).

| Tela | Para quê |
|---|---|
| **Agenda** | As 4 quadras lado a lado, hora a hora (no celular, uma quadra por vez): reservas (pago, falta pagar, aguardando Pix), horários fixos, eventos, aulas fixas e bloqueios, com a linha de "agora". Números do dia: jogos, ocupação, recebido e falta receber. Tocar num horário vazio lança uma **reserva feita por telefone/no balcão**, um **horário fixo** ou **bloqueia** a quadra. Na reserva: **Não veio**, remarcar, virar crédito. Botão **Choveu?** fecha as externas por chuva e avisa os clientes. |
| **Conferir voucher** | A recepção digita o código (ou procura pelo nome/WhatsApp), vê se está pago e toca em **Liberar quadra**. Lista de quem chega nas próximas 2 horas e de quem está em quadra. |
| **A receber** | Quem **jogou e não pagou** e **horários fixos com mensalidade atrasada** (com botão **Cobrar** no WhatsApp, mensagem pronta com o Pix copia e cola), Pix esperando confirmação (reservas, fixos e pacotes) e devoluções a fazer. |
| **Fixos e eventos** | **Horários fixos** (novo fixo, mensalidades, folgas, encerrar), **pedidos de evento** para aprovar ou recusar, e a **lista de espera** com aviso pelo WhatsApp quando um horário abre. |
| **Clientes** | Todos os clientes com reservas, fixos, crédito, faltas e o que devem. Dá para **vender pacote**, **ajustar crédito** e liberar para pagar depois. |
| **Ajustes** | Preços (dia, noite, fim de semana; interna e externa), **promoções** de horário vazio e de **última hora**, horário fixo (desconto), **pacotes de crédito**, regras de dividir, faltas e chuva, **aluguel de bola, churrasqueira, mesas e som**, horários, tempos de reserva, sinal, prazo do Pix, cancelamento, clientes que podem pagar depois, aulas fixas, eventos, quadras, aparência. |

## ✨ Para encher a agenda e diminuir faltas

| Recurso | Como funciona |
|---|---|
| **Horário fixo semanal** | O mesmo horário toda semana (ex.: toda segunda às 19h), pago por mês com **10% de desconto**. O primeiro mês é pago pelo Pix para garantir; depois o cliente recebe a conta de cada mês. Pode avisar **folga** (o jogo sai da conta) e a arena cobra a mensalidade atrasada em um toque. Quem deve o fixo não libera a quadra sem acertar. |
| **Dividir o pagamento** | Quem reserva paga a sua parte e manda o Pix da cota no grupo. O voucher mostra **quantos já pagaram**; o que faltar é pago no dia. |
| **Chuva nas externas** | A arena toca em **Choveu?**, escolhe quadras e horário, e as reservas afetadas podem **remarcar sem custo** ou virar **crédito**. Nos horários fixos, o jogo sai da conta do mês. |
| **Lista de espera** | Horário lotado mostra **Avise-me**. Quando alguém cancela, a arena vê a fila e avisa pelo WhatsApp; o cliente também vê em Minhas reservas que a vaga abriu. |
| **Pacote de crédito** | Em vez de "pacote de horas", o cliente compra **crédito em reais** (paga R$ 450, ganha R$ 500). Assim o desconto vale igual para qualquer horário, mesmo com preços diferentes de dia, noite e fim de semana. Cancelamentos e chuva também podem virar crédito. |
| **Promoções** | Desconto em horários vazios (ex.: manhã de semana −20%) e **última hora** (horário livre que começa nas próximas horas sai mais barato). |
| **Não compareceu** | A recepção marca **Não veio**. Quem falta **2 vezes em 90 dias** sem avisar passa a pagar a reserva inteira na hora. |
| **Aluguel e extras** | Bola na reserva; churrasqueira, mesas e som no evento. Os itens e preços ficam em Ajustes. |

## 💳 Pagar depois do jogo: como fica eficaz

Muita gente quer pagar só depois de jogar. Para não virar calote, o app combina quatro regras (todas ligáveis em Ajustes):

1. **Sinal pelo Pix.** O padrão é pagar ao menos o sinal (50%) para garantir o horário; o resto é pago no dia.
   Quem não paga nada não segura a quadra.
2. **Pagar depois só para clientes de confiança.** A arena cadastra o WhatsApp de quem pode reservar sem pagar antes
   (os frequentadores de sempre). Só eles veem a opção "Pagar depois do jogo".
3. **Quem deve não reserva de novo.** Se a pessoa jogou e ficou devendo, o site mostra o valor em aberto e o Pix para
   quitar; só depois libera nova reserva.
4. **Cobrança em um toque.** Em **A receber**, o botão **Cobrar** abre o WhatsApp com a mensagem e o Pix copia e cola do valor exato.

**Cartão de crédito como garantia (próximo passo).** Com uma conta da arena no **Mercado Pago** ou no **Asaas**, dá para
fazer a **pré-autorização** (caução): o cartão do cliente fica reservado no valor da quadra e a cobrança só acontece
depois do jogo — ou não acontece, se ele pagar no local. No protótipo a opção aparece como "Cartão de crédito · Em breve".

## 🚀 O que falta para a versão final

Só depois da autorização do dono da arena, e tudo em nome dela:

- **Servidor com os dados da arena** — para clientes e equipe verem a mesma agenda em qualquer aparelho e não haver duas
  reservas no mesmo horário. As regras já estão prontas em `src/lib/reservas.js` (funções puras) para rodar lá.
- **Conta de pagamento da arena** (banco com API Pix, Mercado Pago ou Asaas) — o Pix passa a ser gerado com o valor e o
  código da reserva, e a confirmação chega sozinha (webhook): o voucher sai na hora, sem ninguém conferir extrato.
- **Cartão com pré-autorização** pela mesma conta, para quem paga depois.
- **Recuperar a senha da área da arena** pelo e-mail da arena, e um login para cada pessoa da equipe.
- **Avisos automáticos no WhatsApp** (lembrete antes do jogo, vaga aberta na lista de espera, chuva, mensalidade do
  fixo) — no protótipo, a arena manda em um toque com a mensagem pronta.

## 🛠️ Para desenvolver

```bash
cd arena-reservas
npm install
npm run dev          # abre em http://localhost:5173
npm test             # regras de preço, horários, pagamento, fixos, crédito, chuva, faltas e eventos
npm run build        # versão instalável (PWA) em dist/
npm run build:teste  # um arquivo só, com dados de exemplo: dist-teste/arena-reservas-teste.html
```

WhatsApps da demonstração (use em **Minhas reservas** ou na hora de reservar):

| WhatsApp | O que mostra |
|---|---|
| (11) 91234-5678 | cliente liberado para pagar depois do jogo |
| (11) 98765-4321 | valor em aberto (bloqueia nova reserva até pagar) |
| (11) 97654-3210 | crédito de pacote |
| (11) 94777-6655 | duas faltas: paga a reserva inteira na hora |
| (11) 98123-4567 | horário fixo toda semana |
| (11) 96321-7654 | reserva dividida entre os jogadores, numa quadra externa |

A senha da área da arena é criada no primeiro acesso. Em Ajustes → Dados desta demonstração dá para recarregar o
exemplo ou começar do zero.

Estrutura:

```
src/
  lib/reservas.js      regras (preço, promoções, horários livres, reservar, pagar, cancelar, remarcar, dividir,
                       horário fixo, crédito e pacotes, chuva, faltas, lista de espera, eventos, pendências) + testes
  lib/mensagens.js     textos do WhatsApp e Pix (reserva, fixo, pacote, espera, chuva)
  lib/pix.js           Pix copia e cola (BR Code)
  store.jsx            estado do app (no protótipo, guardado no aparelho)
  cliente/             telas do cliente: Início, Reservar, Confirmar, Fixo, Pagamento, Voucher, Pacotes, Evento, Minhas
  arena/               área da arena: Agenda, Balcão, Conferir, Receber, FixoArena, Grupos (fixos, eventos,
                       espera), Eventos, Clientes, Ajustes
```
