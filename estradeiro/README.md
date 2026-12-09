# Estradeiro — seu parceiro de estrada

Aplicativo de GPS feito para quem pega estrada no Brasil. Você digita o destino
(ex.: **Campo Grande → Palmas**) e ele mostra:

- **As 3 melhores rotas** lado a lado: tempo, distância, pedágio, radares, trechos ruins e **custo de combustível** de cada uma.
- **Quanto você vai gastar de combustível** com o seu veículo (carro popular, SUV, picape, caminhão, moto… ou valores seus).
- **Postos mais baratos no caminho** (preços da ANP + preços informados pelos usuários) e um **plano de abastecimento**: em quais postos parar e quantos litros pôr em cada um para gastar menos.
- **Melhor horário para sair** (menos trânsito), dia por dia, considerando hora do rush, feriados e direção à noite.
- **Radares** (fixos e móveis) com aviso sonoro e por voz no estilo Radarbot, com **bip de excesso de velocidade**.
- **Buracos, blitz, acidentes, obras, animais na pista** informados pela comunidade, além de lombadas, pedágios e trechos de terra/ruins.
- **Navegação por voz** em português, curva a curva, com recálculo automático se você sair da rota.
- **Tipos de mapa**: mapa, **satélite**, **híbrido** (satélite + nomes), relevo, noturno e claro.

Funciona no navegador do celular e pode ser **instalado como aplicativo** (PWA), com ícone na tela inicial.

---

## Como publicar (Vercel) — passo a passo

**Teste rápido:** os projetos do Vercel que já estão ligados a este repositório montam o app sozinhos
a cada envio (o arquivo `vercel.json` na raiz diz para construir a pasta `estradeiro`). O link aparece
no GitHub, ao lado do último commit (ícone ✓ → *Details*).

> Os links de teste (*Preview*) do Vercel pedem login por padrão. Para abrir no celular sem login:
> Vercel → projeto **dronelog** → **Settings → Deployment Protection** → em **Vercel Authentication**
> escolha **Disabled** → **Save**.

**Endereço próprio e fixo** (recomendado):

1. Entre em <https://vercel.com> com sua conta do GitHub.
2. **Add New → Project** e escolha o repositório **Dronelog**.
3. Em **Root Directory**, clique em *Edit* e selecione a pasta **`estradeiro`**.
4. O Vercel reconhece sozinho que é **Vite** (Build Command `npm run build`, Output `dist`). Clique em **Deploy**.
5. Pronto: você recebe um endereço tipo `estradeiro.vercel.app`.

> Se quiser publicar a partir desta branch antes de juntar na principal, escolha a branch
> `claude/great-ritchie-urusnr` em *Settings → Git → Production Branch* (ou use o link de *Preview* que o Vercel cria).

### Instalar no celular

- **Android (Chrome):** abra o endereço → menu ⋮ → **Instalar aplicativo**.
- **iPhone (Safari):** abra o endereço → botão Compartilhar → **Adicionar à Tela de Início**.
- Permita o acesso à **localização** quando o app pedir.

---

## Preços dos combustíveis (ANP) — ativar uma vez

Os preços vêm do **Levantamento de Preços de Combustíveis da ANP**, que sai toda semana com o preço de
milhares de postos do Brasil. O repositório já tem uma automação que baixa a planilha nova **todo sábado**
e atualiza o app sozinha:

1. No GitHub, abra o repositório → aba **Actions**.
2. Se aparecer um aviso, clique em **I understand my workflows, go ahead and enable them**.
3. Escolha **Atualizar preços ANP** → **Run workflow** (para já baixar a primeira vez).
4. Em alguns minutos aparecem os arquivos em `estradeiro/public/data/anp/` e o Vercel publica de novo sozinho.

> O app já vem com a pesquisa da semana de **30/11 a 04/12/2026** (4.469 postos em 389 cidades).
> A automação só roda a partir da branch principal do repositório; sem ela os preços ficam parados nessa semana.
> Para cidades sem pesquisa da ANP o app usa a média do estado, e você pode digitar o preço que viu no posto.

Também dá para rodar no computador: `cd estradeiro && npm install && npm run atualizar-precos`.

---

## Opcionais (deixam o app mais completo)

Tudo funciona sem cadastro. Estes dois extras são gratuitos e podem ser colados direto na tela de **Ajustes ⚙️**
do app (ou como variáveis no Vercel, veja `.env.example`):

