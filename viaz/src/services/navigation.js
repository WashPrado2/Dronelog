// Motor de navegação: acompanha a posição na rota, próximas manobras, voz,
// tempo restante, desvio de rota e alertas estilo detector de radar.

import { LineIndex, nearestOnLine, pointAtDistance, haversine, bearing } from '../lib/geo.js';
import { speakDist } from '../lib/format.js';
import { voiceFor, pela } from './instructions.js';
import { REPORT_TYPES } from './reports.js';
import { cameraLabel } from './radars.js';

/** Junta radares, lombadas, pedágios, trechos ruins e alertas da comunidade em uma lista ao longo da rota. */
export function buildAlertItems(features, reports = [], extra = []) {
  const items = [...extra];
  if (features) {
    for (const c of features.cameras || []) items.push({ id: c.id, kind: 'camera', along: c.along, coord: c.coord, limit: c.maxspeed, ...cameraLabel(c), alertDist: 600, source: c.source });
    for (const b of features.bumps || []) items.push({ id: b.id, kind: 'bump', along: b.along, coord: b.coord, label: 'Lombada', voice: 'Lombada', alertDist: 250 });
    for (const t of features.tolls || []) items.push({ id: t.id, kind: 'toll', along: t.along, coord: t.coord, label: t.name || 'Pedágio', voice: 'Pedágio', alertDist: 1500 });
    for (const h of features.hazards || []) items.push({ id: h.id, kind: 'hazard', along: h.along, coord: h.coord, label: h.label, voice: h.label, alertDist: 500 });
    for (const s of features.roadSegs || []) items.push({ id: s.id, kind: 'road', along: s.from, coord: s.coord, label: s.label, voice: `${s.label} por ${speakDist(s.length)}`, alertDist: 1000, length: s.length });
  }
  for (const r of reports) {
    const def = REPORT_TYPES[r.type];
    if (!def) continue;
    items.push({
      id: r.id, kind: def.camera ? 'camera' : 'report', type: r.type, along: r.along, coord: r.coord,
      label: def.label, voice: def.voice, alertDist: def.alertDist, limit: r.speedLimit || null, report: r,
    });
  }
  return items.sort((a, b) => a.along - b.along);
}

/** Distâncias para avisar a manobra conforme a velocidade. */
function promptPlan(speedKmh) {
  if (speedKmh > 80) return [2000, 800, 200];
  if (speedKmh > 45) return [1000, 400, 100];
  return [400, 150, 40];
}

export class NavigationEngine {
  constructor(route, { items = [], speedLimits = null, settings = {}, durationFactor = 1, onEvent = () => {} } = {}) {
    this.onEvent = onEvent;
    this.settings = { tolerance: 7, alertCameras: true, alertBumps: true, alertReports: true, alertRoad: true, alertTolls: true, ...settings };
    this.speedLimits = speedLimits;
    this.durationFactor = durationFactor;
    this.setRoute(route, items);
  }

  setRoute(route, items = this.items || []) {
    this.route = route;
    this.index = new LineIndex(route.coords, route.cum);
    this.total = route.geomDistance;
    // distância exibida: a do roteador (mais fiel à estrada) proporcional ao trecho percorrido na geometria
    const ratio = route.distance && route.geomDistance ? route.distance / route.geomDistance : 1;
    this.distScale = Math.min(1.5, Math.max(0.8, ratio || 1));
    this.items = items;
    // tempo acumulado no início de cada manobra
    this.stepTime = [];
    let t = 0;
    for (const s of route.steps) { this.stepTime.push(t); t += s.duration || 0; }
    this.totalTime = t || route.duration;
    this.lastIdx = 0;
    this.along = 0;
    this.offCount = 0;
    this.spoken = new Map(); // stepIndex -> Set(threshold)
    this.alerted = new Set();
    this.passed = new Set();
    this.lastOverBeep = 0;
    this.overCount = 0;
    this.lastStepIdx = -1;
    this.arrived = false;
  }

  setItems(items) { this.items = items; }

  stepIndexAt(along) {
    const st = this.route.steps;
    let i = 0;
    while (i + 1 < st.length && st[i + 1].startDist <= along + 1) i++;
    return i;
  }

