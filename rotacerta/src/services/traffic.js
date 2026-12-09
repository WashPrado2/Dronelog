// Melhores horários para sair.
// Sem chave: modelo de padrões típicos de trânsito no Brasil (horários de pico nas cidades grandes
// do caminho, feriados e direção à noite em rodovia). Com chave TomTom: tempos reais/históricos.

import { normalize } from '../lib/format.js';
import { tomtomTravelTime } from './routing.js';

// Multiplicador do tempo em trechos urbanos de cidades grandes, por hora do dia (0..23)
const PERFIL = {
  util: [1.0, 1.0, 1.0, 1.0, 1.0, 1.05, 1.25, 1.65, 1.6, 1.35, 1.2, 1.2, 1.3, 1.25, 1.2, 1.25, 1.4, 1.75, 1.85, 1.5, 1.25, 1.1, 1.05, 1.0],
  sexta: [1.0, 1.0, 1.0, 1.0, 1.0, 1.05, 1.25, 1.6, 1.55, 1.35, 1.25, 1.3, 1.35, 1.3, 1.3, 1.45, 1.7, 1.95, 1.95, 1.65, 1.35, 1.2, 1.1, 1.05],
  sabado: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.05, 1.15, 1.25, 1.3, 1.35, 1.3, 1.2, 1.15, 1.15, 1.15, 1.2, 1.2, 1.15, 1.1, 1.05, 1.0, 1.0],
  domingo: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.05, 1.1, 1.1, 1.1, 1.05, 1.05, 1.1, 1.2, 1.35, 1.4, 1.3, 1.15, 1.05, 1.0, 1.0],
};

// Cidades com trânsito pesado (peso 1 = metrópole). Demais capitais entram com peso 0,6.
const GRANDES = {
  'SAO PAULO|SP': 1, 'RIO DE JANEIRO|RJ': 1, 'BELO HORIZONTE|MG': 0.9, 'BRASILIA|DF': 0.85, 'CURITIBA|PR': 0.8,
  'PORTO ALEGRE|RS': 0.8, 'SALVADOR|BA': 0.85, 'RECIFE|PE': 0.85, 'FORTALEZA|CE': 0.8, 'GOIANIA|GO': 0.75,
  'MANAUS|AM': 0.75, 'BELEM|PA': 0.7, 'CAMPINAS|SP': 0.7, 'GUARULHOS|SP': 0.7, 'SAO BERNARDO DO CAMPO|SP': 0.6,
  'SANTO ANDRE|SP': 0.55, 'OSASCO|SP': 0.6, 'NITEROI|RJ': 0.6, 'SAO GONCALO|RJ': 0.55, 'DUQUE DE CAXIAS|RJ': 0.55,
  'NOVA IGUACU|RJ': 0.5, 'CONTAGEM|MG': 0.5, 'JABOATAO DOS GUARARAPES|PE': 0.5, 'RIBEIRAO PRETO|SP': 0.5,
  'UBERLANDIA|MG': 0.5, 'SOROCABA|SP': 0.5, 'SAO JOSE DOS CAMPOS|SP': 0.5, 'JOINVILLE|SC': 0.45, 'LONDRINA|PR': 0.45,
  'APARECIDA DE GOIANIA|GO': 0.45, 'SANTOS|SP': 0.5, 'JUIZ DE FORA|MG': 0.4, 'FEIRA DE SANTANA|BA': 0.4,
  'MARINGA|PR': 0.4, 'ANAPOLIS|GO': 0.35, 'VILA VELHA|ES': 0.45, 'SERRA|ES': 0.4, 'CAXIAS DO SUL|RS': 0.4,
  'CUIABA|MT': 0.55, 'CAMPO GRANDE|MS': 0.5, 'TERESINA|PI': 0.5, 'SAO LUIS|MA': 0.55, 'NATAL|RN': 0.5,
  'JOAO PESSOA|PB': 0.5, 'MACEIO|AL': 0.5, 'ARACAJU|SE': 0.45, 'FLORIANOPOLIS|SC': 0.6, 'VITORIA|ES': 0.5,
  'PALMAS|TO': 0.3, 'PORTO VELHO|RO': 0.35, 'RIO BRANCO|AC': 0.3, 'MACAPA|AP': 0.3, 'BOA VISTA|RR': 0.3,
  'VARZEA GRANDE|MT': 0.35, 'RONDONOPOLIS|MT': 0.3, 'DOURADOS|MS': 0.3,
};

