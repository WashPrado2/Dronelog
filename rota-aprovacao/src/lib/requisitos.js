// Requisitos de formação dos cargos: lista de cursos, leitura do edital pela IA e
// verificação de quais concursos aceitam a formação do aluno.
// Usado no app e nas funções de servidor (api/).

/** Cursos que o aluno pode informar. nivel: "superior" (graduação) ou "tecnico". */
export const CURSOS = [
  // Ciências agrárias e ambientais
  { id: "agronomia", nome: "Agronomia", nivel: "superior", sinonimos: ["Engenharia Agronômica"] },
  { id: "engenharia_agricola", nome: "Engenharia Agrícola", nivel: "superior" },
  { id: "engenharia_florestal", nome: "Engenharia Florestal", nivel: "superior" },
  { id: "zootecnia", nome: "Zootecnia", nivel: "superior" },
  { id: "medicina_veterinaria", nome: "Medicina Veterinária", nivel: "superior" },
  { id: "engenharia_ambiental", nome: "Engenharia Ambiental e Sanitária", nivel: "superior", sinonimos: ["Engenharia Sanitária", "Gestão Ambiental"] },
  // Engenharias e exatas
  { id: "engenharia_civil", nome: "Engenharia Civil", nivel: "superior" },
  { id: "engenharia_eletrica", nome: "Engenharia Elétrica ou Eletrônica", nivel: "superior", sinonimos: ["Telecomunicações", "Mecatrônica", "Automação"] },
  { id: "engenharia_mecanica", nome: "Engenharia Mecânica", nivel: "superior" },
  { id: "engenharia_producao", nome: "Engenharia de Produção", nivel: "superior" },
  { id: "engenharia_quimica", nome: "Engenharia Química", nivel: "superior" },
  { id: "engenharia_minas", nome: "Engenharia de Minas ou Geologia", nivel: "superior", sinonimos: ["Geologia"] },
  { id: "engenharia_cartografica", nome: "Engenharia Cartográfica e Agrimensura", nivel: "superior", sinonimos: ["Agrimensura", "Geoprocessamento"] },
  { id: "engenharia_outras", nome: "Outras engenharias", nivel: "superior" },
  { id: "arquitetura", nome: "Arquitetura e Urbanismo", nivel: "superior" },
  { id: "ti", nome: "Computação e TI", nivel: "superior", sinonimos: ["Ciência da Computação", "Sistemas de Informação", "Engenharia de Computação", "Análise e Desenvolvimento de Sistemas", "Informática"] },
  { id: "estatistica", nome: "Estatística", nivel: "superior" },
  { id: "matematica", nome: "Matemática", nivel: "superior" },
  { id: "fisica", nome: "Física", nivel: "superior" },
  { id: "quimica", nome: "Química", nivel: "superior" },
  { id: "ciencias_biologicas", nome: "Ciências Biológicas", nivel: "superior", sinonimos: ["Biologia", "Biotecnologia"] },
  // Humanas, educação e sociais aplicadas
  { id: "geografia", nome: "Geografia", nivel: "superior" },
  { id: "historia", nome: "História", nivel: "superior" },
  { id: "letras", nome: "Letras", nivel: "superior", sinonimos: ["Libras", "Língua Portuguesa", "Línguas estrangeiras"] },
  { id: "pedagogia", nome: "Pedagogia", nivel: "superior" },
  { id: "educacao_fisica", nome: "Educação Física", nivel: "superior" },
  { id: "artes", nome: "Artes", nivel: "superior", sinonimos: ["Artes Visuais", "Música", "Teatro", "Dança", "Educação Artística"] },
  { id: "filosofia", nome: "Filosofia", nivel: "superior" },
  { id: "ciencias_sociais", nome: "Ciências Sociais", nivel: "superior", sinonimos: ["Sociologia", "Antropologia", "Ciência Política"] },
  { id: "psicologia", nome: "Psicologia", nivel: "superior" },
  { id: "servico_social", nome: "Serviço Social", nivel: "superior" },
  { id: "direito", nome: "Direito", nivel: "superior" },
  { id: "administracao", nome: "Administração", nivel: "superior" },
  { id: "gestao_publica", nome: "Gestão Pública", nivel: "superior", sinonimos: ["Administração Pública", "Políticas Públicas"] },
  { id: "ciencias_contabeis", nome: "Ciências Contábeis", nivel: "superior", sinonimos: ["Contabilidade"] },
  { id: "economia", nome: "Economia", nivel: "superior", sinonimos: ["Ciências Econômicas"] },
  { id: "relacoes_internacionais", nome: "Relações Internacionais", nivel: "superior" },
  { id: "comunicacao", nome: "Comunicação Social", nivel: "superior", sinonimos: ["Jornalismo", "Publicidade", "Relações Públicas"] },
  { id: "arquivologia", nome: "Arquivologia", nivel: "superior" },
  { id: "biblioteconomia", nome: "Biblioteconomia", nivel: "superior", sinonimos: ["Ciência da Informação"] },
  { id: "design", nome: "Design", nivel: "superior", sinonimos: ["Moda", "Desenho Industrial"] },
  // Saúde
  { id: "medicina", nome: "Medicina", nivel: "superior" },
  { id: "enfermagem", nome: "Enfermagem", nivel: "superior" },
  { id: "farmacia", nome: "Farmácia", nivel: "superior" },
  { id: "odontologia", nome: "Odontologia", nivel: "superior" },
  { id: "fisioterapia", nome: "Fisioterapia", nivel: "superior" },
  { id: "nutricao", nome: "Nutrição", nivel: "superior" },
  { id: "fonoaudiologia", nome: "Fonoaudiologia", nivel: "superior" },
  { id: "terapia_ocupacional", nome: "Terapia Ocupacional", nivel: "superior" },
  { id: "biomedicina", nome: "Biomedicina", nivel: "superior" },
  { id: "saude_coletiva", nome: "Saúde Coletiva", nivel: "superior", sinonimos: ["Saúde Pública"] },
  // Cursos técnicos
  { id: "tec_agropecuaria", nome: "Técnico em Agropecuária", nivel: "tecnico", sinonimos: ["Técnico Agrícola", "Técnico em Agronegócio"] },
  { id: "tec_enfermagem", nome: "Técnico em Enfermagem", nivel: "tecnico" },
  { id: "tec_informatica", nome: "Técnico em Informática", nivel: "tecnico", sinonimos: ["Técnico em TI", "Técnico em Redes"] },
  { id: "tec_contabilidade", nome: "Técnico em Contabilidade", nivel: "tecnico" },
  { id: "tec_administracao", nome: "Técnico em Administração", nivel: "tecnico" },
  { id: "tec_seguranca", nome: "Técnico em Segurança do Trabalho", nivel: "tecnico" },
  { id: "tec_edificacoes", nome: "Técnico em Edificações", nivel: "tecnico", sinonimos: ["Técnico em Topografia"] },
  { id: "tec_eletrotecnica", nome: "Técnico em Eletrotécnica ou Eletrônica", nivel: "tecnico" },
  { id: "tec_mecanica", nome: "Técnico em Mecânica", nivel: "tecnico" },
  { id: "tec_quimica", nome: "Técnico em Química ou Laboratório", nivel: "tecnico" },
  { id: "tec_meio_ambiente", nome: "Técnico em Meio Ambiente", nivel: "tecnico" },
  { id: "tec_radiologia", nome: "Técnico em Radiologia", nivel: "tecnico" },
  { id: "tec_outros", nome: "Outros cursos técnicos", nivel: "tecnico" },
];
export const MAPA_CURSOS = Object.fromEntries(CURSOS.map((c) => [c.id, c]));
export const IDS_CURSOS = CURSOS.map((c) => c.id);
export const NIVEIS = ["fundamental", "medio", "tecnico", "superior"];

