import { describe, it, expect, beforeEach } from 'vitest';
import { PotholeDetector, storeDetection } from '../src/services/potholes.js';

// gerador de números pseudoaleatórios (testes repetíveis)
function rng(seed = 7) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }

/**
 * Simula `secs` segundos a 60 Hz com o celular em pé no suporte (gravidade no eixo y).
 * events: [{ at (s), amp (m/s²), axis: 'v' | 'x', ms }]
 */
function run(det, { secs = 12, noise = 0.25, rotNoise = 3, speed = 60, events = [], wobble = 0, seed = 3, touchAt = null } = {}) {
  const r = rng(seed);
  const t0 = 1_000_000;
  for (let i = 0; i < secs * 60; i++) {
    const t = t0 + (i * 1000) / 60;
    const s = i / 60;
    if (i % 60 === 0) det.setFix({ coord: [-50 + s * 0.0002, -15], speedKmh: speed, heading: 90, t });
    if (touchAt != null && Math.abs(s - touchAt) < 0.02) det.touch(t);
    // celular na mão: a gravidade muda de direção devagar
    const ang = wobble ? Math.sin(s * 1.3) * wobble : 0;
    let ax = 9.81 * Math.sin(ang) + gauss(r) * noise;
    let ay = 9.81 * Math.cos(ang) + gauss(r) * noise;
    let az = gauss(r) * noise;
    for (const e of events) {
      const dt = (s - e.at) * 1000;
      const dur = e.ms || 60;
      if (dt >= 0 && dt <= dur) {
        const a = e.amp * Math.sin((Math.PI * dt) / dur);
        if (e.axis === 'x') ax += a; else ay += a;
      }
    }
    const rot = gauss(r) * rotNoise + (wobble ? 45 * Math.cos(s * 3) : 0);
    det.feed({ t, ax, ay, az, rx: rot, ry: gauss(r) * rotNoise, rz: gauss(r) * rotNoise });
  }
}

const pothole = (at) => [{ at, amp: 11, ms: 60 }, { at: at + 0.16, amp: 7, ms: 60 }];

describe('detector de buracos', () => {
  let hits;
  let det;
  beforeEach(() => { hits = []; det = new PotholeDetector({ onDetect: (e) => hits.push(e) }); });

  it('detecta um buraco com o celular firme no suporte', () => {
    run(det, { events: pothole(8) });
    expect(hits).toHaveLength(1);
    expect(hits[0].pair).toBe(true);
    expect(hits[0].peakG).toBeGreaterThan(0.8);
    expect(hits[0].confidence).toBeGreaterThan(0.6);
  });

  it('não detecta nada numa pista lisa', () => {
    run(det, { secs: 30 });
    expect(hits).toHaveLength(0);
  });

  it('ignora com o celular na mão (balançando)', () => {
    run(det, { events: pothole(8), wobble: 0.5 });
    expect(hits).toHaveLength(0);
    expect(det.status().mounted).toBe(false);
  });

  it('ignora em baixa velocidade (manobra, estacionamento)', () => {
    run(det, { events: pothole(8), speed: 12 });
    expect(hits).toHaveLength(0);
  });

  it('ignora pancadas laterais (porta, mão no celular)', () => {
    run(det, { events: [{ at: 8, amp: 14, axis: 'x', ms: 60 }] });
    expect(hits).toHaveLength(0);
    // pancada torta: um pouco vertical, muito lateral
    run(det, { events: [{ at: 8, amp: 16, axis: 'x', ms: 60 }, { at: 8, amp: 6, ms: 60 }], seed: 11 });
    expect(hits).toHaveLength(0);
    expect(det.status().rejected.lateral).toBe(1);
  });

  it('ignora logo depois de um toque na tela', () => {
    run(det, { events: pothole(8), touchAt: 7 });
    expect(hits).toHaveLength(0);
  });

  it('em estrada de terra (vibração alta) só pega impactos fora do normal', () => {
    run(det, { secs: 30, noise: 1.6 });
    expect(hits).toHaveLength(0);
    run(det, { secs: 14, noise: 1.6, events: [{ at: 10, amp: 22, ms: 60 }], seed: 9 });
    expect(hits.length).toBe(1);
  });

  it('não marca buraco em cima de lombada conhecida', () => {
    det = new PotholeDetector({ onDetect: (e) => hits.push(e), nearBump: () => true });
    run(det, { events: pothole(8) });
    expect(hits).toHaveLength(0);
    expect(det.status().rejected.lombada).toBe(1);
  });

  it('classifica a pista pela vibração', () => {
    const segs = [];
    const d1 = new PotholeDetector({ onRough: (s) => segs.push(s) });
    run(d1, { secs: 40, noise: 0.25, speed: 80 });
    expect(segs.length).toBeGreaterThan(2);
    expect(segs.every((s) => s.rating === 'boa')).toBe(true);
    const segs2 = [];
    const d2 = new PotholeDetector({ onRough: (s) => segs2.push(s) });
    run(d2, { secs: 40, noise: 2.6, speed: 80, seed: 5 });
    expect(segs2.filter((s) => s.rating === 'ruim').length).toBeGreaterThan(segs2.length / 2);
  });
});

describe('confirmação dos buracos', () => {
  it('vira "confirmado" quando sentido de novo em outra passagem', () => {
    const list = [];
    const ev = { t: 1e12, coord: [-50, -15], heading: 90, peakG: 1, confidence: 0.8, pair: true };
    expect(storeDetection(ev, list).item.status).toBe('suspeito');
    // mesma passagem (5 s depois): não conta
    expect(storeDetection({ ...ev, t: ev.t + 5000 }, list).confirmedNow).toBe(false);
    // outra passagem, 8 m de diferença
    const r = storeDetection({ ...ev, t: ev.t + 3600e3, coord: [-50.00007, -15] }, list);
    expect(r.confirmedNow).toBe(true);
    expect(list).toHaveLength(1);
    // sentido contrário é outro buraco (outra faixa)
    storeDetection({ ...ev, t: ev.t + 7200e3, heading: 270 }, list);
    expect(list).toHaveLength(2);
  });
});
