// Disciplinas, tópicos (assuntos do edital) e leituras oficiais.
// Cada tópico pode apontar para leis (ids de LEIS) e trazer artigos mais cobrados.
// sigla/cor: cada matéria é uma "linha" do mapa da rota, com cor e sigla próprias.

const P = "https://www.planalto.gov.br/ccivil_03/";

export const LEIS = {
  cf88: { titulo: "Constituição Federal de 1988", url: P + "constituicao/constituicao.htm" },
  l8112: { titulo: "Lei nº 8.112/1990 — Regime Jurídico dos Servidores Federais", url: P + "leis/l8112cons.htm" },
  l9784: { titulo: "Lei nº 9.784/1999 — Processo Administrativo Federal", url: P + "leis/l9784.htm" },
  l8429: { titulo: "Lei nº 8.429/1992 — Improbidade Administrativa", url: P + "leis/l8429.htm" },
  l14133: { titulo: "Lei nº 14.133/2021 — Licitações e Contratos", url: P + "_ato2019-2022/2021/lei/l14133.htm" },
  d1171: { titulo: "Decreto nº 1.171/1994 — Código de Ética do Servidor Federal", url: P + "decreto/d1171.htm" },
  l12527: { titulo: "Lei nº 12.527/2011 — Lei de Acesso à Informação", url: P + "_ato2011-2014/2011/lei/l12527.htm" },
  l12813: { titulo: "Lei nº 12.813/2013 — Conflito de Interesses", url: P + "_ato2011-2014/2013/lei/l12813.htm" },
  l13709: { titulo: "Lei nº 13.709/2018 — LGPD", url: P + "_ato2015-2018/2018/lei/l13709.htm" },
  l8213: { titulo: "Lei nº 8.213/1991 — Planos de Benefícios da Previdência", url: P + "leis/l8213cons.htm" },
  l8212: { titulo: "Lei nº 8.212/1991 — Custeio da Seguridade Social", url: P + "leis/l8212cons.htm" },
  d3048: { titulo: "Decreto nº 3.048/1999 — Regulamento da Previdência Social", url: P + "decreto/d3048.htm" },
  l8742: { titulo: "Lei nº 8.742/1993 — LOAS (Assistência Social)", url: P + "leis/l8742.htm" },
  cp: { titulo: "Código Penal (Decreto-Lei nº 2.848/1940)", url: P + "decreto-lei/del2848compilado.htm" },
  cpp: { titulo: "Código de Processo Penal (Decreto-Lei nº 3.689/1941)", url: P + "decreto-lei/del3689compilado.htm" },
  l7960: { titulo: "Lei nº 7.960/1989 — Prisão Temporária", url: P + "leis/l7960.htm" },
  ctb: { titulo: "Código de Trânsito Brasileiro (Lei nº 9.503/1997)", url: P + "leis/l9503compilado.htm" },
  l11343: { titulo: "Lei nº 11.343/2006 — Lei de Drogas", url: P + "_ato2004-2006/2006/lei/l11343.htm" },
  l8072: { titulo: "Lei nº 8.072/1990 — Crimes Hediondos", url: P + "leis/l8072.htm" },
  l13869: { titulo: "Lei nº 13.869/2019 — Abuso de Autoridade", url: P + "_ato2019-2022/2019/lei/l13869.htm" },
  l10826: { titulo: "Lei nº 10.826/2003 — Estatuto do Desarmamento", url: P + "leis/2003/l10.826.htm" },
  l11340: { titulo: "Lei nº 11.340/2006 — Lei Maria da Penha", url: P + "_ato2004-2006/2006/lei/l11340.htm" },
  l9455: { titulo: "Lei nº 9.455/1997 — Crimes de Tortura", url: P + "leis/l9455.htm" },
  l4595: { titulo: "Lei nº 4.595/1964 — Sistema Financeiro Nacional", url: P + "leis/l4595.htm" },
  l9613: { titulo: "Lei nº 9.613/1998 — Lavagem de Dinheiro", url: P + "leis/l9613.htm" },
  lc105: { titulo: "Lei Complementar nº 105/2001 — Sigilo Bancário", url: P + "leis/lcp/lcp105.htm" },
  cdc: { titulo: "Código de Defesa do Consumidor (Lei nº 8.078/1990)", url: P + "leis/l8078compilado.htm" },
  l8159: { titulo: "Lei nº 8.159/1991 — Política Nacional de Arquivos", url: P + "leis/l8159.htm" },
  ctn: { titulo: "Código Tributário Nacional (Lei nº 5.172/1966)", url: P + "leis/l5172compilado.htm" },
  d678: { titulo: "Decreto nº 678/1992 — Pacto de San José da Costa Rica", url: P + "decreto/d0678.htm" },
  l13460: { titulo: "Lei nº 13.460/2017 — Direitos do Usuário de Serviços Públicos", url: P + "_ato2015-2018/2017/lei/l13460.htm" },
  l12651: { titulo: "Lei nº 12.651/2012 — Código Florestal", url: P + "_ato2011-2014/2012/lei/l12651.htm" },
  l14785: { titulo: "Lei nº 14.785/2023 — Agrotóxicos", url: P + "_ato2023-2026/2023/lei/l14785.htm" },
  l8171: { titulo: "Lei nº 8.171/1991 — Política Agrícola", url: P + "leis/l8171.htm" },
  l12188: { titulo: "Lei nº 12.188/2010 — Política Nacional de ATER (PNATER)", url: P + "_ato2007-2010/2010/lei/l12188.htm" },
  l9696: { titulo: "Lei nº 9.696/1998 — Profissão de Educação Física", url: P + "leis/l9696.htm" },
  l8080: { titulo: "Lei nº 8.080/1990 — Lei Orgânica da Saúde", url: P + "leis/l8080.htm" },
  l8142: { titulo: "Lei nº 8.142/1990 — Participação e financiamento do SUS", url: P + "leis/l8142.htm" },
  d7508: { titulo: "Decreto nº 7.508/2011 — Organização do SUS", url: P + "_ato2011-2014/2011/decreto/d7508.htm" },
  l9394: { titulo: "Lei nº 9.394/1996 — LDB", url: P + "leis/l9394.htm" },
  l8069: { titulo: "Lei nº 8.069/1990 — Estatuto da Criança e do Adolescente", url: P + "leis/l8069.htm" },
};

