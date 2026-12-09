// Marca do Estradeiro: estrada ao pôr do sol (mesmo desenho do ícone do app).

export function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="em-ceu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1240" />
          <stop offset=".38" stopColor="#7a2470" />
          <stop offset=".62" stopColor="#f0513a" />
          <stop offset=".74" stopColor="#ffa23a" />
        </linearGradient>
        <linearGradient id="em-sol" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff2a8" />
          <stop offset="1" stopColor="#ffb21a" />
        </linearGradient>
        <clipPath id="em-clip"><rect width="512" height="318" /></clipPath>
      </defs>
      <rect width="512" height="512" rx="120" fill="url(#em-ceu)" />
      <g clipPath="url(#em-clip)"><circle cx="256" cy="318" r="128" fill="url(#em-sol)" /></g>
      <path d="M0 318 C 70 300 130 306 190 314 L 322 314 C 390 304 450 298 512 312 L 512 392 C 512 458 458 512 392 512 L 120 512 C 54 512 0 458 0 392 Z" fill="#1a1226" />
      <path d="M240 314 L272 314 L430 512 L82 512 Z" fill="#26262e" />
      <path d="M252.6 368 L259.4 368 L261.2 398 L250.8 398 Z M249.6 428 L262.4 428 L265.6 480 L246.4 480 Z" fill="#ffc21a" />
    </svg>
  );
}

export function Wordmark() {
  return <span className="wordmark">Estradeiro</span>;
}
