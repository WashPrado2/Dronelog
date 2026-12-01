// Endereço da página pública de reservas (um app separado do app da arena).
// No link de teste ele vem da variável VITE_LINK_RESERVAS; publicado, fica em /reservar/.
export function linkPaginaPublica() {
  if (import.meta.env.VITE_LINK_RESERVAS) return import.meta.env.VITE_LINK_RESERVAS
  return new URL('reservar/', window.location.origin + import.meta.env.BASE_URL).href
}

export function abrirPaginaPublica() {
  window.open(linkPaginaPublica(), '_blank', 'noopener')
}
