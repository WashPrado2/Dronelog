# VIAZ — seu copiloto de estrada

Aplicativo de GPS feito para quem pega estrada no Brasil, de carro, moto, caminhão ou ônibus.
Você digita o destino (ex.: **Campo Grande → Palmas**) e ele monta a viagem inteira:

- **Copiloto de viagem:** escolha a hora de saída (“sair às 5h”) e o VIAZ monta o roteiro: onde **abastecer**, onde **almoçar**,
  onde **descansar** e onde **dormir**, com horário de cada parada. A **chegada prevista já conta as paradas**, e você vê
  quanto vai custar (combustível, pedágios, refeições e hotel, total e por pessoa).
- **As 3 melhores rotas** lado a lado: tempo, chegada com paradas, distância, pedágio, radares, trechos ruins, **risco de acidentes** e **custo de combustível**.
- **Postos mais baratos no caminho** (preços da ANP e preços informados pelos usuários) e um **plano de abastecimento**.
- **Estrada mais segura:**
  - **Trechos perigosos** a partir dos acidentes registrados pela **PRF** nos últimos 3 anos, com o tipo de acidente mais comum e uma dica. O app avisa por voz antes de cada um.
  - **Clima no caminho**, na hora em que você vai passar por cada trecho (chuva, neblina, vento), e **clima onde você está agora**:
    se estiver chovendo ou for chover na próxima hora, o app mostra na tela inicial e avisa por voz durante a viagem.
  - **SOS:** atalhos para 191 (PRF), 192, 193 e 190, envio da sua localização para um contato e hospitais mais perto.
  - **Compartilhar viagem** com a família, por WhatsApp ou com link ao vivo.
- **Funciona sem sinal:** baixe o mapa da rota antes de sair. A rota, a voz e os alertas ficam no celular. O app mostra onde provavelmente
  vai faltar sinal, e a viagem fica salva para continuar se o app fechar.
- **Buraco detectado automaticamente** com o celular preso no suporte (veja abaixo como funciona).
- **Modo caminhoneiro:**
  - **Lei do Caminhoneiro (Lei 13.103/2015)** no roteiro: até 5h30 dirigindo sem parar, pausa de 30 min e 11 h de descanso por dia.
  - **Contador de jornada** durante a viagem, com aviso antes do limite.
  - **Pedágio por eixo** (eixo suspenso não paga), **balanças**, **viadutos baixos** e **pontes com limite de peso** para a altura e o peso do seu caminhão.
  - **Pátios e postos para pernoite**, e custo por km.
- **Radares e velocidade:**
  - **1.254 radares oficiais da ANTT** nas rodovias federais concedidas, com o **sentido** (só avisa os do seu lado da pista),
    o limite para carro e para veículo pesado e se é lombada eletrônica. Nas demais estradas, os radares do OpenStreetMap.
  - Aviso com antecedência que cresce com a velocidade (300 m a 1 km), bipe ao passar pelo radar e aviso de excesso confirmado em duas leituras do GPS.
  - **Placa de limite** sempre na tela. Onde não há placa cadastrada, o app mostra o limite do **CTB (art. 61)** para aquele tipo de rodovia, marcado como “estimado”.
  - **Buracos, blitz, acidentes e obras** informados pela comunidade.
- **Estradas de terra e balsas:** o app mostra quantos km de terra a rota tem, onde há **balsa** (com o tempo da travessia) e avisa por voz antes.
  No planejador há os botões **Evitar: Pedágio · Balsa · Terra**.
- **Navegação por voz** em português, curva a curva, com recálculo automático. Três modos, trocados com um toque durante a viagem:
  **Tudo**, **Só alertas** (radar, perigo, clima, paradas, sem as curvas) e **Mudo** (cala na hora, inclusive o bipe).
- **Seu ícone no mapa:** seta, carro ou caminhão (em Ajustes → Meu veículo).
- **Tipos de mapa:** mapa, satélite, híbrido e relevo. **Cores do app:** Dia (claro) e Noite (preto), ou automático pelo horário (noite das 18h às 6h).

