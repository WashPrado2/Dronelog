// Chamadas às funções de servidor (Vercel) e à API do YouTube.
import { getDisciplina } from "../data/disciplinas.js";

async function lerJSON(resp) {
  const tipo = resp.headers.get("content-type") || "";
  if (!tipo.includes("application/json")) throw new Error("Servidor indisponível (rode o app na Vercel para usar este recurso).");
  const j = await resp.json();
  if (!resp.ok) throw new Error(j.erro || `Erro ${resp.status}`);
  return j;
}

export async function statusServidor() {
  try {
    return await lerJSON(await fetch("api/status", { cache: "no-store" }));
  } catch {
    return { ia: false, youtube: false, senha: false, offline: true };
  }
}

function decodificar(s) {
  if (typeof document === "undefined") return s;
  const t = document.createElement("textarea");
  t.innerHTML = s;
  return t.value;
}

const cacheVideos = new Map();

/** Busca vídeos: com a chave do usuário (Ajustes) chama o YouTube direto;
 * sem ela, usa a função de servidor /api/videos. */
export async function buscarVideos(q, chaveYoutube) {
  const k = `${chaveYoutube ? "c" : "s"}:${q}`;
  if (cacheVideos.has(k)) return cacheVideos.get(k);
  let videos;
  if (chaveYoutube) {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({
      part: "snippet", type: "video", maxResults: "8", q, key: chaveYoutube,
      relevanceLanguage: "pt", regionCode: "BR", safeSearch: "strict",
    }).toString();
    const r = await fetch(url);
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || "Erro ao consultar o YouTube.");
    videos = (j.items || []).filter((it) => it?.id?.videoId).map((it) => ({
      id: it.id.videoId,
      titulo: it.snippet?.title || "",
      canal: it.snippet?.channelTitle || "",
      thumb: it.snippet?.thumbnails?.medium?.url || "",
      data: it.snippet?.publishedAt || "",
    }));
  } else {
    const j = await lerJSON(await fetch(`api/videos?q=${encodeURIComponent(q)}`));
    videos = j.videos || [];
  }
  videos = videos.map((v) => ({ ...v, titulo: decodificar(v.titulo), canal: decodificar(v.canal) }));
  cacheVideos.set(k, videos);
  return videos;
}

export async function gerarQuestoes({ banca, disciplina, topicos, quantidade, concurso }, senha) {
  const disc = getDisciplina(disciplina);
  const disciplinaPersonalizada = disc?.personalizada ? { id: disc.id, nome: disc.nome, topicos: disc.topicos.map((t) => ({ id: t.id, nome: t.nome })) } : undefined;
  const r = await fetch("api/ia?acao=questoes", {
    method: "POST",
    headers: { "content-type": "application/json", ...(senha ? { "x-app-senha": senha } : {}), ...(idDaConta() ? { "x-conta": idDaConta() } : {}) },
    body: JSON.stringify({ banca, disciplina, topicos, quantidade, concurso, disciplinaPersonalizada }),
  });
  const j = await lerJSON(r);
  return j.questoes || [];
}

/** Envia um registro (lista de espera, NPS, uso, evento, reporte) para a planilha via servidor. */
export async function enviarRegistro({ tipo, dados }) {
  const r = await fetch("api/registrar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tipo, dados }),
  });
  return lerJSON(r);
}

export async function corrigirRedacao({ banca, tema, motivador, texto, concurso }, senha) {
  const r = await fetch("api/ia?acao=redacao", {
    method: "POST",
    headers: { "content-type": "application/json", ...(senha ? { "x-app-senha": senha } : {}), ...(idDaConta() ? { "x-conta": idDaConta() } : {}) },
    body: JSON.stringify({ banca, tema, motivador, texto, concurso }),
  });
  const j = await lerJSON(r);
  return j.correcao;
}

function chaveParaBytes(base64) {
  const preenchido = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bruto = atob(preenchido);
  return Uint8Array.from([...bruto].map((c) => c.charCodeAt(0)));
}

/** Ativa as notificações push neste aparelho (precisa do app instalado no iPhone). */
export async function ativarPush(vapidPublica, dias, extras = {}) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    throw new Error("Este navegador não aceita notificações. No iPhone, instale o app na tela de início primeiro.");
  }
  const permissao = await Notification.requestPermission();
  if (permissao !== "granted") throw new Error("Permissão de notificação negada.");
  const reg = await navigator.serviceWorker.ready;
  const assinatura = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(vapidPublica) }));
  const r = await fetch("api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ assinatura: assinatura.toJSON(), dias, ...preferencias(extras) }) });
  await lerJSON(r);
  return true;
}

