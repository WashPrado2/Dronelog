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

const isRain = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82);
const isStorm = (c) => c >= 95;

/**
 * Nível de atenção: 0 tranquilo, 1 atenção, 2 perigo.
 * Garoa e chuva fraca já contam como atenção (pista molhada escorrega e reduz a visão);
 * temporal, chuva forte, vento forte e neblina densa são perigo.
 */
export function weatherSeverity({ code, pop = 0, precip = 0, gust = 0, visibility = null }) {
  if ((isStorm(code) && (pop >= 40 || precip >= 1)) || code === 65 || code === 82 || precip >= 5 || gust >= 70 || (visibility != null && visibility < 400)) return 2;
  if (isStorm(code) || (isRain(code) && (pop >= 35 || precip >= 0.2)) || precip >= 0.5 || pop >= 70
    || code === 45 || code === 48 || gust >= 50 || (visibility != null && visibility < 2000)) return 1;
  return 0;
}

/** Está chovendo (ou garoando) neste dado? */
export const raining = (w) => !!w && (isRain(w.code) || isStorm(w.code) || w.precip >= 0.2);

/** Pontos da rota para consultar: a cada ~`every` metros, mais o destino. */
export function weatherSamples(route, every = 90000, max = 24) {
  const total = route.geomDistance;
  const step = Math.max(every, total / max);
  const out = [];
  for (let d = 0; d < total; d += step) out.push(d);
  out.push(total);
  return out.map((along) => ({ along, coord: pointAtDistance(route.coords, route.cum, along).point }));
}

const HOURLY = 'temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m,visibility,is_day';
const NOW = 'temperature_2m,precipitation,weather_code,wind_gusts_10m,visibility,is_day';
// próximas 4 horas em blocos de 15 minutos: bem mais preciso para "vai chover daqui a pouco"
const SOON = 'minutely_15=precipitation,weather_code&forecast_minutely_15=16&past_minutely_15=1';

/**
 * Previsão em cada ponto na hora prevista de passagem.
 * timeAt(along) → horário (ms) em que você passa por ali.
 */
export async function routeWeather(route, timeAt, { signal, fromAlong = 0 } = {}) {
  const samples = weatherSamples(route).filter((s) => s.along >= fromAlong - 1000);
  if (!samples.length) return [];
  const lat = samples.map((s) => s.coord[1].toFixed(3)).join(',');
  const lon = samples.map((s) => s.coord[0].toFixed(3)).join(',');
  const params = `latitude=${lat}&longitude=${lon}&hourly=${HOURLY}&current=${NOW}&${SOON}&timeformat=unixtime&forecast_days=16`;
  const json = await fetchJson(`${API}?${params}`, { signal, timeout: 20000, retries: 1 });
  const list = Array.isArray(json) ? json : [json];
  return parseRouteWeather(samples, list, timeAt);
}

/** Texto, ícone e nível de atenção de uma condição já combinada. */
function finish(c) {
  const [text, icon] = describeWeather(c.code);
  c.text = text;
  c.icon = !c.isDay && c.code <= 2 ? '🌙' : icon;
  c.severity = weatherSeverity(c);
  c.raining = raining(c);
  // sem código de chuva mas com chance alta: "Chuva provável"
  if (c.severity && !c.raining && c.code < 45) {
    if (c.visibility != null && c.visibility < 2000) { c.text = 'Visibilidade baixa'; c.icon = '🌫️'; }
    else if (c.gust >= 50) { c.text = 'Ventos fortes'; c.icon = '💨'; }
    else if (c.pop >= 70) { c.text = 'Chuva provável'; c.icon = '🌦️'; }
  }
  return c;
}

/** O pior código entre dois (os códigos WMO crescem com a intensidade; tempestade acima de tudo). */
const worse = (a, b) => (b > a ? b : a);

