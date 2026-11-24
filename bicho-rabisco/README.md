# Bicho Rabisco

Jogo para celular, para todas as idades: você desenha um bicho com o dedo, ele ganha olhos,
boca e pernas, e sai correndo por uma régua num caderno quadriculado. Toque para pular,
segure para subir mais, toque de novo no ar para o pulo duplo.

**O formato do desenho muda o jogo:**
- bicho alto pula mais alto;
- bicho largo plana (cai devagar);
- bicho grande puxa estrelas de longe, mas é mais fácil de acertar.

## O que já tem neste protótipo
- Folha de desenho com canetas (4 liberadas, 5 para liberar juntando estrelas)
- Corrida infinita com espinhos, lápis em pé, aviõezinhos de papel (com aviso "!"),
  buracos na régua e borrachas quicando; fica mais rápida e mais difícil conforme avança
- Pulo variável (segurar sobe mais) e pulo duplo: fácil de jogar, difícil de dominar
- "Ufa! +1" quando passa raspando
- Jogadores da casa (até 8), cada um com seu recorde; "Passar a vez" depois de cada corrida
- Bandeiras na régua com o seu recorde e o de quem está na sua frente
- Placar da casa: recorde de todos os tempos e da corrida do dia
- Corrida do dia: a mesma pista para todo mundo, com resultado para copiar e mandar no grupo
- Modo fácil por jogador (pista mais lenta, menos obstáculos) para crianças pequenas
- Zoológico com todos os bichos desenhados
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
