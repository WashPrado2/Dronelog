# Bicho Rabisco

Jogo para celular: a criança desenha um bicho com o dedo, ele ganha olhos, boca e pernas,
e sai correndo por uma régua num caderno quadriculado. Toque para pular, toque de novo no ar
para pular mais alto.

**O formato do desenho muda o jogo:**
- bicho alto pula mais alto;
- bicho largo plana (cai devagar);
- bicho grande puxa estrelas de longe, mas é mais fácil de acertar.

## O que já tem neste protótipo
- Folha de desenho com canetas (4 liberadas, 5 para liberar juntando estrelas)
- Corrida infinita com espinhos, lápis em pé e aviõezinhos de papel (com aviso "!")
- Pulo duplo, "Ufa!" quando passa raspando, bandeira do recorde na régua
- Zoológico com todos os bichos desenhados e recorde de cada um
- Desafio do dia com prêmio de estrelas
- Sons sintetizados (sem arquivos), vibração ao bater, pausa automática ao sair do app
- Tudo salvo só no aparelho. Sem anúncios, sem compras, sem coleta de dados.

## Arquivos
- `jogo.html`: o jogo inteiro (fonte)
- `index.html`: versão completa gerada por `./build.sh`, abre direto no navegador
- `build.sh`: gera o `index.html`

## Próximos passos para as lojas
1. Empacotar com Capacitor (Android e iOS) e embutir as fontes no app
2. Ícone, tela de abertura e capturas de tela para as lojas
3. Política de privacidade e formulários de classificação (Google "Famílias" / Apple "Kids")
4. Build do iOS na nuvem (sem precisar de Mac)
