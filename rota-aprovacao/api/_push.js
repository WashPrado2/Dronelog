// Utilitários das notificações push: armazenamento das inscrições no Upstash Redis (REST).
// Arquivos com "_" no início não viram rotas na Vercel.
import { createHash } from "node:crypto";
import { redis, redisConfigurado } from "./_redis.js";

export function pushConfigurado() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && redisConfigurado());
}

export { redis };

export function idDaInscricao(endpoint) {
  return createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 32);
}

export const DIAS_VALIDOS = ["0", "1", "2", "3", "4", "5", "6"];