| Extra | Para que serve | Onde conseguir |
|---|---|---|
| **Chave TomTom** (`VITE_TOMTOM_KEY`) | Trânsito **em tempo real** no mapa, rotas que desviam de congestionamento e previsão de horário com dados reais de trânsito | <https://developer.tomtom.com> → plano gratuito |
| **Supabase** (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) | **Compartilhar os alertas** (buraco, blitz, radar móvel…) entre todos que usam o app, como no Waze | <https://supabase.com> → crie um projeto → *SQL Editor* → cole o SQL do botão **Copiar SQL da tabela** em Ajustes |

Sem o Supabase, os alertas que você marca ficam salvos **só no seu aparelho**.

---

## De onde vêm as informações (e o que esperar)

| Informação | Fonte | Observação |
|---|---|---|
| Mapa, ruas, postos, radares fixos, lombadas, pedágios, trechos de terra | **OpenStreetMap** (Overpass) | Mapa colaborativo; a cobertura de radares é boa nas BRs principais, mas pode faltar algum. |
| Rotas e instruções | **OSRM** (servidor público) ou **TomTom** (com chave) | O app sempre tenta mostrar 3 opções; se o roteador só devolver 1 ou 2, ele procura caminhos alternativos. |
| Preço por posto | **ANP** (semanal) + **preços informados por você** | Preço **exato** só para postos pesquisados pela ANP ou informados por usuários. Os demais aparecem com **“~”**, estimados pela média da cidade/estado. |
| Busca de endereços | Base do **IBGE** (todas as 5.571 cidades) + **Photon/OpenStreetMap** | |
| Satélite | **Esri World Imagery** | |
| Melhor horário para sair | Modelo de horários de pico + feriados (sem chave) ou **TomTom** (com chave) | Sem a chave TomTom é uma **estimativa**; não enxerga acidentes ou congestionamentos daquele momento. |
| Buracos, blitz, acidentes | **Comunidade** (usuários do app) | Quanto mais gente usar e informar, melhor. |

**Importante:** os avisos de radar e de limite de velocidade são uma **ajuda**. Siga sempre a sinalização da via.

## Limitações de um app web (PWA)

- Com a **tela apagada** o navegador pode pausar o GPS (principalmente no iPhone). Durante a navegação o app
  pede para manter a tela ligada. Para funcionar com a tela desligada será preciso empacotar como aplicativo
  nativo (ex.: Capacitor) — é um próximo passo possível.
- Os servidores gratuitos de rota (OSRM) e de dados (Overpass, Photon) são públicos e têm limite de uso.
  Para muita gente usando ao mesmo tempo, o ideal é ter servidores próprios ou planos pagos.
- Mapas já vistos ficam guardados para sinal fraco, mas o app não baixa regiões inteiras para uso offline.

---

## Para quem for mexer no código

```bash
cd estradeiro
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes automáticos
npm run build      # gera a versão final em dist/
```

Estrutura principal:

- `src/services/` — rotas (`routing.js`), dados do OpenStreetMap (`overpass.js`), combustível e plano de abastecimento (`fuel.js`),
  preços ANP (`anp.js`), horários (`traffic.js`), alertas da comunidade (`reports.js`), navegação e radar (`navigation.js`), voz (`voice.js`).
- `src/components/` — mapa, cartões de rota, abas, tela de navegação, ajustes.
- `scripts/atualizar-precos-anp.mjs` — baixa e organiza a planilha semanal da ANP.
- `scripts/gerar-municipios.mjs` — gera `public/data/municipios.json` (cidades do IBGE com coordenadas).
- `.github/workflows/precos-anp.yml` (na raiz do repositório) — automação semanal da ANP.

## Créditos e licenças dos dados

- Dados do mapa © colaboradores do **OpenStreetMap** (licença ODbL).
- Estilos de mapa **OpenFreeMap**, **CARTO**, **OpenTopoMap** (CC-BY-SA); imagens de satélite **Esri, Maxar, Earthstar Geographics**.
- Rotas: **OSRM** / **TomTom**. Busca: **Photon (komoot)**.
- Preços: **ANP — Agência Nacional do Petróleo, Gás Natural e Biocombustíveis** (dados abertos).
- Municípios: **IBGE**, via `kelvins/municipios-brasileiros` (MIT).