  remainingTime(along, stepIdx) {
    const st = this.route.steps;
    const s = st[stepIdx];
    const next = st[stepIdx + 1];
    const span = next ? next.startDist - s.startDist : this.total - s.startDist;
    const frac = span > 0 ? Math.min(1, Math.max(0, (along - s.startDist) / span)) : 0;
    const elapsed = this.stepTime[stepIdx] + frac * (s.duration || 0);
    return Math.max(0, (this.totalTime - elapsed) * this.durationFactor);
  }

  /** pos: { coord: [lon, lat], speed (m/s ou null), heading, accuracy, timestamp } */
  update(pos) {
    const route = this.route;
    const speedKmh = pos.speed != null && pos.speed >= 0 ? pos.speed * 3.6 : null;

    // 1) encaixa a posição na rota (primeiro perto da última posição conhecida)
    let snap = nearestOnLine(pos.coord, route.coords, route.cum, this.lastIdx - 30, this.lastIdx + 1500);
    if (!snap || snap.dist > 60) {
      const g = this.index.nearest(pos.coord, 500);
      if (g && (!snap || g.dist < snap.dist)) snap = g;
    }
    const tol = Math.max(40, Math.min(120, (pos.accuracy || 20) * 1.5));
    const off = !snap || snap.dist > tol;
    this.offCount = off ? this.offCount + 1 : 0;
    if (snap && !off) {
      // não deixa "voltar" na rota por ruído do GPS
      if (snap.along >= this.along - 30 || snap.along < this.along - 2000) {
        this.lastIdx = snap.index;
        this.along = snap.along;
      }
    }
    const along = this.along;
    const offRoute = this.offCount >= 3;
    if (offRoute && this.offCount === 3) this.onEvent({ type: 'offroute', pos });

    // 2) manobras
    const stepIdx = this.stepIndexAt(along);
    const steps = route.steps;
    const next = steps[stepIdx + 1] || null;
    const distToManeuver = next ? Math.max(0, next.startDist - along) : Math.max(0, this.total - along);
    if (stepIdx !== this.lastStepIdx) {
      this.lastStepIdx = stepIdx;
      // depois de uma manobra, se a próxima está longe, diz por quanto tempo seguir
      if (next && distToManeuver > 5000 && !this.spoken.get(`long-${stepIdx}`)) {
        this.spoken.set(`long-${stepIdx}`, true);
        const via = steps[stepIdx].name ? ` ${pela(steps[stepIdx].name)}` : '';
        this.onEvent({ type: 'voice', text: `Siga${via} por ${speakDist(distToManeuver)}` });
      }
    }
    if (next && !offRoute) {
      const plan = promptPlan(speedKmh ?? 50);
      let done = this.spoken.get(stepIdx + 1);
      if (!done) this.spoken.set(stepIdx + 1, (done = new Set()));
      // o aviso mais próximo que já cabe (manobra logo depois da outra: fala uma vez só, não "250 m" duas vezes)
      let k = -1;
      for (let i = 0; i < plan.length; i++) if (distToManeuver <= plan[i]) k = i;
      if (k >= 0 && !done.has(k)) {
        for (let j = 0; j <= k; j++) done.add(j);
        // bem em cima da manobra, sem "em 0 metros"
        const last = k === plan.length - 1 || distToManeuver < 40;
        if (last) for (let j = 0; j < plan.length; j++) done.add(j);
        this.onEvent({ type: 'voice', text: last ? next.text : voiceFor(next, speakDist(distToManeuver)), maneuver: true });
      }
    }

    // 3) chegada
    const remaining = Math.max(0, this.total - along);
    const destDist = haversine(pos.coord, route.coords[route.coords.length - 1]);
    if (!this.arrived && (remaining < 30 || destDist < 35)) {
      this.arrived = true;
      this.onEvent({ type: 'arrived' });
    }

    // 4) limite de velocidade e alertas
    this.speedLimits?.ensure(along);
    let limit = this.speedLimits?.limitAt(along) ?? null;
    let limitInferred = !!(limit && this.speedLimits?.inferredAt?.(along));
    const upcoming = [];
    let active = null;
    const s = this.settings;
    for (const it of this.items) {
      if (it.along < along - 20) {
        // passou pelo radar: um toque curto confirma
        if (it.kind === 'camera' && it.along >= along - 150 && this.alerted.has(it.id) && !this.passed.has(it.id)) {
          this.passed.add(it.id);
          this.onEvent({ type: 'camPassed', item: it });
        }
        continue;
      }
      const dist = it.along - along;
      if (dist > 5000) break;
      if (dist > (it.alertDist || 500) + 2000 && dist > 3000) continue;
      if ((it.kind === 'camera' && !s.alertCameras) || (it.kind === 'bump' && !s.alertBumps) || (it.kind === 'report' && !s.alertReports)
        || ((it.kind === 'road' || it.kind === 'ferry') && !s.alertRoad) || (it.kind === 'toll' && !s.alertTolls) || (it.kind === 'danger' && s.alertDanger === false)
        || (it.kind === 'weather' && s.alertWeather === false) || (it.kind === 'plan' && s.alertPlan === false)) continue;
      const sp = (speedKmh ?? 60) / 3.6;
      // radar: avisa ~25 s antes (300 m a 1 km, conforme a velocidade), como os detectores de radar
      const alertDist = it.kind === 'camera' ? Math.min(1000, Math.max(300, sp * 25)) : it.kind === 'bump' ? Math.min(400, Math.max(150, sp * 10)) : it.alertDist || 500;
      // limite no radar: o do próprio radar; senão o da via no ponto do radar
      const camLimit = it.kind === 'camera' ? it.limit || this.speedLimits?.limitAt(it.along) || null : null;
      upcoming.push({ ...it, dist, ...(camLimit ? { limit: camLimit } : {}) });
      if (dist <= alertDist && dist >= -20) {
        if (!active) active = { ...it, dist, ...(camLimit ? { limit: camLimit } : {}) };
        if (!this.alerted.has(it.id)) {
          this.alerted.add(it.id);
          let tail = '';
          if (camLimit) {
            tail = `. Limite ${camLimit}`;
            if (speedKmh != null && speedKmh > camLimit + (s.tolerance ?? 7)) tail += '. Reduza a velocidade';
          }
          this.onEvent({ type: 'alert', item: it, dist, text: it.noDist ? it.voice : `${it.voice} a ${speakDist(Math.max(50, dist))}${tail}` });
        }
      }
    }
    if (active?.kind === 'camera' && active.limit) { limit = active.limit; limitInferred = false; }
    const over = limit != null && speedKmh != null && speedKmh > limit + (s.tolerance ?? 7);
    // GPS às vezes dá um pico: confirma com 2 leituras seguidas (ou 1 se for bem acima)
    this.overCount = over ? this.overCount + 1 : 0;
    const overLimit = over && (this.overCount >= 2 || speedKmh > limit + (s.tolerance ?? 7) + 12);
    if (overLimit) {
      const now = pos.timestamp || Date.now();
      const gap = active?.kind === 'camera' ? 1500 : 5000;
      if (now - this.lastOverBeep > gap) {
        this.lastOverBeep = now;
        this.onEvent({ type: 'overspeed', limit, speed: speedKmh, camera: active?.kind === 'camera' });
      }
    }

    const remainingTime = this.remainingTime(along, stepIdx);
    // direção da estrada logo à frente (mais estável que a bússola do GPS para girar a seta e o mapa)
    let roadBearing = null;
    if (snap && !off) {
      const a = pointAtDistance(route.coords, route.cum, Math.max(0, along - 8)).point;
      const b = pointAtDistance(route.coords, route.cum, Math.min(this.total, along + 30)).point;
      if (a && b && haversine(a, b) > 5) roadBearing = bearing(a, b);
    }
    return {
      roadBearing,
      along, remaining: remaining * this.distScale, remainingTime, eta: new Date(Date.now() + remainingTime * 1000),
      distToRoute: snap ? snap.dist : null, offRoute, snapped: snap && !off ? snap.point : pos.coord,
      stepIdx, step: steps[stepIdx], next, after: steps[stepIdx + 2] || null, distToManeuver,
      speedKmh, limit, limitInferred, overLimit, upcoming, active, arrived: this.arrived,
      progress: this.total ? along / this.total : 0,
    };
  }
}

