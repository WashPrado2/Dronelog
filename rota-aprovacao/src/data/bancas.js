// Perfis das bancas organizadoras.
// formato: "ce" = itens Certo/Errado | "me" = múltipla escolha
// alternativas: quantidade de opções por questão (só para "me")
// minutosPorQuestao: média aproximada usada para cronometrar o simulado

export const BANCAS = {
  cebraspe: {
    id: "cebraspe",
    nome: "Cebraspe",
    apelido: "antigo Cespe/UnB",
    formato: "ce",
    alternativas: 2,
    penalidade: true,
    minutosPorQuestao: 2.25,
    site: "https://www.cebraspe.org.br/concursos",
    resumo: "Itens de Certo ou Errado. Cada item errado anula um item certo.",
    dicas: [
      "Uma resposta errada anula uma certa: deixe em branco o item em que você não tem segurança.",
      "Cobra muito a literalidade da lei e a jurisprudência do STF e do STJ.",
      "Atenção a palavras que mudam o sentido do item: “somente”, “exclusivamente”, “sempre”, “vedado”, “facultado”.",
      "Em Português, cai muita reescrita de trechos: verifique se o sentido e a correção gramatical foram mantidos.",
    ],
    estiloIA:
      "Itens no formato Certo/Errado do Cebraspe: quando útil, um texto-base ou uma situação hipotética curta, seguido de uma única afirmação para o candidato julgar. Cobre literalidade da lei e jurisprudência do STF/STJ, com pegadinhas por troca de palavras-chave (prazos, números, 'exclusivamente', 'vedado', 'facultado'). Em Português, use itens de reescrita e de correção gramatical. Equilibre itens certos e errados.",
  },
  fgv: {
    id: "fgv",
    nome: "FGV",
    apelido: "Fundação Getulio Vargas",
    formato: "me",
    alternativas: 5,
    penalidade: false,
    minutosPorQuestao: 3,
    site: "https://conhecimento.fgv.br/concursos",
    resumo: "Múltipla escolha com 5 alternativas (A a E). Questões longas e contextualizadas.",
    dicas: [
      "Enunciados longos, com casos práticos: leia primeiro o comando da questão.",
      "Interpretação de texto profunda em Português, com textos grandes.",
      "Gosta de questões com afirmativas I, II e III para o candidato julgar.",
      "Cobra a lei, mas exige aplicar o conceito ao caso concreto.",
    ],
    estiloIA:
      "Questões de múltipla escolha da FGV com 5 alternativas: enunciados contextualizados com casos práticos (personagens e situações), exigindo aplicação do conceito; às vezes no formato de afirmativas I, II e III. Alternativas plausíveis e de tamanho semelhante.",
  },
  fcc: {
    id: "fcc",
    nome: "FCC",
    apelido: "Fundação Carlos Chagas",
    formato: "me",
    alternativas: 5,
    penalidade: false,
    minutosPorQuestao: 3,
    site: "https://www.concursosfcc.com.br",
    resumo: "Múltipla escolha com 5 alternativas (A a E). Forte cobrança da letra da lei.",
    dicas: [
      "Cobra a literalidade da lei (“lei seca”): leia os artigos mais cobrados várias vezes.",
      "Português com foco em gramática tradicional: concordância, regência, crase e pontuação.",
      "Enunciados mais diretos e objetivos.",
    ],
    estiloIA:
      "Questões de múltipla escolha da FCC com 5 alternativas: enunciados diretos, muito apego à literalidade da lei (com alternativas que trocam uma palavra do texto legal) e gramática tradicional em Português.",
  },
  cesgranrio: {
    id: "cesgranrio",
    nome: "Cesgranrio",
    apelido: "Fundação Cesgranrio",
    formato: "me",
    alternativas: 5,
    penalidade: false,
    minutosPorQuestao: 3.5,
    site: "https://www.cesgranrio.org.br/concursos",
    resumo: "Múltipla escolha com 5 alternativas (A a E). Muito usada em bancos e estatais.",
    dicas: [
      "Banca tradicional de concursos bancários (Banco do Brasil, Caixa) e da Petrobras.",
      "Matemática e Matemática Financeira com contas: treine cálculo sem calculadora.",
      "Conhecimentos Bancários e Vendas com questões contextualizadas no dia a dia do banco.",
    ],
    estiloIA:
      "Questões de múltipla escolha da Cesgranrio com 5 alternativas: contextualizadas em situações do dia a dia (por exemplo, atendimento bancário), com cálculos que podem ser feitos à mão e alternativas numéricas próximas.",
  },
  vunesp: {
    id: "vunesp",
    nome: "Vunesp",
    apelido: "Fundação Vunesp",
    formato: "me",
    alternativas: 5,
    penalidade: false,
    minutosPorQuestao: 2.7,
    site: "https://www.vunesp.com.br",
    resumo: "Múltipla escolha com 5 alternativas (A a E). Muito presente em concursos de SP.",
    dicas: [
      "Interpretação de texto com tirinhas, charges e crônicas.",
      "Gramática aplicada ao texto: troca de palavras e reescrita.",
      "Nas matérias jurídicas, cobra bastante a lei seca.",
    ],
    estiloIA:
      "Questões de múltipla escolha da Vunesp com 5 alternativas: diretas, com foco em lei seca nas disciplinas jurídicas e em gramática aplicada ao texto em Português.",
  },
  ibfc: {
    id: "ibfc",
    nome: "IBFC",
    apelido: "Instituto Brasileiro de Formação e Capacitação",
    formato: "me",
    alternativas: 4,
    penalidade: false,
    minutosPorQuestao: 3,
    site: "https://www.ibfc.org.br",
    resumo: "Múltipla escolha com 4 alternativas (A a D) na maioria das provas recentes.",
    dicas: [
      "Questões mais diretas e conceituais.",
      "Usa bastante “assinale a alternativa correta/incorreta” e afirmativas V/F.",
      "Confira no edital: algumas provas usam 5 alternativas.",
    ],
    estiloIA:
      "Questões de múltipla escolha do IBFC com 4 alternativas: diretas e conceituais, às vezes com afirmativas para o candidato julgar como verdadeiras ou falsas.",
  },
  aocp: {
    id: "aocp",
    nome: "Instituto AOCP",
    apelido: "AOCP",
    formato: "me",
    alternativas: 5,
    penalidade: false,
    minutosPorQuestao: 3,
    site: "https://www.institutoaocp.org.br",
    resumo: "Múltipla escolha com 5 alternativas (A a E).",
    dicas: [
      "Cobra conceitos de forma direta e a letra da lei.",
      "Comum em concursos de saúde, prefeituras e polícias estaduais.",
    ],
    estiloIA:
      "Questões de múltipla escolha do Instituto AOCP com 5 alternativas: diretas, conceituais e com apego à letra da lei.",
  },
  outra_me: {
    id: "outra_me",
    nome: "Outra banca (múltipla escolha)",
    apelido: "",
    formato: "me",
    alternativas: 5,
    penalidade: false,
    minutosPorQuestao: 3,
    site: "",
    resumo: "Múltipla escolha com 5 alternativas.",
    dicas: ["Leia o edital para conhecer o número de questões, o tempo de prova e os critérios de eliminação."],
    estiloIA: "Questões de múltipla escolha com 5 alternativas, no padrão mais comum dos concursos brasileiros.",
  },
  outra_ce: {
    id: "outra_ce",
    nome: "Outra banca (certo/errado)",
    apelido: "",
    formato: "ce",
    alternativas: 2,
    penalidade: true,
    minutosPorQuestao: 2.25,
    site: "",
    resumo: "Itens de Certo ou Errado (com desconto por erro).",
    dicas: ["Confira no edital se um item errado anula um certo."],
    estiloIA: "Itens no formato Certo/Errado, com uma afirmação por item.",
  },
};

export const LISTA_BANCAS = Object.values(BANCAS);

export function getBanca(id) {
  return BANCAS[id] || BANCAS.outra_me;
}
