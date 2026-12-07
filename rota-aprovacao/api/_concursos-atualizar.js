// Atualiza a lista de concursos abertos: a IA lê a página oficial de cada banca e a lista
// padronizada fica guardada no Redis. Roda sozinha uma vez por dia (Vercel Cron) e pode ser
// disparada na Sala de revisão com a senha do app.
// Requer ANTHROPIC_API_KEY, UPSTASH_REDIS_REST_URL/TOKEN e CRON_SECRET (ou APP_SENHA para o disparo manual).
import { FONTES, MAPA_FONTES, preservarPrimeiroVisto } from "../src/lib/abertos.js";
import { redisConfigurado } from "./_redis.js";
import { coletarFonte, erroParaResposta, hojeBrasilia, lerFontes, salvarFonte } from "./_concursos.js";

function autorizado(req) {
  const cron = process.env.CRON_SECRET && req.headers.authorization === `Bearer ${process.env.CRON_SECRET}`;
  const manual = process.env.APP_SENHA && req.headers["x-app-senha"] === process.env.APP_SENHA;
  return Boolean(cron || manual);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!autorizado(req)) return res.status(401).json({ erro: "Não autorizado. A atualização manual exige a senha do app (APP_SENHA)." });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(501).json({ erro: "IA não configurada: defina ANTHROPIC_API_KEY na Vercel." });
  if (!redisConfigurado()) return res.status(501).json({ erro: "Armazenamento não configurado: defina UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN." });

  const pedida = String(req.query?.fonte || "");
  const alvo = pedida ? FONTES.filter((f) => f.id === pedida) : FONTES;
  if (!alvo.length) return res.status(400).json({ erro: "Fonte desconhecida." });

  const hoje = hojeBrasilia();
  const agora = new Date().toISOString();
  let antigos;
  try {
    antigos = await lerFontes(alvo.map((f) => f.id));
  } catch (e) {
    return res.status(502).json({ erro: `Falha ao ler o armazenamento: ${e.message}` });
  }

  // todas as bancas em paralelo; uma falha não apaga a lista anterior daquela banca
  const resultados = await Promise.allSettled(alvo.map((f) => coletarFonte(f, hoje, antigos[f.id])));
  const resumo = [];
  for (let i = 0; i < alvo.length; i++) {
    const f = alvo[i];
    const r = resultados[i];
    const anterior = antigos[f.id];
    let dados;
    if (r.status === "fulfilled" && r.value.itens.length) {
      const em = r.value.via === "sem_mudanca" ? anterior.em : agora;
      dados = { em, verificadoEm: agora, hash: r.value.hash, via: r.value.via, itens: preservarPrimeiroVisto(r.value.itens, anterior?.itens), erro: null };
    } else {
      const erro = r.status === "rejected" ? erroParaResposta(r.reason).erro : "A página não trouxe concursos.";
      dados = { em: anterior?.em || null, itens: anterior?.itens || [], erro: `${erro} Mantida a lista anterior.` };
    }
    try {
      await salvarFonte(f.id, dados);
    } catch (e) {
      dados.erro = `Falha ao salvar: ${e.message}`;
    }
    resumo.push({ id: f.id, nome: MAPA_FONTES[f.id].nome, total: dados.itens.length, novos: dados.itens.filter((x) => x.primeiroVisto === hoje).length, via: dados.via || null, erro: dados.erro });
  }
  return res.status(200).json({ ok: resumo.some((x) => !x.erro), em: agora, fontes: resumo });
}