Funciona no navegador do celular e pode ser **instalado como aplicativo** (PWA), com ícone na tela inicial.

---

## Fase de testes com amigos

- **Guia de boas-vindas** na primeira vez que a pessoa abre o app: liberar a localização (com o passo a passo do iPhone e do Android
  se ela negar sem querer), instalar na tela inicial, testar com **Simular** e o que observar na estrada. Volta em **Ajustes → Ver o guia de novo**.
- **🧪 Contar um problema ou ideia** (na tela inicial e em Ajustes): a pessoa escreve o que aconteceu e o app abre o **WhatsApp**
  com a mensagem pronta, já com a versão, o modelo do celular, a rota e os últimos erros registrados (sem a localização exata).
  - Para os relatos irem direto para você: na Vercel, *Settings → Environment Variables*, crie `VITE_FEEDBACK_WHATSAPP`
    com o seu número só com dígitos (ex.: `5567999999999`) e faça um novo deploy. Sem isso, o WhatsApp pede para a pessoa escolher o contato ou o grupo.
- **Versão** aparece em Ajustes (data do build e código do commit), para saber se a pessoa está com a versão nova.
- **Se uma tela travar**, aparece “Ops! O VIAZ travou” com **Recarregar** e **Contar o que aconteceu**, em vez da tela branca.
- **Se o servidor de rotas cair**, o app tenta sozinho o segundo servidor (Valhalla).
- O **detector automático de buracos** vem desligado (está em teste); quem quiser liga em Ajustes.

## App Android (funciona com a tela bloqueada)

Além do site, o VIAZ tem um **app Android** para a fase de testes. A diferença: com a tela bloqueada ele continua com o GPS,
a voz e os alertas (aparece “VIAZ navegando” nas notificações), como o Waze e o Google Maps.

- **Baixar:** <https://github.com/WashPrado2/Dronelog/releases/download/android-teste/VIAZ-teste.apk>
  (abra no celular Android, toque no arquivo e permita instalar desta fonte). As novas versões instalam por cima.
- O GitHub gera o app sozinho, de graça, a cada atualização na branch `main` (`.github/workflows/android.yml`).
- Por dentro é o mesmo VIAZ do site (Capacitor), com o GPS em segundo plano, a voz do próprio celular e a tela sempre acesa durante a navegação.
- A chave de assinatura `android/app/viaz-teste.keystore` é **só para os testes**. Para a Play Store, gere uma chave nova e guarde fora do GitHub.
- iPhone: precisa da conta de desenvolvedor da Apple (US$ 99 por ano). Até lá, quem tem iPhone usa o site com a tela ligada.

## Como testar na rua

1. Escolha o destino. A aba **Viagem** abre com o roteiro. Toque em **qui 05:00** (ou no horário que quiser) para ver as paradas mudarem.
   Arraste a barrinha do painel para cima (ver tudo) ou para baixo (ver mais mapa). As abas são **Viagem**, **Combustível**, **Segurança** e **Rota**.
2. Em **Ajustes ⚙️ → Meu veículo**, escolha o seu (para caminhão: eixos, altura e peso). Em **Ajustar paradas, pessoas e custos** mude
   quantas pessoas vão, o intervalo das pausas, a hora de dormir e os preços de refeição, hotel e pedágio.
3. Antes de sair, no Wi-Fi: **Viagem → Baixar mapa da rota**.
4. **▶ Simular** percorre a rota sozinho, para você ver os avisos sem sair de casa. **Iniciar navegação** usa o GPS de verdade.
5. Detector de buracos: deixe o celular **preso no suporte** (não solto no banco nem na mão). Em **Ajustes → Detector automático de buracos → Testar o sensor agora**
   você vê se ele está firme. No iPhone o app pede permissão do sensor de movimento ao iniciar a navegação.
6. No fim da viagem o app mostra os impactos fortes que sentiu, e você confirma quais eram buracos.
7. Toque no horário de chegada na tela de navegação para alternar entre **com paradas** e **sem paradas**.

### Como o detector de buracos evita alarme falso

