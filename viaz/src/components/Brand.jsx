// Marca do VIAZ: um V com a estrada saindo da ponta (mesmo desenho do ícone do app).

export function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="vz-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f8cff" />
          <stop offset="1" stopColor="#0b3cc0" />
        </linearGradient>
        <clipPath id="vz-clip"><rect width="512" height="512" rx="112" /></clipPath>
      </defs>
      <g clipPath="url(#vz-clip)">
        <rect width="512" height="512" fill="url(#vz-bg)" />
        <path d="M245 290 C 245 338, 292 368, 284 414 C 277 456, 238 488, 212 512 L 484 512 C 456 464, 404 436, 378 402 C 346 360, 284 344, 267 290 Z" fill="#0d1a3d" />
        <path d="M245 290 C 245 338, 292 368, 284 414 C 277 456, 238 488, 212 512 M484 512 C 456 464, 404 436, 378 402 C 346 360, 284 344, 267 290" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
        <path d="M256 304 C 262 344, 304 370, 322 404 C 340 440, 346 476, 349 512" fill="none" stroke="#ffc21a" strokeWidth="11" strokeDasharray="20 18" strokeLinecap="round" />
        <path d="M140 96 L256 290 L372 96" fill="none" stroke="#fff" strokeWidth="66" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return <span className="wordmark">VIAZ</span>;
}
