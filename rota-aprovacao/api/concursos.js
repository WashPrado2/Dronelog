// Concursos abertos: GET devolve a lista (com cache); ?atualizar=1 refaz a lista lendo as bancas
// (tarefa diária da Vercel ou botão "Atualizar agora" com a senha do app).
import lista from "./_concursos-lista.js";
import atualizar from "./_concursos-atualizar.js";

export default async function handler(req, res) {
  if (req.query?.atualizar) return atualizar(req, res);
  return lista(req, res);
}