Um solavanco só vira **suspeita** se tudo isto for verdade ao mesmo tempo:

1. O celular está firme no suporte há pelo menos 3 s.
2. Ninguém tocou na tela nos últimos 3 s.
3. Você está a mais de 20 km/h.
4. O impacto é vertical e forte: passa de 5 vezes a vibração normal da pista naquele momento, e o limite sobe com a velocidade.
5. O impacto não aconteceu perto de lombada, pedágio ou redutor conhecido.

A suspeita só vira **alerta no mapa** quando o mesmo buraco é sentido de novo em outra passagem, ou quando você confirma no fim da viagem.
O celular também mede a trepidação a cada 200 m e marca trechos de **pista ruim**.

---

## Como publicar (Vercel)

O arquivo `vercel.json` na raiz diz ao Vercel para construir a pasta **`viaz`**. Os projetos do Vercel ligados a este repositório
montam o app sozinhos a cada envio; o link aparece no GitHub, ao lado do último commit (ícone ✓ → *Details*).

> Os links de teste (*Preview*) do Vercel pedem login por padrão. Para abrir no celular sem login:
> Vercel → projeto → **Settings → Deployment Protection** → em **Vercel Authentication** escolha **Disabled** → **Save**.

Para ter um endereço próprio e fixo: <https://vercel.com> → **Add New → Project** → repositório **Dronelog** →
**Root Directory: `viaz`** → **Deploy**.

### Instalar no celular

- **Android (Chrome):** abra o endereço → menu ⋮ → **Instalar aplicativo**.
- **iPhone (Safari):** abra o endereço → botão Compartilhar → **Adicionar à Tela de Início**.
- Permita o acesso à **localização** (e, no iPhone, ao **movimento** para o detector de buracos).

---

## Dados que se atualizam sozinhos (GitHub Actions)

| Automação | Quando | O que faz |
|---|---|---|
| **Atualizar preços ANP** | todo sábado | Baixa o levantamento semanal de preços da ANP (`public/data/anp/`). |
| **Atualizar dados de segurança** | dia 9 de cada mês | Baixa os acidentes da PRF (últimos 3 anos), as praças de pedágio e os radares da ANTT (`public/data/prf/`, `public/data/pedagios.json`, `public/data/radares.json`). |

Para ativar: no GitHub, aba **Actions** → *I understand my workflows, go ahead and enable them* → escolha a automação → **Run workflow**.
As automações só rodam a partir da branch principal do repositório.

O app já vem com os dados de **jan/2024 a out/2026** da PRF (206.943 acidentes, 1.288 trechos críticos) as 289 praças de pedágio ativas e os 1.254 radares ativos da ANTT.

No computador: `cd viaz && npm install && npm run atualizar-precos` ou `npm run atualizar-seguranca`.

---

## Opcionais (deixam o app mais completo)

Tudo funciona sem cadastro. Estes extras são gratuitos e podem ser colados em **Ajustes ⚙️** (ou como variáveis no Vercel, veja `.env.example`):

| Extra | Para que serve | Onde conseguir |
|---|---|---|
| **Chave TomTom** (`VITE_TOMTOM_KEY`) | Trânsito em tempo real e rotas que desviam de congestionamento | <https://developer.tomtom.com> → plano gratuito |
| **Supabase** (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) | **Alertas compartilhados** entre todos (buraco, blitz, radar móvel…) e **link ao vivo** para a família acompanhar a viagem | <https://supabase.com> → crie um projeto → *SQL Editor* → cole o SQL do botão **Copiar SQL das tabelas** em Ajustes |

Sem o Supabase, os alertas ficam **só no seu aparelho**, e o compartilhamento de viagem manda a posição e a chegada prevista por mensagem (sem atualizar sozinho).

No link ao vivo, quem tem o código **só vê** aquela viagem; só o celular do motorista consegue atualizar a posição. O link vale por 4 dias.

---

## De onde vêm as informações (e o que esperar)