function preferencias({ perfil, salvos } = {}) {
  return { cursos: perfil?.cursos || [], nivel: perfil?.nivel || "", salvos: (salvos || []).slice(-50) };
}

/** Atualiza a formação e os concursos salvos usados nos alertas do celular. */
export async function atualizarPreferenciasPush({ dias, perfil, salvos }) {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  const assinatura = await reg.pushManager.getSubscription();
  if (!assinatura) return;
  await fetch("api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ assinatura: assinatura.toJSON(), dias, ...preferencias({ perfil, salvos }) }) });
}

export async function desativarPush() {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  const assinatura = await reg.pushManager.getSubscription();
  if (!assinatura) return;
  await fetch("api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ assinatura: assinatura.toJSON() }) }).catch(() => {});
  await assinatura.unsubscribe();
}

/** Oferece um arquivo para baixar (backup, exportações, lembrete .ics). */
export function baixarArquivo(nome, conteudo, tipo = "application/json") {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Lista de concursos abertos guardada pela atualização diária. */
export async function buscarAbertos() {
  return lerJSON(await fetch("api/concursos", { cache: "no-store" }));
}

/** A IA lê a página ou o PDF do edital e devolve as matérias do cargo. */
export async function lerEdital({ url, cargo }, senha) {
  const r = await fetch("api/editais", {
    method: "POST",
    headers: { "content-type": "application/json", ...(senha ? { "x-app-senha": senha } : {}), ...(idDaConta() ? { "x-conta": idDaConta() } : {}) },
    body: JSON.stringify({ acao: "ler", url, cargo }),
  });
  const j = await lerJSON(r);
  return j.edital;
}

/** Dispara a atualização da lista de concursos agora (exige a senha do app). */
export async function atualizarAbertosAgora(senha) {
  const r = await fetch("api/concursos?atualizar=1", { method: "POST", headers: senha ? { "x-app-senha": senha } : {} });
  return lerJSON(r);
}

/** Lê na hora os requisitos de formação de um concurso da lista. */
export async function lerRequisitosConcurso(id, senha) {
  const r = await fetch("api/editais", {
    method: "POST",
    headers: { "content-type": "application/json", ...(senha ? { "x-app-senha": senha } : {}), ...(idDaConta() ? { "x-conta": idDaConta() } : {}) },
    body: JSON.stringify({ acao: "requisitos", id }),
  });
  const j = await lerJSON(r);
  return j.requisitos;
}

// ---------- Conta, sincronização e assinatura ----------

/** Id público da conta deste aparelho (para cotas, Premium e ranking). */
export function idDaConta() {
  try {
    return JSON.parse(localStorage.getItem("ra_conta"))?.id || "";
  } catch {
    return "";
  }
}

export async function baixarSync(id) {
  const r = await fetch(`api/conta?acao=sync&id=${id}`, { cache: "no-store" });
  if (r.status === 404) return null;
  return lerJSON(r);
}

export async function enviarSync(pacote) {
  const r = await fetch("api/conta?acao=sync", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(pacote) });
  const tipo = r.headers.get("content-type") || "";
  const j = tipo.includes("application/json") ? await r.json() : {};
  if (r.status === 409) return { conflito: true, atual: j.atual };
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}

export async function situacaoPremium(id) {
  return lerJSON(await fetch(`api/conta?acao=premium&id=${id}`, { cache: "no-store" }));
}

export async function iniciarAssinatura({ id, email, plano }) {
  const r = await fetch("api/conta?acao=assinar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, email, plano }) });
  const j = await lerJSON(r);
  return j.url;
}

export async function enviarRanking(dados) {
  return lerJSON(await fetch("api/ranking", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(dados) }));
}

export async function verRanking({ semana, chave, id }) {
  return lerJSON(await fetch(`api/ranking?${new URLSearchParams({ semana, chave, id: id || "" })}`, { cache: "no-store" }));
}

/** Tutor de dúvidas sobre uma questão corrigida. */
export async function perguntarTutor({ item, mensagens }, senha) {
  const r = await fetch("api/ia?acao=tutor", {
    method: "POST",
    headers: { "content-type": "application/json", ...(senha ? { "x-app-senha": senha } : {}), ...(idDaConta() ? { "x-conta": idDaConta() } : {}) },
    body: JSON.stringify({ item, mensagens }),
  });
  const j = await lerJSON(r);
  return j.resposta;
}
