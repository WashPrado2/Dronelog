// A página pública de reserva fica no endereço do app com "#reservar" no final.
export const HASH_PUBLICO = 'reservar'

export function ehPaginaPublica() {
  return window.location.hash.replace('#', '') === HASH_PUBLICO
}

export function abrirPaginaPublica() {
  window.location.hash = HASH_PUBLICO
}

export function voltarParaArena() {
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } catch {
    window.location.hash = ''
  }
}

/** Endereço que o cliente usa para reservar (para copiar e mandar no WhatsApp/Instagram). */
export function linkPaginaPublica() {
  return `${window.location.origin}${window.location.pathname}#${HASH_PUBLICO}`
}
