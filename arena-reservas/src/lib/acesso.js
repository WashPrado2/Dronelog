// Senha do proprietário (números). Guardamos só um "resumo" da senha, nunca a senha.
// Observação: isto protege o app neste aparelho. A proteção completa dos dados vem com o
// login no servidor (e-mail e senha), quando o app passar a guardar tudo na nuvem.
const CHAVE = 'arena_reservas_acesso_v1'

export function lerAcesso() {
  try {
    const raw = localStorage.getItem(CHAVE)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function gravar(a) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(a))
  } catch {
    /* sem armazenamento: a senha vale só enquanto a página estiver aberta */
  }
  memoria = a
}
let memoria = null

export function acessoAtual() {
  return lerAcesso() || memoria
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

async function resumo(pin, salt) {
  try {
    const enc = new TextEncoder()
    const chave = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits'])
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' }, chave, 256)
    return 'p2:' + hex(bits)
  } catch {
    // navegador sem criptografia disponível: resumo simples
    let h = 2166136261
    for (const c of salt + pin) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
    return 'f1:' + h.toString(16)
  }
}

export async function criarSenha(pin, autoMin = 10) {
  const salt = Math.random().toString(36).slice(2) + Date.now().toString(36)
  gravar({ salt, hash: await resumo(pin, salt), tamanho: pin.length, autoMin })
}

export async function conferirSenha(pin) {
  const a = acessoAtual()
  if (!a) return false
  return (await resumo(pin, a.salt)) === a.hash
}

export function definirBloqueioAutomatico(autoMin) {
  const a = acessoAtual()
  if (a) gravar({ ...a, autoMin })
}

export function apagarAcesso() {
  memoria = null
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    /* nada */
  }
}