| Informação | Fonte | Observação |
|---|---|---|
| Mapa, ruas, postos, radares fixos, lombadas, pedágios, restaurantes, hotéis, hospitais, balanças, restrições de altura e peso | **OpenStreetMap** (Overpass) | Mapa colaborativo; pode faltar algum ponto. Se o servidor do mapa demorar mais de 20 s, falhar ou responder só parte do caminho, os postos, restaurantes, hotéis e hospitais desses trechos vêm da base própria do VIAZ (Overture), e o app avisa. Lombadas e trechos de terra só existem no OpenStreetMap. |
| Rotas e instruções | **OSRM**, **Valhalla** (quando você pede para evitar pedágio, balsa ou terra) ou **TomTom** (com chave) | O OSRM é pessimista em rodovia (usa 50–70 km/h em trechos de 80–110). O VIAZ corrige os trechos longos de estrada; nos testes (Campo Grande → Cuiabá, Dourados, São Paulo, Palmas; SP → Rio; BH → Rio; Goiânia → Brasília; Curitiba → Florianópolis) a diferença média para o tempo de referência ficou em cerca de 3%. Trânsito, obras e serra podem mudar. O servidor público do OSRM deixou de aceitar “evitar pedágio”; por isso o VIAZ usa o Valhalla para desviar (tempo corrigido do mesmo jeito, erro médio de ~6%). Se ele não responder, o app escolhe, entre as rotas normais, as que não passam pelo que você quis evitar. |
| Radares fixos e lombadas eletrônicas | **ANTT — dados abertos** (rodovias federais concedidas) + **OpenStreetMap** | A ANTT traz o sentido e o limite de cada radar; a posição fica a cerca de 6 m da pista. Fora das concessões federais (estradas estaduais, cidades) vale o que a comunidade do OpenStreetMap cadastrou, então pode faltar radar. Radar móvel só se alguém informar. |
| Limite de velocidade | **OpenStreetMap** (placas cadastradas) + **CTB art. 61** | Sem placa cadastrada: 110 km/h em pista dupla, 100 em pista simples, 90 para pesados e 60 em estrada de terra, mostrado como “estimado”. A placa na estrada sempre vale mais. |
| Estradas de terra e balsas | **OpenStreetMap** + roteador | O tempo da balsa é o da travessia; a **espera na fila não entra**. |
| Acidentes e trechos perigosos | **PRF — dados abertos** (rodovias federais) | Severidade pelo padrão UPS do DNIT (sem vítimas 1, feridos 4, mortos 13). Estradas estaduais não entram. |
| Praças de pedágio | **ANTT** (rodovias federais concedidas) + OpenStreetMap | A ANTT não publica a tarifa junto: o valor é **estimado** pela tarifa média por praça (ajustável) × eixos. |
| Clima | **Open-Meteo** | Tempo atual, previsão a cada 15 minutos e por hora. É modelo de previsão, não radar: uma pancada isolada pode escapar. |
| Preço por posto | **ANP** (semanal) + preços informados por você | Postos sem pesquisa aparecem com “~” (média da cidade ou do estado). |
| Tempo de direção do caminhoneiro | **Lei 13.103/2015** (art. 67-C do CTB) | O roteiro usa 11 h de descanso seguidas (a lei permite dividir em 8 h + 3 h). |
| Sem sinal no caminho | Distância das sedes de município (IBGE) + lugares onde o seu sinal já caiu | É uma estimativa: há antenas em distritos e na beira das BRs. |
| Cidades | **IBGE** (5.571 municípios) | |
| Busca de lugares e endereços | Base própria do VIAZ: **Overture Maps** (5 milhões de lugares: lojas, quadras, igrejas, restaurantes...) + **IBGE/CNEFE** (50 milhões de endereços com número) + **Photon/OpenStreetMap** | Tudo dentro do app, sem mandar a pessoa para outro site. O app baixa só os pedaços perto de onde se procura (uns 30 KB cada) e guarda no celular. Número da casa: exato quando o IBGE tem aquele número; senão, calculado entre os vizinhos ("número aproximado"). Acha também por CEP. Atualizada todo mês. Lugares muito novos ou sem cadastro em nenhuma das bases podem faltar: dá para marcar o ponto no mapa. Entende erro de digitação ("arena cachoera"), número por extenso ("Rua 14 de Julho" = "Rua Quatorze de Julho") e tipo de lugar ("farmácia", "posto de gasolina": o mais perto primeiro). Sem GPS, procura na última região guardada no aparelho. |
| Lugares salvos | Só no aparelho | Casa, Trabalho e outros com nome. Atalhos na tela inicial (um toque = rota), ☆ na tela da rota para salvar o destino, e aparecem primeiro na busca. |

