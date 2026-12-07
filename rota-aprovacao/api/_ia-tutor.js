// Tutor de dúvidas: conversa curta com a IA sobre uma questão já corrigida.
import { MODELO, cliente, erroParaResposta, lerCorpo, textoFinal } from "./_claude.js";
import { consumirCota } from "./_cota.js";
import { getDisciplina, getTopico } from "../src/data/disciplinas.js";

const LETRAS = ["A", "B", "C", "D", "E"];
const MAX_MENSAGENS = 12;

function limpar(s, max) {
  return String(s ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max);
}

export function montarConversa(body) {
  const q = body.item || {};
  const disc = getDisciplina(q.d);
  const top = getTopico(q.d, q.t);
  const questao = q.tipo === "ce"
    ? `Item Certo/Errado: ${limpar(q.afirmacao, 1500)}\nGabarito: ${q.gabarito ? "Certo" : "Errado"}`
    : `Enunciado: ${limpar(q.enunciado, 1500)}\n${(Array.isArray(q.alternativas) ? q.alternativas : []).slice(0, 5).map((a, i) => `${LETRAS[i]}) ${limpar(a, 400)}`).join("\n")}\nGabarito: ${LETRAS[q.correta] ?? "?"}`;
  const contexto = [
    `Matéria: ${limpar(q.disciplinaNome || disc?.nome || q.d, 80)}${top ? ` · Assunto: ${top.nome}` : ""}`,
    q.texto ? `Texto-base: ${limpar(q.texto, 2500)}` : "",
    questao,
    q.explicacao ? `Comentário do app: ${limpar(q.explicacao, 1200)}` : "",
    q.resposta !== undefined && q.resposta !== null ? `Resposta do aluno: ${q.tipo === "ce" ? (q.resposta ? "Certo" : "Errado") : LETRAS[q.resposta] ?? "?"}` : "",
  ].filter(Boolean).join("\n");
  const historico = (Array.isArray(body.mensagens) ? body.mensagens : [])
    .slice(-MAX_MENSAGENS)
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: limpar(m.content, 1500) }));
  if (!historico.length || historico[historico.length - 1].role !== "user") throw new Error("Escreva sua dúvida.");
  if (historico[0].role !== "user") historico.shift();
  historico[0] = { role: "user", content: `${contexto}\n\nDúvida do aluno: ${historico[0].content}` };
  return {
    sistema: [
      "Você é um professor particular de concursos públicos brasileiros, paciente e direto.",
      "Explique a questão em português simples, em até 3 parágrafos curtos, citando o artigo de lei, a súmula ou a regra quando houver.",
      "Mostre por que a alternativa correta está certa e por que as outras estão erradas quando isso ajudar.",
      "Se o gabarito do app parecer errado, diga com clareza e explique, sugerindo que o aluno use o botão Reportar erro.",
      "Se a dúvida não tiver relação com a questão ou com o estudo, traga a conversa de volta ao assunto.",
    ].join("\n"),
    mensagens: historico,
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ erro: "Use o método POST." });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(501).json({ erro: "IA não configurada: defina ANTHROPIC_API_KEY na Vercel." });
  if (process.env.APP_SENHA && req.headers["x-app-senha"] !== process.env.APP_SENHA) return res.status(401).json({ erro: "Senha do app inválida. Confira em Ajustes." });
  let conversa;
  try {
    conversa = montarConversa(lerCorpo(req));
  } catch (e) {
    return res.status(400).json({ erro: e.message || "Pedido inválido." });
  }
  const bloqueio = await consumirCota(req, "tutor");
  if (bloqueio) return res.status(bloqueio.status).json({ erro: bloqueio.erro });
  try {
    const r = await cliente().beta.messages.create({
      model: MODELO,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: conversa.sistema,
      messages: conversa.mensagens,
    });
    if (r.stop_reason === "refusal") return res.status(422).json({ erro: "O tutor não respondeu a esta pergunta." });
    const resposta = textoFinal(r.content).trim();
    if (!resposta) return res.status(502).json({ erro: "O tutor não respondeu. Tente de novo." });
    return res.status(200).json({ resposta });
  } catch (err) {
    const { status, erro } = erroParaResposta(err);
    return res.status(status).json({ erro });
  }
}
