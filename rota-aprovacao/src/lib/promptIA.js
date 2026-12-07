// Montagem do pedido de questões à IA (Claude) e normalização da resposta.
// Usado pela função de servidor api/gerar-questoes.js.
import { BANCAS } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";

export const MAX_QUESTOES_POR_PEDIDO = 6;

function schemaME(topicoIds) {
  return {
    type: "object",
    properties: {
      questoes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            topico: { type: "string", enum: topicoIds },
            texto_base: { type: "string" },
            enunciado: { type: "string" },
            alternativas: { type: "array", items: { type: "string" } },
            indice_correta: { type: "integer" },
            comentario: { type: "string" },
          },
          required: ["topico", "texto_base", "enunciado", "alternativas", "indice_correta", "comentario"],
          additionalProperties: false,
        },
      },
    },
    required: ["questoes"],
    additionalProperties: false,
  };
}

function schemaCE(topicoIds) {
  return {
    type: "object",
    properties: {
      questoes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            topico: { type: "string", enum: topicoIds },
            texto_base: { type: "string" },
            afirmacao: { type: "string" },
            gabarito_certo: { type: "boolean" },
            comentario: { type: "string" },
          },
          required: ["topico", "texto_base", "afirmacao", "gabarito_certo", "comentario"],
          additionalProperties: false,
        },
      },
    },
    required: ["questoes"],
    additionalProperties: false,
  };
}

const SISTEMA =
  "Você é um professor experiente que elabora questões inéditas para concursos públicos brasileiros. " +
  "Suas questões são tecnicamente corretas, com gabarito indiscutível, fundamentado na legislação, na jurisprudência consolidada ou na doutrina majoritária vigentes na data informada. " +
  "Escreva em português do Brasil, de acordo com a norma-padrão. Não copie questões de provas reais: crie questões originais no mesmo estilo da banca.";

function limparTexto(s, max) {
  return String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

/** Matéria criada a partir do edital (só existe no aparelho do aluno): validada aqui. */
function disciplinaDoPedido(p) {
  if (!p || typeof p !== "object") return null;
  const id = String(p.id || "");
  if (!/^x_[a-z0-9_]{1,40}$/.test(id)) return null;
  const topicos = (Array.isArray(p.topicos) ? p.topicos : [])
    .filter((t) => /^[a-z0-9_]{1,50}$/.test(String(t?.id || "")) && t?.nome)
    .slice(0, 15)
    .map((t) => ({ id: t.id, nome: limparTexto(t.nome, 120) }));
  const nome = limparTexto(p.nome, 80);
  return nome && topicos.length ? { id, nome, topicos } : null;
}

/** Valida o corpo da requisição e monta o pedido. Lança Error com mensagem amigável. */
export function montarPedido(body, hoje = new Date()) {
  const banca = BANCAS[body.banca];
  if (!banca) throw new Error("Banca inválida.");
  const disciplina = getDisciplina(body.disciplina) || disciplinaDoPedido(body.disciplinaPersonalizada);
  if (!disciplina) throw new Error("Disciplina inválida.");
  const pedidos = Array.isArray(body.topicos) ? body.topicos : [];
  let topicos = disciplina.topicos.filter((t) => pedidos.includes(t.id));
  if (!topicos.length) topicos = disciplina.topicos;
  const quantidade = Math.max(1, Math.min(MAX_QUESTOES_POR_PEDIDO, parseInt(body.quantidade, 10) || 5));
  const concursoNome = limparTexto(body.concurso, 120) || "Concurso público";
  const formato = banca.formato;
  const nAlt = banca.alternativas;
  const ids = topicos.map((t) => t.id);

  const listaTopicos = topicos
    .map((t) => `- ${t.id}: ${t.nome}${t.artigos ? ` (${t.artigos})` : ""}`)
    .join("\n");

  const regrasFormato =
    formato === "ce"
      ? [
          `Crie ${quantidade} itens de julgamento Certo/Errado.`,
          "Cada item traz uma única afirmação para o candidato julgar (campo afirmacao).",
          "Faça aproximadamente metade dos itens certos e metade errados (campo gabarito_certo).",
          "Quando o item for errado, o comentário deve dizer qual seria a versão correta da afirmação.",
        ]
      : [
          `Crie ${quantidade} questões de múltipla escolha com exatamente ${nAlt} alternativas cada.`,
          "Cada questão tem exatamente uma alternativa correta; indice_correta começa em 0.",
          "Não escreva letras (A, B, C…) no início das alternativas e não use “todas as anteriores” ou “nenhuma das anteriores”.",
          "Varie a posição da alternativa correta entre as questões.",
        ];

  const usuario = [
    `Data de hoje: ${hoje.toISOString().slice(0, 10)}`,
    `Concurso: ${concursoNome}`,
    `Banca: ${banca.nome} — ${banca.resumo}`,
    `Estilo da banca: ${banca.estiloIA}`,
    `Disciplina: ${disciplina.nome}`,
    "Tópicos (use o id no campo “topico”):",
    listaTopicos,
    "",
    "Regras:",
    ...regrasFormato.map((r) => `- ${r}`),
    "- Distribua as questões entre os tópicos e varie a dificuldade (fácil, média e difícil).",
    "- texto_base: use só quando necessário (interpretação de texto ou situação hipotética longa); caso contrário, deixe vazio.",
    "- comentario: de 1 a 3 frases explicando o gabarito, citando o artigo de lei ou a regra quando houver.",
    "- Se não tiver certeza de um detalhe (prazo, número, redação de artigo), escolha outro ponto do tópico que você domine.",
  ].join("\n");

  return {
    banca,
    disciplina,
    topicos,
    quantidade,
    formato,
    nAlt,
    system: SISTEMA,
    usuario,
    schema: formato === "ce" ? schemaCE(ids) : schemaME(ids),
  };
}

function limparAlternativa(s) {
  return String(s ?? "").replace(/^\s*\(?[A-Ea-e]\s*[).:\-–]\s+/, "").trim();
}

/** Converte a resposta da IA para o formato do banco de questões do app. */
export function normalizarResposta(json, pedido, agora = Date.now()) {
  const ids = new Set(pedido.topicos.map((t) => t.id));
  const lista = Array.isArray(json?.questoes) ? json.questoes : [];
  const saida = [];
  lista.forEach((q, i) => {
    const t = ids.has(q.topico) ? q.topico : pedido.topicos[0].id;
    const id = `ia-${pedido.disciplina.id}-${agora.toString(36)}-${i}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    const texto = limparTexto(q.texto_base, 4000) || undefined;
    const comum = { id, d: pedido.disciplina.id, t, e: limparTexto(q.comentario, 1500), texto, origem: "ia", banca: pedido.banca.id };
    if (pedido.formato === "ce") {
      const afirmacao = limparTexto(q.afirmacao, 1500);
      if (!afirmacao) return;
      saida.push({ ...comum, ce: afirmacao, g: q.gabarito_certo === true });
    } else {
      const alts = (Array.isArray(q.alternativas) ? q.alternativas : []).map(limparAlternativa).filter(Boolean);
      const k = q.indice_correta;
      const enunciado = limparTexto(q.enunciado, 3000);
      if (!enunciado || alts.length < 2 || !Number.isInteger(k) || k < 0 || k >= alts.length) return;
      if (new Set(alts).size !== alts.length) return;
      saida.push({ ...comum, q: enunciado, o: [alts[k], ...alts.filter((_, j) => j !== k)] });
    }
  });
  return saida;
}
