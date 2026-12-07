// Função de servidor (Vercel): guarda (POST) ou remove (DELETE) a inscrição de notificação push.
// Requer VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN.
import { DIAS_VALIDOS, idDaInscricao, pushConfigurado, redis } from "./_push.js";
import { IDS_CURSOS, NIVEIS } from "../src/lib/requisitos.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!pushConfigurado()) return res.status(501).json({ erro: "Notificações não configuradas na Vercel." });
  if (req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "POST, DELETE");
    return res.status(405).json({ erro: "Use POST ou DELETE." });
  }
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  } catch {
    return res.status(400).json({ erro: "Pedido inválido." });
  }
  const sub = body.assinatura;
  const endpoint = sub?.endpoint;
  if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || endpoint.length > 1000) {
    return res.status(400).json({ erro: "Inscrição inválida." });
  }
  const id = idDaInscricao(endpoint);
  try {
    if (req.method === "DELETE") {
      await redis(["SREM", "push:todos", id]);
      await redis(["DEL", `push:${id}`]);
      return res.status(200).json({ ok: true });
    }
    if (!sub.keys?.p256dh || !sub.keys?.auth) return res.status(400).json({ erro: "Inscrição sem chaves." });
    const dias = (Array.isArray(body.dias) ? body.dias : []).map(String).filter((d) => DIAS_VALIDOS.includes(d));
    const cursos = (Array.isArray(body.cursos) ? body.cursos : []).filter((c) => IDS_CURSOS.includes(c)).slice(0, 10);
    const nivel = NIVEIS.includes(body.nivel) ? body.nivel : "";
    const salvos = (Array.isArray(body.salvos) ? body.salvos : []).map(String).filter((x) => x.length <= 120).slice(0, 50);
    const registro = { assinatura: { endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } }, dias: dias.length ? dias : DIAS_VALIDOS, cursos, nivel, salvos, criado: new Date().toISOString() };
    await redis(["SET", `push:${id}`, JSON.stringify(registro)]);
    await redis(["SADD", "push:todos", id]);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ erro: "Não foi possível salvar a inscrição." });
  }
}
