// Conta e sincronização sem senha: um código secreto (gerado no aparelho) identifica a conta e
// gera a chave que criptografa os dados antes de saírem do aparelho (AES-GCM, Web Crypto).

const enc = new TextEncoder();
const dec = new TextDecoder();
const CHAVE_CONTA = "ra_conta";

function paraB64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function deB64url(s) {
  const p = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
}
async function sha256hex(texto) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(texto));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function novoCodigo() {
  return paraB64url(crypto.getRandomValues(new Uint8Array(32)));
}
export function codigoValido(c) {
  return /^[A-Za-z0-9_-]{43}$/.test(String(c || "").trim());
}

/** A partir do código: id público da conta, token de escrita e chave de criptografia. */
export async function derivar(codigo) {
  const id = (await sha256hex(`rota:id:${codigo}`)).slice(0, 32);
  const token = await sha256hex(`rota:auth:${codigo}`);
  const bruto = await crypto.subtle.digest("SHA-256", enc.encode(`rota:cripto:${codigo}`));
  const chave = await crypto.subtle.importKey("raw", bruto, "AES-GCM", false, ["encrypt", "decrypt"]);
  return { id, token, chave };
}

async function comprimir(bytes) {
  if (typeof CompressionStream === "undefined") return { bytes, gz: false };
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return { bytes: new Uint8Array(await new Response(s).arrayBuffer()), gz: true };
}
async function descomprimir(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export async function cifrar(chave, objeto) {
  const { bytes, gz } = await comprimir(enc.encode(JSON.stringify(objeto)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, chave, bytes));
  return { iv: paraB64url(iv), dados: paraB64url(c), gz };
}

export async function decifrar(chave, { iv, dados, gz }) {
  const bytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64url(iv) }, chave, deB64url(dados)));
  return JSON.parse(dec.decode(gz ? await descomprimir(bytes) : bytes));
}

// ---------- dados do aparelho ----------

export function lerConta() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_CONTA)) || null;
  } catch {
    return null;
  }
}
export function salvarConta(c) {
  try {
    if (c) localStorage.setItem(CHAVE_CONTA, JSON.stringify(c));
    else localStorage.removeItem(CHAVE_CONTA);
  } catch {
    /* sem armazenamento */
  }
}

/** Pacote com os dados de estudo (sem chaves pessoais, senha nem caches). */
export function montarPacote(chaves) {
  const dados = {};
  for (const k of chaves) {
    try {
      const v = localStorage.getItem(k);
      if (v !== null) dados[k] = JSON.parse(v);
    } catch {
      /* ignora valor inválido */
    }
  }
  if (dados.ra_ajustes) dados.ra_ajustes = { ...dados.ra_ajustes, ytKey: "", senha: "" };
  return dados;
}

export function aplicarPacote(dados, chaves) {
  const atual = (() => {
    try {
      return JSON.parse(localStorage.getItem("ra_ajustes")) || {};
    } catch {
      return {};
    }
  })();
  for (const k of chaves) {
    if (!(k in dados)) continue;
    let v = dados[k];
    // a chave do YouTube e a senha do app continuam as deste aparelho
    if (k === "ra_ajustes") v = { ...v, ytKey: atual.ytKey || "", senha: atual.senha || "" };
    localStorage.setItem(k, JSON.stringify(v));
  }
}

export async function impressao(objeto) {
  return (await sha256hex(JSON.stringify(objeto))).slice(0, 24);
}
