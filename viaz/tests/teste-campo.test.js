import { describe, it, expect, vi, afterEach } from 'vitest';
import { calculateRoutes } from '../src/services/routing.js';
import { logDiag, getDiag, clearDiag, buildReport, whatsappLink } from '../src/services/diag.js';
import { destination } from '../src/lib/geo.js';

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

const start = [-54.62, -20.46];
const pts = [0, 10000, 20000, 30000].map((d) => destination(start, 0, d));
const trip = {
  summary: { length: 30, time: 1500 },
  legs: [{
    shape: encode(pts),
    maneuvers: [
      { type: 1, street_names: ['BR-163'], bearing_after: 0, length: 30, time: 1500, begin_shape_index: 0, end_shape_index: 3 },
      { type: 4, length: 0, time: 0, begin_shape_index: 3, end_shape_index: 3 },
    ],
  }],
};
const json = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

afterEach(() => { vi.unstubAllGlobals(); clearDiag(); });

describe('servidor de rotas fora do ar', () => {
  it('se o OSRM cair, usa o Valhalla e registra a falha no diagnóstico', async () => {
    const calls = [];
    vi.stubGlobal('fetch', (url) => {
      const u = String(url);
      calls.push(new URL(u).host);
      if (u.includes('project-osrm')) return json({ message: 'down' }, 503);
      if (u.includes('valhalla')) return json({ trip });
      return json({}, 404);
    });
    const routes = await calculateRoutes({ origin: pts[0], destination: pts[3] });
    expect(routes).toHaveLength(1);
    expect(routes[0].provider).toBe('valhalla');
    expect(calls.filter((h) => h.includes('osrm'))).toHaveLength(2); // uma nova tentativa, depois desiste
    expect(getDiag().some((e) => e.k === 'rede' && e.m.includes('router.project-osrm.org'))).toBe(true);
  });

  it('se os dois caírem, a mensagem é clara', async () => {
    vi.stubGlobal('fetch', () => json({}, 503));
    await expect(calculateRoutes({ origin: pts[0], destination: pts[3] })).rejects.toThrow(/servidores de rota não responderam/);
  });
});

describe('relato dos testadores', () => {
  it('junta repetições e monta a mensagem com os dados técnicos', () => {
    logDiag('rede', 'overpass-api.de: Erro 504');
    logDiag('rede', 'overpass-api.de: Erro 504');
    logDiag('erro', 'travou: x is undefined');
    const d = getDiag();
    expect(d).toHaveLength(2);
    expect(d[0].n).toBe(2);
    const txt = buildReport({ kind: 'Problema', text: 'O radar avisou tarde', trip: 'CG → Dourados · 224 km', gps: 'precisão ±8 m', settings: { voiceMode: 'alertas', avoidTolls: true } });
    expect(txt).toMatch(/^\*VIAZ — Problema\*\nO radar avisou tarde/);
    expect(txt).toContain('Versão: ');
    expect(txt).toContain('Rota: CG → Dourados');
    expect(txt).toContain('voz alertas');
    expect(txt).toContain('evitar pedágio');
    expect(txt).toContain('rede: overpass-api.de: Erro 504 (×2)');
    expect(buildReport({ text: 'oi', withTech: false })).toBe('*VIAZ — Problema*\noi');
  });

  it('link do WhatsApp com ou sem número', () => {
    expect(whatsappLink('olá mundo', '+55 (67) 99999-0000')).toBe('https://wa.me/5567999990000?text=ol%C3%A1%20mundo');
    expect(whatsappLink('x')).toBe('https://wa.me/?text=x');
  });
});