const MAX_CARGOS = 80;

/** Esquema da leitura dos requisitos de um edital. */
export const SCHEMA_REQUISITOS = {
  type: "object",
  additionalProperties: false,
  required: ["encontrou_edital", "cargos"],
  properties: {
    encontrou_edital: { type: "boolean", description: "true se leu o edital (ou a página) com os requisitos dos cargos." },
    cargos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["nome", "escolaridade", "qualquer_area", "cursos", "requisito", "vagas", "salario"],
        properties: {
          nome: { type: "string", description: "Nome do cargo (com a área/especialidade, se houver)." },
          escolaridade: { type: "string", enum: NIVEIS },
          qualquer_area: { type: "boolean", description: "true se aceita diploma de nível superior (ou técnico) em qualquer área de formação." },
          cursos: { type: "array", items: { type: "string", enum: IDS_CURSOS }, description: "Cursos aceitos para o cargo, da lista do app. Vazio se aceita qualquer área ou se é nível médio/fundamental." },
          requisito: { type: "string", description: "Resumo literal e curto do requisito do edital (até 200 caracteres)." },
          vagas: { anyOf: [{ type: "integer" }, { type: "null" }] },
          salario: { anyOf: [{ type: "number" }, { type: "null" }] },
        },
      },
    },
  },
};

