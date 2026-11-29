// Formato das questões do banco:
//  Múltipla escolha: { id, t (tópico), q (enunciado), o (alternativas — a 1ª é a CORRETA; o app embaralha), e (comentário), tx? (texto-base) }
//  Certo/Errado:     { id, t, ce (afirmação), g (true = Certo), e, tx? }
// Questões de múltipla escolha também viram itens Certo/Errado nos simulados do Cebraspe.

export const TEXTOS = {
  biblioteca:
    "A biblioteca do bairro, que por anos permaneceu fechada, reabriu as portas no mês passado. Os moradores, que antes precisavam atravessar a cidade para ter acesso a livros, agora contam com um espaço amplo e silencioso. Ainda assim, o desafio não é apenas abrir as portas: é preciso convencer as pessoas de que a leitura pode fazer parte da rotina, mesmo em dias corridos. Por isso, a nova gestão aposta em clubes de leitura e em oficinas para crianças, iniciativas que, segundo ela, aproximam o público dos livros de maneira mais leve.",
};

export default [
  {
    id: "pt01", t: "interpretacao", tx: "biblioteca",
    q: "De acordo com o texto, o principal desafio após a reabertura da biblioteca é:",
    o: [
      "estimular o hábito da leitura entre os moradores.",
      "obter recursos para manter o prédio aberto.",
      "reduzir o barulho no interior do espaço.",
      "transferir a biblioteca para o centro da cidade.",
      "substituir os livros antigos por títulos novos.",
    ],
    e: "O texto afirma que “o desafio não é apenas abrir as portas: é preciso convencer as pessoas de que a leitura pode fazer parte da rotina”. As demais opções não aparecem no texto.",
  },
  {
    id: "pt02", t: "coesao", tx: "biblioteca",
    q: "No trecho “Ainda assim, o desafio não é apenas abrir as portas”, a expressão “Ainda assim” estabelece, em relação ao que foi dito antes, uma relação de:",
    o: ["concessão (oposição).", "causa.", "conclusão.", "tempo.", "comparação."],
    e: "“Ainda assim” equivale a “mesmo assim”: apesar de a biblioteca ter reaberto, ainda há um desafio. É uma ideia concessiva/adversativa.",
  },
  {
    id: "pt03", t: "coesao", tx: "biblioteca",
    q: "No último período do texto, o pronome “ela”, em “segundo ela”, retoma:",
    o: ["a nova gestão.", "a biblioteca.", "a leitura.", "a rotina.", "a cidade."],
    e: "Quem “aposta em clubes de leitura e oficinas” e opina sobre essas iniciativas é a nova gestão; o pronome “ela” faz referência a esse termo.",
  },
  {
    id: "pt04", t: "pontuacao", tx: "biblioteca",
    q: "As vírgulas que isolam a oração “que por anos permaneceu fechada”, no primeiro período do texto, justificam-se por se tratar de:",
    o: [
      "oração subordinada adjetiva explicativa.",
      "oração subordinada adjetiva restritiva.",
      "oração coordenada assindética.",
      "aposto especificativo.",
      "vocativo.",
    ],
    e: "A oração iniciada pelo pronome relativo “que” acrescenta uma informação sobre “a biblioteca” já identificada; por ser explicativa, vem isolada por vírgulas. A restritiva não leva vírgulas.",
  },
  {
    id: "pt05", t: "crase",
    q: "O uso do acento indicativo de crase está de acordo com a norma-padrão em:",
    o: [
      "O servidor dirigiu-se à seção de protocolo.",
      "O candidato começou à estudar cedo.",
      "Entregou o relatório à todos os presentes.",
      "Ficou frente à frente com o diretor.",
      "Comprou o carro à prazo.",
    ],
    e: "Há crase em “dirigiu-se à seção”: o verbo exige a preposição “a” (dirigir-se a) e “seção” admite o artigo “a”. Não há crase antes de verbo (“a estudar”), de pronome indefinido (“a todos”), em expressões com palavras repetidas (“frente a frente”) nem antes de palavra masculina (“a prazo”).",
  },
  {
    id: "pt06", t: "concordancia",
    q: "A concordância verbal está de acordo com a norma-padrão em:",
    o: [
      "Fazia dois anos que ele não tirava férias.",
      "Faziam dois anos que ele não tirava férias.",
      "Houveram muitos problemas na reunião.",
      "Existe, no edital, várias regras novas.",
      "Sobrou, no fim do dia, muitos processos para analisar.",
    ],
    e: "O verbo “fazer” indicando tempo decorrido é impessoal e fica no singular (“Fazia dois anos”). “Haver” no sentido de existir também é impessoal (“Houve muitos problemas”). Já “existir” e “sobrar” concordam com o sujeito: “Existem várias regras”, “Sobraram muitos processos”.",
  },
  {
    id: "pt07", t: "regencia",
    q: "A regência verbal está de acordo com a norma-padrão em:",
    o: [
      "Os candidatos aspiram ao cargo de analista.",
      "Prefiro estudar do que trabalhar.",
      "Assisti o filme ontem à noite.",
      "Obedeça o regulamento da prova.",
      "Ele namora com a vizinha há dois anos.",
    ],
    e: "“Aspirar”, no sentido de desejar, exige a preposição “a” (aspirar ao cargo). Na norma-padrão: prefere-se uma coisa a outra (sem “do que”); assiste-se a um filme; obedece-se ao regulamento; namora-se alguém (sem “com”).",
  },
  {
    id: "pt08", t: "ortografia",
    q: "Todas as palavras estão grafadas e acentuadas de acordo com as regras ortográficas vigentes em:",
    o: [
      "ideia, heroico, voo, saúde.",
      "idéia, heróico, vôo, saúde.",
      "ideia, heróico, voo, saude.",
      "idéia, heroico, vôo, saúde.",
      "ideia, heroico, vôo, saude.",
    ],
    e: "Pelo Acordo Ortográfico, perderam o acento os ditongos abertos “ei” e “oi” das paroxítonas (ideia, heroico) e o “o” do hiato “oo” (voo). “Saúde” mantém o acento por ter o “u” tônico de hiato.",
  },
  {
    id: "pt09", t: "pronomes",
    q: "A colocação pronominal está de acordo com a norma-padrão em:",
    o: [
      "Nunca se esqueça das orientações do edital.",
      "Me disseram que a prova foi adiada.",
      "Não esqueça-se das orientações do edital.",
      "Tinha dado-lhe todas as informações.",
      "Quando avisaram-me, já era tarde.",
    ],
    e: "Palavras negativas (nunca, não) e conjunções subordinativas (quando) atraem o pronome para antes do verbo (próclise). A norma-padrão não admite iniciar frase com pronome oblíquo (“Me disseram”) nem ênclise ao particípio (“dado-lhe”).",
  },
  {
    id: "pt10", t: "pontuacao",
    q: "A pontuação está de acordo com a norma-padrão em:",
    o: [
      "Os candidatos aprovados, que estudaram com disciplina, comemoraram o resultado.",
      "Os candidatos aprovados comemoraram, o resultado.",
      "O diretor, exigiu a entrega dos relatórios.",
      "Os servidores da secretaria, participaram da reunião.",
      "Ontem à tarde o chefe, anunciou mudanças.",
    ],
    e: "Não se separa por vírgula o sujeito do verbo nem o verbo do seu complemento. Na alternativa correta, as vírgulas isolam uma oração adjetiva explicativa, o que é permitido.",
  },
  {
    id: "pt11", t: "coesao",
    q: "Na frase “O candidato estudou bastante; portanto, sentiu-se seguro na prova”, o conectivo “portanto” pode ser substituído, sem alteração de sentido, por:",
    o: ["logo.", "porém.", "embora.", "porque.", "contudo."],
    e: "“Portanto” é conclusivo, assim como “logo”, “por isso” e “por conseguinte”. “Porém” e “contudo” são adversativos, “embora” é concessivo e “porque” é causal/explicativo.",
  },
  {
    id: "pt12", t: "semantica",
    q: "Na frase “A medida foi ratificada pelo conselho”, o termo “ratificada” significa:",
    o: ["confirmada.", "corrigida.", "revogada.", "adiada.", "questionada."],
    e: "Ratificar = confirmar, validar. Não confunda com retificar = corrigir. Essa dupla (parônimos) é muito cobrada.",
  },
  {
    id: "pt13", t: "classes",
    q: "Na frase “Os alunos estudaram muito para a prova”, o termo “muito” classifica-se como:",
    o: ["advérbio de intensidade.", "pronome indefinido.", "adjetivo.", "substantivo.", "preposição."],
    e: "“Muito” modifica o verbo “estudaram”, indicando intensidade; por isso é advérbio e é invariável. Seria pronome indefinido se acompanhasse um substantivo (“muitos alunos”).",
  },
  {
    id: "pt14", t: "tipologia",
    q: "O texto que tem como finalidade principal defender um ponto de vista por meio de argumentos é classificado, predominantemente, como:",
    o: ["dissertativo-argumentativo.", "narrativo.", "descritivo.", "injuntivo.", "expositivo."],
    e: "O texto dissertativo-argumentativo apresenta uma tese e argumentos para sustentá-la. O narrativo conta fatos; o descritivo caracteriza; o injuntivo dá instruções; o expositivo informa sem defender opinião.",
  },
  // Itens Certo/Errado
  {
    id: "pt15", t: "concordancia",
    ce: "Na frase “Haviam muitos candidatos na sala”, o verbo haver está corretamente flexionado no plural.",
    g: false,
    e: "“Haver” no sentido de existir é impessoal e fica no singular: “Havia muitos candidatos na sala”.",
  },
  {
    id: "pt16", t: "crase",
    ce: "A frase “Entregamos os documentos a ela” permaneceria correta caso se empregasse o acento grave: “Entregamos os documentos à ela”.",
    g: false,
    e: "Não ocorre crase antes de pronome pessoal reto ou oblíquo, como “ela”, pois esses pronomes não admitem artigo.",
  },
  {
    id: "pt17", t: "pontuacao",
    ce: "Em “Os servidores, cansados, saíram mais cedo”, a supressão das vírgulas manteria a correção gramatical do período.",
    g: true,
    e: "Sem as vírgulas (“Os servidores cansados saíram mais cedo”), o período continua correto, embora o sentido mude: “cansados” passa a restringir quais servidores saíram.",
  },
  {
    id: "pt18", t: "interpretacao", tx: "biblioteca",
    ce: "Depreende-se do texto que os moradores do bairro já tinham fácil acesso a livros antes da reabertura da biblioteca.",
    g: false,
    e: "O texto diz o contrário: antes, os moradores “precisavam atravessar a cidade para ter acesso a livros”.",
  },
  {
    id: "pt19", t: "coesao", tx: "biblioteca",
    ce: "No texto, a substituição de “Por isso” por “Por conseguinte” manteria o sentido e a correção gramatical do período.",
    g: true,
    e: "Ambas as expressões são conclusivas; a troca preserva o sentido e a correção.",
  },
];
