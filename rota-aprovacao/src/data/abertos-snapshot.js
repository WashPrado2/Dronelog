// Lista inicial de concursos, copiada das páginas oficiais das bancas em 29/11/2026.
// Serve até a atualização automática (api/atualizar-concursos) estar configurada,
// e como reserva quando o aparelho está sem internet. Não edite à mão para manter
// a lista atual: configure a atualização automática (README) ou rode
// `npm run atualizar-concursos` com a chave da IA.
import { MAPA_FONTES, mesclar, normalizarLista } from "../lib/abertos.js";

export const DATA_SNAPSHOT = "2026-11-29"; // Quadrix conferido em 07/12/2026
const EM = "2026-11-29T12:00:00.000Z";

const cb = (slug, orgao, nome, situacao, vagas, salario, uf) => ({
  orgao, nome, cargos: [], situacao, inscricoes_ate: "", vagas, salario_maximo: salario,
  escolaridade: "", uf, link: `https://www.cebraspe.org.br/concursos/${slug}`, tipo: "concurso",
});

const CEBRASPE = [
  cb("TJ_CE_25_NOTARIOS", "TJ CE", "TJ CE 25 Notários", "previsto", 44, null, "CE"),
  { ...cb("PC_PE_26", "PC PE", "PC PE 26", "inscricoes_abertas", 1315, 13560.0, "PE"), cargos: ["Agente de Polícia", "Delegado de Polícia", "Escrivão de Polícia"], inscricoes_ate: "2026-12-16", escolaridade: "Superior" },
  { ...cb("SEAP_PE_26", "SEAP PE", "SEAP PE 26", "inscricoes_abertas", 700, 5667.92, "PE"), cargos: ["Policial Penal"], inscricoes_ate: "2027-01-04", escolaridade: "Superior" },
  cb("ADEAL_26", "ADEAL", "ADEAL 26", "em_andamento", 20, 7320.42, "AL"),
  cb("AGEPAR_PR_26", "AGEPAR PR", "AGEPAR PR 26", "em_andamento", 23, 9975.0, "PR"),
  cb("AGSUS_26_ACOLHEDORA", "AgSUS", "AgSUS 26 Acolhedora", "em_andamento", null, null, "BR"),
  cb("AGSUS_26_RD", "AgSUS", "AgSUS 26 RD", "em_andamento", null, null, "BR"),
  cb("AGSUS_26_SESMT", "AgSUS", "AgSUS 26 SESMT", "em_andamento", null, null, "BR"),
  cb("ALPREV_26", "ALPREV", "ALPREV 26", "em_andamento", 20, 8501.49, "AL"),
  cb("ANSA_26", "ANSA", "ANSA 26", "em_andamento", 126, 8248.49, ""),
  cb("ANTAQ_25_CF", "ANTAQ", "ANTAQ 25 Curso de Formação", "em_andamento", null, null, "BR"),
  cb("ARSAL_26", "ARSAL", "ARS AL 26", "em_andamento", 16, 5767.15, "AL"),
  cb("CAESB_24", "CAESB", "CAESB 24", "em_andamento", 82, 11961.34, "DF"),
  cb("CD_26_ANALISTA", "Câmara dos Deputados", "Câmara dos Deputados 26 Analista", "em_andamento", 66, 32070.88, "BR"),
  cb("CD_26_PL", "Câmara dos Deputados", "Câmara dos Deputados 26 PLF", "em_andamento", null, null, "BR"),
  cb("CAMARA_MUNICIPAL_BOAVISTA_25", "Câmara Municipal de Boa Vista", "Câmara Municipal Boa Vista 25", "em_andamento", 3, 11500.0, "RR"),
  cb("CAMARA_MUNICIPAL_PONTAPORA_MS_26", "Câmara Municipal de Ponta Porã", "Câmara Municipal Ponta Porã MS 26", "em_andamento", 19, 7999.59, "MS"),
  cb("CBM_AL_26", "CBM AL", "CBM AL 26", "em_andamento", 172, 11563.77, "AL"),
  cb("CBM_MA_26", "CBM MA", "CBM MA 26", "em_andamento", 800, 6149.08, "MA"),
  cb("CGE_AL_26", "CGE AL", "CGE AL 26", "em_andamento", 5, 6831.54, "AL"),
  cb("CGU_26_AFFC", "CGU", "CGU 26 AFFC", "em_andamento", 60, 20000.0, "BR"),
  cb("DER_AL_26", "DER AL", "DER AL 26", "em_andamento", 10, 8458.49, "AL"),
  cb("DETRAN_AL_26", "DETRAN AL", "DETRAN AL 26", "em_andamento", 50, 7800.0, "AL"),
  cb("FAPEAL_26", "FAPEAL", "FAPE AL 26", "em_andamento", 10, 5767.15, "AL"),
  cb("FUNPRESP_26_JUD", "Funpresp-Jud", "Funpresp 26 Jud", "em_andamento", 4, 11495.66, "BR"),
  cb("MRE_23", "MRE", "MRE 23", "em_andamento", null, null, "BR"),
  cb("PC_AL_26", "PC AL", "PC AL 26", "em_andamento", 150, 5318.63, "AL"),
  cb("PC_DF_26_DELEGADO", "PC DF", "PC DF 26 Delegado", "em_andamento", 50, 26690.15, "DF"),
  cb("PC_ES_22_DELEGADO", "PC ES", "PC ES 22 Delegado", "em_andamento", null, null, "ES"),
  cb("PC_MA_26_DELEGADO", "PC MA", "PC MA 26 Delegado", "em_andamento", 58, 22820.23, "MA"),
  cb("PC_MA_26_INVESTIGADOR", "PC MA", "PC MA 26 Investigador", "em_andamento", 357, 6514.3, "MA"),
  cb("PC_RO_22", "PC RO", "PC RO 22", "em_andamento", 319, 15500.0, "RO"),
  cb("PERICIA_OFICIAL_MA_26", "Perícia Oficial MA", "Perícia Oficial MA 26", "em_andamento", 76, 14675.58, "MA"),
  cb("PF_25", "PF", "PF 25", "em_andamento", 1000, 26800.0, "BR"),
  cb("PGE_AL_26", "PGE AL", "PGE AL 26", "em_andamento", 10, 35877.28, "AL"),
  cb("PM_AL_26", "PM AL", "PM AL 26", "em_andamento", 530, 11563.77, "AL"),
  cb("PM_DF_25_CFO", "PM DF", "PM DF 25 CFO", "em_andamento", 49, 18014.79, "DF"),
  cb("PM_MA_26", "PM MA", "PM MA 26", "em_andamento", 1000, 6149.08, "MA"),
  cb("PM_SC_23_SOLDADO", "PM SC", "PM SC 23 Soldado", "em_andamento", null, null, "SC"),
  cb("PREF_ANDRADINA_25_PROCURADOR", "Prefeitura de Andradina", "Pref. Andradina 25 Procurador", "em_andamento", 1, 13656.7, "SP"),
  cb("PREF_PORTO_ALEGRE_RS_26", "Prefeitura de Porto Alegre", "Pref. Porto Alegre RS 26", "em_andamento", 20, 9739.58, "RS"),
  cb("PREF_PORTO_VELHO_26_PROCURADOR", "Prefeitura de Porto Velho", "Pref. Porto Velho 26 Procurador", "em_andamento", 3, 22108.22, "RO"),
  cb("PREF_BOA_VISTA_25_SAUDE", "Prefeitura de Boa Vista", "Pref. Boa Vista 25 Saúde", "em_andamento", 672, 7506.17, "RR"),
  cb("PREF_BOA_VISTA_23_GUARDA", "Prefeitura de Boa Vista", "Prefeitura de Boa Vista 2023 Guarda", "em_andamento", 150, 1363.0, "RR"),
  cb("SEPLAG_AL_26_PROCON", "PROCON AL", "PROCON AL 26", "em_andamento", 15, 5501.43, "AL"),
  cb("SEAP_MA_26_ESPECIALISTA_ASSISTENTE", "SEAP MA", "SEAP MA 26 Especialista e Assistente", "em_andamento", 304, 3521.43, "MA"),
  cb("SEAP_MA_26_INSPETOR_MONITOR", "SEAP MA", "SEAP MA 26 Inspetor e Monitor", "em_andamento", 755, 8638.77, "MA"),
  cb("SEDUC_AL_26", "SEDUC AL", "SEDUC AL 26", "em_andamento", 521, 4325.37, "AL"),
  cb("SEDUC_PI_25_PROFESSOR", "SEDUC PI", "SEDUC PI 25 Professor", "em_andamento", 4000, 2492.09, "PI"),
  cb("SEFAZ_AL_26", "SEFAZ AL", "SEFAZ AL 26", "em_andamento", 40, 25270.68, "AL"),
  cb("SEFAZ_RJ_25_ANALISTA", "SEFAZ RJ", "SEFAZ RJ 25 Analista", "em_andamento", 28, 6788.13, "RJ"),
  cb("SEFAZ_RJ_25_AUDITOR", "SEFAZ RJ", "SEFAZ RJ 25 Auditor", "em_andamento", null, 5387.39, "RJ"),
  cb("SEMEC_PORTO_VELHO_RO_26", "SEMEC Porto Velho", "SEMEC Porto Velho RO 26", "em_andamento", 15, 18431.04, "RO"),
  cb("SEPLAG_AL_26_ESPECIALISTA", "SEPLAG AL", "SEPLAG AL 26 Especialista", "em_andamento", 15, 5767.15, "AL"),
  cb("SESAU_AL_26", "SESAU AL", "SESAU AL 26", "em_andamento", 1750, 5757.15, "AL"),
  cb("TC_DF_26_ANALISTA", "TC DF", "TC DF 26 Analista", "em_andamento", 10, 14990.41, "DF"),
  cb("TCE_AC_26", "TCE AC", "TCE AC 26", "em_andamento", 1, 39753.22, "AC"),
  cb("TCE_MA_26", "TCE MA", "TCE MA 26", "em_andamento", 40, 20112.2, "MA"),
  cb("TCE_MS_25", "TCE MS", "TCE MS 2025 Servidor", "em_andamento", 5, 14232.67, "MS"),
  cb("TCE_MS_25_CONSELHEIRO", "TCE MS", "TCE MS 25 Conselheiro", "em_andamento", 1, 39753.22, "MS"),
  cb("TCE_RN_25", "TCE RN", "TCE RN 25", "em_andamento", 55, 15553.3, "RN"),
  cb("TCU_25_AUFC", "TCU", "TCU 25 AUFC", "em_andamento", 20, 26159.01, "BR"),
  cb("TJ_BA_25_NOTARIOS", "TJ BA", "TJ BA 25 Notários", "em_andamento", 307, null, "BA"),
  cb("TJ_MT_25_NOTARIOS", "TJ MT", "TJ MT 25 Notários", "em_andamento", 117, null, "MT"),
  cb("TJ_RO_25_NOTARIOS", "TJ RO", "TJ RO 25 Notários", "em_andamento", 26, null, "RO"),
  cb("TJ_RR_25", "TJ RR", "TJ RR 25 Notários", "em_andamento", 7, null, "RR"),
  cb("UDESC_26", "UDESC", "UDESC 26", "em_andamento", null, null, "SC"),
  cb("UNCISAL_26", "UNCISAL", "UNCISAL 26", "em_andamento", 43, 9097.49, "AL"),
  cb("UNE_AL_26", "UNEAL", "UNE AL 26", "em_andamento", 41, 5324.13, "AL"),
];

