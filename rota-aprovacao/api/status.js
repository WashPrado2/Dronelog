// Informa ao app quais recursos opcionais estão ativos no servidor.
import { pushConfigurado } from "./_push.js";
import { redisConfigurado } from "./_redis.js";
import { pagamentoConfigurado } from "./_conta-pagamento.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const push = pushConfigurado();
  res.status(200).json({
    ia: Boolean(process.env.ANTHROPIC_API_KEY),
    youtube: Boolean(process.env.YOUTUBE_API_KEY),
    senha: Boolean(process.env.APP_SENHA),
    registro: Boolean(process.env.PLANILHA_WEBHOOK_URL),
    push,
    vapidPublica: push ? process.env.VAPID_PUBLIC_KEY : null,
    // lista de concursos atualizada todo dia (precisa da IA e do Redis)
    abertos: redisConfigurado(),
    atualizacao: Boolean(process.env.ANTHROPIC_API_KEY && redisConfigurado()),
    sync: redisConfigurado(),
    pagamento: pagamentoConfigurado(),
    cobranca: process.env.COBRANCA_ATIVA === "1",
    ranking: redisConfigurado(),
  });
}
