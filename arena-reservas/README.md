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
| **Reservar** | Escolhe o **dia**, **quanto tempo** (1h, 2h, 3h ou 4h — a arena escolhe quais tempos oferecer), quadra interna, externa ou qualquer, e o **horário**. Só aparecem horários livres, já sem as aulas fixas e os bloqueios. |
| **Confirmar e pagar** | Nome e WhatsApp, e como quer pagar: **tudo agora** ou **só o sinal** (ex.: 50%) pelo Pix. O horário fica **guardado por 15 minutos** esperando o Pix; sem pagamento, volta a ficar livre. |
| **Voucher** | Assim que o Pix é confirmado, aparece o voucher com **código** (ex.: `NB7-UH2`) e **QR Code**, dia, horário, quadra e quanto falta pagar. Dá para mandar no grupo do WhatsApp. |
| **Eventos** | Confraternização, aniversário, torneio entre amigos, evento de empresa: várias quadras e mais horas. O cliente pede, a arena confirma quadras e valor (pode dar preço de pacote) e o cliente paga o sinal para garantir. |
| **Minhas reservas** | Pelo WhatsApp: próximas e anteriores, voucher, pagar o restante, cancelar (com devolução até 24h antes). |

## 🏟️ Área da arena

O link **Área da arena** fica no rodapé do site. Pede uma senha de 4 dígitos (criada no primeiro acesso).

| Tela | Para quê |
|---|---|
| **Agenda** | As 4 quadras lado a lado, hora a hora: reservas (pago, falta pagar, aguardando Pix), eventos, aulas fixas e bloqueios, com a linha de "agora". Números do dia: reservas, ocupação, recebido e falta receber. Tocar num horário vazio lança uma **reserva feita por telefone/no balcão** ou **bloqueia** a quadra (manutenção, torneio). |
| **Conferir voucher** | A recepção digita o código (ou procura pelo nome/WhatsApp), vê se está pago e toca em **Liberar quadra**. Lista de quem chega nas próximas 2 horas e de quem está em quadra. |
| **A receber** | Quem **jogou e não pagou** (com botão **Cobrar** no WhatsApp, mensagem pronta com o Pix copia e cola), Pix esperando confirmação e devoluções a fazer. |
| **Eventos** | Pedidos para **aprovar** (escolhendo quadras e valor) ou **recusar**, com mensagem pronta para o cliente. |
| **Ajustes** | Preços (dia, noite, fim de semana; interna e externa), horários, tempos de reserva, sinal, prazo do Pix, cancelamento, **clientes que podem pagar depois**, aulas fixas, eventos, quadras, aparência. |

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
- Opcional: lembrete automático no WhatsApp 2 horas antes do jogo.

## 🛠️ Para desenvolver

```bash
cd arena-reservas
npm install
npm run dev          # abre em http://localhost:5173
npm test             # regras de preço, horários, pagamento, cancelamento e eventos
npm run build        # versão instalável (PWA) em dist/
npm run build:teste  # um arquivo só, com dados de exemplo: dist-teste/arena-reservas-teste.html
```

Na demonstração, o WhatsApp **(11) 91234-5678** é um cliente liberado para pagar depois, e **(11) 98765-4321** tem
valor em aberto (mostra o bloqueio). Em Ajustes → Dados desta demonstração dá para recarregar o exemplo ou começar do zero.

Estrutura:

```
src/
  lib/reservas.js      regras (preço, horários livres, reservar, pagar, cancelar, eventos, pendências) + testes
  lib/mensagens.js     textos do WhatsApp e Pix da reserva
  lib/pix.js           Pix copia e cola (BR Code)
  store.jsx            estado do app (no protótipo, guardado no aparelho)
  cliente/             telas do cliente: Início, Reservar, Confirmar, Pagamento, Voucher, Evento, Minhas
  arena/               área da arena: Agenda, Balcão, Conferir, Receber, Eventos, Ajustes
```
