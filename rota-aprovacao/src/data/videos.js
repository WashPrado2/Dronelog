// Curadoria de vídeo-aulas por assunto ("disciplina.topico").
// Vídeos públicos do YouTube encontrados em pesquisa (nov/2026). Títulos resumidos.
// Para adicionar mais: use a Sala de revisão no app (colar o link) e exporte a lista,
// ou acrescente aqui no formato { id, titulo, canal }.

export const VIDEOS_CURADOS = {
  "portugues.crase": [
    { id: "CmIwRP0EL8k", titulo: "Crase do zero: regras, crase proibida e facultativa", canal: "Português com Letícia" },
    { id: "x7upR1wDSSo", titulo: "Crase para concurso público: aula direto ao ponto", canal: "" },
    { id: "6xBRE3Gp0fM", titulo: "Crase para concurso público em 5 minutos", canal: "" },
  ],
  "portugues.concordancia": [
    { id: "ywzFkWiP7Oc", titulo: "Concordância verbal para concurso em 5 minutos", canal: "Prof. Álvaro Ferreira" },
    { id: "jdqhnVUvqOc", titulo: "Concordância verbal: as 5 regras mais cobradas + questões", canal: "Prof. Álvaro Ferreira" },
    { id: "8qHAFKcGGyQ", titulo: "Concordância verbal do zero: teoria completa e questões", canal: "Português com Letícia" },
  ],
  "portugues.tipologia": [
    { id: "h0CKy8IFxh4", titulo: "Tipos de textos: Português para concurso público", canal: "Prof. Álvaro Ferreira" },
  ],
  "portugues.interpretacao": [
    { id: "pQ9SVctccaE", titulo: "Interpretação de texto: o que mais cai nas provas (aula 01)", canal: "Gran Cursos Online" },
  ],
  "constitucional.principios_fund": [
    { id: "VrZ-6iJuyos", titulo: "Princípios fundamentais da Constituição", canal: "PHD Concursos" },
  ],
  "constitucional.direitos_fund": [
    { id: "CR6XMyYqLHE", titulo: "Art. 5º: direitos e deveres individuais e coletivos", canal: "Focus Concursos" },
    { id: "jK98DiHd7lI", titulo: "Art. 5º da Constituição: direitos e garantias fundamentais", canal: "Prof. Thalisson Faleiro" },
    { id: "1TL0wCjYau4", titulo: "Art. 5º da Constituição de 1988 comentado", canal: "Prof. Marcílio Ferreira" },
  ],
  "administrativo.principios": [
    { id: "YDu8Ftky404", titulo: "Princípios da Administração Pública (LIMPE) – aula 02", canal: "Escola de Concursados" },
    { id: "BsPzG5-SpPg", titulo: "Princípios da Administração Pública: introdução à série LIMPE", canal: "Concurso Ilustrado" },
    { id: "-uxCV3VpArc", titulo: "Princípios da Administração (LIMPE): aula resumo", canal: "" },
  ],
  "administrativo.organizacao_adm": [
    { id: "53pQJERXK78", titulo: "Direito Administrativo do zero – Prof. Herbert Almeida", canal: "Estratégia Concursos" },
  ],
  "administrativo.atos": [
    { id: "xXS3QU-I79A", titulo: "Atos administrativos: aula completa com questões", canal: "" },
    { id: "13JFjrHBUVU", titulo: "Resumo de atos administrativos: espécies, atributos e elementos", canal: "" },
    { id: "0Rrk5t5nepQ", titulo: "Atos administrativos: resumo em uma aula", canal: "" },
  ],
  "administrativo.licitacoes": [
    { id: "Pecf9lc-UGo", titulo: "Nova Lei de Licitações (14.133/2021) esquematizada", canal: "Estratégia Concursos" },
  ],
  "previdenciario.segurados": [
    { id: "pcKmh0uKEyc", titulo: "Segurados obrigatórios do RGPS – Prof. Vinicius Mota", canal: "" },
    { id: "49bw8ZmYNd8", titulo: "Segurado empregado: seguridade social para Técnico do INSS", canal: "" },
    { id: "TJ2ndNewBVU", titulo: "Segurados obrigatórios: Direito Previdenciário", canal: "" },
  ],
  "rlm.proposicoes": [
    { id: "jeBeQFR4_Nw", titulo: "Proposições e conectivos lógicos: aula completa", canal: "" },
    { id: "Ln2pvEPVTK0", titulo: "Entenda tabela-verdade de uma vez por todas", canal: "Felippe Loureiro" },
    { id: "KXm8Hi-I_G0", titulo: "Proposições e tabela-verdade", canal: "Professora Angela Matemática" },
  ],
  "rlm.argumentos": [
    { id: "NgB7VvBoDEc", titulo: "Diagramas lógicos em poucos minutos", canal: "" },
  ],
  "informatica.seguranca": [
    { id: "mIJqb1XQ0rI", titulo: "Segurança na internet e vírus: conceitos básicos", canal: "" },
    { id: "1tVxzd7id7A", titulo: "Malware e segurança da informação: questões resolvidas", canal: "" },
    { id: "5GhLgmWDh_g", titulo: "Vírus e worms: como resolver as questões", canal: "Prof. Danilo Vilanova" },
  ],
  "direitos_humanos.teoria_dh": [
    { id: "8LEPdVizEmg", titulo: "Direitos Humanos para concursos em uma aula", canal: "Estratégia Concursos" },
  ],
};

export function videosCurados(d, t, extras = {}) {
  const k = `${d}.${t}`;
  const base = VIDEOS_CURADOS[k] || [];
  const meus = extras[k] || [];
  const vistos = new Set();
  return [...meus, ...base].filter((v) => (vistos.has(v.id) ? false : vistos.add(v.id)));
}

/** Extrai o id de um link do YouTube (watch, youtu.be, shorts, embed) ou aceita o id puro. */
export function idDoYoutube(texto) {
  const s = String(texto || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12) || null;
    if (u.hostname.includes("youtube.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch {
    /* não é URL */
  }
  return null;
}

export function miniatura(id) {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
}
