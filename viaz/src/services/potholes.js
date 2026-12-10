// Detector automático de buracos pelo acelerômetro do celular.
//
// Feito para errar pouco: um "solavanco" só vira suspeita de buraco se TODOS os filtros passarem
// (baseado no método Pothole Patrol, MIT, e em estudos com celulares em veículos):
//  1. celular firme no suporte (gravidade estável e pouca rotação há pelo menos 3 s);
//  2. ninguém mexendo na tela nos últimos 3 s;
//  3. velocidade de pelo menos 20 km/h, com GPS atualizado;
//  4. pico vertical acima de um limite que se adapta à pista (5× a vibração normal do momento)
//     e cresce com a velocidade (juntas de dilatação batem mais forte em alta velocidade);
//  5. impacto principalmente vertical (batida de porta ou mão no celular são laterais);
//  6. longe de lombadas, pedágios e redutores conhecidos;
//  7. o mesmo buraco precisa ser sentido de novo em outra passagem — ou confirmado por você no fim da viagem —
//     antes de virar alerta.
// Também mede a vibração média a cada 200 m para classificar a pista (boa, regular, ruim).

import { load, save } from '../lib/storage.js';
import { haversine, angleDiff, destination } from '../lib/geo.js';

const G = 9.81;

export class PotholeDetector {
  constructor({
    onDetect = () => {}, onRough = () => {}, absThreshold = 4.5, k = 5, perKmh = 0.06, minSpeed = 20,
    refractory = 1500, nearBump = () => false,
  } = {}) {
    Object.assign(this, { onDetect, onRough, absThreshold, k, perKmh, minSpeed, refractory, nearBump });
    this.g = null;
    this.lastT = null;
    this.buf = []; // { t, v, h, rot }
    this.gHist = []; // { t, gx, gy, gz }
    this.cand = null;
    this.lastDetect = -1e12;
    this.lastTouch = -1e12;
    this.stableSince = null;
    this.mounted = false;
    this.sigma = 0.3;
    this.lastBaseline = 0;
    this.fix = null;
    this.rough = { dist: 0, sum: 0, n: 0, start: null, speed: 0 };
    this.stats = { samples: 0, candidates: 0, rejected: {}, detections: 0 };
  }

  /** Posição do GPS: { coord, speedKmh, heading, t } */
  setFix(fix) {
    if (this.fix && fix.speedKmh != null) {
      const dt = Math.min(5, (fix.t - this.fix.t) / 1000);
      if (dt > 0 && this.mounted && fix.speedKmh >= 30) this.roughStep(dt * (fix.speedKmh / 3.6), fix);
      else if (fix.speedKmh < 30) this.rough = { dist: 0, sum: 0, n: 0, start: null, speed: 0 };
    }
    this.fix = fix;
  }

  touch(t = Date.now()) { this.lastTouch = t; }

  /** Uma leitura do sensor: aceleração com gravidade (m/s²) e rotação (graus/s). */
  feed({ t, ax, ay, az, rx = 0, ry = 0, rz = 0 }) {
    if (![ax, ay, az].every(Number.isFinite)) return;
    this.stats.samples++;
    if (!this.g) { this.g = [ax, ay, az]; this.lastT = t; return; }
    const dt = Math.min(0.1, Math.max(0.001, (t - this.lastT) / 1000));
    this.lastT = t;
    const tau = 1.5;
    const al = dt / (tau + dt);
    const g = this.g;
    g[0] += al * (ax - g[0]); g[1] += al * (ay - g[1]); g[2] += al * (az - g[2]);
    const gn = Math.hypot(g[0], g[1], g[2]) || G;
    const u = [g[0] / gn, g[1] / gn, g[2] / gn];
    const lx = ax - g[0], ly = ay - g[1], lz = az - g[2];
    const v = lx * u[0] + ly * u[1] + lz * u[2];
    const h = Math.hypot(lx - v * u[0], ly - v * u[1], lz - v * u[2]);
    const rot = Math.hypot(rx || 0, ry || 0, rz || 0);
    this.buf.push({ t, v, h, rot });
    while (this.buf.length && t - this.buf[0].t > 10000) this.buf.shift();
    if (!this.gHist.length || t - this.gHist[this.gHist.length - 1].t >= 100) {
      this.gHist.push({ t, u, gn });
      while (this.gHist.length && t - this.gHist[0].t > 3000) this.gHist.shift();
    }
    if (t - this.lastBaseline >= 500) { this.lastBaseline = t; this.updateBaseline(t); }

    if (this.mounted && this.fix?.speedKmh >= 30) { this.rough.sum += v * v; this.rough.n++; }

    // acompanha o maior pico; avalia 700 ms depois (para ver também a roda de trás)
    const av = Math.abs(v);
    if (av > this.absThreshold * 0.8 && (!this.cand || av > this.cand.peak) && (!this.cand || t - this.cand.t < 150)) {
      this.cand = { t, peak: av };
    }
    if (this.cand && t - this.cand.t >= 700) {
      this.evaluate(this.cand);
      this.cand = null;
    }
  }