/** Simula o carro andando pela rota (para testar o app em casa). */
export class RouteSimulator {
  constructor(route, { multiplier = 4, startAlong = 0 } = {}) {
    this.route = route;
    this.multiplier = multiplier;
    this.along = startAlong;
    this.timer = null;
    this.speed = 0;
  }

  speedAt(along) {
    const st = this.route.steps;
    let i = 0;
    while (i + 1 < st.length && st[i + 1].startDist <= along) i++;
    const s = st[i];
    const v = s && s.duration > 0 ? s.distance / s.duration : 14;
    return Math.min(31, Math.max(6, v)); // entre ~20 e ~110 km/h
  }

  start(onPosition) {
    this.stop();
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const target = this.speedAt(this.along);
      this.speed += (target - this.speed) * Math.min(1, dt * 0.8);
      this.along = Math.min(this.route.geomDistance, this.along + this.speed * dt * this.multiplier);
      const p = pointAtDistance(this.route.coords, this.route.cum, this.along);
      onPosition({ coord: p.point, speed: this.speed, heading: p.bearing, accuracy: 5, timestamp: Date.now(), simulated: true });
      if (this.along >= this.route.geomDistance) this.stop();
    }, 500);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

const TYPE_PT = { fuel: 'abastecer', meal: 'refeição', rest: 'pausa', sleep: 'pernoite' };

