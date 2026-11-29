// Informa ao app quais recursos opcionais estão ativos no servidor.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    ia: Boolean(process.env.ANTHROPIC_API_KEY),
    youtube: Boolean(process.env.YOUTUBE_API_KEY),
    senha: Boolean(process.env.APP_SENHA),
  });
}
