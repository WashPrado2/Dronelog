// Conhecimentos específicos: questões escritas para o app, no estilo das bancas.
// Múltipla escolha: { id, t, q, o: [correta, ...4 erradas], e }. Certo/Errado: { id, t, ce, g, e }.

export default {
  agronomia: [
    {
      id: "ag01", t: "solos",
      q: "A calagem, prática recomendada em solos ácidos, tem como principal objetivo:",
      o: [
        "elevar o pH do solo e neutralizar o alumínio tóxico, além de fornecer cálcio e magnésio.",
        "reduzir o pH do solo para aumentar a disponibilidade de fósforo.",
        "fornecer nitrogênio de liberação lenta às plantas.",
        "aumentar a salinidade do solo para reter água.",
        "substituir completamente a adubação potássica.",
      ],
      e: "O calcário corrige a acidez, neutraliza o alumínio trocável e fornece cálcio (e magnésio, no calcário dolomítico).",
    },
    {
      id: "ag02", t: "solos",
      q: "Na fórmula de adubo NPK 10-20-20, os números indicam, respectivamente, os teores percentuais de:",
      o: [
        "nitrogênio (N), pentóxido de fósforo (P₂O₅) e óxido de potássio (K₂O).",
        "nitrogênio, fósforo elementar e potássio elementar.",
        "nitrato, fosfato e potássio total em gramas por quilo.",
        "nitrogênio, cálcio e magnésio.",
        "potássio, fósforo e nitrogênio, nessa ordem.",
      ],
      e: "Por convenção, a garantia de fósforo é expressa em P₂O₅ e a de potássio em K₂O.",
    },
    {
      id: "ag03", t: "fitotecnia",
      q: "A fixação biológica de nitrogênio na cultura da soja ocorre principalmente pela simbiose com bactérias do gênero:",
      o: ["Bradyrhizobium.", "Bacillus thuringiensis.", "Trichoderma.", "Xanthomonas.", "Pseudomonas syringae."],
      e: "A inoculação com Bradyrhizobium forma nódulos nas raízes e, em geral, dispensa a adubação nitrogenada da soja. Trichoderma é um fungo; o Bt é usado contra insetos; Xanthomonas e P. syringae causam doenças.",
    },
    {
      id: "ag04", t: "fitossanidade",
      q: "No manejo integrado de pragas (MIP), a decisão de controle deve ser tomada quando a população da praga atinge o:",
      o: [
        "nível de controle (ou de ação), antes de chegar ao nível de dano econômico.",
        "primeiro indivíduo encontrado na lavoura, em qualquer situação.",
        "nível máximo de infestação possível.",
        "fim do ciclo da cultura, independentemente da população.",
        "calendário fixo de aplicações recomendado pelo fabricante.",
      ],
      e: "O MIP se baseia no monitoramento e no nível de controle, para que a praga não atinja o nível de dano econômico. Aplicações por calendário não fazem parte do MIP.",
    },
    {
      id: "ag05", t: "agrotoxicos",
      ce: "Pela Lei nº 14.785/2023, a venda de agrotóxicos aos usuários depende, em regra, de receituário agronômico prescrito por profissional legalmente habilitado.",
      g: true,
      e: "A exigência de receita agronômica, que já constava da Lei 7.802/1989, foi mantida pela Lei 14.785/2023.",
    },
    {
      id: "ag06", t: "legislacao_agro",
      q: "Segundo o Código Florestal (Lei nº 12.651/2012), Área de Preservação Permanente (APP) é:",
      o: [
        "área protegida, coberta ou não por vegetação nativa, com a função ambiental de preservar os recursos hídricos, a paisagem, a estabilidade geológica e a biodiversidade.",
        "área do imóvel rural destinada exclusivamente à exploração econômica intensiva.",
        "o percentual da propriedade rural que pode ser desmatado sem autorização.",
        "área urbana reservada a loteamentos populares.",
        "o mesmo que Reserva Legal, com percentual único em todo o país.",
      ],
      e: "Art. 3º, II, do Código Florestal. A Reserva Legal (art. 3º, III) é outro instituto, com percentuais que variam conforme o bioma e a região.",
    },
    {
      id: "ag07", t: "extensao",
      q: "A Política Nacional de Assistência Técnica e Extensão Rural para a Agricultura Familiar e Reforma Agrária (PNATER) foi instituída pela:",
      o: ["Lei nº 12.188/2010.", "Lei nº 12.651/2012.", "Lei nº 8.080/1990.", "Lei nº 9.394/1996.", "Lei nº 14.785/2023."],
      e: "A Lei 12.188/2010 instituiu a PNATER e o Programa Nacional de ATER (Pronater).",
    },
    {
      id: "ag08", t: "irrigacao",
      q: "Entre os métodos de irrigação, o que aplica água em baixa vazão diretamente junto às raízes, com alta eficiência de uso da água, é a irrigação:",
      o: ["por gotejamento (localizada).", "por sulcos.", "por inundação.", "por aspersão com canhão hidráulico.", "por pivô central de alta pressão."],
      e: "Gotejamento e microaspersão são métodos localizados, com eficiência de aplicação em geral superior à dos métodos por superfície e por aspersão.",
    },
  ],

  ed_fisica: [
    {
      id: "ef01", t: "fisiologia",
      q: "Em esforços máximos de curtíssima duração (até cerca de 10 segundos), como uma corrida de 100 metros, o sistema energético predominante é o:",
      o: ["sistema ATP-CP (fosfagênio).", "sistema aeróbio, com oxidação de gorduras.", "metabolismo exclusivo de proteínas.", "uso de corpos cetônicos como fonte principal.", "sistema aeróbio de longa duração."],
      e: "Esforços máximos de poucos segundos usam ATP e fosfocreatina; a glicólise anaeróbia predomina até cerca de 1 a 2 minutos, e o sistema aeróbio nos esforços longos.",
    },
    {
      id: "ef02", t: "treinamento",
      q: "O princípio do treinamento segundo o qual o organismo precisa de estímulos progressivamente maiores para continuar se adaptando é o princípio da:",
      o: ["sobrecarga progressiva.", "reversibilidade.", "especificidade.", "individualidade biológica.", "continuidade."],
      e: "Reversibilidade: as adaptações se perdem quando o treino para. Especificidade: a adaptação depende do tipo de estímulo. Individualidade: cada pessoa responde de um jeito.",
    },
    {
      id: "ef03", t: "profissao",
      ce: "Segundo a Lei nº 9.696/1998, o exercício das atividades de Educação Física e a designação de Profissional de Educação Física são prerrogativas dos profissionais regularmente registrados nos Conselhos Regionais de Educação Física.",
      g: true,
      e: "Art. 1º da Lei 9.696/1998, que também criou o CONFEF e os CREFs.",
    },
    {
      id: "ef04", t: "escolar",
      q: "Na Base Nacional Comum Curricular (BNCC), a Educação Física integra, no ensino fundamental, a área de:",
      o: ["Linguagens.", "Ciências da Natureza.", "Ciências Humanas.", "Matemática.", "Ensino Religioso."],
      e: "Na BNCC, a Educação Física está na área de Linguagens, ao lado de Língua Portuguesa, Arte e Língua Inglesa.",
    },
    {
      id: "ef05", t: "escolar",
      q: "A BNCC organiza a Educação Física no ensino fundamental em unidades temáticas, entre as quais estão:",
      o: [
        "brincadeiras e jogos, esportes, ginásticas, danças, lutas e práticas corporais de aventura.",
        "anatomia, fisiologia, biomecânica e nutrição.",
        "atletismo, natação e futebol, exclusivamente.",
        "recreação, competição e premiação.",
        "aptidão física, testes e medidas.",
      ],
      e: "São seis unidades temáticas; as práticas corporais de aventura passam a ser trabalhadas a partir do 6º ano.",
    },
    {
      id: "ef06", t: "aprendizagem_motora",
      q: "Na aprendizagem motora, o modelo de Fitts e Posner descreve três fases, nesta ordem:",
      o: ["cognitiva, associativa e autônoma.", "reflexa, rudimentar e especializada.", "sensório-motora, pré-operatória e operatória.", "passiva, ativa e competitiva.", "inicial, intermediária e de alto rendimento, apenas para atletas."],
      e: "Fase cognitiva (entender a tarefa), associativa (refinar o movimento) e autônoma (automatizar). As fases reflexa, rudimentar, fundamental e especializada são do modelo de Gallahue.",
    },
  ],

  sus: [
    {
      id: "su01", t: "principios_sus",
      q: "São princípios doutrinários do SUS:",
      o: [
        "universalidade, integralidade e equidade (igualdade da assistência).",
        "centralização, hierarquia rígida e lucratividade.",
        "seletividade, contributividade e privatização.",
        "atendimento exclusivo a trabalhadores com carteira assinada.",
        "atendimento apenas de urgência e emergência.",
      ],
      e: "Universalidade, integralidade e equidade são os princípios doutrinários; descentralização, regionalização, hierarquização e participação da comunidade são diretrizes organizativas (CF, art. 198, e Lei 8.080/1990, art. 7º).",
    },
    {
      id: "su02", t: "participacao",
      q: "A Lei nº 8.142/1990 instituiu, em cada esfera de governo, como instâncias colegiadas do SUS:",
      o: [
        "a Conferência de Saúde e o Conselho de Saúde.",
        "o Ministério da Saúde e a Anvisa.",
        "os hospitais universitários e as santas casas.",
        "a Agência Nacional de Saúde Suplementar e as operadoras de planos.",
        "os consórcios intermunicipais e as organizações sociais.",
      ],
      e: "Art. 1º: a Conferência de Saúde (a cada quatro anos) e o Conselho de Saúde (permanente e deliberativo).",
    },
    {
      id: "su03", t: "participacao",
      ce: "Nos Conselhos de Saúde, a representação dos usuários deve ser paritária em relação ao conjunto dos demais segmentos.",
      g: true,
      e: "Art. 1º, § 4º, da Lei 8.142/1990.",
    },
    {
      id: "su04", t: "organizacao_sus",
      q: "De acordo com a Lei nº 8.080/1990, a direção do SUS é única e, no âmbito dos municípios, é exercida pela:",
      o: [
        "respectiva Secretaria de Saúde ou órgão equivalente.",
        "Câmara Municipal.",
        "Agência Nacional de Vigilância Sanitária.",
        "Conferência Nacional de Saúde.",
        "Promotoria de Justiça da comarca.",
      ],
      e: "Art. 9º: na União, o Ministério da Saúde; nos estados e no DF, a secretaria de saúde; nos municípios, a secretaria de saúde ou órgão equivalente.",
    },
    {
      id: "su05", t: "atencao_basica",
      q: "A Estratégia Saúde da Família, modelo prioritário da atenção primária no Brasil, tem como característica:",
      o: [
        "atuação de equipe multiprofissional em território definido, com população adscrita e vínculo com as famílias.",
        "atendimento exclusivo em hospitais de alta complexidade.",
        "funcionamento apenas por demanda espontânea, sem cadastro da população.",
        "equipe formada somente por médicos especialistas.",
        "substituição dos agentes comunitários de saúde por centrais telefônicas.",
      ],
      e: "A equipe de Saúde da Família (médico, enfermeiro, técnico de enfermagem e agentes comunitários de saúde) cuida da população de um território definido.",
    },
    {
      id: "su06", t: "vigilancia",
      q: "Em epidemiologia, a incidência de uma doença corresponde ao:",
      o: [
        "número de casos novos em uma população durante determinado período.",
        "número total de casos existentes, novos e antigos, em um momento.",
        "número de óbitos pela doença em relação ao total de casos.",
        "percentual de pessoas vacinadas.",
        "número de leitos hospitalares por habitante.",
      ],
      e: "A prevalência considera todos os casos existentes; a letalidade relaciona os óbitos ao número de casos.",
    },
  ],

  educacao: [
    {
      id: "ed01", t: "ldb",
      q: "Segundo a LDB (Lei nº 9.394/1996), a educação básica é formada por:",
      o: ["educação infantil, ensino fundamental e ensino médio.", "ensino fundamental e ensino superior.", "educação infantil e ensino superior.", "ensino médio, ensino técnico e pós-graduação.", "alfabetização e educação de jovens e adultos, apenas."],
      e: "Art. 21, I, da LDB. A educação superior é o outro nível da educação escolar (art. 21, II).",
    },
    {
      id: "ed02", t: "ldb",
      q: "De acordo com a LDB, a carga horária mínima anual do ensino fundamental e do ensino médio é de:",
      o: [
        "800 horas, distribuídas por no mínimo 200 dias de efetivo trabalho escolar.",
        "600 horas, em 150 dias letivos.",
        "1.000 horas, em 180 dias letivos.",
        "400 horas, em 100 dias letivos.",
        "1.200 horas, em 220 dias letivos.",
      ],
      e: "Art. 24, I, da LDB. Para o ensino médio, a lei prevê ampliação progressiva da carga horária.",
    },
    {
      id: "ed03", t: "constituicao_educ",
      ce: "Segundo a Constituição Federal, a educação básica é obrigatória e gratuita dos 4 aos 17 anos de idade, assegurada inclusive sua oferta gratuita para todos os que a ela não tiveram acesso na idade própria.",
      g: true,
      e: "Art. 208, I, da CF, com a redação da Emenda Constitucional 59/2009.",
    },
    {
      id: "ed04", t: "eca",
      q: "Pelo Estatuto da Criança e do Adolescente (Lei nº 8.069/1990), considera-se criança a pessoa até:",
      o: ["doze anos de idade incompletos.", "dez anos de idade completos.", "quatorze anos de idade incompletos.", "dezesseis anos de idade incompletos.", "dezoito anos de idade incompletos."],
      e: "Art. 2º do ECA: criança até 12 anos incompletos; adolescente entre 12 e 18 anos.",
    },
    {
      id: "ed05", t: "didatica",
      q: "A avaliação realizada ao longo do processo, para acompanhar o aluno e ajustar o ensino, é chamada de avaliação:",
      o: ["formativa.", "somativa.", "classificatória.", "eliminatória.", "externa em larga escala."],
      e: "A avaliação diagnóstica identifica conhecimentos prévios; a formativa acompanha o processo; a somativa verifica os resultados ao final de uma etapa.",
    },
    {
      id: "ed06", t: "inclusao",
      q: "Segundo a LDB, a educação especial é a modalidade de educação escolar oferecida:",
      o: [
        "preferencialmente na rede regular de ensino, para educandos com deficiência, transtornos globais do desenvolvimento e altas habilidades ou superdotação.",
        "exclusivamente em escolas especiais, separadas da rede regular.",
        "apenas para estudantes do ensino superior.",
        "somente por instituições privadas conveniadas.",
        "apenas a alunos com mais de 18 anos.",
      ],
      e: "Art. 58 da LDB.",
    },
  ],
};
