// Lista de concursos abertos para o app (lida do Redis, guardada pela atualização diária).
// A resposta fica em cache na Vercel por 15 minutos.
import { redisConfigurado } from "./_redis.js";
import { hojeBrasilia, listaAtual } from "./_concursos.js";

export default async function handler(req, res) {
  if (!redisConfigurado()) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(501).json({ erro: "Atualização automática da lista não configurada." });
  }
  try {
    const lista = await listaAtual(hojeBrasilia());
    res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=86400");
    return res.status(200).json(lista);
  } catch (e) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ erro: `Não foi possível ler a lista: ${e.message}` });
  }
}