/**
 * Alertas da viagem além dos do mapa: trechos perigosos (PRF), clima ruim, paradas do copiloto,
 * balanças e restrições (caminhão) e trechos sem sinal.
 */
export function buildTripAlertItems({ safety, weatherWarnings = [], weatherFrom = 0, itinerary, weighbridges = [], conflicts = [], noSignal = [], ferries = [] } = {}) {
  const items = [];
  for (const f of ferries) {
    const min = Math.max(5, Math.round((f.duration || 0) / 60 / 5) * 5);
    items.push({
      id: f.id, kind: 'ferry', along: f.along, coord: f.coord, label: f.name || 'Balsa', icon: '⛴️',
      voice: `Balsa à frente${f.name ? `, ${f.name}` : ''}. Travessia de cerca de ${min} minutos, fora a espera.`, alertDist: 3000, noDist: true,
    });
  }
  for (const h of safety?.hotspots || []) {
    items.push({
      id: h.id, kind: 'danger', along: h.along, coord: h.coord, label: `Trecho perigoso: ${h.what}`, length: h.length,
      voice: `Atenção: trecho com muitos acidentes nos próximos ${speakDist(Math.max(1000, h.length))}. ${h.tip}`, alertDist: 1200, noDist: true,
    });
  }
  for (const w of weatherWarnings) {
    // chuva já no começo (ou onde você está agora): avisa logo, não fica para trás
    const at = Math.max(weatherFrom, w.from - 15000);
    items.push({
      id: `wx-${Math.round(w.from)}`, kind: 'weather', along: at, coord: w.points[0].coord, icon: w.icon,
      label: w.now || w.from <= weatherFrom + 15000 ? `${w.text} agora` : `${w.text} à frente`,
      voice: `${w.say || `Previsão de ${w.text.toLowerCase()} nos próximos quilômetros`}. Reduza a velocidade, aumente a distância e acenda os faróis.`, alertDist: 3000, noDist: true,
    });
  }
  for (const st of itinerary?.stops || []) {
    const what = st.types.map((t) => TYPE_PT[t]).join(' e ');
    items.push({ id: `plan-${st.id}`, kind: 'plan', along: st.along, coord: st.coord, label: `Parada: ${what}`, voice: `Parada planejada, ${what}, ${st.place?.name ? 'em ' + st.place.name.split(' — ')[0] : 'à frente'}`, alertDist: 3000, stop: st });
  }
  for (const b of weighbridges) items.push({ id: b.id, kind: 'weighbridge', along: b.along, coord: b.coord, label: b.name || 'Balança', voice: 'Balança à frente', alertDist: 2000 });
  for (const c of conflicts) items.push({ id: `rx-${c.id}`, kind: 'restriction', along: c.along, coord: c.coord, label: c.why, voice: `Atenção: ${c.why}`, alertDist: 3000 });
  for (const s of noSignal) items.push({ id: `ns-${Math.round(s.from)}`, kind: 'nosignal', along: s.from, coord: null, label: 'Pode ficar sem sinal', voice: `Trecho com provável falta de sinal pelos próximos ${speakDist(s.length)}. A rota continua funcionando.`, alertDist: 2500, length: s.length, noDist: true });
  return items;
}
