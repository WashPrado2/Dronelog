// Modo caminhoneiro: tipos de caminhão, pedágio por eixo, restrições de altura/peso
// e o controle da jornada (Lei 13.103/2015) enquanto você dirige.

import { load, save } from '../lib/storage.js';
import { LAWS } from './itinerary.js';

/** Dados típicos de cada tipo de caminhão (o motorista ajusta para o seu). */
export const TRUCK_TYPES = {
  toco: { label: 'Toco (2 eixos)', axles: 2, weight: 16, height: 3.8, length: 9 },
  truck: { label: 'Truck (3 eixos)', axles: 3, weight: 23, height: 4.2, length: 12 },
  carreta: { label: 'Carreta (5 eixos)', axles: 5, weight: 41.5, height: 4.4, length: 18.6 },
  carreta6: { label: 'Carreta LS (6 eixos)', axles: 6, weight: 48.5, height: 4.4, length: 18.6 },
  bitrem: { label: 'Bitrem (7 eixos)', axles: 7, weight: 57, height: 4.4, length: 19.8 },
  rodotrem: { label: 'Rodotrem (9 eixos)', axles: 9, weight: 74, height: 4.4, length: 30 },
};

/** Tipo de uso do veículo para as regras: carro, moto, caminhão ou ônibus. */
export const vehicleKind = (v) => v?.kind || (['caminhao', 'carreta'].includes(v?.preset) ? 'caminhao' : v?.preset === 'moto' ? 'moto' : 'carro');
export const isTruck = (v) => vehicleKind(v) === 'caminhao';

/**
 * Multiplicador da tarifa de pedágio (padrão ANTT): carro = 1, moto = 0,5,
 * veículos comerciais pagam por eixo. Eixo suspenso de caminhão vazio não paga (Lei 13.103/2015, art. 17).
 */
export function tollMultiplier(v) {
  const kind = vehicleKind(v);
  if (kind === 'moto') return 0.5;
  if (kind === 'caminhao' || kind === 'onibus') {
    const axles = Math.max(2, (v.axles || 2) - (v.suspendedAxles || 0));
    return axles;
  }
  return 1;
}

/** Tarifa média de referência por praça para carro (ajustável em Ajustes). */
export const DEFAULT_TOLL_FARE = 9;

export function tollEstimate(count, v, fare = DEFAULT_TOLL_FARE) {
  const mult = tollMultiplier(v);
  return { count, fare, mult, cost: count * fare * mult };
}