const fg = (caminho, orgao, nome, uf, cargos = [], tipo = "concurso") => ({
  orgao, nome, cargos, situacao: "em_andamento", inscricoes_ate: "", vagas: null, salario_maximo: null,
  escolaridade: "", uf, link: `https://conhecimento.fgv.br/${caminho}`, tipo,
});

const FGV = [
  fg("cpnu2", "CPNU 2", "Concurso Público Nacional Unificado 2", "BR"),
  fg("concursos/prefeiturademacae24", "Prefeitura de Macaé", "Concurso Público para a Prefeitura de Macaé", "RJ"),
  fg("concursos/cropr", "CRO PR", "Concurso Público para o Conselho Regional de Odontologia do Paraná", "PR"),
  fg("concursos/concursoseducsp27", "SEDUC SP", "Concurso Público para a Secretaria da Educação do Estado de São Paulo", "SP"),
  fg("crp05", "CRP 05", "Concurso Público para o Conselho Regional de Psicologia da 5ª Região", "RJ"),
  fg("concursos/spaguas26", "SP Águas", "Concurso Público para a Agência de Águas do Estado de São Paulo", "SP"),
  fg("concursos/tjpb26", "TJ PB", "Concurso Público para o Tribunal de Justiça do Estado da Paraíba", "PB"),
  fg("concursos/psabdi", "ABDI", "Processo Seletivo Público para a Agência Brasileira de Desenvolvimento Industrial", "BR", [], "processo_seletivo"),
  fg("concursos/tjscjuiz26", "TJ SC", "Concurso Público para o Tribunal de Justiça de Santa Catarina - Juiz Substituto (2026)", "SC", ["Juiz Substituto"]),
  fg("concurso/inb2026", "INB", "Concurso Público para Indústrias Nucleares do Brasil", "BR"),
  fg("concursos/tjap26", "TJ AP", "Concurso Público para o Tribunal de Justiça do Amapá - Juiz de Direito Substituto", "AP", ["Juiz de Direito Substituto"]),
  fg("concursos/pmsguarda2026", "Prefeitura de Salvador", "Concurso Público para a Prefeitura Municipal do Salvador 2026 - Guarda Municipal", "BA", ["Guarda Municipal"]),
  fg("concursos/seplagrj", "SEPLAG RJ", "Concurso Público para a Secretaria de Planejamento e Gestão do Estado do Rio de Janeiro", "RJ"),
  fg("concursos/seducpa26", "SEPLAD e SEDUC PA", "Concurso Público para a Secretaria de Planejamento e Administração e a Secretaria de Educação do Pará", "PA"),
  fg("concursos/tjrsjuiz26", "TJ RS", "Concurso Público para o Tribunal de Justiça do Rio Grande do Sul - Juiz Substituto", "RS", ["Juiz Substituto"]),
  fg("concursos/trf5juiz26", "TRF 5", "XVI Concurso Público para Juiz Federal Substituto da 5ª Região", "", ["Juiz Federal Substituto"]),
];

