// Setas de manobra em SVG.

const P = {
  straight: 'M12 21V5m0 0l-6 6m6-6l6 6',
  left: 'M17 21v-7a4 4 0 0 0-4-4H5m0 0l5-5M5 10l5 5',
  right: 'M7 21v-7a4 4 0 0 1 4-4h8m0 0l-5-5m5 5l-5 5',
  'slight-left': 'M15 21v-6.5a3 3 0 0 0-.9-2.1L7 5.3M7 5.3V11m0-5.7h5.7',
  'slight-right': 'M9 21v-6.5a3 3 0 0 1 .9-2.1L17 5.3m0 0V11m0-5.7h-5.7',
  'sharp-left': 'M17 4v9a4 4 0 0 1-4 4H5m0 0l3.5-6M5 17l6 3',
  'sharp-right': 'M7 4v9a4 4 0 0 0 4 4h8m0 0l-3.5-6M19 17l-6 3',
  uturn: 'M8 21V9a5 5 0 0 1 10 0v6m0 0l-4-4m4 4l4-4',
  'fork-left': 'M12 21v-6L7 8m0 0v5m0-5h5M12 15l5-7',
  'fork-right': 'M12 21v-6l5-7m0 0v5m0-5h-5M12 15L7 8',
  'ramp-left': 'M14 21V12L7 5m0 0v6m0-6h6',
  'ramp-right': 'M10 21V12l7-7m0 0v6m0-6h-6',
  'merge-left': 'M17 21v-6l-5-5V3m0 0L8 7m4-4l4 4M7 21v-3',
  'merge-right': 'M7 21v-6l5-5V3m0 0l4 4m-4-4L8 7m9 14v-3',
  depart: 'M12 21V5m0 0l-6 6m6-6l6 6',
};

export function ManeuverIcon({ icon = 'straight', size = 40, color = 'currentColor', exit }) {
  if (icon === 'arrive') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
        <circle cx="12" cy="10" r="2.6" />
      </svg>
    );
  }
  if (icon === 'roundabout') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="11" r="4" />
        <path d="M12 22v-7M15.5 8.5L20 4m0 0h-4.5M20 4v4.5" />
        {exit ? <text x="12" y="12.6" fontSize="6" textAnchor="middle" fill={color} stroke="none" fontWeight="700">{exit}</text> : null}
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={P[icon] || P.straight} />
    </svg>
  );
}
