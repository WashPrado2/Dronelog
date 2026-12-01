/** Desenho de quadra (vista de cima, com a rede no meio). */
export function CourtGlyph({ tipo, size = 30 }) {
  const cor = tipo === 'externa' ? 'var(--gold)' : 'var(--sea)'
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 50 31" aria-hidden="true">
      <rect x="1.5" y="1.5" width="47" height="28" rx="3" fill={tipo === 'externa' ? 'var(--gold-soft)' : 'var(--sea-soft)'} stroke={cor} strokeWidth="1.5" />
      <line x1="25" y1="0" x2="25" y2="31" stroke={cor} strokeWidth="2.2" />
      {tipo !== 'externa' && <path d="M4 1.5 L25 -4 L46 1.5" fill="none" stroke={cor} strokeWidth="1.2" opacity=".7" />}
    </svg>
  )
}
