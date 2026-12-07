// Ranking do simulado da semana: POST guarda a nota (uma vez por conta e semana); GET devolve
// os 20 primeiros, o total de participantes e a posição da conta. Requer o Redis.
import { redis, redisConfigurado } from "./_redis.js";
import { lerCorpo } from "./_claude.js";

const idValido = (id) => /^[a-f0-9]{32}$/.test(String(id || ""));
const chaveValida = (c) => /^[a-z0-9:_-]{3,120}$/i.test(String(c || ""));
const semanaValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
const base = (semana, chave) => `rank:${semana}:${chave}`;

function limparApelido(s) {
  const a = String(s || "").replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 24);
  return a || "Candidato anônimo";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!redisConfigurado()) return res.status(501).json({ erro: "Ranking não configurado (Upstash Redis)." });
  try {
    if (req.method === "POST") {
      const b = lerCorpo(req);
      if (!idValido(b.id) || !chaveValida(b.chave) || !semanaValida(b.semana)) return res.status(400).json({ erro: "Dados inválidos." });
      const total = Math.max(1, Math.min(200, parseInt(b.total, 10) || 0));
      const nota = Math.max(-total, Math.min(total, Number(b.nota) || 0));
      const duracao = Math.max(0, Math.min(86400, parseInt(b.duracaoSeg, 10) || 0));
      const k = base(b.semana, b.chave);
      // nota primeiro; no empate, quem terminou mais rápido fica na frente
      const pontos = nota * 100000 - duracao;
      const novo = await redis(["ZADD", k, "NX", String(pontos), b.id]);
      if (novo) {
        await redis(["HSET", `${k}:info`, b.id, JSON.stringify({ apelido: limparApelido(b.apelido), nota, total, certas: parseInt(b.certas, 10) || 0 })]);
        await redis(["EXPIRE", k, String(70 * 86400)]);
        await redis(["EXPIRE", `${k}:info`, String(70 * 86400)]);
      }
      return res.status(200).json({ ok: true, primeiraVez: Boolean(novo) });
    }
    const { semana, chave, id } = req.query || {};
    if (!chaveValida(chave) || !semanaValida(semana)) return res.status(400).json({ erro: "Dados inválidos." });
    const k = base(semana, chave);
    const topo = (await redis(["ZREVRANGE", k, "0", "19"])) || [];
    const infos = topo.length ? await redis(["HMGET", `${k}:info`, ...topo]) : [];
    const participantes = (await redis(["ZCARD", k])) || 0;
    let minha = null;
    if (idValido(id)) {
      const pos = await redis(["ZREVRANK", k, id]);
      if (pos !== null && pos !== undefined) {
        const info = JSON.parse((await redis(["HGET", `${k}:info`, id])) || "{}");
        minha = { posicao: Number(pos) + 1, ...info };
      }
    }
    return res.status(200).json({
      participantes,
      topo: topo.map((cid, i) => ({ posicao: i + 1, voce: cid === id, ...JSON.parse(infos[i] || "{}") })),
      minha,
    });
  } catch (e) {
    return res.status(502).json({ erro: e.message || "Falha no ranking." });
  }
}
