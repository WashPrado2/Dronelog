// Onde os dados ficam guardados no aparelho.
// Usa o IndexedDB do navegador (aguenta muitos anos de dados, sem o limite de ~5 MB do localStorage)
// e guarda uma cópia automática por dia, das últimas 14, para desfazer um estrago grande.
// Se o navegador não deixar (ex.: aba anônima), cai para o localStorage ou só para a memória.

const NOME_DB = 'arena-volei'
const VERSAO_DB = 1
const CHAVE_ESTADO = 'estado'
const LIMITE_COPIAS = 14
export const CHAVE_LOCAL = 'arena_volei_v3'

let dbPromessa = null

function abrir() {
  if (dbPromessa) return dbPromessa
  dbPromessa = new Promise((resolve, reject) => {
    // alguns navegadores (abas anônimas, páginas dentro de moldura) nunca respondem: não espera para sempre
    const limite = setTimeout(() => reject(new Error('sem resposta')), 3000)
    try {
      const req = indexedDB.open(NOME_DB, VERSAO_DB)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('dados')) db.createObjectStore('dados')
        if (!db.objectStoreNames.contains('copias')) db.createObjectStore('copias', { keyPath: 'dia' })
      }
      req.onsuccess = () => {
        clearTimeout(limite)
        resolve(req.result)
      }
      req.onerror = () => reject(req.error)
      req.onblocked = () => reject(new Error('bloqueado'))
    } catch (e) {
      clearTimeout(limite)
      reject(e)
    }
  }).catch((e) => {
    dbPromessa = null
    throw e
  })
  return dbPromessa
}

function pedido(loja, modo, fn) {
  return abrir().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(loja, modo)
        const r = fn(tx.objectStore(loja))
        tx.oncomplete = () => resolve(r?.result)
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
  )
}

export async function idbDisponivel() {
  try {
    await abrir()
    return true
  } catch {
    return false
  }
}

export async function lerEstadoSalvo() {
  try {
    const v = await pedido('dados', 'readonly', (s) => s.get(CHAVE_ESTADO))
    if (v) return v
  } catch {
    /* sem IndexedDB */
  }
  try {
    const raw = localStorage.getItem(CHAVE_LOCAL)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Grava o estado. Retorna onde gravou: 'idb', 'local' ou null (não conseguiu). */
export async function gravarEstado(estado) {
  try {
    await pedido('dados', 'readwrite', (s) => s.put(estado, CHAVE_ESTADO))
    // o IndexedDB passou a ser o principal: libera o espaço do localStorage
    try {
      localStorage.removeItem(CHAVE_LOCAL)
    } catch {
      /* nada */
    }
    return 'idb'
  } catch {
    try {
      localStorage.setItem(CHAVE_LOCAL, JSON.stringify(estado))
      return 'local'
    } catch {
      return null
    }
  }
}

/** Uma cópia por dia (a primeira do dia); mantém as últimas 14. */
export async function gravarCopiaDoDia(estado, dia) {
  try {
    const existe = await pedido('copias', 'readonly', (s) => s.get(dia))
    if (existe) return false
    await pedido('copias', 'readwrite', (s) => s.put({ dia, criadoEm: new Date().toISOString(), estado }))
    const chaves = await pedido('copias', 'readonly', (s) => s.getAllKeys())
    const sobrando = (chaves || []).sort().slice(0, Math.max(0, (chaves || []).length - LIMITE_COPIAS))
    if (sobrando.length) await pedido('copias', 'readwrite', (s) => sobrando.forEach((k) => s.delete(k)))
    return true
  } catch {
    return false
  }
}

export async function listarCopias() {
  try {
    const todas = await pedido('copias', 'readonly', (s) => s.getAll())
    return (todas || [])
      .map((c) => ({
        dia: c.dia,
        criadoEm: c.criadoEm,
        alunos: c.estado?.alunos?.filter((a) => a.status === 'ativo').length || 0,
        lancamentos: c.estado?.lancamentos?.length || 0
      }))
      .sort((a, b) => b.dia.localeCompare(a.dia))
  } catch {
    return []
  }
}

export async function lerCopia(dia) {
  try {
    const c = await pedido('copias', 'readonly', (s) => s.get(dia))
    return c?.estado || null
  } catch {
    return null
  }
}
