// Validação dos registros enviados à planilha (lista de espera, NPS, uso, reportes, eventos).
// Usado pela função de servidor api/registrar.js. Só passam campos conhecidos, com tamanho limitado.

const TEXTO = (max) => ({ tipo: "texto", max });
const INTEIRO = (min, max) => ({ tipo: "inteiro", min, max });
const BOOL = { tipo: "bool" };

export const TIPOS = {
  lista_espera: {
    nome: TEXTO(80), email: TEXTO(120), concurso: TEXTO(120), plano: TEXTO(30), preco: TEXTO(20),
    variante: TEXTO(10), origem: TEXTO(60), consentimento: BOOL,
  },
  nps: { nota: INTEIRO(0, 10), comentario: TEXTO(600), concurso: TEXTO(120), anonimo: TEXTO(40) },
  uso: {
    anonimo: TEXTO(40), dia: TEXTO(10), concurso: TEXTO(80), banca: TEXTO(20), questoes: INTEIRO(0, 100000),
    etapas: INTEIRO(0, 100000), provas: INTEIRO(0, 10000), sequencia: INTEIRO(0, 10000), versao: TEXTO(20),
  },
  evento: { anonimo: TEXTO(40), nome: TEXTO(40), variante: TEXTO(10), detalhe: TEXTO(120) },
  reporte: {
    questao: TEXTO(80), d: TEXTO(40), t: TEXTO(40), motivo: TEXTO(40), comentario: TEXTO(800),
    texto: TEXTO(400), banca: TEXTO(20), origem: TEXTO(10), anonimo: TEXTO(40),
  },
};

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validarRegistro(body) {
  const tipo = body?.tipo;
  const regras = TIPOS[tipo];
  if (!regras) throw new Error("Tipo de registro inválido.");
  const entrada = body.dados && typeof body.dados === "object" ? body.dados : {};
  const dados = {};
  for (const [campo, r] of Object.entries(regras)) {
    const v = entrada[campo];
    if (v === undefined || v === null || v === "") continue;
    if (r.tipo === "texto") dados[campo] = String(v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, r.max);
    else if (r.tipo === "inteiro") {
      const n = Math.round(Number(v));
      if (Number.isFinite(n)) dados[campo] = Math.max(r.min, Math.min(r.max, n));
    } else if (r.tipo === "bool") dados[campo] = v === true || v === "true";
  }
  if (tipo === "lista_espera") {
    if (!dados.email || !RE_EMAIL.test(dados.email)) throw new Error("Informe um e-mail válido.");
    if (dados.consentimento !== true) throw new Error("É preciso aceitar o uso dos dados para entrar na lista.");
  }
  if (tipo === "nps" && dados.nota === undefined) throw new Error("Escolha uma nota de 0 a 10.");
  return { tipo, dados };
}