/** Condição de um ponto num horário: junta a previsão por hora, a de 15 min e a de agora. */
export function conditionAt(data, when, now = Date.now()) {
  const h = data?.hourly;
  if (!h?.time?.length) return null;
  const sec = when / 1000;
  if (sec < h.time[0] - 3600 || sec > h.time[h.time.length - 1] + 3600) return null; // fora da previsão (mais de 16 dias)
  let k = 0, best = Infinity;
  for (let j = 0; j < h.time.length; j++) { const d = Math.abs(h.time[j] - sec); if (d < best) { best = d; k = j; } }
  const c = {
    code: h.weather_code?.[k] ?? 0, temp: h.temperature_2m?.[k], pop: h.precipitation_probability?.[k] ?? 0, precip: h.precipitation?.[k] ?? 0,
    gust: h.wind_gusts_10m?.[k] ?? 0, visibility: h.visibility?.[k] ?? null, isDay: h.is_day?.[k] === 1,
  };
  // até 4 h à frente: blocos de 15 min ao redor do horário (±30 min)
  const m = data.minutely_15;
  if (m?.time?.length && sec <= m.time[m.time.length - 1] + 900) {
    let n = 0, rate = 0, code = 0;
    for (let j = 0; j < m.time.length; j++) {
      if (Math.abs(m.time[j] - sec) > 1800) continue;
      n++;
      rate = Math.max(rate, (m.precipitation?.[j] || 0) * 4); // mm em 15 min → mm/h
      code = worse(code, m.weather_code?.[j] ?? 0);
    }
    if (n) { c.code = worse(c.code, code); c.precip = Math.max(c.precip, rate); c.fine = true; }
  }
  // perto de agora: condição atual
  const cur = data.current;
  if (cur && Math.abs(when - now) < 45 * 60000 && Math.abs(cur.time - now / 1000) < 3 * 3600) {
    c.code = worse(c.code, cur.weather_code ?? 0);
    c.precip = Math.max(c.precip, cur.precipitation || 0);
    if (cur.temperature_2m != null) c.temp = cur.temperature_2m;
    if (cur.wind_gusts_10m != null) c.gust = Math.max(c.gust, cur.wind_gusts_10m);
    if (cur.visibility != null) c.visibility = c.visibility == null ? cur.visibility : Math.min(c.visibility, cur.visibility);
    c.isDay = cur.is_day === 1;
    c.now = true;
  }
  return finish(c);
}

export function parseRouteWeather(samples, list, timeAt, now = Date.now()) {
  const out = [];
  samples.forEach((s, i) => {
    const when = timeAt(s.along);
    const c = conditionAt(list[i], when, now);
    if (c) out.push({ along: s.along, coord: s.coord, time: when, ...c });
  });
  return out;
}

/**
 * Tempo agora onde você está + quando a chuva deve começar (próximas horas).
 * Usado no chip de clima da tela inicial e da navegação.
 */
export async function weatherHere(coord, { signal } = {}) {
  const params = `latitude=${coord[1].toFixed(3)}&longitude=${coord[0].toFixed(3)}&current=${NOW}&${SOON}&hourly=precipitation_probability,weather_code&forecast_hours=6&timeformat=unixtime`;
  const json = await fetchJson(`${API}?${params}`, { signal, timeout: 15000, retries: 1 });
  return parseWeatherHere(json);
}

export function parseWeatherHere(json, now = Date.now()) {
  const cur = json?.current;
  if (!cur) return null;
  const c = {
    code: cur.weather_code ?? 0, temp: cur.temperature_2m, precip: cur.precipitation || 0, gust: cur.wind_gusts_10m || 0,
    visibility: cur.visibility ?? null, isDay: cur.is_day === 1, pop: 0,
  };
  const m = json.minutely_15;
  // o bloco de 15 min de agora costuma ser mais atual que o "current"
  if (m?.time?.length) {
    for (let j = 0; j < m.time.length; j++) {
      if (Math.abs(m.time[j] - now / 1000) > 900) continue;
      c.code = worse(c.code, m.weather_code?.[j] ?? 0);
      c.precip = Math.max(c.precip, (m.precipitation?.[j] || 0) * 4);
    }
  }
  finish(c);
  // quando deve começar a chover (se não está chovendo)
  if (!c.raining) {
    if (m?.time?.length) {
      for (let j = 0; j < m.time.length; j++) {
        if (m.time[j] * 1000 < now) continue;
        const code = m.weather_code?.[j] ?? 0;
        if (isRain(code) || isStorm(code) || (m.precipitation?.[j] || 0) >= 0.1) { c.soon = { at: m.time[j] * 1000, text: describeWeather(code)[0], storm: isStorm(code) }; break; }
      }
    }
    const h = json.hourly;
    if (!c.soon && h?.time?.length) {
      for (let j = 0; j < h.time.length; j++) {
        if (h.time[j] * 1000 < now - 1800e3 || h.time[j] * 1000 > now + 4 * 3600e3) continue;
        if ((h.precipitation_probability?.[j] ?? 0) >= 60) { c.soon = { at: Math.max(now, h.time[j] * 1000), text: 'Chuva', pop: h.precipitation_probability[j] }; break; }
      }
    }
  }
  return c;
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
    w.now = !!w.points[0].now;
    const what = worst.text === 'Chuva provável' ? 'chance alta de chuva' : worst.text.toLowerCase();
    w.say = w.now ? `Atenção: ${what} na região agora` : `Previsão de ${what} nos próximos quilômetros`;
  }
  return out;
}