export const DISCIPLINAS = [
  {
    id: "portugues",
    nome: "Língua Portuguesa",
    sigla: "PORT",
    cor: "#D7263D",
    topicos: [
      { id: "interpretacao", nome: "Interpretação e compreensão de textos" },
      { id: "tipologia", nome: "Tipologia e gêneros textuais" },
      { id: "ortografia", nome: "Ortografia e acentuação gráfica" },
      { id: "crase", nome: "Crase" },
      { id: "concordancia", nome: "Concordância verbal e nominal" },
      { id: "regencia", nome: "Regência verbal e nominal" },
      { id: "pontuacao", nome: "Pontuação" },
      { id: "pronomes", nome: "Emprego e colocação dos pronomes" },
      { id: "coesao", nome: "Coesão, coerência e conectivos" },
      { id: "semantica", nome: "Significação das palavras e reescrita" },
      { id: "classes", nome: "Classes de palavras" },
    ],
  },
  {
    id: "rlm",
    nome: "Raciocínio Lógico-Matemático",
    sigla: "RLM",
    cor: "#7B3FA0",
    topicos: [
      { id: "proposicoes", nome: "Proposições e conectivos lógicos" },
      { id: "equivalencias", nome: "Equivalências e negações (De Morgan)" },
      { id: "argumentos", nome: "Argumentação e diagramas lógicos" },
      { id: "conjuntos", nome: "Conjuntos" },
      { id: "contagem", nome: "Análise combinatória" },
      { id: "probabilidade", nome: "Probabilidade" },
      { id: "porcentagem", nome: "Porcentagem, razão e proporção" },
      { id: "sequencias", nome: "Sequências e padrões" },
    ],
  },
  {
    id: "informatica",
    nome: "Noções de Informática",
    sigla: "INFO",
    cor: "#1F6FD1",
    topicos: [
      { id: "windows", nome: "Sistema operacional Windows" },
      { id: "office", nome: "Editores de texto e planilhas (Word e Excel)" },
      { id: "internet", nome: "Internet, navegadores e correio eletrônico" },
      { id: "seguranca", nome: "Segurança da informação, malwares e backup" },
      { id: "redes", nome: "Redes de computadores e protocolos" },
      { id: "nuvem", nome: "Computação em nuvem e armazenamento" },
    ],
  },
  {
    id: "constitucional",
    nome: "Direito Constitucional",
    sigla: "CONST",
    cor: "#1E8E4E",
    topicos: [
      { id: "principios_fund", nome: "Princípios fundamentais (arts. 1º a 4º)", leis: ["cf88"], artigos: "Arts. 1º a 4º da CF/88" },
      { id: "direitos_fund", nome: "Direitos e deveres individuais e coletivos (art. 5º)", leis: ["cf88"], artigos: "Art. 5º da CF/88" },
      { id: "remedios", nome: "Remédios constitucionais", leis: ["cf88"], artigos: "Art. 5º, LXVIII a LXXIII, da CF/88" },
      { id: "sociais", nome: "Direitos sociais", leis: ["cf88"], artigos: "Arts. 6º a 11 da CF/88" },
      { id: "nacionalidade", nome: "Nacionalidade e direitos políticos", leis: ["cf88"], artigos: "Arts. 12 a 16 da CF/88" },
      { id: "organizacao", nome: "Organização do Estado", leis: ["cf88"], artigos: "Arts. 18 a 33 da CF/88" },
      { id: "adm_publica_cf", nome: "Administração Pública na Constituição", leis: ["cf88"], artigos: "Arts. 37 a 41 da CF/88" },
      { id: "poderes", nome: "Organização dos Poderes", leis: ["cf88"], artigos: "Arts. 44 a 135 da CF/88" },
    ],
  },
  {
    id: "administrativo",
    nome: "Direito Administrativo",
    sigla: "ADM",
    cor: "#CF6A00",
    topicos: [
      { id: "principios", nome: "Princípios da Administração Pública", leis: ["cf88"], artigos: "Art. 37, caput, da CF/88" },
      { id: "organizacao_adm", nome: "Organização administrativa (direta e indireta)", leis: ["cf88"] },
      { id: "atos", nome: "Atos administrativos", leis: ["l9784"] },
      { id: "poderes_adm", nome: "Poderes administrativos" },
      { id: "agentes", nome: "Agentes públicos e Lei nº 8.112/1990", leis: ["l8112"] },
      { id: "improbidade", nome: "Improbidade administrativa", leis: ["l8429"] },
      { id: "licitacoes", nome: "Licitações e contratos (Lei nº 14.133/2021)", leis: ["l14133"] },
      { id: "responsabilidade", nome: "Responsabilidade civil do Estado", leis: ["cf88"], artigos: "Art. 37, § 6º, da CF/88" },
      { id: "processo_adm", nome: "Processo administrativo (Lei nº 9.784/1999)", leis: ["l9784"] },
    ],
  },
  {
    id: "etica",
    nome: "Ética no Serviço Público",
    sigla: "ÉTICA",
    cor: "#E8B400",
    topicos: [
      { id: "codigo_etica", nome: "Código de Ética do Servidor (Decreto nº 1.171/1994)", leis: ["d1171"] },
      { id: "etica_moral", nome: "Ética, moral e função pública" },
      { id: "lai", nome: "Lei de Acesso à Informação", leis: ["l12527"] },
      { id: "conflito", nome: "Conflito de interesses e LGPD", leis: ["l12813", "l13709"] },
    ],
  },
  {
    id: "previdenciario",
    nome: "Direito Previdenciário",
    sigla: "PREV",
    cor: "#00897B",
    topicos: [
      { id: "seguridade", nome: "Seguridade social na Constituição", leis: ["cf88"], artigos: "Arts. 194 a 204 da CF/88" },
      { id: "segurados", nome: "Segurados obrigatórios e facultativos", leis: ["l8213", "d3048"] },
      { id: "beneficios", nome: "Benefícios do RGPS", leis: ["l8213"] },
      { id: "carencia", nome: "Carência, qualidade de segurado e período de graça", leis: ["l8213"], artigos: "Arts. 15, 24 a 27 da Lei nº 8.213/1991" },
      { id: "custeio", nome: "Custeio da seguridade social", leis: ["l8212", "cf88"], artigos: "Art. 195 da CF/88" },
      { id: "assistencia", nome: "Assistência social e BPC/LOAS", leis: ["l8742"] },
    ],
  },
  {
    id: "bancarios",
    nome: "Conhecimentos Bancários",
    sigla: "BANC",
    cor: "#2F3E9E",
    topicos: [
      { id: "sfn", nome: "Sistema Financeiro Nacional (CMN, Bacen, CVM)", leis: ["l4595"] },
      { id: "produtos", nome: "Produtos e serviços bancários" },
      { id: "mercado", nome: "Mercado de capitais e de câmbio" },
      { id: "garantias", nome: "Garantias e FGC" },
      { id: "pld", nome: "Prevenção à lavagem de dinheiro", leis: ["l9613", "lc105"] },
      { id: "pix", nome: "Pix, Open Finance e meios de pagamento" },
      { id: "copom", nome: "Política monetária, Copom e Selic" },
    ],
  },
  {
    id: "matfin",
    nome: "Matemática Financeira",
    sigla: "MFIN",
    cor: "#6E9F1E",
    topicos: [
      { id: "juros_simples", nome: "Juros simples" },
      { id: "juros_compostos", nome: "Juros compostos" },
      { id: "taxas", nome: "Taxas proporcionais, equivalentes, nominais e efetivas" },
      { id: "descontos", nome: "Descontos" },
      { id: "amortizacao", nome: "Sistemas de amortização (SAC e Price)" },
    ],
  },
  {
    id: "penal",
    nome: "Direito Penal",
    sigla: "PENAL",
    cor: "#7A4A2E",
    topicos: [
      { id: "aplicacao", nome: "Aplicação da lei penal (tempo e espaço)", leis: ["cp"], artigos: "Arts. 1º a 12 do CP" },
      { id: "crime", nome: "Teoria do crime", leis: ["cp"] },
      { id: "excludentes", nome: "Excludentes de ilicitude", leis: ["cp"], artigos: "Arts. 23 a 25 do CP" },
      { id: "tentativa", nome: "Consumação, tentativa, desistência e arrependimento", leis: ["cp"], artigos: "Arts. 14 a 17 do CP" },
      { id: "imputabilidade", nome: "Imputabilidade penal", leis: ["cp"], artigos: "Arts. 26 a 28 do CP" },
      { id: "crimes_adm", nome: "Crimes contra a Administração Pública", leis: ["cp"], artigos: "Arts. 312 a 359 do CP" },
      { id: "patrimonio", nome: "Crimes contra o patrimônio", leis: ["cp"], artigos: "Arts. 155 a 183 do CP" },
    ],
  },
  {
    id: "processo_penal",
    nome: "Direito Processual Penal",
    sigla: "PPEN",
    cor: "#C2185B",
    topicos: [
      { id: "inquerito", nome: "Inquérito policial", leis: ["cpp"], artigos: "Arts. 4º a 23 do CPP" },
      { id: "acao_penal", nome: "Ação penal", leis: ["cpp"], artigos: "Arts. 24 a 62 do CPP" },
      { id: "prisoes", nome: "Prisão em flagrante, preventiva e temporária", leis: ["cpp", "l7960"], artigos: "Arts. 282 a 318 do CPP" },
      { id: "provas", nome: "Provas", leis: ["cpp"], artigos: "Arts. 155 a 250 do CPP" },
    ],
  },
  {
    id: "transito",
    nome: "Legislação de Trânsito",
    sigla: "CTB",
    cor: "#E8601C",
    topicos: [
      { id: "sistema", nome: "Sistema Nacional de Trânsito", leis: ["ctb"], artigos: "Arts. 5º a 25 do CTB" },
      { id: "normas", nome: "Normas gerais de circulação e conduta", leis: ["ctb"], artigos: "Arts. 26 a 67 do CTB" },
      { id: "habilitacao", nome: "Habilitação", leis: ["ctb"], artigos: "Arts. 140 a 160 do CTB" },
      { id: "infracoes", nome: "Infrações e penalidades", leis: ["ctb"], artigos: "Arts. 161 a 268 do CTB" },
      { id: "medidas", nome: "Medidas administrativas", leis: ["ctb"], artigos: "Arts. 269 a 279 do CTB" },
      { id: "crimes_transito", nome: "Crimes de trânsito", leis: ["ctb"], artigos: "Arts. 291 a 312 do CTB" },
    ],
  },
  {
    id: "legislacao_especial",
    nome: "Legislação Penal Especial",
    sigla: "LPE",
    cor: "#5B3CC4",
    topicos: [
      { id: "drogas", nome: "Lei de Drogas", leis: ["l11343"] },
      { id: "hediondos", nome: "Crimes hediondos", leis: ["l8072"] },
      { id: "abuso", nome: "Abuso de autoridade", leis: ["l13869"] },
      { id: "desarmamento", nome: "Estatuto do Desarmamento", leis: ["l10826"] },
      { id: "maria_penha", nome: "Lei Maria da Penha", leis: ["l11340"] },
      { id: "tortura", nome: "Lei de Tortura", leis: ["l9455"] },
    ],
  },
  {
    id: "administracao",
    nome: "Administração Geral e Pública",
    sigla: "AGP",
    cor: "#0089A8",
    topicos: [
      { id: "funcoes", nome: "Funções administrativas (PODC)" },
      { id: "modelos", nome: "Modelos de administração pública" },
      { id: "gestao_pessoas", nome: "Gestão de pessoas e motivação" },
      { id: "qualidade", nome: "Gestão da qualidade, processos e planejamento" },
      { id: "atendimento", nome: "Atendimento ao público", leis: ["l13460"] },
    ],
  },
  {
    id: "arquivologia",
    nome: "Arquivologia",
    sigla: "ARQ",
    cor: "#8C6A4F",
    topicos: [
      { id: "conceitos", nome: "Conceitos e princípios arquivísticos" },
      { id: "ciclo", nome: "Teoria das três idades", leis: ["l8159"] },
      { id: "classificacao", nome: "Classificação e tabela de temporalidade" },
      { id: "gestao_doc", nome: "Gestão de documentos e protocolo", leis: ["l8159"] },
      { id: "preservacao", nome: "Preservação e conservação" },
    ],
  },
  {
    id: "vendas",
    nome: "Vendas, Negociação e Atendimento",
    sigla: "VEND",
    cor: "#E0457B",
    topicos: [
      { id: "marketing", nome: "Noções de marketing" },
      { id: "negociacao", nome: "Técnicas de negociação" },
      { id: "atendimento_cliente", nome: "Qualidade no atendimento e vendas" },
      { id: "cdc", nome: "Código de Defesa do Consumidor", leis: ["cdc"] },
    ],
  },
  {
    id: "tributario",
    nome: "Direito Tributário",
    sigla: "TRIB",
    cor: "#2E7D32",
    topicos: [
      { id: "tributos", nome: "Conceito e espécies de tributos", leis: ["ctn", "cf88"] },
      { id: "competencia", nome: "Competência tributária", leis: ["cf88"], artigos: "Arts. 145 a 156 da CF/88" },
      { id: "limitacoes", nome: "Limitações ao poder de tributar", leis: ["cf88"], artigos: "Arts. 150 a 152 da CF/88" },
      { id: "obrigacao", nome: "Obrigação e crédito tributário", leis: ["ctn"] },
    ],
  },
  {
    id: "contabilidade",
    nome: "Contabilidade Geral",
    sigla: "CONT",
    cor: "#4F6475",
    topicos: [
      { id: "conceitos_cont", nome: "Patrimônio e equação patrimonial" },
      { id: "contas", nome: "Contas, débito e crédito" },
      { id: "demonstracoes", nome: "Demonstrações contábeis" },
    ],
  },
  {
    id: "direitos_humanos",
    nome: "Direitos Humanos",
    sigla: "DH",
    cor: "#00838F",
    topicos: [
      { id: "teoria_dh", nome: "Teoria geral dos direitos humanos", leis: ["cf88"] },
      { id: "dudh", nome: "Declaração Universal dos Direitos Humanos" },
      { id: "pacto", nome: "Pacto de San José da Costa Rica", leis: ["d678"] },
    ],
  },
  // ---------- Conhecimentos específicos ----------
  {
    id: "agronomia",
    nome: "Conhecimentos de Agronomia",
    sigla: "AGRO",
    cor: "#558B2F",
    topicos: [
      { id: "solos", nome: "Ciência do solo, calagem e adubação" },
      { id: "fitotecnia", nome: "Fitotecnia e grandes culturas" },
      { id: "fitossanidade", nome: "Fitossanidade e manejo integrado de pragas" },
      { id: "agrotoxicos", nome: "Agrotóxicos e receituário agronômico", leis: ["l14785"] },
      { id: "irrigacao", nome: "Irrigação e manejo da água" },
      { id: "extensao", nome: "Extensão rural e ATER", leis: ["l12188"] },
      { id: "legislacao_agro", nome: "Código Florestal e política agrícola", leis: ["l12651", "l8171"] },
    ],
  },
  {
    id: "ed_fisica",
    nome: "Conhecimentos de Educação Física",
    sigla: "EDF",
    cor: "#F4511E",
    topicos: [
      { id: "fisiologia", nome: "Fisiologia do exercício" },
      { id: "treinamento", nome: "Treinamento e prescrição de exercícios" },
      { id: "aprendizagem_motora", nome: "Desenvolvimento e aprendizagem motora" },
      { id: "escolar", nome: "Educação Física escolar e BNCC" },
      { id: "esporte_lazer", nome: "Esporte, lazer e saúde" },
      { id: "profissao", nome: "Regulamentação da profissão", leis: ["l9696"] },
    ],
  },
  {
    id: "sus",
    nome: "Saúde Pública e SUS",
    sigla: "SUS",
    cor: "#0277BD",
    topicos: [
      { id: "principios_sus", nome: "Princípios e diretrizes do SUS", leis: ["cf88", "l8080"] },
      { id: "organizacao_sus", nome: "Organização e gestão do SUS", leis: ["l8080", "d7508"] },
      { id: "participacao", nome: "Participação social e financiamento", leis: ["l8142"] },
      { id: "atencao_basica", nome: "Atenção primária e Saúde da Família" },
      { id: "vigilancia", nome: "Vigilância em saúde e epidemiologia" },
    ],
  },
  {
    id: "educacao",
    nome: "Legislação e Fundamentos da Educação",
    sigla: "EDU",
    cor: "#9E9D24",
    topicos: [
      { id: "constituicao_educ", nome: "A educação na Constituição", leis: ["cf88"], artigos: "arts. 205 a 214" },
      { id: "ldb", nome: "LDB", leis: ["l9394"] },
      { id: "eca", nome: "ECA e a escola", leis: ["l8069"] },
      { id: "bncc", nome: "BNCC e currículo" },
      { id: "didatica", nome: "Didática e avaliação da aprendizagem" },
      { id: "inclusao", nome: "Educação inclusiva", leis: ["l9394"] },
    ],
  },
];

