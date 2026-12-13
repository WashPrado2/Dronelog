# DroneLog: pulverização com drone

Aplicativo para quem faz aplicação com drone agrícola. Diz **quando dá para pulverizar**, desenha os **talhões** no satélite,
calcula a **calda** de cada tanque e guarda o **caderno de aplicações** no formato que a **Portaria MAPA nº 298/2021** pede.

Funciona no navegador do celular, pode ser **instalado como aplicativo** (ícone na tela inicial) e funciona **sem sinal** na roça,
com os dados guardados no próprio celular.

## O que ele faz

### Hoje: janela de pulverização
- **Agora:** *Bom para aplicar*, *Atenção* ou *Não aplicar*, com o motivo (ex.: “Vento forte (17 km/h): muita deriva”).
- Leituras: **vento na altura do voo**, **rajada**, de onde vem o vento e **para onde vai a deriva**, **temperatura**, **umidade**,
  **Delta T** e **chance de chuva**.
- **Próxima janela boa** (“amanhã, 05:00–09:00”), **hora a hora** pelas próximas 36 h e **barra de cada dia** (hoje e mais 3).
- O que entra na conta, hora a hora:
  - **Vento** de 3 a 10 km/h é o ideal; acima de 15 km/h, não aplicar. A previsão é a 10 m de altura e o app estima o vento
    na altura do voo (3 m por padrão).
  - **Rajadas:** acima de 20 km/h é atenção; acima de 30 km/h, não aplicar.
  - **Temperatura** até 30 °C (atenção a partir de 28 °C) e **umidade** de pelo menos 50% (atenção abaixo de 55%).
  - **Delta T** de 2 a 8 é o ideal. Entre 8 e 10, só com gota grossa. Acima de 10, não aplicar.
  - **Chuva** na hora da aplicação, ou nas **2 h seguintes** (lava o produto). Esse prazo muda em Ajustes, conforme a bula.
  - **Inversão térmica:** quando o ar a 80 m está mais quente que perto do chão e há pouco vento, a névoa fica parada e vai longe.
- Os limites podem ser mudados em **Ajustes**. A previsão é para o talhão escolhido ou para onde você está (GPS).

### Áreas: talhões
- **Desenhar no satélite:** toque nos cantos. Para ajustar, arraste o ponto. Toque no **+** para criar um ponto no meio de um lado.
- **Contornar andando:** use “Marcar onde estou” em cada canto (GPS).
- **Importar KML, KMZ ou GeoJSON** (Google Earth, software do drone). Um arquivo com vários talhões vira vários de uma vez.
- **Exportar KML** de um talhão ou de todos (para o Google Earth ou o controle do drone).
- Mostra a área em **hectares** (descontando buracos, como sede ou reserva, quando vêm no KML) e acha o **município/UF** sozinho.

### Calda
- Talhão (ou hectares digitados), taxa (L/ha), tanque do drone e produtos (dose em L, mL, kg ou g por ha).
- Mostra:
  - **quantos tanques (voos)**, o volume de calda e quantos hectares cada tanque cobre;
  - **quanto de cada produto vai por tanque**, inclusive no **último tanque**, que é menor;
  - **ordem de mistura** pela formulação: condicionador, depois WP/WG, SC, EC/OD, SL, adjuvante e foliar;
  - **tempo de voo**, **baterias** e o **valor do serviço**, se você informar o preço por hectare.
- **Registrar no caderno** já leva o talhão, os produtos e o drone.

### Caderno: registro de cada aplicação (Portaria MAPA 298/2021)
- Cada registro tem os 10 itens do **art. 10**:
  - I. data e hora de início e de término;
  - II. coordenadas da área;
  - III. cultura;
  - IV. área tratada (ha);
  - V. tipo de atividade;
  - VI. marca comercial, volume e dose de cada produto;
  - VII. altura do voo;
  - VIII. temperatura, umidade, direção e velocidade do vento durante a aplicação;
  - IX. drone (identificação na ANAC);
  - X. tipo e modelo da ponta.
- **Clima do horário com um toque:** preenche com o clima do local e da hora da aplicação, mesmo de dias anteriores.
  Se você mediu no campo, use os números medidos.
