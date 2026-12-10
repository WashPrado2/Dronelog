// Marca do VIAZ: o V com a estrada saindo dele e o pino de destino (mesmo desenho do ícone do app).

export function LogoMark({ size = 32 }) {
  return <img src="/logo-mark.png" width={size} height={size} alt="" aria-hidden="true" className="logo-mark" draggable="false" />;
}

export function Wordmark() {
  return <span className="wordmark">VIAZ</span>;
}
