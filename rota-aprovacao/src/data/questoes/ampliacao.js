// Ampliação do banco (v1.2): questões escritas para o app, no estilo das bancas.
// Múltipla escolha: { id, t, q, o: [correta, ...4 erradas], e }. Certo/Errado: { id, t, ce, g, e }.
// Prioridade para as matérias que tinham menos questões.

export default {
  tributario: [
    {
      id: "xtb01", t: "competencia",
      q: "Compete aos Municípios instituir o imposto sobre:",
      o: [
        "serviços de qualquer natureza (ISS), não compreendidos na competência dos Estados, definidos em lei complementar.",
        "operações relativas à circulação de mercadorias (ICMS).",
        "propriedade de veículos automotores (IPVA).",
        "transmissão causa mortis e doação de quaisquer bens ou direitos (ITCMD).",
        "produtos industrializados (IPI).",
      ],
      e: "Art. 156 da CF: IPTU, ITBI e ISS são municipais. ICMS, IPVA e ITCMD são estaduais; o IPI é federal.",
    },
    {
      id: "xtb02", t: "limitacoes",
      q: "A anterioridade nonagesimal (noventena), prevista no art. 150, III, c, da CF, determina que o tributo:",
      o: [
        "não pode ser cobrado antes de decorridos noventa dias da publicação da lei que o instituiu ou aumentou.",
        "só pode ser cobrado no exercício seguinte ao da lei, sem nenhum prazo mínimo adicional.",
        "deve ser pago em até noventa dias da ocorrência do fato gerador.",
        "pode ser cobrado imediatamente, sempre que instituído por medida provisória.",
        "não se aplica a nenhum imposto de competência da União.",
      ],
      e: "A noventena soma-se à anterioridade anual. Há exceções, como II, IE, IOF e o imposto extraordinário de guerra; o IR é exceção apenas à noventena.",
    },
    {
      id: "xtb03", t: "obrigacao",
      ce: "Segundo o CTN, a obrigação tributária acessória, pelo simples fato da sua inobservância, converte-se em obrigação principal relativamente à penalidade pecuniária.",
      g: true,
      e: "Art. 113, § 3º, do CTN. A obrigação principal envolve pagar tributo ou penalidade; a acessória envolve fazer ou deixar de fazer algo no interesse da fiscalização.",
    },
    {
      id: "xtb04", t: "tributos",
      q: "As taxas podem ser cobradas, segundo a CF e o CTN, em razão:",
      o: [
        "do exercício regular do poder de polícia ou da utilização de serviço público específico e divisível, prestado ao contribuinte ou posto à sua disposição.",
        "de qualquer atividade estatal geral e indivisível, como a segurança pública.",
        "da valorização imobiliária decorrente de obra pública.",
        "da renda auferida pelo contribuinte no exercício.",
        "de ato ilícito praticado pelo contribuinte.",
      ],
      e: "Art. 145, II, da CF e art. 77 do CTN. Serviço geral e indivisível não pode ser custeado por taxa; valorização por obra pública é fato gerador de contribuição de melhoria.",
    },
  ],

  contabilidade: [
    {
      id: "xct01", t: "conceitos_cont",
      q: "A equação fundamental do patrimônio é representada por:",
      o: [
        "Ativo = Passivo + Patrimônio Líquido.",
        "Ativo + Passivo = Patrimônio Líquido.",
        "Passivo = Ativo + Patrimônio Líquido.",
        "Receitas = Despesas + Patrimônio Líquido.",
        "Ativo = Receitas − Despesas.",
      ],
      e: "Bens e direitos (Ativo) são financiados por obrigações com terceiros (Passivo) e por recursos próprios (PL). Logo, PL = Ativo − Passivo.",
    },
    {
      id: "xct02", t: "contas",
      q: "De acordo com o método das partidas dobradas, as contas do ativo:",
      o: [
        "aumentam por débito e diminuem por crédito.",
        "aumentam por crédito e diminuem por débito.",
        "só recebem lançamentos a crédito.",
        "nunca são afetadas por lançamentos de receita.",
        "têm saldo de natureza credora.",
      ],
      e: "Contas de ativo e de despesa têm natureza devedora (aumentam a débito). Passivo, Patrimônio Líquido e receitas têm natureza credora.",
    },
    {
      id: "xct03", t: "contas",
      ce: "A conta Fornecedores, que registra as compras a prazo, é classificada no passivo e tem saldo de natureza credora.",
      g: true,
      e: "Fornecedores é obrigação com terceiros (em regra, passivo circulante) e tem natureza credora.",
    },
    {
      id: "xct04", t: "demonstracoes",
      q: "A demonstração contábil que evidencia a formação do resultado do período, confrontando receitas, custos e despesas, é:",
      o: [
        "a Demonstração do Resultado do Exercício (DRE).",
        "o Balanço Patrimonial.",
        "a Demonstração dos Fluxos de Caixa.",
        "a Demonstração das Mutações do Patrimônio Líquido.",
        "o Balancete de Verificação.",
      ],
      e: "A DRE mostra o lucro ou o prejuízo do período. O Balanço Patrimonial mostra a posição do patrimônio em uma data.",
    },
    {
      id: "xct05", t: "conceitos_cont",
      q: "Pelo regime de competência, receitas e despesas devem ser reconhecidas:",
      o: [
        "no período em que ocorrerem os fatos geradores, independentemente do recebimento ou do pagamento.",
        "somente quando houver recebimento ou pagamento em dinheiro.",
        "no exercício seguinte ao da sua ocorrência.",
        "apenas no encerramento do exercício, pelo saldo de caixa.",
        "conforme a conveniência do administrador da entidade.",
      ],
      e: "O regime de competência é a regra na contabilidade societária. O regime de caixa considera o momento do pagamento ou do recebimento.",
    },
  ],

  direitos_humanos: [
    {
      id: "xdh01", t: "dudh",
      q: "A Declaração Universal dos Direitos Humanos foi adotada e proclamada pela Assembleia Geral da ONU em:",
      o: ["1948.", "1945.", "1966.", "1969.", "1988."],
      e: "A DUDH é de 10 de dezembro de 1948. A Carta da ONU é de 1945; os Pactos Internacionais, de 1966; a Convenção Americana (Pacto de San José), de 1969.",
    },
    {
      id: "xdh02", t: "pacto",
      q: "A Convenção Americana sobre Direitos Humanos é também conhecida como:",
      o: [
        "Pacto de San José da Costa Rica.",
        "Pacto Internacional dos Direitos Civis e Políticos.",
        "Carta de Banjul.",
        "Convenção Europeia de Direitos Humanos.",
        "Declaração e Programa de Ação de Viena.",
      ],
      e: "Assinada em 1969, em San José; o Brasil a promulgou pelo Decreto 678/1992.",
    },
    {
      id: "xdh03", t: "pacto",
      ce: "Segundo o STF, os tratados internacionais de direitos humanos aprovados sem o rito do art. 5º, § 3º, da Constituição têm status supralegal: ficam abaixo da Constituição e acima das leis ordinárias.",
      g: true,
      e: "Entendimento firmado no RE 466.343. Os tratados aprovados com o rito das emendas (três quintos, em dois turnos, nas duas Casas) equivalem a emendas constitucionais.",
    },
    {
      id: "xdh04", t: "teoria_dh",
      q: "Na divisão dos direitos humanos em gerações (ou dimensões), a primeira geração corresponde aos:",
      o: [
        "direitos civis e políticos, ligados à liberdade.",
        "direitos sociais, econômicos e culturais, ligados à igualdade.",
        "direitos de solidariedade, como o meio ambiente equilibrado.",
        "direitos ligados à biotecnologia e à informática.",
        "direitos exclusivamente coletivos dos consumidores.",
      ],
      e: "1ª dimensão: liberdade (direitos civis e políticos); 2ª: igualdade (sociais, econômicos e culturais); 3ª: fraternidade ou solidariedade (direitos difusos).",
    },
    {
      id: "xdh05", t: "pacto",
      ce: "O Pacto de San José da Costa Rica admite a prisão civil por dívida apenas no caso de inadimplemento de obrigação alimentar.",
      g: true,
      e: "Art. 7º, item 7, da Convenção. Por isso o STF afastou a prisão do depositário infiel (Súmula Vinculante 25).",
    },
    {
      id: "xdh06", t: "dudh",
      ce: "A Declaração Universal dos Direitos Humanos foi celebrada como tratado internacional e, por isso, dependeu da ratificação de cada Estado para entrar em vigor.",
      g: false,
      e: "A DUDH foi adotada como resolução da Assembleia Geral da ONU (Resolução 217-A), e não como tratado sujeito a ratificação. Sua força é reconhecida como costume internacional.",
    },
  ],

  arquivologia: [
    {
      id: "xar01", t: "ciclo",
      q: "Segundo a teoria das três idades, os documentos em tramitação, de uso frequente pela administração que os produziu, pertencem ao arquivo:",
      o: ["corrente.", "intermediário.", "permanente.", "histórico.", "de custódia definitiva."],
      e: "Corrente (1ª idade): uso frequente. Intermediário (2ª): uso esporádico, aguardando a destinação. Permanente (3ª): valor histórico, probatório e informativo, com guarda definitiva.",
    },
    {
      id: "xar02", t: "gestao_doc",
      q: "O instrumento que fixa os prazos de guarda nas fases corrente e intermediária e a destinação final dos documentos (eliminação ou guarda permanente) é:",
      o: [
        "a tabela de temporalidade de documentos.",
        "o plano de classificação de documentos.",
        "o inventário analítico.",
        "o registro de protocolo.",
        "o arranjo do fundo.",
      ],
      e: "A tabela de temporalidade, aprovada pela autoridade competente, define prazos e destinação. O plano de classificação organiza os documentos por funções e atividades.",
    },
    {
      id: "xar03", t: "conceitos",
      ce: "O princípio da proveniência determina que os arquivos de uma mesma entidade produtora não devem ser misturados aos de outras origens.",
      g: true,
      e: "É também chamado de princípio do respeito aos fundos.",
    },
    {
      id: "xar04", t: "preservacao",
      q: "Para a conservação preventiva de documentos em papel, é recomendável:",
      o: [
        "controlar a temperatura e a umidade relativa do ar e evitar a incidência direta de luz.",
        "usar clipes e grampos metálicos para manter os papéis unidos.",
        "guardar os documentos em locais úmidos e sem ventilação.",
        "plastificar os documentos originais de valor permanente.",
        "reparar rasgos com fita adesiva comum.",
      ],
      e: "Grampos metálicos oxidam, a fita adesiva mancha e a plastificação é irreversível e danifica o suporte. O controle ambiental é a base da conservação.",
    },
  ],

  processo_penal: [
    {
      id: "xpp01", t: "inquerito",
      q: "De acordo com a regra geral do CPP, o inquérito policial, no caso de indiciado preso, deve terminar no prazo de:",
      o: ["10 dias.", "30 dias.", "15 dias.", "5 dias.", "60 dias."],
      e: "Art. 10 do CPP: 10 dias se o indiciado estiver preso e 30 dias se estiver solto. Leis especiais trazem prazos próprios, como a Lei de Drogas.",
    },
    {
      id: "xpp02", t: "inquerito",
      ce: "A autoridade policial poderá mandar arquivar os autos de inquérito quando entender que não há indícios de autoria.",
      g: false,
      e: "Art. 17 do CPP: a autoridade policial não poderá mandar arquivar autos de inquérito.",
    },
    {
      id: "xpp03", t: "prisoes",
      q: "Nos termos do art. 302 do CPP, considera-se em flagrante delito quem:",
      o: [
        "é encontrado, logo depois, com instrumentos, armas, objetos ou papéis que façam presumir ser ele o autor da infração.",
        "foi apontado como suspeito por testemunha uma semana após o crime.",
        "é investigado em inquérito policial instaurado há mais de 30 dias.",
        "possui antecedentes criminais pelo mesmo tipo de crime.",
        "se apresenta espontaneamente à autoridade dias depois do fato.",
      ],
      e: "O art. 302 prevê o flagrante próprio (está cometendo ou acaba de cometer), o impróprio (perseguido logo após) e o presumido (encontrado logo depois com objetos que façam presumir a autoria).",
    },
    {
      id: "xpp04", t: "acao_penal",
      q: "Na ação penal privada, o prazo decadencial para o ofendido oferecer a queixa é, em regra, de:",
      o: [
        "seis meses, contados do dia em que vier a saber quem é o autor do crime.",
        "trinta dias, contados da data do fato.",
        "um ano, contado da data do fato.",
        "dois anos, contados da conclusão do inquérito.",
        "noventa dias, contados do registro da ocorrência.",
      ],
      e: "Art. 38 do CPP e art. 103 do CP: seis meses a partir do conhecimento da autoria.",
    },
  ],

  matfin: [
    {
      id: "xmf01", t: "juros_simples",
      q: "Um capital de R$ 2.000,00, aplicado a juros simples de 3% ao mês durante 5 meses, rende juros de:",
      o: ["R$ 300,00.", "R$ 318,55.", "R$ 30,00.", "R$ 600,00.", "R$ 150,00."],
      e: "J = C · i · t = 2.000 × 0,03 × 5 = R$ 300,00. Em juros compostos, o rendimento seria de cerca de R$ 318,55.",
    },
    {
      id: "xmf02", t: "juros_compostos",
      q: "Um capital de R$ 1.000,00, aplicado a juros compostos de 10% ao mês por 2 meses, produz o montante de:",
      o: ["R$ 1.210,00.", "R$ 1.200,00.", "R$ 1.100,00.", "R$ 1.221,00.", "R$ 1.020,00."],
      e: "M = C · (1 + i)ⁿ = 1.000 × 1,1² = R$ 1.210,00. Em juros simples, seriam R$ 1.200,00.",
    },
    {
      id: "xmf03", t: "taxas",
      q: "No regime de juros simples, a taxa de 2% ao mês é proporcional à taxa anual de:",
      o: ["24% ao ano.", "26,82% ao ano.", "12% ao ano.", "20% ao ano.", "2% ao ano."],
      e: "Taxas proporcionais (juros simples): 2% × 12 = 24% ao ano. A taxa equivalente em juros compostos seria (1,02)¹² − 1 ≈ 26,82% ao ano.",
    },
  ],

  penal: [
    {
      id: "xpe01", t: "excludentes",
      q: "Segundo o art. 25 do Código Penal, entende-se em legítima defesa quem, usando moderadamente dos meios necessários, repele:",
      o: [
        "injusta agressão, atual ou iminente, a direito seu ou de outrem.",
        "perigo atual, que não provocou por sua vontade nem podia de outro modo evitar.",
        "agressão já encerrada, como forma de revide.",
        "agressão justa praticada por agente público no cumprimento do dever legal.",
        "ameaça futura e incerta a direito seu.",
      ],
      e: "O perigo atual que o agente não provocou caracteriza o estado de necessidade (art. 24 do CP), e não a legítima defesa.",
    },
  ],

  transito: [
    {
      id: "xtr01", t: "habilitacao",
      q: "Segundo o Código de Trânsito Brasileiro, a Permissão para Dirigir tem validade de:",
      o: ["um ano.", "seis meses.", "dois anos.", "cinco anos.", "dez anos."],
      e: "Art. 148, § 2º, do CTB. Ao fim do prazo, o condutor recebe a CNH se não tiver cometido infração grave ou gravíssima nem for reincidente em infração média.",
    },
    {
      id: "xtr02", t: "normas",
      ce: "Nas vias urbanas sem sinalização regulamentadora, a velocidade máxima permitida nas vias arteriais é de 60 km/h.",
      g: true,
      e: "Art. 61, § 1º, I, do CTB: 80 km/h nas vias de trânsito rápido, 60 km/h nas arteriais, 40 km/h nas coletoras e 30 km/h nas locais.",
    },
  ],

  legislacao_especial: [
    {
      id: "xle01", t: "maria_penha",
      ce: "Segundo a Lei Maria da Penha, a violência doméstica e familiar contra a mulher inclui, além da física, as violências psicológica, sexual, patrimonial e moral.",
      g: true,
      e: "Art. 7º da Lei 11.340/2006 lista as cinco formas de violência: física, psicológica, sexual, patrimonial e moral.",
    },
    {
      id: "xle02", t: "hediondos",
      q: "Segundo o art. 5º, XLIII, da CF, a prática da tortura, o tráfico ilícito de entorpecentes, o terrorismo e os crimes definidos como hediondos são:",
      o: [
        "inafiançáveis e insuscetíveis de graça ou anistia.",
        "imprescritíveis e passíveis de anistia.",
        "afiançáveis, mas insuscetíveis de indulto.",
        "imprescritíveis e inafiançáveis.",
        "puníveis apenas com pena de multa.",
      ],
      e: "Imprescritíveis (e inafiançáveis) são o racismo e a ação de grupos armados contra a ordem constitucional (art. 5º, XLII e XLIV).",
    },
    {
      id: "xle03", t: "drogas",
      q: "Na Lei 11.343/2006, quem adquire, guarda ou traz consigo droga para consumo pessoal (art. 28):",
      o: [
        "não recebe pena privativa de liberdade, ficando sujeito a advertência, prestação de serviços à comunidade ou medida educativa.",
        "é punido com reclusão de 5 a 15 anos.",
        "responde pelo crime de tráfico de drogas.",
        "é punido com detenção de 6 meses a 2 anos.",
        "pratica crime hediondo.",
      ],
      e: "O art. 28 prevê advertência, prestação de serviços à comunidade e comparecimento a programa ou curso educativo. Em 2024, o STF decidiu que o porte de maconha para uso pessoal é ilícito administrativo, presumindo-se usuário quem porta até 40 g.",
    },
  ],

  administracao: [
    {
      id: "xad01", t: "funcoes",
      q: "As funções do processo administrativo, na abordagem neoclássica (PODC), são:",
      o: [
        "planejamento, organização, direção e controle.",
        "produção, operação, distribuição e comercialização.",
        "pesquisa, orçamento, decisão e cobrança.",
        "planejamento, orçamento, delegação e centralização.",
        "previsão, obediência, disciplina e comando.",
      ],
      e: "Fayol propôs prever, organizar, comandar, coordenar e controlar; a abordagem neoclássica sintetizou essas funções em PODC.",
    },
    {
      id: "xad02", t: "modelos",
      q: "O modelo de administração pública com foco em resultados, eficiência e no cidadão como destinatário dos serviços, impulsionado no Brasil pelo Plano Diretor da Reforma do Aparelho do Estado (1995), é o modelo:",
      o: ["gerencial.", "patrimonialista.", "burocrático.", "feudal.", "clientelista."],
      e: "No patrimonialismo, público e privado se confundem; a burocracia (Weber) foca o controle de procedimentos; o modelo gerencial foca resultados.",
    },
    {
      id: "xad03", t: "qualidade",
      q: "O ciclo PDCA, usado na gestão da qualidade, corresponde às etapas:",
      o: [
        "planejar, executar, verificar e agir.",
        "prever, decidir, comandar e avaliar.",
        "priorizar, delegar, cobrar e arquivar.",
        "planejar, dirigir, coordenar e auditar.",
        "produzir, distribuir, consumir e analisar.",
      ],
      e: "Plan, Do, Check, Act: ciclo de melhoria contínua difundido por Deming.",
    },
  ],

  vendas: [
    {
      id: "xvd01", t: "marketing",
      q: "O composto de marketing (4 Ps) é formado por:",
      o: [
        "produto, preço, praça e promoção.",
        "pessoas, processos, prazo e público.",
        "produto, pesquisa, propaganda e prospecção.",
        "preço, prazo, parcelamento e pagamento.",
        "planejamento, posicionamento, perfil e performance.",
      ],
      e: "Proposto por McCarthy: produto, preço, praça (distribuição) e promoção (comunicação).",
    },
    {
      id: "xvd02", t: "cdc",
      q: "Segundo o Código de Defesa do Consumidor, o consumidor pode desistir do contrato no prazo de 7 dias quando a contratação ocorrer:",
      o: [
        "fora do estabelecimento comercial, especialmente por telefone ou a domicílio.",
        "dentro da loja física, depois de experimentar o produto.",
        "somente em compras acima de um salário mínimo.",
        "apenas para produtos com defeito aparente.",
        "em qualquer compra, no prazo de 30 dias.",
      ],
      e: "Art. 49 do CDC: direito de arrependimento de 7 dias, contados da assinatura ou do recebimento, nas contratações fora do estabelecimento (hoje, principalmente pela internet).",
    },
    {
      id: "xvd03", t: "cdc",
      ce: "Pelo CDC, o prazo para reclamar de vícios aparentes ou de fácil constatação em produtos duráveis é de 90 dias.",
      g: true,
      e: "Art. 26, II, do CDC: 90 dias para produtos e serviços duráveis; 30 dias para os não duráveis (inciso I).",
    },
    {
      id: "xvd04", t: "negociacao",
      q: "Na negociação, a sigla BATNA (em português, MAANA) designa:",
      o: [
        "a melhor alternativa à negociação de um acordo, caso a negociação fracasse.",
        "o preço máximo que o comprador aceita pagar.",
        "a margem de lucro mínima da empresa.",
        "o prazo final para fechar o acordo.",
        "o desconto padrão concedido ao cliente.",
      ],
      e: "Conceito de Fisher e Ury (Projeto de Negociação de Harvard): conhecer a sua melhor alternativa define até onde vale ceder.",
    },
  ],

  constitucional: [
    {
      id: "xcf01", t: "remedios",
      q: "Para assegurar o conhecimento de informações relativas à pessoa do impetrante, constantes de registros ou bancos de dados de entidades governamentais ou de caráter público, a CF prevê o:",
      o: ["habeas data.", "habeas corpus.", "mandado de injunção.", "mandado de segurança coletivo.", "ação popular."],
      e: "Art. 5º, LXXII, da CF. O habeas corpus protege a liberdade de locomoção; o mandado de injunção supre a falta de norma regulamentadora.",
    },
    {
      id: "xcf02", t: "nacionalidade",
      q: "Segundo o art. 12, I, da CF, são brasileiros natos:",
      o: [
        "os nascidos no estrangeiro, de pai ou mãe brasileira, desde que qualquer deles esteja a serviço da República Federativa do Brasil.",
        "os estrangeiros residentes no Brasil há mais de 15 anos ininterruptos e sem condenação penal.",
        "os originários de países de língua portuguesa com residência por um ano ininterrupto no Brasil.",
        "os nascidos no Brasil de pais estrangeiros que estejam a serviço de seu país.",
        "os naturalizados que prestarem serviço militar no Brasil.",
      ],
      e: "Os nascidos no Brasil de pais estrangeiros a serviço de seu país não são natos. Residência por 15 anos e origem em país lusófono são hipóteses de naturalização.",
    },
    {
      id: "xcf03", t: "poderes",
      ce: "Compete privativamente ao Senado Federal processar e julgar o Presidente da República nos crimes de responsabilidade, após autorização da Câmara dos Deputados por dois terços de seus membros.",
      g: true,
      e: "Arts. 51, I, e 52, I, da CF. Nos crimes comuns, o julgamento é do STF (art. 102, I, b).",
    },
  ],

  administrativo: [
    {
      id: "xam01", t: "agentes",
      q: "Segundo a Lei 8.112/1990, o prazo para o servidor empossado entrar em exercício é de:",
      o: [
        "15 dias, contados da data da posse.",
        "30 dias, contados da publicação do ato de provimento.",
        "5 dias, contados da nomeação.",
        "60 dias, contados da posse.",
        "10 dias úteis, contados da nomeação.",
      ],
      e: "Art. 15, § 1º, da Lei 8.112/1990. Já a posse deve ocorrer em até 30 dias da publicação do ato de provimento (art. 13, § 1º).",
    },
    {
      id: "xam02", t: "responsabilidade",
      q: "A responsabilidade civil do Estado pelos danos que seus agentes, nessa qualidade, causarem a terceiros (art. 37, § 6º, da CF) é, em regra:",
      o: [
        "objetiva, assegurado o direito de regresso contra o agente responsável nos casos de dolo ou culpa.",
        "subjetiva, dependendo sempre da prova de culpa do serviço.",
        "inexistente, quando o agente agir no exercício da função.",
        "exclusiva do agente, que responde diretamente perante a vítima.",
        "objetiva, sem direito de regresso contra o agente.",
      ],
      e: "Teoria do risco administrativo: o Estado responde independentemente de culpa, e o agente responde em ação regressiva se agiu com dolo ou culpa.",
    },
    {
      id: "xam03", t: "improbidade",
      ce: "Após a Lei 14.230/2021, os atos de improbidade administrativa exigem dolo para sua configuração, não havendo mais modalidade culposa.",
      g: true,
      e: "A reforma da Lei 8.429/1992 passou a exigir dolo em todas as modalidades de improbidade (art. 1º, §§ 1º a 3º, e arts. 9º, 10 e 11).",
    },
  ],

  previdenciario: [
    {
      id: "xpv01", t: "seguridade",
      q: "Nos termos do art. 194 da CF, a seguridade social compreende um conjunto integrado de ações destinadas a assegurar os direitos relativos:",
      o: [
        "à saúde, à previdência e à assistência social.",
        "à educação, à saúde e ao trabalho.",
        "à previdência, ao lazer e à moradia.",
        "à assistência social, à educação e à segurança.",
        "à saúde, à cultura e ao esporte.",
      ],
      e: "O tripé da seguridade: saúde (universal, sem contribuição), previdência (contributiva) e assistência social (a quem dela necessitar).",
    },
    {
      id: "xpv02", t: "carencia",
      q: "Segundo a Lei 8.213/1991, independe de carência a concessão de:",
      o: [
        "pensão por morte.",
        "aposentadoria por idade.",
        "aposentadoria especial.",
        "salário-maternidade da segurada contribuinte individual.",
        "aposentadoria por tempo de contribuição.",
      ],
      e: "Art. 26 da Lei 8.213/1991: pensão por morte, salário-família e auxílio-acidente independem de carência. As aposentadorias por idade, especial e por tempo de contribuição exigem 180 contribuições, e o salário-maternidade da contribuinte individual exige 10.",
    },
    {
      id: "xpv03", t: "assistencia",
      ce: "O benefício de prestação continuada da assistência social garante um salário mínimo mensal à pessoa com deficiência e ao idoso que comprovem não possuir meios de prover a própria manutenção, independentemente de contribuição.",
      g: true,
      e: "Art. 203, V, da CF e Lei 8.742/1993 (LOAS). Para o BPC, considera-se idosa a pessoa com 65 anos ou mais.",
    },
  ],

  etica: [
    {
      id: "xet01", t: "lai",
      q: "Segundo a Lei de Acesso à Informação (Lei 12.527/2011), quando não for possível conceder o acesso imediato, o órgão deve responder ao pedido em até:",
      o: [
        "20 dias, prorrogáveis por mais 10 dias, mediante justificativa.",
        "30 dias, prorrogáveis por mais 30 dias.",
        "5 dias úteis, improrrogáveis.",
        "15 dias, prorrogáveis por mais 15 dias.",
        "60 dias, sem possibilidade de prorrogação.",
      ],
      e: "Art. 11, §§ 1º e 2º, da Lei 12.527/2011.",
    },
    {
      id: "xet02", t: "lai",
      ce: "Pela Lei de Acesso à Informação, o pedido deve conter a identificação do requerente e a especificação da informação requerida, sendo vedadas exigências relativas aos motivos da solicitação.",
      g: true,
      e: "Art. 10, caput e § 3º, da Lei 12.527/2011.",
    },
  ],

  portugues: [
    {
      id: "xpt01", t: "crase",
      q: "O acento grave indicativo de crase está empregado corretamente em:",
      o: [
        "Fui à farmácia comprar remédio.",
        "Começou à chover forte.",
        "Ele fez referência à este documento.",
        "Entregou o relatório à você.",
        "Caminhamos lado à lado.",
      ],
      e: "Não há crase antes de verbo (chover), de pronome demonstrativo como 'este', de pronome de tratamento como 'você' nem em expressões com palavras repetidas. Em 'ir a + a farmácia', há crase.",
    },
    {
      id: "xpt02", t: "concordancia",
      q: "Está de acordo com a norma-padrão, quanto à concordância verbal, a frase:",
      o: [
        "Faz dez anos que ele foi aprovado no concurso.",
        "Fazem dez anos que ele foi aprovado no concurso.",
        "Haviam muitos candidatos na sala.",
        "Existe muitas dúvidas sobre o edital.",
        "Vende-se casas na praia.",
      ],
      e: "'Fazer' (indicando tempo) e 'haver' (no sentido de existir) são impessoais e ficam no singular. 'Existir' concorda com o sujeito (existem dúvidas) e, na voz passiva sintética, o verbo concorda com o sujeito (vendem-se casas).",
    },
    {
      id: "xpt03", t: "regencia",
      q: "Quanto à regência verbal, segundo a norma-padrão, está correta a frase:",
      o: [
        "Assisti ao filme que você indicou.",
        "Prefiro mais estudar do que trabalhar.",
        "Ele sempre obedece o regulamento.",
        "Aspiro o cargo de analista.",
        "Esqueci do compromisso de amanhã.",
      ],
      e: "'Assistir' (ver) e 'aspirar' (desejar) exigem a preposição 'a'; 'preferir' rejeita 'mais' e 'do que' (prefiro estudar a trabalhar); 'obedecer' pede 'a'; 'esquecer' sem pronome não pede 'de' (esqueci o compromisso / esqueci-me do compromisso).",
    },
  ],

  informatica: [
    {
      id: "xin01", t: "seguranca",
      q: "O código malicioso que criptografa os dados da vítima e exige pagamento de resgate para liberá-los é o:",
      o: ["ransomware.", "spyware.", "adware.", "worm.", "keylogger."],
      e: "O spyware espiona, o adware exibe propaganda, o worm se propaga sozinho pela rede e o keylogger captura o que é digitado.",
    },
    {
      id: "xin02", t: "redes",
      ce: "O protocolo HTTPS utiliza criptografia (TLS) para proteger a comunicação entre o navegador e o servidor.",
      g: true,
      e: "HTTPS é o HTTP sobre TLS; a porta padrão é a 443.",
    },
  ],
};
