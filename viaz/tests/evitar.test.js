import { describe, it, expect } from 'vitest';
import { decodePolyline, valhallaToOsrm, normalizeOsrm, valhallaCalibrated, avoidCheck } from '../src/services/routing.js';
import { buildTripAlertItems } from '../src/services/navigation.js';
import { destination } from '../src/lib/geo.js';

// codifica no formato do Valhalla (polyline de 6 casas), para montar respostas de teste
function encode(coords, precision = 6) {
  const f = 10 ** precision;
  let out = '', plat = 0, plon = 0;
  const enc = (v) => { v = v < 0 ? ~(v << 1) : v << 1; let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [lon, lat] of coords) {
    const la = Math.round(lat * f), lo = Math.round(lon * f);
    out += enc(la - plat) + enc(lo - plon);
    plat = la; plon = lo;
  }
  return out;
}

describe('rotas que evitam pedágio, balsa e terra (Valhalla)', () => {
  const start = [-46.33, -23.96];
  const pts = [0, 2000, 4000, 6000, 8000].map((d) => destination(start, 90, d));

  it('decodifica a geometria', () => {
    const back = decodePolyline(encode(pts));
    expect(back).toHaveLength(5);
    expect(back[3][0]).toBeCloseTo(pts[3][0], 5);
    expect(back[3][1]).toBeCloseTo(pts[3][1], 5);
  });

  it('converte as manobras para instruções em português e marca balsa, pedágio e terra', () => {
    const trip = {
      summary: { length: 8, time: 900 },
      legs: [{
        shape: encode(pts),
        maneuvers: [
          { type: 1, street_names: ['Rua Bahia'], bearing_after: 90, length: 2, time: 200, begin_shape_index: 0, end_shape_index: 1 },
          { type: 10, street_names: ['BR-101', 'Rodovia Rio-Santos'], length: 2, time: 120, begin_shape_index: 1, end_shape_index: 2, toll: true },
          { type: 28, street_names: ['Balsa Santos - Guarujá'], length: 2, time: 480, begin_shape_index: 2, end_shape_index: 3, ferry: true },
          { type: 15, street_names: ['Estrada do Pântano'], length: 2, time: 100, begin_shape_index: 3, end_shape_index: 4, rough: true },
          { type: 4, length: 0, time: 0, begin_shape_index: 4, end_shape_index: 4 },
        ],
      }],
    };
    const r = normalizeOsrm(valhallaToOsrm(trip), { calibrate: valhallaCalibrated, provider: 'valhalla' });
    expect(r.provider).toBe('valhalla');
    expect(r.steps.map((s) => s.text)).toEqual([
      'Siga para o leste na Rua Bahia',
      'Vire à direita na BR-101',
      'Pegue a balsa (Balsa Santos - Guarujá)',
      'Vire à esquerda na Estrada do Pântano',
      'Você chegou ao destino',
    ]);
    expect(r.hasToll).toBe(true);
    expect(r.ferries).toHaveLength(1);
    expect(r.ferries[0].duration).toBe(480); // travessia não é "calibrada"
    expect(r.ferries[0].along).toBeGreaterThan(3500);
    expect(r.unpavedDist).toBe(2000);
    expect(avoidCheck(r, { avoidTolls: true, avoidFerries: true, avoidUnpaved: true })).toEqual(['pedágio', 'balsa', 'estrada de terra']);
    expect(avoidCheck(r, {})).toEqual([]);
  });

  it('calibra o tempo só em trecho longo de estrada', () => {
    expect(valhallaCalibrated(10000, 10000 / (60 / 3.6))).toBeCloseTo(10000 / (80.4 / 3.6), 0);
    expect(valhallaCalibrated(1000, 100)).toBe(100);
    expect(valhallaCalibrated(10000, 10000 / (40 / 3.6))).toBeCloseTo(10000 / (40 / 3.6), 3);
  });

  it('avisa a balsa por voz antes de chegar', () => {
    const items = buildTripAlertItems({ ferries: [{ id: 'f1', along: 5000, coord: start, duration: 900, name: 'Balsa Santos - Guarujá' }] });
    expect(items[0].kind).toBe('ferry');
    expect(items[0].voice).toBe('Balsa à frente, Balsa Santos - Guarujá. Travessia de cerca de 15 minutos, fora a espera.');
  });
});
