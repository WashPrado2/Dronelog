// Converte o HTML de uma página em texto compacto com os links entre colchetes,
// para a IA ler sem gastar com marcação. Também calcula a "impressão digital" do texto.

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ordm: "º", ordf: "ª", ndash: "–", mdash: "—", laquo: "«", raquo: "»", hellip: "…" };

function decodificar(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

export function htmlParaTexto(html, base, max = 60000) {
  let s = String(html || "");
  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1>/gi, " ");
  // links: "texto [https://...]"
  s = s.replace(/<a\b[^>]*?href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi, (m, _q, a, b, c, dentro) => {
    const href = decodificar((a ?? b ?? c ?? "").trim());
    const texto = dentro.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) return ` ${texto} `;
    let abs = href;
    try {
      abs = new URL(href, base).toString();
    } catch {
      /* mantém como veio */
    }
    return ` ${texto} [${abs}] `;
  });
  s = s.replace(/<(h[1-6])\b[^>]*>/gi, "\n# ").replace(/<\/(h[1-6])>/gi, "\n");
  s = s.replace(/<(br|hr)\b[^>]*>/gi, "\n").replace(/<\/?(p|div|li|tr|section|article|header|footer|ul|ol|table|main|nav)\b[^>]*>/gi, "\n");
  s = s.replace(/<(td|th)\b[^>]*>/gi, " | ");
  s = s.replace(/<[^>]+>/g, " ");
  s = decodificar(s);
  s = s.replace(/[ \t ]+/g, " ").replace(/ *\n[ \n]*/g, "\n").trim();
  return s.length > max ? s.slice(0, max) : s;
}

/** Impressão digital do texto (ignora espaços e números de contagem regressiva comuns). */
export async function impressaoDigital(texto) {
  const normal = String(texto).replace(/\s+/g, " ").trim();
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(normal).digest("hex").slice(0, 32);
}
