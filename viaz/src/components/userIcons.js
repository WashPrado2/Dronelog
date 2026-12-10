// Ícones de "você" no mapa durante a navegação: seta (padrão), carro ou caminhão.
// Todos apontam para cima (norte); o marcador gira conforme a direção do GPS.
// `uid` deixa o id do degradê único quando o mesmo ícone aparece duas vezes na tela (ex.: prévia nos Ajustes).

export const USER_ICONS = [
  ['seta', 'Seta'],
  ['carro', 'Carro'],
  ['caminhao', 'Caminhão'],
];

const HALO = '<circle cx="32" cy="32" r="30" fill="rgba(26,107,255,.14)"/>';

function arrow(id) {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b9bff"/><stop offset="1" stop-color="#0d4fd8"/></linearGradient></defs>
  ${HALO}
  <path d="M32 7 L51.5 54 Q52 56.5 49.6 55.4 L33.4 47.2 Q32 46.5 30.6 47.2 L14.4 55.4 Q12 56.5 12.5 54 Z" fill="url(#${id})" stroke="#fff" stroke-width="3.6" stroke-linejoin="round"/>`;
}

// carro visto de cima: capô, para-brisa, teto, vidro traseiro, faróis e lanternas
function car(id) {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d4fd8"/><stop offset=".5" stop-color="#4f93ff"/><stop offset="1" stop-color="#0d4fd8"/></linearGradient></defs>
  ${HALO}
  <rect x="15.5" y="22.5" width="6" height="4.2" rx="2" fill="#0d4fd8" stroke="#fff" stroke-width="1.6"/>
  <rect x="42.5" y="22.5" width="6" height="4.2" rx="2" fill="#0d4fd8" stroke="#fff" stroke-width="1.6"/>
  <path d="M25.5 5 H38.5 Q44.5 5 45 12 L45.6 51 Q45.6 59.5 38 59.5 H26 Q18.4 59.5 18.4 51 L19 12 Q19.5 5 25.5 5 Z" fill="url(#${id})" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
  <path d="M21.6 22.5 Q32 18 42.4 22.5 L40.6 30.5 Q32 28.6 23.4 30.5 Z" fill="#0a1d44"/>
  <rect x="23.4" y="31.6" width="17.2" height="13.2" rx="3" fill="#2a74ff"/>
  <path d="M23.4 46 Q32 47.8 40.6 46 L42 52 Q32 54.6 22 52 Z" fill="#0a1d44"/>
  <rect x="21.2" y="7.2" width="6" height="3" rx="1.5" fill="#fff4b8"/>
  <rect x="36.8" y="7.2" width="6" height="3" rx="1.5" fill="#fff4b8"/>
  <rect x="21.5" y="55.4" width="5.5" height="2.4" rx="1.2" fill="#ff4d4d"/>
  <rect x="37" y="55.4" width="5.5" height="2.4" rx="1.2" fill="#ff4d4d"/>`;
}

// caminhão visto de cima: cabine na frente e baú/carreta atrás
function truck(id) {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d4fd8"/><stop offset=".5" stop-color="#4f93ff"/><stop offset="1" stop-color="#0d4fd8"/></linearGradient></defs>
  ${HALO}
  <rect x="15" y="12" width="5" height="4" rx="1.8" fill="#0d4fd8" stroke="#fff" stroke-width="1.5"/>
  <rect x="44" y="12" width="5" height="4" rx="1.8" fill="#0d4fd8" stroke="#fff" stroke-width="1.5"/>
  <path d="M23.5 3.5 H40.5 Q44.5 3.5 44.5 7.5 V19.5 Q44.5 21 43 21 H21 Q19.5 21 19.5 19.5 V7.5 Q19.5 3.5 23.5 3.5 Z" fill="url(#${id})" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M22 8.6 Q32 6.4 42 8.6 V12.6 Q32 11 22 12.6 Z" fill="#0a1d44"/>
  <rect x="22.6" y="4.8" width="4.6" height="2.2" rx="1.1" fill="#fff4b8"/>
  <rect x="36.8" y="4.8" width="4.6" height="2.2" rx="1.1" fill="#fff4b8"/>
  <rect x="18.5" y="22.8" width="27" height="38" rx="2.6" fill="#e9eef7" stroke="#0d4fd8" stroke-width="2.6"/>
  <path d="M22 28 H42 M22 34 H42 M22 40 H42 M22 46 H42 M22 52 H42" stroke="#b8c5dc" stroke-width="1.6"/>
  <rect x="20.5" y="57.6" width="5" height="2" rx="1" fill="#ff4d4d"/>
  <rect x="38.5" y="57.6" width="5" height="2" rx="1" fill="#ff4d4d"/>`;
}

const DRAW = { seta: arrow, carro: car, caminhao: truck };

export function userIconSvg(kind = 'seta', size = 62, uid = 'm') {
  const draw = DRAW[kind] || arrow;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${draw(`viaz-${kind}-${uid}`)}</svg>`;
}
