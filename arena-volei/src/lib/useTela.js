// Diz se a tela é de computador (a partir de 1024 px), para trocar listas por tabelas.
import { useEffect, useState } from 'react'

const consulta = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null

export function useComputador() {
  const [sim, setSim] = useState(() => !!consulta?.matches)
  useEffect(() => {
    if (!consulta) return
    const mudar = () => setSim(consulta.matches)
    consulta.addEventListener?.('change', mudar)
    return () => consulta.removeEventListener?.('change', mudar)
  }, [])
  return sim
}
