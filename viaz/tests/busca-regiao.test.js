import { describe, it, expect, beforeEach } from 'vitest';
import { createNearResolver, rememberRegion, lastRegion } from '../src/lib/searchArea.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const CG = [-54.6201, -20.4428];

function setup({ coord = null, map = null, blocked = false, region = null, waitMs = 300, waitWithRegionMs = 100 } = {}) {
  const st = { coord, map, blocked, region, starts: 0 };
  const near = createNearResolver({
    getCoord: () => st.coord,
    getMapCenter: () => st.map,
    startGps: () => { st.starts++; },
    gpsBlocked: () => st.blocked,
    region: () => st.region,
    waitMs, waitWithRegionMs, step: 10,
  });
  return { st, near };
}

describe('em volta de onde a busca procura', () => {
  beforeEach(() => mem.clear());

  it('usa o GPS quando já tem posição', () => {
    const { st, near } = setup({ coord: CG, region: [1, 1] });
    expect(near()).toEqual(CG);
    expect(st.starts).toBe(0);
  });

  it('sem GPS, usa o pedaço do mapa que a pessoa está vendo', () => {
    const { st, near } = setup({ map: [-46.6, -23.5] });
    expect(near()).toEqual([-46.6, -23.5]);
    expect(st.starts).toBe(0);
  });

  it('liga o GPS e espera a posição chegar', async () => {
    const { st, near } = setup();
    const p = near();
    expect(st.starts).toBe(1);
    expect(p).toBeInstanceOf(Promise);
    expect(near()).toBe(p); // várias buscas seguidas esperam a mesma posição
    setTimeout(() => { st.coord = CG; }, 40);
    expect(await p).toEqual(CG);
  });

  it('se o GPS não responde, usa a última região guardada', async () => {
    const { st, near } = setup({ region: [-54.62, -20.44] });
    expect(await near()).toEqual([-54.62, -20.44]);
    // depois de desistir uma vez, não faz a pessoa esperar de novo
    const t = Date.now();
    expect(near()).toEqual([-54.62, -20.44]);
    expect(Date.now() - t).toBeLessThan(20);
    // e o GPS que chegar depois passa na frente
    st.coord = CG;
    expect(near()).toEqual(CG);
  });

  it('localização bloqueada: não espera, usa a região (ou nada)', () => {
    const { st, near } = setup({ blocked: true, region: [-54.62, -20.44] });
    expect(near()).toEqual([-54.62, -20.44]);
    expect(st.starts).toBe(0);
    const b = setup({ blocked: true });
    expect(b.near()).toBe(null);
  });

  it('sem GPS e sem região, termina em null depois da espera', async () => {
    const { near } = setup({ waitMs: 50 });
    expect(await near()).toBe(null);
  });

  it('guarda só a região aproximada (~1 km) no aparelho', () => {
    expect(lastRegion()).toBe(null);
    rememberRegion([-54.58423, -20.46351]);
    expect(lastRegion()).toEqual([-54.58, -20.46]);
    rememberRegion([-54.58401, -20.46349]); // mesma região: nada muda
    expect(lastRegion()).toEqual([-54.58, -20.46]);
    rememberRegion([-46.63, -23.55]);
    expect(lastRegion()).toEqual([-46.63, -23.55]);
    rememberRegion(null);
    rememberRegion([NaN, 1]);
    expect(lastRegion()).toEqual([-46.63, -23.55]);
  });
});
