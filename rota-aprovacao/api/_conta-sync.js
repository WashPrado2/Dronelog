// Sincronização entre aparelhos. O app guarda aqui um pacote já criptografado no aparelho
// (o servidor nunca vê a chave nem os dados). Quem tem o código de sincronização prova isso
// com um token derivado dele; o servidor guarda só o hash do token.
import { createHash } from "node:crypto";
import { redis, redisConfigurado } from "./_redis.js";
import { lerCorpo } from "./_claude.js";
import { ehPremium } from "./_cota.js";

const MAX_BYTES = 900_000;
const hash = (s) => createHash("sha256").update(String(s)).digest("hex");
const idValido = (id) => /^[a-f0-9]{32}$/.test(String(id || ""));

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!redisConfigurado()) return res.status(501).json({ erro: "Sincronização não configurada (Upstash Redis)." });
  if (req.method === "GET") {
    const id = String(req.query?.id || "");
    if (!idValido(id)) return res.status(400).json({ erro: "Conta inválida." });
    const bruto = await redis(["GET", `sync:${id}`]);
    if (!bruto) return res.status(404).json({ erro: "Nada guardado para este código ainda." });
    const { tokenHash, ...pacote } = JSON.parse(bruto);
    return res.status(200).json(pacote);
  }
  if (req.method !== "PUT") return res.status(405).json({ erro: "Use GET ou PUT." });
  let body;
  try {
    body = lerCorpo(req);
  } catch {
    return res.status(400).json({ erro: "Pedido inválido." });
  }
  const { id, token, versaoBase, iv, dados, gz } = body;
  if (!idValido(id) || !/^[a-f0-9]{64}$/.test(String(token || "")) || typeof dados !== "string" || typeof iv !== "string") {
    return res.status(400).json({ erro: "Pacote inválido." });
  }
  if (process.env.COBRANCA_ATIVA === "1" && !(await ehPremium(id))) {
    return res.status(402).json({ erro: "A sincronização entre aparelhos faz parte do Premium. Use Exportar e Importar backup no plano grátis." });
  }
  if (dados.length > MAX_BYTES) return res.status(413).json({ erro: "Dados grandes demais para sincronizar. Apague questões de IA antigas e tente de novo." });
  const bruto = await redis(["GET", `sync:${id}`]);
  const atual = bruto ? JSON.parse(bruto) : null;
  if (atual && atual.tokenHash !== hash(token)) return res.status(403).json({ erro: "Código de sincronização não confere." });
  if (atual && Number(versaoBase) !== atual.versao) {
    const { tokenHash, ...pacote } = atual;
    return res.status(409).json({ erro: "Há dados mais novos em outro aparelho.", atual: pacote });
  }
  const novo = { versao: (atual?.versao || 0) + 1, iv, dados, gz: Boolean(gz), em: new Date().toISOString(), tokenHash: hash(token) };
  await redis(["SET", `sync:${id}`, JSON.stringify(novo)]);
  return res.status(200).json({ versao: novo.versao, em: novo.em });
}
