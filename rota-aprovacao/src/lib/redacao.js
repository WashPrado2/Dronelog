// Correção de redação: critérios por banca, pedido à IA e normalização da resposta.
// Os critérios são do app, inspirados nos editais das bancas. A nota é uma estimativa.
import { BANCAS } from "../data/bancas.js";

const PADRAO = [
  { nome: "Adequação ao tema e ao tipo de texto", maximo: 25 },
  { nome: "Argumentação e conteúdo", maximo: 25 },
  { nome: "Coesão e coerência", maximo: 25 },
  { nome: "Domínio da norma-padrão", maximo: 25 },
];

export const CRITERIOS = {
  cebraspe: [
    { nome: "Apresentação e estrutura textual", maximo: 20 },
    { nome: "Desenvolvimento do tema", maximo: 60 },
    { nome: "Domínio da norma-padrão", maximo: 20 },
  ],
  outra_ce: [
    { nome: "Apresentação e estrutura textual", maximo: 20 },
    { nome: "Desenvolvimento do tema", maximo: 60 },
    { nome: "Domínio da norma-padrão", maximo: 20 },
  ],
  fgv: [
    { nome: "Conteúdo e pertinência ao tema", maximo: 40 },
    { nome: "Estrutura e coesão", maximo: 30 },
    { nome: "Expressão e norma-padrão", maximo: 30 },
  ],
  cesgranrio: PADRAO,
  fcc: PADRAO,
  vunesp: PADRAO,
  ibfc: PADRAO,
  aocp: PADRAO,
  outra_me: PADRAO,
};

export const NOTAS_BANCA = {
  cebraspe: "No Cebraspe, os erros de linguagem descontam pontos de forma proporcional ao tamanho do texto, e fugir do tema pode zerar a nota.",
  cesgranrio: "A Cesgranrio costuma pedir texto dissertativo-argumentativo sobre tema de atualidade ligado à área do cargo, com limite de linhas.",
  fgv: "A FGV valoriza a pertinência ao tema proposto e a organização das ideias, além da correção gramatical.",
};

export const LIMITES = { minPalavras: 120, maxCaracteres: 6000 };

export function contarTexto(texto) {
  const limpo = String(texto || "").trim();
  const palavras = limpo ? limpo.split(/\s+/).length : 0;
  const paragrafos = limpo ? limpo.split(/\n\s*\n|\n/).filter((p) => p.trim()).length : 0;
  // estimativa de linhas manuscritas (cerca de 11 palavras por linha)
  const linhas = Math.ceil(palavras / 11);
  return { palavras, paragrafos, linhas, caracteres: limpo.length };
}

function limpar(s, max) {
  return String(s ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max);
}

export function montarPedidoRedacao(body, hoje = new Date()) {
  const banca = BANCAS[body.banca];
  if (!banca) throw new Error("Banca inválida.");
  const texto = limpar(body.texto, LIMITES.maxCaracteres);
  const { palavras } = contarTexto(texto);
  if (palavras < LIMITES.minPalavras) throw new Error(`Escreva pelo menos ${LIMITES.minPalavras} palavras para a correção.`);
  const tema = limpar(body.tema, 300);
  if (!tema) throw new Error("Informe o tema da redação.");
  const motivador = limpar(body.motivador, 800);
  const concurso = limpar(body.concurso, 120) || "Concurso público";
  const criterios = CRITERIOS[banca.id] || PADRAO;

  const sistema =
    "Você é um corretor experiente de redações de concursos públicos brasileiros. Avalie com rigor e justiça, como um examinador da banca, " +
    "e explique de forma clara e respeitosa o que o candidato deve melhorar. Escreva em português do Brasil.";

  const usuario = [
    `Data de hoje: ${hoje.toISOString().slice(0, 10)}`,
    `Concurso: ${concurso}`,
    `Banca: ${banca.nome}`,
    NOTAS_BANCA[banca.id] ? `Observação sobre a banca: ${NOTAS_BANCA[banca.id]}` : "",
    "Tipo de texto: dissertativo-argumentativo.",
    `Tema: ${tema}`,
    motivador ? `Texto motivador: ${motivador}` : "",
    "",
    "Critérios e notas máximas (use exatamente estes nomes, nesta ordem):",
    ...criterios.map((c) => `- ${c.nome}: 0 a ${c.maximo}`),
    "",
    "Regras:",
    "- Dê uma nota inteira para cada critério, de 0 até a nota máxima, e um comentário objetivo de 1 a 3 frases.",
    "- Liste de 2 a 4 pontos fortes e de 2 a 5 melhorias práticas.",
    "- Em correcoes, aponte até 8 problemas de linguagem copiando o trecho exato do texto, com a sugestão e o motivo.",
    "- Em paragrafo_reescrito, reescreva apenas o parágrafo mais fraco, mantendo a ideia do candidato.",
    "- Em adequacao_tema, diga em uma frase se o texto atende ao tema (total, parcial ou fuga).",
    "- Não invente fatos sobre o candidato nem comente o que não está no texto.",
    "",
    "Redação do candidato (entre as marcas):",
    "<<<",
    texto,
    ">>>",
  ].filter((l) => l !== "").join("\n");

  const schema = {
    type: "object",
    properties: {
      adequacao_tema: { type: "string" },
      criterios: {
        type: "array",
        items: {
          type: "object",
          properties: { nome: { type: "string" }, nota: { type: "integer" }, comentario: { type: "string" } },
          required: ["nome", "nota", "comentario"],
          additionalProperties: false,
        },
      },
      pontos_fortes: { type: "array", items: { type: "string" } },
      melhorias: { type: "array", items: { type: "string" } },
      correcoes: {
        type: "array",
        items: {
          type: "object",
          properties: { trecho: { type: "string" }, sugestao: { type: "string" }, motivo: { type: "string" } },
          required: ["trecho", "sugestao", "motivo"],
          additionalProperties: false,
        },
      },
      paragrafo_reescrito: { type: "string" },
    },
    required: ["adequacao_tema", "criterios", "pontos_fortes", "melhorias", "correcoes", "paragrafo_reescrito"],
    additionalProperties: false,
  };

  return { banca, criterios, sistema, usuario, schema, texto, tema };
}

export function normalizarCorrecao(json, pedido) {
  const lista = Array.isArray(json?.criterios) ? json.criterios : [];
  const criterios = pedido.criterios.map((c, i) => {
    const r = lista.find((x) => x?.nome === c.nome) || lista[i] || {};
    const nota = Math.max(0, Math.min(c.maximo, Math.round(Number(r.nota) || 0)));
    return { nome: c.nome, maximo: c.maximo, nota, comentario: limpar(r.comentario, 600) };
  });
  const maximo = criterios.reduce((s, c) => s + c.maximo, 0);
  const soma = criterios.reduce((s, c) => s + c.nota, 0);
  const textos = (arr, n, max) => (Array.isArray(arr) ? arr : []).map((s) => limpar(s, max)).filter(Boolean).slice(0, n);
  return {
    nota: Math.round((soma / maximo) * 100),
    criterios,
    adequacao: limpar(json?.adequacao_tema, 300),
    fortes: textos(json?.pontos_fortes, 4, 300),
    melhorias: textos(json?.melhorias, 5, 300),
    correcoes: (Array.isArray(json?.correcoes) ? json.correcoes : [])
      .map((c) => ({ trecho: limpar(c?.trecho, 200), sugestao: limpar(c?.sugestao, 200), motivo: limpar(c?.motivo, 300) }))
      .filter((c) => c.trecho)
      .slice(0, 8),
    reescrito: limpar(json?.paragrafo_reescrito, 1500),
  };
}