export const MAPA_DISCIPLINAS = Object.fromEntries(DISCIPLINAS.map((d) => [d.id, d]));

/**
 * Matérias criadas a partir do edital (que o app não tinha). Ficam no aparelho e são registradas
 * aqui para que todas as telas as encontrem por getDisciplina. Não substituem as matérias do app.
 */
export function registrarDisciplinas(lista) {
  for (const d of lista || []) {
    if (d?.id && !DISCIPLINAS.some((x) => x.id === d.id)) MAPA_DISCIPLINAS[d.id] = { ...d, personalizada: true };
  }
}

const PALETA_EXTRA = ["#6A1B9A", "#00695C", "#AD1457", "#283593", "#EF6C00", "#4E342E", "#1565C0", "#2E7D32", "#C62828", "#37474F"];

function slug(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
}

/** Cria a matéria do edital no formato do app (id estável a partir do nome). */
export function montarDisciplinaDoEdital({ nome, topicos = [] }) {
  const base = slug(nome) || "materia";
  const id = `x_${base}`;
  const palavras = String(nome).split(/\s+/).filter((p) => p.length > 2 && !/^(de|da|do|das|dos|e|em|para)$/i.test(p));
  const sigla = (palavras.length > 1 ? palavras.slice(0, 3).map((p) => p[0]).join("") : String(nome).slice(0, 4)).toUpperCase();
  let h = 0;
  for (const c of base) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const vistos = new Set();
  const lista = [...new Set((topicos.length ? topicos : [nome]).map((t) => String(t).trim()).filter(Boolean))].slice(0, 15);
  return {
    id,
    nome: String(nome).trim().slice(0, 80),
    sigla: sigla.slice(0, 4) || "ESP",
    cor: PALETA_EXTRA[h % PALETA_EXTRA.length],
    topicos: lista.map((t) => {
      let tid = slug(t) || "assunto";
      while (vistos.has(tid)) tid = `${tid}_2`;
      vistos.add(tid);
      return { id: tid, nome: t.slice(0, 120) };
    }),
  };
}

export function getDisciplina(id) {
  return MAPA_DISCIPLINAS[id];
}

/** Cor do texto sobre a cor da linha (preto em cores claras, branco nas demais). */
export function textoSobre(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.36 ? "#141414" : "#ffffff";
}

/** Nome curto de um assunto, para o mapa (sem parênteses, cortado em palavra). */
export function nomeCurto(topico, max = 22) {
  const limpo = topico.nome.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max + 1);
  const i = corte.lastIndexOf(" ");
  let r = corte.slice(0, i > 8 ? i : max).trim();
  for (let k = 0; k < 2; k++) r = r.replace(/\s+(e|de|da|do|das|dos|na|no|nas|nos|em|ao|aos|a|o|à|com|para)$/i, "").replace(/[,;:]$/, "");
  return `${r}…`;
}

export function getTopico(discId, topId) {
  return MAPA_DISCIPLINAS[discId]?.topicos.find((t) => t.id === topId);
}