export function cityWeight(m) {
  const k = `${normalize(m.nome)}|${m.uf}`;
  return GRANDES[k] ?? (m.capital ? 0.6 : 0);
}

// ---------------------------------------------------------------- feriados nacionais

function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function holidays(year) {
  const p = easter(year);
  return [
    [new Date(year, 0, 1), 'Ano Novo'], [addDays(p, -48), 'Carnaval'], [addDays(p, -47), 'Carnaval'],
    [addDays(p, -2), 'Sexta-feira Santa'], [new Date(year, 3, 21), 'Tiradentes'], [new Date(year, 4, 1), 'Dia do Trabalho'],
    [addDays(p, 60), 'Corpus Christi'], [new Date(year, 8, 7), 'Independência'], [new Date(year, 9, 12), 'Nossa Senhora Aparecida'],
    [new Date(year, 10, 2), 'Finados'], [new Date(year, 10, 15), 'Proclamação da República'], [new Date(year, 10, 20), 'Consciência Negra'],
    [new Date(year, 11, 24), 'Véspera de Natal'], [new Date(year, 11, 25), 'Natal'], [new Date(year, 11, 31), 'Véspera de Ano Novo'],
  ].map(([date, name]) => ({ date, name }));
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Feriado no dia, na véspera ou no dia seguinte (movimento intenso nas rodovias). */
export function holidayContext(date) {
  const d = new Date(date);
  const list = [...holidays(d.getFullYear()), ...holidays(d.getFullYear() + 1)];
  for (const h of list) {
    if (sameDay(h.date, d)) return { kind: 'feriado', name: h.name };
    if (sameDay(addDays(h.date, -1), d)) return { kind: 'vespera', name: h.name };
    if (sameDay(addDays(h.date, 1), d)) return { kind: 'retorno', name: h.name };
  }
  return null;
}

function profileFor(date) {
  const d = new Date(date);
  const hc = holidayContext(d);
  if (hc?.kind === 'feriado') return PERFIL.domingo;
  const wd = d.getDay();
  if (hc?.kind === 'vespera' || wd === 5) return PERFIL.sexta;
  return wd === 0 ? PERFIL.domingo : wd === 6 ? PERFIL.sabado : PERFIL.util;
}

const hourFrac = (d) => d.getHours() + d.getMinutes() / 60;
const isNight = (d) => { const h = hourFrac(d); return h >= 19 || h < 5.5; };

/**
 * Prepara a "linha do tempo" da rota em pedaços de ~2 km, marcando os que ficam
 * dentro de cidades grandes (onde o horário de pico pesa).
 */
export function buildTimeline(route, cities = []) {
  const zones = cities
    .map((c) => ({ c, w: cityWeight(c) }))
    .filter((z) => z.w > 0)
    .map(({ c, w }) => ({ from: c.along - (6000 + 22000 * w), to: c.along + 6000 + 22000 * w, w, nome: c.nome }));
  const pieces = [];
  const steps = route.steps.filter((s) => s.distance > 0);
  for (const s of steps) {
    const n = Math.max(1, Math.round(s.distance / 2000));
    const len = s.distance / n, dur = s.duration / n;
    for (let i = 0; i < n; i++) {
      const at = (s.startDist || 0) + len * (i + 0.5);
      const z = zones.find((z) => at >= z.from && at <= z.to);
      const speed = dur > 0 ? len / dur : 0;
      // trânsito pesa mais nos trechos lentos (urbanos); em rodovia dentro da região metropolitana pesa menos
      const w = z ? z.w * (speed < 16 ? 1 : 0.45) : 0;
      pieces.push({ at, dur, w, city: z?.nome || '', highway: speed >= 16 });
    }
  }
  return pieces;
}

/** Simula a viagem saindo em `depart`. Retorna { duration, extra, nightSec, hotspots }. */
export function simulate(pieces, depart, factor = 1) {
  let t = new Date(depart).getTime();
  let extra = 0, night = 0;
  const hot = new Map();
  for (const p of pieces) {
    const d = new Date(t);
    let dur = p.dur * factor;
    if (p.w > 0) {
      const f = profileFor(d)[d.getHours()];
      const add = dur * (f - 1) * p.w;
      if (add > 0) { extra += add; if (add > 1) hot.set(p.city, (hot.get(p.city) || 0) + add); }
      dur += add;
    }
    const hc = p.highway && p.w > 0 ? holidayContext(d) : null;
    if (hc && (hc.kind === 'vespera' || hc.kind === 'retorno')) {
      const h = d.getHours();
      if ((hc.kind === 'vespera' && h >= 12 && h <= 22) || (hc.kind === 'retorno' && h >= 14 && h <= 23)) { extra += dur * 0.35; dur *= 1.35; }
    }
    if (p.highway && isNight(d)) night += dur;
    t += dur * 1000;
  }
  const total = (t - new Date(depart).getTime()) / 1000;
  const hotspots = [...hot.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([city, sec]) => ({ city, sec }));
  return { duration: total, extra, nightSec: night, arrive: new Date(t), hotspots };
}

/**
 * Analisa saídas a cada hora nas próximas 24 h a partir de `start`.
 * Retorna { options: [{ depart, arrive, duration, extra, nightSec, score }], best, worst, notes, source }
 */
export function analyzeDepartures(route, cities, { start = new Date(), hours = 24, factor = 1 } = {}) {
  const pieces = buildTimeline(route, cities);
  const base = new Date(start);
  base.setMinutes(0, 0, 0);
  const options = [];
  for (let h = 0; h < hours; h++) {
    const depart = new Date(base.getTime() + h * 3600e3);
    if (depart < new Date(Date.now() - 3600e3)) continue;
    const r = simulate(pieces, depart, factor);
    // pontuação: tempo total + 30% das horas dirigindo à noite em rodovia (segurança)
    options.push({ depart, ...r, score: r.duration + 0.3 * r.nightSec });
  }
  return summarize(options, 'modelo');
}

function summarize(options, source) {
  if (!options.length) return { options, best: null, worst: null, notes: [], source };
  const best = options.reduce((a, b) => (b.score < a.score ? b : a));
  const worst = options.reduce((a, b) => (b.duration > a.duration ? b : a));
  const notes = [];
  const hc = holidayContext(options[0].depart);
  if (hc) {
    notes.push(hc.kind === 'vespera' ? `Véspera de feriado (${hc.name}): saídas das cidades grandes ficam congestionadas à tarde e à noite.`
      : hc.kind === 'retorno' ? `Volta de feriado (${hc.name}): chegadas às capitais lentas no fim da tarde.`
        : `Feriado (${hc.name}): trânsito urbano mais leve.`);
  }
  if (worst.duration - best.duration > 15 * 60 && worst.hotspots?.length) {
    notes.push(`Pior horário: sair às ${String(worst.depart.getHours()).padStart(2, '0')}h — pico em ${worst.hotspots.map((h) => h.city).join(' e ')}.`);
  }
  if (best.nightSec > 3600) notes.push(`Mesmo no melhor horário, há cerca de ${Math.round(best.nightSec / 3600)} h de estrada à noite. Planeje paradas para descanso.`);
  return { options, best, worst, notes, source };
}

/** Versão com dados reais da TomTom (12 consultas: uma a cada 2 h). */
export async function analyzeDeparturesTomTom(origin, dest, { start = new Date(), signal } = {}) {
  const base = new Date(start);
  base.setMinutes(0, 0, 0);
  const options = [];
  for (let h = 0; h < 24; h += 2) {
    const depart = new Date(base.getTime() + h * 3600e3);
    if (depart < new Date()) depart.setTime(Date.now() + 5 * 60000);
    const r = await tomtomTravelTime(origin, dest, depart, signal);
    if (!r) continue;
    const arrive = new Date(depart.getTime() + r.duration * 1000);
    options.push({ depart, arrive, duration: r.duration, extra: r.delay, nightSec: 0, score: r.duration, hotspots: [] });
  }
  return summarize(options, 'tomtom');
}