const cg = (slug, orgao, nome, uf, extra = {}) => ({
  orgao, nome, cargos: [], situacao: "em_andamento", inscricoes_ate: "", vagas: null, salario_maximo: null,
  escolaridade: "", uf, link: `https://www.cesgranrio.org.br/concurso/${slug}/`, tipo: "concurso", ...extra,
});

const CESGRANRIO = [
  cg("ibge-2026", "IBGE", "IBGE 2026 - Recenseador do 12º Censo Agropecuário", "BR", { cargos: ["Recenseador"], vagas: 27279, tipo: "processo_seletivo" }),
  cg("concurso-eppgg-bahia-2026", "Governo da Bahia", "Concurso EPPGG – Bahia 2026", "BA", { cargos: ["Especialista em Políticas Públicas e Gestão Governamental"] }),
  cg("policia-civil-amapa-2026", "PC AP", "Concurso Polícia Civil do Amapá 2026", "AP"),
  cg("sema-mt-2026", "SEMA MT", "SEMA-MT 2026", "MT"),
  cg("transpetro-2026", "Transpetro", "Transpetro 2026", "BR", { vagas: 281, tipo: "processo_seletivo" }),
  cg("processo-seletivo-colegio-da-policia-militar-do-rio-de-janeiro", "CPM RJ", "Processo Seletivo Colégio da Polícia Militar do Rio de Janeiro", "RJ", { tipo: "processo_seletivo" }),
];

