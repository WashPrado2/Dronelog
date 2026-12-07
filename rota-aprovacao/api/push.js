// Notificações: POST/DELETE guardam ou removem a inscrição do aparelho;
// GET ?enviar=1 é a tarefa diária da Vercel (Cron) que envia os lembretes e alertas.
import inscricao from "./_push-inscricao.js";
import enviar from "./_push-enviar.js";

export default async function handler(req, res) {
  if (req.method === "GET" && req.query?.enviar) return enviar(req, res);
  return inscricao(req, res);
}
