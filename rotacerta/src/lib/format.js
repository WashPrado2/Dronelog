// Formatação no padrão brasileiro.

const nf = (min, max) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max });
const nf0 = nf(0, 0), nf1 = nf(0, 1), nf2 = nf(2, 2);
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const fmtNum = (v, dec = 0) => (dec === 0 ? nf0 : dec === 1 ? nf1 : nf2).format(Number(v) || 0);
export const fmtBRL = (v) => brl.format(Number(v) || 0);
export const fmtPrice = (v) => (v == null || !isFinite(v) ? '—' : 'R$ ' + nf2.format(v));
export const fmtPriceShort = (v) => (v == null || !isFinite(v) ? '?' : nf2.format(v));
export const fmtLiters = (l) => `${nf1.format(Number(l) || 0)} L`;

/** Distância: "350 m", "4,2 km", "1.823 km". */
export function fmtDist(m) {
  m = Number(m) || 0;
  if (m < 1000) {
    const r = m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10;
    return `${r} m`;
  }
  const km = m / 1000;
  return km < 10 ? `${nf1.format(km)} km` : `${nf0.format(Math.round(km))} km`;
}

/** Distância falada pela voz: "500 metros", "2 quilômetros". */
export function speakDist(m) {
  if (m < 1000) {
    const r = m < 200 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50;
    if (r < 1000) return `${r} metros`;
  }
  // arredonda para meio quilômetro (até 10 km) ou quilômetro inteiro: "2 quilômetros", "1,5 quilômetro"
  const km = m < 10000 ? Math.round(m / 500) / 2 : Math.round(m / 1000);
  if (km === 1) return '1 quilômetro';
  return `${nf1.format(km)} quilômetros`;
}

/** Duração: "45 min", "2 h 05 min", "26 h 10 min". */
export function fmtDuration(s) {
  s = Math.max(0, Number(s) || 0);
  const totalMin = Math.round(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const fmtClock = (d) => {
  d = new Date(d);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const fmtDayClock = (d, ref = new Date()) => {
  d = new Date(d);
  const sameDay = d.toDateString() === new Date(ref).toDateString();
  return sameDay ? fmtClock(d) : `${DIAS[d.getDay()]} ${fmtClock(d)}`;
};
export const fmtDate = (d) => {
  d = new Date(d);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const weekdayName = (d) => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(d).getDay()];

/** "há 5 min", "há 2 h", "há 3 dias". */
export function fmtAgo(ts, now = Date.now()) {
  const s = Math.max(0, (now - ts) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  return `há ${Math.round(s / 86400)} dias`;
}

/** Remove acentos e padroniza para comparação. */
export const normalize = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** "CAMPO GRANDE" → "Campo Grande" (mantém preposições minúsculas). */
export function titleCase(s) {
  const small = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'd']);
  return String(s || '')
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