export function instrucoesRequisitos() {
  const lista = CURSOS.map((c) => `${c.id} = ${c.nome}${c.sinonimos ? ` (${c.sinonimos.join(", ")})` : ""}`).join("; ");
  return [
    "Você lê editais de concursos públicos brasileiros para um app de estudos.",
    "Abra com a ferramenta web_fetch a página do concurso indicada e, se ela trouxer o edital de abertura (PDF ou HTML), abra o edital. Prefira a versão mais recente ou retificada.",
    "Liste os cargos do edital com o requisito de escolaridade e de formação de cada um. Cargos com várias especialidades (ex.: Analista - Agronomia, Professor - Educação Física) entram como cargos separados.",
    "Marque qualquer_area quando o edital aceita diploma em qualquer área de formação.",
    `Associe os cursos exigidos a esta lista (use os ids): ${lista}.`,
    "Se o cargo exige um curso que não está na lista, use o id mais próximo da mesma área ou engenharia_outras/tec_outros, e escreva o curso no campo requisito.",
    "Use só o que está escrito no edital. Não invente vagas nem salários.",
  ].join("\n");
}

function texto(v, max) {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Limpa a leitura da IA. Formato compacto: { n, e, q, c, r, v, s }. */
export function normalizarRequisitos(json) {
  const cargos = [];
  const vistos = new Set();
  for (const k of Array.isArray(json?.cargos) ? json.cargos : []) {
    const n = texto(k?.nome, 120);
    if (!n || !NIVEIS.includes(k?.escolaridade)) continue;
    const chave = n.toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const c = [...new Set((Array.isArray(k.cursos) ? k.cursos : []).filter((id) => MAPA_CURSOS[id]))];
    cargos.push({
      n,
      e: k.escolaridade,
      q: k.qualquer_area === true,
      c,
      r: texto(k.requisito, 220),
      v: Number.isInteger(k.vagas) && k.vagas > 0 && k.vagas < 1_000_000 ? k.vagas : null,
      s: typeof k.salario === "number" && k.salario > 0 && k.salario < 200_000 ? Math.round(k.salario * 100) / 100 : null,
    });
    if (cargos.length >= MAX_CARGOS) break;
  }
  return { encontrou: json?.encontrou_edital === true && cargos.length > 0, cargos };
}

// ---------- Perfil do aluno e elegibilidade ----------

/** Nível máximo do perfil: quem tem graduação também tem ensino médio. */
export function nivelDoPerfil(perfil) {
  const cursos = (perfil?.cursos || []).map((id) => MAPA_CURSOS[id]).filter(Boolean);
  if (cursos.some((c) => c.nivel === "superior") || perfil?.nivel === "superior") return "superior";
  if (cursos.some((c) => c.nivel === "tecnico") || perfil?.nivel === "tecnico") return "tecnico";
  return perfil?.nivel || "";
}

export const ALCANCES = [
  { id: "curso", nome: "Pedem meu curso" },
  { id: "superior", nome: "Qualquer graduação" },
  { id: "medio", nome: "Nível médio" },
];
const RANK = { curso: 0, superior: 1, medio: 2 };

/**
 * Quais cargos do concurso a pessoa pode disputar.
 * Devolve { nivel: "curso"|"superior"|"medio"|null, conhecido, porNivel: { curso: [], superior: [], medio: [] } }.
 */
export function elegibilidade(item, perfil) {
  const porNivel = { curso: [], superior: [], medio: [] };
  const nivel = nivelDoPerfil(perfil);
  const meus = new Set(perfil?.cursos || []);
  const cargos = item?.requisitos?.cargos;
  if (!nivel) return { nivel: null, conhecido: Boolean(cargos?.length), porNivel };
  if (cargos?.length) {
    for (const k of cargos) {
      if (k.c.some((id) => meus.has(id))) porNivel.curso.push(k.n);
      else if (k.e === "superior" && k.q && nivel === "superior") porNivel.superior.push(k.n);
      else if (k.e === "tecnico" && k.q && (nivel === "tecnico" || nivel === "superior")) porNivel.superior.push(k.n);
      else if ((k.e === "medio" || k.e === "fundamental") && nivel) porNivel.medio.push(k.n);
    }
    const melhor = ["curso", "superior", "medio"].find((n) => porNivel[n].length) || null;
    return { nivel: melhor, conhecido: true, porNivel };
  }
  // sem os requisitos lidos: só dá para estimar pelo nível informado na lista
  if (item?.escolaridade === "Médio" || item?.escolaridade === "Fundamental") return { nivel: "medio", conhecido: false, porNivel };
  return { nivel: null, conhecido: false, porNivel };
}

/** O concurso entra no filtro? alcance: "curso" | "superior" | "medio". */
export function aceita(item, perfil, alcance = "superior", incluirDesconhecidos = false) {
  const e = elegibilidade(item, perfil);
  if (!e.conhecido && e.nivel === null) return incluirDesconhecidos;
  return e.nivel !== null && RANK[e.nivel] <= RANK[alcance];
}

export function nomesCursos(ids) {
  return (ids || []).map((id) => MAPA_CURSOS[id]?.nome).filter(Boolean);
}
