// Requisitos de formação dos cargos (para o filtro "minha formação").
// GET (Vercel Cron, 1 vez por dia): a IA lê os editais que ainda não foram lidos, começando pelos
//   concursos com inscrições abertas. Limite diário em REQUISITOS_POR_DIA (padrão 8).
// POST { id }: lê na hora o edital de um concurso da lista (botão "Ler requisitos" no app).
// Requer ANTHROPIC_API_KEY e UPSTASH_REDIS_REST_URL/TOKEN. O GET exige CRON_SECRET (ou APP_SENHA);
// o POST exige APP_SENHA quando ela está definida.
import { redisConfigurado } from "./_redis.js";
import { erroParaResposta, hojeBrasilia, lerRequisitos, lerRequisitosGuardados, listaAtual, salvarRequisitos } from "./_concursos.js";

const NOVA_TENTATIVA_DIAS = 7;
const PARALELO = 4;
const PRIORIDADE = { inscricoes_abertas: 0, previsto: 1, em_andamento: 2 };

async function lerEGuardar(item) {
  const em = new Date().toISOString();
  try {
    const r = await lerRequisitos(item);
    const dados = r.encontrou ? { em, cargos: r.cargos } : { em, cargos: [], erro: "Requisitos não encontrados no edital." };
    await salvarRequisitos(item.id, dados);
    return { id: item.id, ...dados };
  } catch (err) {
    const dados = { em, cargos: [], erro: erroParaResposta(err).erro };
    await salvarRequisitos(item.id, dados).catch(() => {});
    return { id: item.id, ...dados };
  }
}

async function pendentes(req, res) {
  const cron = process.env.CRON_SECRET && req.headers.authorization === `Bearer ${process.env.CRON_SECRET}`;
  const manual = process.env.APP_SENHA && req.headers["x-app-senha"] === process.env.APP_SENHA;
  if (!cron && !manual) return res.status(401).json({ erro: "Não autorizado." });
  const limite = Math.max(1, Math.min(40, Number(process.env.REQUISITOS_POR_DIA) || 8));
  const { concursos } = await listaAtual(hojeBrasilia(), { comRequisitos: false });
  const guardados = await lerRequisitosGuardados(concursos.map((c) => c.id));
  const corte = Date.now() - NOVA_TENTATIVA_DIAS * 86400000;
  const fila = concursos
    .filter((c) => {
      const g = guardados[c.id];
      if (!g) return true;
      return !g.cargos?.length && new Date(g.em).getTime() < corte;
    })
    .sort((a, b) => PRIORIDADE[a.situacao] - PRIORIDADE[b.situacao])
    .slice(0, limite);
  const feitos = [];
  for (let i = 0; i < fila.length; i += PARALELO) {
    feitos.push(...(await Promise.all(fila.slice(i, i + PARALELO).map(lerEGuardar))));
  }
  return res.status(200).json({
    lidos: feitos.filter((f) => f.cargos.length).length,
    falhas: feitos.filter((f) => !f.cargos.length).map((f) => ({ id: f.id, erro: f.erro })),
    restantes: Math.max(0, concursos.filter((c) => !guardados[c.id]).length - fila.length),
  });
}

async function sobDemanda(req, res) {
  if (process.env.APP_SENHA && req.headers["x-app-senha"] !== process.env.APP_SENHA) {
    return res.status(401).json({ erro: "Senha do app inválida. Confira em Ajustes." });
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const id = String(body.id || "");
  const { concursos } = await listaAtual(hojeBrasilia(), { comRequisitos: false });
  const item = concursos.find((c) => c.id === id);
  if (!item) return res.status(404).json({ erro: "Concurso não encontrado na lista atual." });
  const guardado = (await lerRequisitosGuardados([id]))[id];
  if (guardado?.cargos?.length) return res.status(200).json({ requisitos: { em: guardado.em, fonte: "edital", cargos: guardado.cargos } });
  const r = await lerEGuardar(item);
  if (!r.cargos.length) return res.status(422).json({ erro: r.erro || "Requisitos não encontrados." });
  return res.status(200).json({ requisitos: { em: r.em, fonte: "edital", cargos: r.cargos } });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.ANTHROPIC_API_KEY) return res.status(501).json({ erro: "IA não configurada: defina ANTHROPIC_API_KEY na Vercel." });
  if (!redisConfigurado()) return res.status(501).json({ erro: "Armazenamento não configurado (Upstash Redis)." });
  try {
    return req.method === "POST" ? await sobDemanda(req, res) : await pendentes(req, res);
  } catch (e) {
    return res.status(502).json({ erro: e.message || "Falha ao ler os requisitos." });
  }
}