/** Converte valores de restrição do OpenStreetMap: "4.5", "4,5 m", "4.5 t", "14'6\"". */
export function parseMeasure(v) {
  if (v == null) return null;
  const s = String(v).trim().toLowerCase().replace(',', '.');
  if (/none|default|unsigned|no/.test(s)) return null;
  const ft = s.match(/^(\d+)'\s*(\d+)?"?$/);
  if (ft) return Math.round(((+ft[1]) * 0.3048 + (+(ft[2] || 0)) * 0.0254) * 100) / 100;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(m|t|st|lbs|kg)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (m[2] === 'kg') return n / 1000;
  if (m[2] === 'lbs') return n * 0.000453592;
  if (m[2] === 'st') return n * 0.907;
  return n;
}

/** Restrições da rota que o caminhão não atende. */
export function restrictionConflicts(restrictions = [], v) {
  if (!isTruck(v)) return [];
  const out = [];
  for (const r of restrictions) {
    if (r.maxheight && v.height && v.height > r.maxheight) out.push({ ...r, why: `altura máxima ${fmt(r.maxheight)} m (seu caminhão: ${fmt(v.height)} m)` });
    else if (r.maxweight && v.weight && v.weight > r.maxweight) out.push({ ...r, why: `peso máximo ${fmt(r.maxweight)} t (seu caminhão: ${fmt(v.weight)} t)` });
    else if (r.hgv === 'no') out.push({ ...r, why: 'proibido para caminhões' });
  }
  return out;
}
const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

// ---------------------------------------------------------------- jornada (direção contínua e descanso)

/**
 * Acompanha quanto tempo você está dirigindo sem pausa e desde o último descanso longo.
 * Parado (abaixo de 5 km/h) conta como descanso; paradas curtas somam até completar a pausa.
 * Funciona enquanto o app está aberto e fica salvo no aparelho.
 */
export class DriverLog {
  constructor({ kind = 'carro', restEvery = 2, now = Date.now(), persist = true } = {}) {
    this.kind = kind;
    this.law = LAWS[kind] || null;
    this.limit = this.law ? this.law.maxCont : restEvery * 3600;
    this.breakNeed = this.law ? this.law.breakMin : 15 * 60;
    this.persist = persist;
    const s = persist ? load('jornada', null) : null;
    Object.assign(this, { cont: 0, breakAcc: 0, day: 0, stopSince: null, lastT: null, warned: {} });
    if (s && now - s.lastT < 12 * 3600e3) {
      Object.assign(this, s);
      // app fechado por mais de 30 min: considera que foi uma pausa
      const gap = (now - s.lastT) / 1000;
      if (gap >= this.breakNeed) { this.cont = 0; this.breakAcc = 0; this.warned = {}; }
      if (gap >= 8 * 3600) this.day = 0;
    }
  }

  /** speedKmh e horário (ms) de cada posição do GPS. Retorna um aviso quando for a hora de parar. */
  update(speedKmh, t = Date.now()) {
    if (this.lastT == null) { this.lastT = t; return null; }
    const dt = Math.min(120, Math.max(0, (t - this.lastT) / 1000));
    this.lastT = t;
    let event = null;
    if (speedKmh != null && speedKmh >= 5) {
      if (this.stopSince != null) {
        const stopped = (t - this.stopSince) / 1000;
        // paradas de 5 min ou mais contam para a pausa (a lei permite fracionar)
        if (stopped >= 300) this.breakAcc += stopped;
        if (stopped >= 8 * 3600) { this.day = 0; }
        if (this.breakAcc >= this.breakNeed) { this.cont = 0; this.breakAcc = 0; this.warned = {}; event = { type: 'rested' }; }
        this.stopSince = null;
      }
      this.cont += dt;
      this.day += dt;
    } else if (this.stopSince == null) {
      this.stopSince = t;
    }
    const left = this.limit - this.cont;
    if (left <= 30 * 60 && left > 0 && !this.warned.soon) { this.warned.soon = true; event = { type: 'soon', left }; }
    if (left <= 0 && !this.warned.over) { this.warned.over = true; event = { type: 'over' }; }
    if (this.persist) this.save();
    return event;
  }

  save() {
    save('jornada', { cont: this.cont, breakAcc: this.breakAcc, day: this.day, stopSince: this.stopSince, lastT: this.lastT, warned: this.warned });
  }

  reset() { Object.assign(this, { cont: 0, breakAcc: 0, day: 0, stopSince: null, warned: {} }); if (this.persist) this.save(); }

  status() {
    return { cont: this.cont, limit: this.limit, left: this.limit - this.cont, day: this.day, law: this.law, kind: this.kind };
  }
}

/** Texto de voz para os avisos da jornada. */
export function driverLogVoice(ev, kind, limit = 2 * 3600) {
  const pro = kind === 'caminhao' || kind === 'onibus';
  if (ev.type === 'soon') {
    const min = Math.max(5, Math.round(ev.left / 60 / 5) * 5);
    return pro
      ? `Atenção: em ${min} minutos você chega ao limite de direção contínua. Pela lei, faça uma pausa de 30 minutos.`
      : `Você está dirigindo há quase ${Math.round(limit / 3600)} horas. Que tal uma pausa de 15 minutos no próximo posto?`;
  }
  if (ev.type === 'over') {
    return pro ? 'Limite de direção contínua atingido. Pare para descansar 30 minutos assim que for seguro.' : 'Hora de descansar. Pare no próximo lugar seguro.';
  }
  return null;
}
