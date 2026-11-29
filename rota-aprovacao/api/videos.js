// Função de servidor (Vercel): busca vídeos no YouTube (YouTube Data API v3).
// Requer a variável de ambiente YOUTUBE_API_KEY.
export default async function handler(req, res) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(501).json({ erro: "YOUTUBE_API_KEY não configurada." });

  const q = String(req.query?.q || "").slice(0, 200).trim();
  if (!q) return res.status(400).json({ erro: "Informe o termo de busca (q)." });

  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: "8",
    q,
    key,
    relevanceLanguage: "pt",
    regionCode: "BR",
    safeSearch: "strict",
  }).toString();

  try {
    const r = await fetch(url);
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ erro: j?.error?.message || "Falha ao consultar o YouTube." });
    const videos = (j.items || [])
      .filter((it) => it?.id?.videoId)
      .map((it) => ({
        id: it.id.videoId,
        titulo: it.snippet?.title || "",
        canal: it.snippet?.channelTitle || "",
        thumb: it.snippet?.thumbnails?.medium?.url || "",
        data: it.snippet?.publishedAt || "",
      }));
    // cache de 1 dia na CDN da Vercel para economizar a cota da API
    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json({ videos });
  } catch {
    return res.status(502).json({ erro: "Falha ao consultar o YouTube." });
  }
}
