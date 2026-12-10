// Clima no caminho, na hora em que você vai passar (previsão gratuita Open-Meteo, sem chave).

import { fetchJson } from './http.js';
import { pointAtDistance } from '../lib/geo.js';

const API = 'https://api.open-meteo.com/v1/forecast';

// Códigos WMO → texto e ícone
const WMO = {
  0: ['Céu limpo', '☀️'], 1: ['Poucas nuvens', '🌤️'], 2: ['Parcialmente nublado', '⛅'], 3: ['Nublado', '☁️'],
  45: ['Neblina', '🌫️'], 48: ['Neblina com geada', '🌫️'],
  51: ['Garoa fraca', '🌦️'], 53: ['Garoa', '🌦️'], 55: ['Garoa forte', '🌧️'], 56: ['Garoa congelante', '🌧️'], 57: ['Garoa congelante', '🌧️'],
  61: ['Chuva fraca', '🌦️'], 63: ['Chuva', '🌧️'], 65: ['Chuva forte', '🌧️'], 66: ['Chuva congelante', '🌧️'], 67: ['Chuva congelante', '🌧️'],
  71: ['Neve', '🌨️'], 73: ['Neve', '🌨️'], 75: ['Neve forte', '🌨️'], 77: ['Neve', '🌨️'],
  80: ['Pancadas de chuva', '🌦️'], 81: ['Pancadas de chuva', '🌧️'], 82: ['Temporal', '⛈️'],
  85: ['Neve', '🌨️'], 86: ['Neve forte', '🌨️'], 95: ['Tempestade', '⛈️'], 96: ['Tempestade com granizo', '⛈️'], 99: ['Tempestade com granizo', '⛈️'],
};

export const describeWeather = (code) => WMO[code] || ['—', '🌡️'];

/** Nível de atenção: 0 tranquilo, 1 atenção, 2 perigo. */
export function weatherSeverity({ code, pop = 0, precip = 0, gust = 0, visibility = null }) {
  if ([95, 96, 99, 82].includes(code) || precip >= 7 || gust >= 70 || (visibility != null && visibility < 400)) return 2;
  if ((code >= 61 && pop >= 50) || code === 45 || code === 48 || precip >= 2 || gust >= 50 || (visibility != null && visibility < 2000)) return 1;
  return 0;
}

/** Pontos da rota para consultar: a cada ~`every` metros, mais o destino. */
export function weatherSamples(route, every = 90000, max = 24) {
  const total = route.geomDistance;
  const step = Math.max(every, total / max);
  const out = [];
  for (let d = 0; d < total; d += step) out.push(d);
  out.push(total);
  return out.map((along) => ({ along, coord: pointAtDistance(route.coords, route.cum, along).point }));
}

/**
 * Previsão em cada ponto na hora prevista de passagem.
 * timeAt(along) → horário (ms) em que você passa por ali.
 */
export async function routeWeather(route, timeAt, { signal } = {}) {
  const samples = weatherSamples(route);
  const lat = samples.map((s) => s.coord[1].toFixed(3)).join(',');
  const lon = samples.map((s) => s.coord[0].toFixed(3)).join(',');
  const params = `latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m,visibility,is_day&timeformat=unixtime&forecast_days=16`;
  const json = await fetchJson(`${API}?${params}`, { signal, timeout: 20000, retries: 1 });
  const list = Array.isArray(json) ? json : [json];
  return parseRouteWeather(samples, list, timeAt);
}

export function parseRouteWeather(samples, list, timeAt) {
  const out = [];
  samples.forEach((s, i) => {
    const h = list[i]?.hourly;
    if (!h?.time?.length) return;
    const when = timeAt(s.along);
    const sec = when / 1000;
    if (sec < h.time[0] - 3600 || sec > h.time[h.time.length - 1] + 3600) return; // fora da previsão (mais de 16 dias)
    let k = 0, best = Infinity;
    for (let j = 0; j < h.time.length; j++) { const d = Math.abs(h.time[j] - sec); if (d < best) { best = d; k = j; } }
    const code = h.weather_code?.[k] ?? 0;
    const item = {
      along: s.along, coord: s.coord, time: when, code,
      temp: h.temperature_2m?.[k], pop: h.precipitation_probability?.[k] ?? 0, precip: h.precipitation?.[k] ?? 0,
      gust: h.wind_gusts_10m?.[k] ?? 0, visibility: h.visibility?.[k] ?? null, isDay: h.is_day?.[k] === 1,
    };
    const [text, icon] = describeWeather(code);
    item.text = text;
    item.icon = !item.isDay && code <= 2 ? '🌙' : icon;
    item.severity = weatherSeverity(item);
    out.push(item);
  });
  return out;
}

/** Resumo para o motorista: trechos com chuva/neblina/vento forte. */
export function weatherWarnings(points) {
  const out = [];
  let cur = null;
  for (const p of points) {
    if (p.severity >= 1) {
      if (cur && p.along - cur.to < 130000) { cur.to = p.along; cur.severity = Math.max(cur.severity, p.severity); cur.points.push(p); }
      else { cur = { from: p.along, to: p.along, severity: p.severity, points: [p] }; out.push(cur); }
    } else cur = null;
  }
  for (const w of out) {
    const worst = w.points.reduce((a, b) => (b.severity > a.severity || (b.severity === a.severity && b.precip > a.precip) ? b : a));
    w.text = worst.text;
    w.icon = worst.icon;
    w.time = w.points[0].time;
    w.pop = Math.max(...w.points.map((p) => p.pop));
    w.visibility = Math.min(...w.points.map((p) => p.visibility ?? 99999));
    w.gust = Math.max(...w.points.map((p) => p.gust));
  }
  return out;
}