  updateBaseline(t) {
    // vibração "normal": desvio robusto (mediana dos módulos) dos últimos 8 s
    const recent = this.buf.filter((s) => t - s.t <= 8000).map((s) => Math.abs(s.v)).sort((a, b) => a - b);
    if (recent.length > 30) this.sigma = Math.max(0.05, recent[Math.floor(recent.length / 2)] * 1.4826);
    // celular firme? gravidade estável e pouca rotação nos últimos 2 s
    const last2 = this.buf.filter((s) => t - s.t <= 2000);
    const rotRms = last2.length ? Math.sqrt(last2.reduce((a, s) => a + s.rot * s.rot, 0) / last2.length) : 999;
    const old = this.gHist.find((x) => t - x.t <= 2000) || this.gHist[0];
    const now = this.gHist[this.gHist.length - 1];
    let angle = 0;
    if (old && now) {
      const dot = old.u[0] * now.u[0] + old.u[1] * now.u[1] + old.u[2] * now.u[2];
      angle = (Math.acos(Math.min(1, Math.max(-1, dot))) * 180) / Math.PI;
    }
    const gOk = now ? Math.abs(now.gn - G) < 1.5 : false;
    const stable = rotRms < 25 && angle < 10 && gOk && last2.length > 20;
    if (stable) { if (this.stableSince == null) this.stableSince = t; }
    else this.stableSince = null;
    this.mounted = stable && t - this.stableSince >= 3000;
  }

  reject(why) { this.stats.rejected[why] = (this.stats.rejected[why] || 0) + 1; return null; }

  evaluate(c) {
    this.stats.candidates++;
    const fix = this.fix;
    if (!fix || c.t - fix.t > 3000 || fix.speedKmh == null) return this.reject('sem-gps');
    if (fix.speedKmh < this.minSpeed) return this.reject('devagar');
    if (!this.mounted) return this.reject('celular-solto');
    if (c.t - this.lastTouch < 3000) return this.reject('toque');
    if (c.t - this.lastDetect < this.refractory) return this.reject('repetido');
    const thr = Math.max(this.absThreshold, this.k * this.sigma, this.perKmh * fix.speedKmh);
    if (c.peak < thr) return this.reject('fraco');
    const win = this.buf.filter((s) => Math.abs(s.t - c.t) <= 150);
    const hPeak = Math.max(0, ...win.map((s) => s.h));
    const rPeak = Math.max(0, ...win.map((s) => s.rot));
    if (hPeak > 0.8 * c.peak) return this.reject('lateral');
    if (rPeak > 200) return this.reject('celular-mexeu');
    // posição no momento do impacto (o GPS chega com atraso)
    const dtFix = (c.t - fix.t) / 1000;
    const coord = fix.heading != null && dtFix > 0 ? destination(fix.coord, fix.heading, (fix.speedKmh / 3.6) * dtFix) : fix.coord;
    if (this.nearBump(coord)) return this.reject('lombada');
    // segundo impacto (roda de trás) entre 50 e 600 ms
    const pair = this.buf.some((s) => Math.abs(s.v) > thr * 0.45 && Math.abs(s.t - c.t) >= 50 && Math.abs(s.t - c.t) <= 600);
    const strength = Math.min(2, c.peak / thr - 1);
    const confidence = Math.min(1, 0.4 + 0.2 * strength + (pair ? 0.25 : 0) + (this.sigma < 0.8 ? 0.1 : 0));
    this.lastDetect = c.t;
    this.stats.detections++;
    const ev = { t: c.t, coord, heading: fix.heading, speedKmh: fix.speedKmh, peakG: c.peak / G, threshold: thr, confidence, pair };
    this.onDetect(ev);
    return ev;
  }

