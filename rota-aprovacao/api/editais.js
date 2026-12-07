// Editais: GET ?requisitos=1 é a tarefa diária que lê os requisitos de formação dos editais pendentes;
// POST { acao: "requisitos", id } lê na hora os requisitos de um concurso;
// POST { acao: "ler", url, cargo } lê o edital e devolve as matérias do cargo.
import requisitos from "./_editais-requisitos.js";
import ler from "./_editais-ler.js";

function corpo(req) {
  try {
    return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  } catch {
    return {};
  }
}

export default async function handler(req, res) {
  if (req.method === "POST" && corpo(req).acao === "ler") return ler(req, res);
  return requisitos(req, res);
}
