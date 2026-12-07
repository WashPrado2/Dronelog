// Tarefa diária (Vercel Cron, 19h de Brasília): envia a cada inscrito o aviso mais importante do dia
// (edital novo para a formação dele, inscrição acabando num concurso salvo) ou o lembrete de estudo.
// A Vercel chama esta rota com o cabeçalho Authorization: Bearer <CRON_SECRET>.
import webpush from "web-push";
import { pushConfigurado, redis } from "./_push.js";
import { hojeBrasilia, listaAtual } from "./_concursos.js";
import { calcularAlertas, notificacaoDoDia } from "../src/lib/alertas.js";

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

export function mensagemPara(reg, { concursos, hoje, ontem, dia }) {
  const alertas = concursos.length
    ? calcularAlertas({ concursos, perfil: { cursos: reg.cursos || [], nivel: reg.nivel || "" }, salvos: reg.salvos || [], novosDesde: ontem, hoje })
    : [];
  const aviso = notificacaoDoDia(alertas);
  if (aviso) return aviso;
  if (!reg.dias.includes(dia)) return null;
  return { titulo: "Hora de estudar", corpo: MENSAGENS[new Date().getDate() % MENSAGENS.length], url: "/#/" };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ erro: "Não autorizado." });
  }
  if (!pushConfigurado()) return res.status(501).json({ erro: "Notificações não configuradas." });

  webpush.setVapidDetails(process.env.VAPID_ASSUNTO || "mailto:contato@exemplo.com", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const hoje = hojeBrasilia();
  const ontem = hojeBrasilia(new Date(Date.now() - 86400000));
  const dia = diaSemanaBrasilia();
  let concursos = [];
  try {
    concursos = (await listaAtual(hoje)).concursos;
  } catch {
    /* sem lista: só o lembrete de estudo */
  }
  const ids = (await redis(["SMEMBERS", "push:todos"])) || [];
  let enviados = 0, alertas = 0, removidos = 0;
  for (const id of ids) {
    const bruto = await redis(["GET", `push:${id}`]);
    if (!bruto) {
      await redis(["SREM", "push:todos", id]);
      continue;
    }
    const reg = JSON.parse(bruto);
    const msg = mensagemPara(reg, { concursos, hoje, ontem, dia });
    if (!msg) continue;
    try {
      await webpush.sendNotification(reg.assinatura, JSON.stringify(msg));
      enviados += 1;
      if (msg.titulo !== "Hora de estudar") alertas += 1;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await redis(["SREM", "push:todos", id]);
        await redis(["DEL", `push:${id}`]);
        removidos += 1;
      }
    }
  }
  return res.status(200).json({ ok: true, enviados, alertas, removidos });
}