  roughStep(dist, fix) {
    const r = this.rough;
    if (!r.start) r.start = this.fix?.coord || fix.coord;
    r.dist += dist;
    r.speed = fix.speedKmh;
    if (r.dist >= 200 && r.n > 20) {
      const rms = Math.sqrt(r.sum / r.n);
      // normaliza pela velocidade: a mesma pista vibra mais rápido (referência 80 km/h)
      const norm = rms * Math.sqrt(80 / Math.max(30, r.speed));
      const rating = norm < 0.9 ? 'boa' : norm < 1.8 ? 'regular' : 'ruim';
      this.onRough({ from: r.start, to: fix.coord, length: r.dist, rms: norm, rating, t: fix.t });
      this.rough = { dist: 0, sum: 0, n: 0, start: fix.coord, speed: fix.speedKmh };
    }
  }

  status() {
    return { mounted: this.mounted, sigma: this.sigma, ...this.stats };
  }
}

// ---------------------------------------------------------------- memória dos buracos detectados

const KEY = 'buracosAuto';
const ROUGH_KEY = 'pistaRuimAuto';

export const loadDetections = () => load(KEY, []) || [];

/**
 * Guarda uma detecção. Se já existe um buraco suspeito no mesmo lugar (20 m, mesmo sentido)
 * sentido em outra passagem (mais de 10 min depois), ele passa a "confirmado".
 * Retorna { item, confirmedNow }.
 */
export function storeDetection(ev, list = loadDetections()) {
  const same = list.find((d) => haversine(d.coord, ev.coord) < 20 && (d.heading == null || ev.heading == null || angleDiff(d.heading, ev.heading) < 60));
  let confirmedNow = false, item;
  if (same) {
    const lastHit = same.hits[same.hits.length - 1];
    if (ev.t - lastHit.t > 10 * 60e3) {
      same.hits.push({ t: ev.t, peakG: ev.peakG });
      if (same.status === 'suspeito' && same.hits.length >= 2) { same.status = 'confirmado'; same.by = 'repeticao'; confirmedNow = true; }
      if (same.status === 'descartado' && same.hits.length >= 4) { same.status = 'suspeito'; }
    }
    item = same;
  } else {
    item = { id: 'pa-' + ev.t.toString(36) + Math.random().toString(36).slice(2, 5), coord: ev.coord, heading: ev.heading, t: ev.t, peakG: ev.peakG, confidence: ev.confidence, pair: ev.pair, status: 'suspeito', hits: [{ t: ev.t, peakG: ev.peakG }] };
    list.push(item);
  }
  save(KEY, list.slice(-1500));
  return { item, confirmedNow };
}

export function setDetectionStatus(id, status) {
  const list = loadDetections();
  const d = list.find((x) => x.id === id);
  if (d) { d.status = status; d.by = 'motorista'; save(KEY, list); }
  return d;
}

/** Suspeitas desta viagem para você revisar no fim. */
export const pendingReview = (since) => loadDetections().filter((d) => d.status === 'suspeito' && d.t >= since);

/** Trechos de pista ruim detectados (junta pedaços seguidos). */
export function storeRough(seg) {
  if (seg.rating !== 'ruim') return;
  const list = load(ROUGH_KEY, []) || [];
  const last = list[list.length - 1];
  if (last && seg.t - last.t < 60e3 && haversine(last.to, seg.from) < 400) { last.to = seg.to; last.length += seg.length; last.t = seg.t; }
  else list.push({ ...seg });
  save(ROUGH_KEY, list.slice(-500));
}
export const loadRough = () => load(ROUGH_KEY, []) || [];

/** Pede permissão do sensor de movimento (iPhone exige um toque do usuário). */
export async function requestMotionPermission() {
  const DME = typeof window !== 'undefined' ? window.DeviceMotionEvent : null;
  if (!DME) return 'indisponivel';
  if (typeof DME.requestPermission === 'function') {
    try { return (await DME.requestPermission()) === 'granted' ? 'ok' : 'negado'; } catch { return 'negado'; }
  }
  return 'ok';
}