const VUNESP = [
  {
    orgao: "PM SP", nome: "Concurso Público - Aluno-Soldado PM", cargos: ["Aluno-Soldado PM"], situacao: "inscricoes_abertas",
    inscricoes_ate: "2027-01-07", vagas: 2000, salario_maximo: 5482.51, escolaridade: "Médio", uf: "SP",
    link: "https://www.vunesp.com.br/PMES2603", tipo: "concurso",
  },
];

const ao = (n, orgao, nome, situacao, uf, extra = {}) => ({
  orgao, nome, cargos: [], situacao, inscricoes_ate: "", vagas: null, salario_maximo: null,
  escolaridade: "", uf, link: `https://www.institutoaocp.org.br/concursos/${n}`, tipo: "concurso", ...extra,
});

const AOCP = [
  ao(724, "IFG", "Concurso Público IFG TAE (Técnico-Administrativo em Educação)", "inscricoes_abertas", "GO", { inscricoes_ate: "2026-12-23", vagas: 36, escolaridade: "Vários" }),
  ao(701, "SAEB BA", "Concurso Público nº 03/2026 - Corpo de Bombeiros e Polícia Militar da Bahia (suspenso)", "em_andamento", "BA"),
  ao(727, "HU Brasil (Ebserh)", "Processo Seletivo Simplificado - Edital de Abertura nº 07/2026", "em_andamento", "BR", { tipo: "processo_seletivo" }),
  ao(713, "SEAD AP", "Concurso da Secretaria de Estado da Administração do Amapá - Edital nº 001/2026", "em_andamento", "AP"),
  ao(706, "PC BA", "Concurso Público nº 02/2026 - Polícia Civil do Estado da Bahia", "em_andamento", "BA"),
  ao(693, "CBMERJ", "CBMERJ - Edital de Abertura nº 01/2026", "em_andamento", "RJ"),
];