- **Checklist de segurança do art. 9º:** 20 m de casas, animais, mananciais e APP; placa “CUIDADO! OPERAÇÃO COM DRONE”;
  extintor; água e sabão; primeiros socorros; telefones; EPI; colete.
- Mostra **o que falta** para o registro ficar completo.
- **Imprimir ou salvar em PDF** com o **mapa de aplicação** (§2º: satélite, contorno, norte, escala e lista de coordenadas)
  e espaço para assinatura do piloto e do responsável técnico.
- **Relatório mensal (art. 11)**, separado por município/UF, drone e tipo de atividade, com área, horas, produtos, volume e dose.
  Até o dia 15, o app lembra de enviar o relatório do mês anterior no **SIPEAGRO**.
- **Planilha (CSV para Excel)** do mês ou de tudo. **Duplicar** um registro para o voo seguinte.

### Ajustes
- **Operador:** nome, CPF/CNPJ e registro no MAPA. **Responsável técnico:** nome e CREA. **Piloto.**
- **Drones:** modelo, identificação ANAC, tanque, faixa, rendimento (ha/h), baterias por voo e ponta.
- **Padrões:** taxa (L/ha), altura do voo e os limites da janela.
- **Cópia de segurança:** baixar e restaurar (junta com o que já está no celular), planilha completa e apagar tudo.

## Onde ficam os dados
Tudo fica **no próprio celular** (no navegador), sem conta e sem servidor. Por isso:
- funciona sem internet, mas a previsão e as imagens de satélite precisam de internet;
- a previsão e as imagens que você já abriu continuam disponíveis sem sinal;
- **outro celular não vê os dados**. Use *Ajustes → Baixar cópia de segurança* e *Restaurar cópia* no outro aparelho;
- se a pessoa limpar os dados do navegador, perde tudo. Baixe a cópia de vez em quando e guarde no Drive ou no WhatsApp.

## Publicar na Vercel (um site separado do VIAZ)
1. Na Vercel: **Add New → Project** e escolha este mesmo repositório (`Dronelog`).
2. Em **Root Directory**, clique em *Edit* e escolha a pasta **`dronelog`**.
3. Clique em **Deploy**. A Vercel lê o `dronelog/vercel.json` e monta o app sozinha a cada atualização.
4. Opcional (*Settings → Environment Variables*):
   - `VITE_OPENMETEO_KEY`: chave do plano pago do Open-Meteo. **O plano grátis é só para uso não comercial.**
     Se o app for usado para ganhar dinheiro (empresa de aplicação, venda do app), assine o plano e coloque a chave aqui.

O VIAZ continua no projeto que já existe, que usa o `vercel.json` da raiz.

## Instalar no celular
- **Android (Chrome):** abra o link, toque em ⋮ e depois em **Instalar app** (ou *Adicionar à tela inicial*).
- **iPhone (Safari):** abra o link, toque em Compartilhar e depois em **Adicionar à Tela de Início**.
- Libere a **localização** quando o app pedir, para a previsão de onde você está e para marcar o contorno andando.

## Para quem mexe no código
```bash
cd dronelog
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes da janela, área, KML, calda, caderno e cópia
npm run build    # gera a pasta dist
npm run icones   # refaz os ícones PNG a partir de public/logo.svg
```
- `src/lib/janela.js`: regras da janela (Delta T por Stull 2011, vento no voo, chuva, inversão).
- `src/lib/geo.js` e `src/lib/kml.js`: área em hectares, centro, KML, KMZ e GeoJSON.
- `src/lib/calda.js`: tanques, doses por tanque e ordem de mistura.
- `src/lib/registro.js`: o que falta pelo art. 10, o relatório do art. 11 e a planilha.
- `src/components/`: as telas. `Folhas.jsx` tem a folha de impressão e o mapa de aplicação.

Fontes:
- previsão do tempo: [Open-Meteo](https://open-meteo.com);
- satélite: Esri World Imagery;
- município: OpenStreetMap (Nominatim), com a sede municipal mais perto do IBGE quando estiver sem internet;
- regras: Portaria MAPA nº 298, de 22/09/2021.

> O app ajuda a decidir e a registrar. A decisão de aplicar e a responsabilidade técnica são do operador
> e do engenheiro agrônomo. Siga sempre a bula e a receita.
