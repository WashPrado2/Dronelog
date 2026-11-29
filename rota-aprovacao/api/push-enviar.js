// Função agendada (Vercel Cron, 1 vez por dia): envia o lembrete de estudo para os inscritos.
// A Vercel chama esta rota com o cabeçalho Authorization: Bearer <CRON_SECRET>.
import webpush from "web-push";
import { pushConfigurado, redis } from "./_push.js";

const MENSAGENS = [
  "Sua próxima estação está esperando. Bora estudar 25 minutos?",
  "Não quebre a sequência: faça as revisões de hoje.",
  "Uma prova curta hoje mantém o ritmo até o edital.",
  "Hora de estudar! Abra o app e veja o cronograma do dia.",
];

function diaSemanaBrasilia(agora = new Date()) {
  const nome = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(agora);
  return String(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(nome));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ erro: "Não autorizado." });
  }
  if (!pushConfigurado()) return res.status(501).json({ erro: "Notificações não configuradas." });

  webpush.setVapidDetails(
    process.env.VAPID_ASSUNTO || "mailto:contato@exemplo.com",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
  const hoje = diaSemanaBrasilia();
  const ids = (await redis(["SMEMBERS", "push:todos"])) || [];
  const corpo = MENSAGENS[new Date().getDate() % MENSAGENS.length];
  let enviados = 0, removidos = 0;
  for (const id of ids) {
    const bruto = await redis(["GET", `push:${id}`]);
    if (!bruto) {
      await redis(["SREM", "push:todos", id]);
      continue;
    }
    const reg = JSON.parse(bruto);
    if (!reg.dias.includes(hoje)) continue;
    try {
      await webpush.sendNotification(reg.assinatura, JSON.stringify({ titulo: "Hora de estudar", corpo, url: "/#/" }));
      enviados += 1;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await redis(["SREM", "push:todos", id]);
        await redis(["DEL", `push:${id}`]);
        removidos += 1;
      }
    }
  }
  return res.status(200).json({ ok: true, enviados, removidos });
}
