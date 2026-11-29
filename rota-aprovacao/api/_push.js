// Utilitários das notificações push: armazenamento das inscrições no Upstash Redis (REST).
// Arquivos com "_" no início não viram rotas na Vercel.
import { createHash } from "node:crypto";

export function pushConfigurado() {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY &&
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

export async function redis(comando) {
  const r = await fetch(process.env.UPSTASH_REDIS_REST_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(comando),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || `Redis ${r.status}`);
  return j.result;
}

export function idDaInscricao(endpoint) {
  return createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 32);
}

export const DIAS_VALIDOS = ["0", "1", "2", "3", "4", "5", "6"];