const qx = (n, orgao, nome, situacao, inscricoes_ate, uf, extra = {}) => ({
  orgao, nome, cargos: [], situacao, inscricoes_ate, vagas: null, salario_maximo: null, escolaridade: "Vários", uf,
  link: `https://quadrix.org.br/concurso/${n}`, tipo: "concurso", organizadora: "Instituto Quadrix", ...extra,
});

const QUADRIX = [
  qx("3077-conselho-federal-de-educacao-fisica-confef", "CONFEF", "Conselho Federal de Educação Física - Edital nº 01/2026", "inscricoes_abertas", "2027-01-11", "DF", {
    vagas: 32, salario_maximo: 9350,
    cargos: ["Analista Administrativo", "Analista Contábil", "Analista de Comunicação", "Analista de Departamento Pessoal", "Analista de Infraestrutura e Rede", "Analista de Marketing", "Analista de Projetos", "Analista de Recursos Humanos", "Analista de Sistemas", "Analista de Suporte", "Analista em Educação Física", "Analista Jurídico", "Assistente Administrativo", "Controlador", "Designer Gráfico", "Relações Públicas", "Técnico de Tecnologia da Informação", "Técnico em Finanças"],
  }),
  qx("3002-conselho-federal-de-enfermagem-cofen", "COFEN", "Conselho Federal de Enfermagem - Edital nº 01/2026", "inscricoes_abertas", "2027-01-11", "DF"),
  qx("3075-conselho-regional-de-enfermagem-de-sao-paulo-coren-sp", "COREN SP", "Conselho Regional de Enfermagem de São Paulo - Edital nº 01/2026", "inscricoes_abertas", "2027-01-11", "SP"),
  qx("3078-conselho-regional-de-arquitetura-e-urbanismo-de-santa", "CAU SC", "Conselho de Arquitetura e Urbanismo de Santa Catarina - Edital nº 01/2026", "inscricoes_abertas", "2026-12-09", "SC"),
];