**Importante:** os avisos de radar, limite de velocidade, trechos perigosos e jornada são uma **ajuda**. Siga sempre a sinalização e a lei.

## Limitações de um app web (PWA)

- Com a **tela apagada** o navegador pode pausar o GPS e o sensor (principalmente no iPhone). Durante a navegação o app mantém a tela ligada.
  Para funcionar com a tela desligada será preciso empacotar como aplicativo nativo (ex.: Capacitor).
- **Sem sinal o app não recalcula a rota** (o cálculo é feito no servidor). Ele continua guiando pela rota salva, e recalcula quando o sinal volta.
- Os servidores gratuitos (OSRM, Valhalla, Overpass, Photon, Open-Meteo) têm limite de uso. Para muita gente ao mesmo tempo, o ideal é ter servidores próprios.
- O contador de jornada funciona com o app aberto. Ele é um lembrete e **não substitui** o tacógrafo nem o diário de bordo.

---

## Para quem for mexer no código

```bash
cd viaz
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes automáticos
npm run build      # gera a versão final em dist/
```

Estrutura principal:

- `src/services/`
  - `itinerary.js`: copiloto (roteiro, paradas, custos, regras da lei).
  - `truck.js`: perfil de caminhão, pedágio por eixo, restrições e jornada.
  - `safety.js`: acidentes da PRF e pedágios da ANTT na rota.
  - `radars.js`: radares da ANTT e do OpenStreetMap no seu sentido.
  - `weather.js`: clima no caminho.
  - `offline.js`: mapa offline, viagem salva e trechos sem sinal.
  - `potholes.js`: detector de buracos.
  - `share.js`: SOS e família acompanhando.
  - Também: `routing.js`, `overpass.js`, `routePlaces.js` (postos da base do VIAZ quando o mapa falha), `fuel.js`, `anp.js`, `traffic.js`, `reports.js`, `navigation.js` e `voice.js`.
- `src/components/`: mapa, cartões de rota, abas (`tabs/Viagem.jsx` é o Copiloto, `tabs/Seguranca.jsx`), navegação, SOS, ajustes.
- `scripts/`:
  - `atualizar-precos-anp.mjs`: preços da ANP.
  - `atualizar-seguranca.mjs`: acidentes da PRF, praças e radares da ANTT.
  - `gerar-municipios.mjs`: cidades do IBGE.
  - `lugares/montar_lugares.py`: monta a base própria de busca (lugares e endereços do Brasil) em pedaços; roda todo mês no GitHub Actions e vai para a release `lugares-br`. `lugares/baixar.mjs` coloca a base dentro do site no build da Vercel.
- `.github/workflows/` (na raiz do repositório): as automações.

## Créditos e licenças dos dados

- Dados do mapa © colaboradores do **OpenStreetMap** (ODbL). Estilos **OpenFreeMap**, **OpenTopoMap** (CC-BY-SA); satélite **Esri, Maxar, Earthstar Geographics**.
- Rotas: **OSRM**, **Valhalla** (servidor público da FOSSGIS) e **TomTom**. Busca: base própria com lugares da **Overture Maps Foundation** (CDLA-Permissive-2.0 e Apache-2.0) e endereços do **IBGE — CNEFE**, mais **Photon (komoot)**. Clima: **Open-Meteo** (CC-BY 4.0).
- Acidentes: **Polícia Rodoviária Federal** (dados abertos). Praças de pedágio e radares: **ANTT** (dados abertos).
- Preços: **ANP** (dados abertos). Municípios: **IBGE**, via `kelvins/municipios-brasileiros` (MIT).