// Requisitos de formação lidos dos editais oficiais (ou da lei, quando o requisito é legal).
// Formato compacto: n = cargo, e = escolaridade, q = qualquer área, c = cursos aceitos, r = requisito, v = vagas, s = salário.
const k = (n, e, q, c, r, v = null, s = null) => ({ n, e, q, c, r, v, s });
const NOTARIOS = [k("Notários e registradores (ingresso e remoção)", "superior", false, ["direito"], "Bacharel em Direito, ou 10 anos de exercício em serviço notarial ou de registro (Lei 8.935/1994, art. 15).")];
const DELEGADO = (vagas, salario) => [k("Delegado de Polícia", "superior", false, ["direito"], "Bacharel em Direito (Lei 12.830/2013, art. 3º); o edital pode exigir prática jurídica ou policial.", vagas, salario)];
const REQUISITOS = {
  "cebraspe:concursos-pc-pe-26": { fonte: "edital", cargos: [
    k("Agente de Polícia", "superior", true, [], "Nível superior em qualquer área de formação e CNH categoria B.", 1200, 5667.92),
    k("Delegado de Polícia", "superior", false, ["direito"], "Bacharelado em Direito, três anos de atividade jurídica ou policial e CNH categoria B.", 45, 13560.0),
    k("Escrivão de Polícia", "superior", true, [], "Nível superior em qualquer área de formação e CNH categoria B.", 70, 5667.92),
  ] },
  "cebraspe:concursos-seap-pe-26": { fonte: "edital", cargos: [
    k("Policial Penal", "superior", true, [], "Nível superior em qualquer área de formação e CNH categoria B.", 700, 5667.92),
  ] },
  "aocp:concursos-724": { fonte: "edital", cargos: [
    k("Assistente de Alunos", "medio", false, [], "Ensino médio completo.", 3, 2607.7),
    k("Assistente em Administração", "medio", false, [], "Médio profissionalizante em Administração ou médio completo com 12 meses de experiência.", 10, 3181.39),
    k("Técnico em Agropecuária", "tecnico", false, ["tec_agropecuaria"], "Médio profissionalizante ou médio completo com curso técnico na área.", 1, 3181.39),
    k("Técnico em Contabilidade", "tecnico", false, ["tec_contabilidade"], "Médio profissionalizante ou médio completo com curso técnico na área.", 1, 3181.39),
    k("Técnico de Laboratório - outra área (ver edital)", "tecnico", false, ["tec_outros"], "Médio profissionalizante ou médio completo com curso técnico na área.", 1, 3181.39),
    k("Técnico de Laboratório - Topografia", "tecnico", false, ["tec_edificacoes"], "Curso técnico na área.", 1, 3181.39),
    k("Técnico de Laboratório - Eletrônica", "tecnico", false, ["tec_eletrotecnica"], "Curso técnico na área.", 1, 3181.39),
    k("Técnico de Laboratório - Informática", "tecnico", false, ["tec_informatica"], "Curso técnico na área.", 1, 3181.39),
    k("Técnico de Laboratório - Química", "tecnico", false, ["tec_quimica"], "Curso técnico na área.", 1, 3181.39),
    k("Técnico de Laboratório - Mineração", "tecnico", false, ["tec_outros"], "Curso técnico em Mineração.", 1, 3181.39),
    k("Técnico de Tecnologia da Informação", "tecnico", false, ["tec_informatica"], "Médio profissionalizante ou médio completo com curso técnico na área.", 3, 3181.39),
    k("Analista de Tecnologia da Informação", "superior", false, ["ti"], "Curso superior em Informática.", 2, 5215.39),
    k("Auditor", "superior", false, ["ciencias_contabeis", "direito", "economia"], "Curso superior em Ciências Contábeis, Direito ou Economia.", 1, 5215.39),
    k("Bibliotecário-Documentalista", "superior", false, ["biblioteconomia"], "Curso superior em Biblioteconomia ou Ciências da Informação.", 1, 5215.39),
    k("Médico - Clínico Geral", "superior", false, ["medicina"], "Graduação em Medicina e registro no CRM.", 2, 5215.39),
    k("Médico - Psiquiatra", "superior", false, ["medicina"], "Graduação em Medicina, registro no CRM e especialidade em Psiquiatria (RQE).", 2, 5215.39),
  ] },
  "vunesp:pmes2603": { fonte: "pagina", cargos: [
    k("Aluno-Soldado PM", "medio", false, [], "Ensino médio completo.", 2000, 5482.51),
  ] },
  "cebraspe:concursos-tj-ce-25-notarios": { fonte: "lei", cargos: NOTARIOS },
  "cebraspe:concursos-tj-ba-25-notarios": { fonte: "lei", cargos: NOTARIOS },
  "cebraspe:concursos-tj-mt-25-notarios": { fonte: "lei", cargos: NOTARIOS },
  "cebraspe:concursos-tj-ro-25-notarios": { fonte: "lei", cargos: NOTARIOS },
  "cebraspe:concursos-tj-rr-25": { fonte: "lei", cargos: NOTARIOS },
  "cebraspe:concursos-pc-df-26-delegado": { fonte: "lei", cargos: DELEGADO(50, 26690.15) },
  "cebraspe:concursos-pc-ma-26-delegado": { fonte: "lei", cargos: DELEGADO(58, 22820.23) },
  "cebraspe:concursos-pc-es-22-delegado": { fonte: "lei", cargos: DELEGADO(null, null) },
};

const lista = (fonte, concursos) => ({
  em: EM,
  itens: normalizarLista({ concursos }, MAPA_FONTES[fonte], DATA_SNAPSHOT).map((c) => (REQUISITOS[c.id] ? { ...c, requisitos: { em: EM, ...REQUISITOS[c.id] } } : c)),
});

export const SNAPSHOT_ABERTOS = {
  ...mesclar({
    cebraspe: lista("cebraspe", CEBRASPE),
    fgv: lista("fgv", FGV),
    cesgranrio: lista("cesgranrio", CESGRANRIO),
    vunesp: lista("vunesp", VUNESP),
    aocp: lista("aocp", AOCP),
    quadrix: lista("quadrix", QUADRIX),
  }),
  snapshot: true,
};
