// Monta as camadas GeoJSON exibidas no mapa.

import { poiIcon, radarIcon } from './components/mapIcons.js';
import { REPORT_TYPES } from './services/reports.js';
import { isExactPrice } from './services/anp.js';
import { fmtPriceShort, fmtClock } from './lib/format.js';
import { STOP_TYPES } from './services/itinerary.js';
import { sliceByDistance } from './lib/geo.js';

const FC = (features) => ({ type: 'FeatureCollection', features });
const pt = (coord, props) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: coord }, properties: props });
const line = (coords, props) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: props });

const SEG_COLOR = { terra: '#a16207', ruim: '#dc2626', obra: '#ca8a04' };
const TRAFFIC_COLOR = ['#16a34a', '#f59e0b', '#f97316', '#dc2626', '#7f1d1d'];

/** Cor do preço: verde (mais barato), amarelo, vermelho (mais caro). */
function priceColor(p, sorted) {
  if (!sorted.length) return '#0b9e6f';
  const rank = sorted.findIndex((x) => x >= p) / Math.max(1, sorted.length - 1);
  return rank <= 0.33 ? '#0b9e6f' : rank <= 0.66 ? '#d97706' : '#dc2626';
}

export function buildMapData({ routes, selectedId, navigating, insights, fuel, show, origin, destination, stops, plan, hotspots = [], itinStops = [] }) {
  const sel = routes.find((r) => r.id === selectedId);
  const visible = navigating ? (sel ? [sel] : []) : routes;
  const routeFeatures = visible.map((r) => line(r.coords, { id: r.id, sel: r.id === selectedId, z: r.id === selectedId ? 2 : 1, color: r.color || '#ff9f1a' }));

  const segs = [];
  const points = [];
  const ins = sel ? insights.get(sel.id) : null;
  if (sel && ins) {
    for (const t of sel.traffic || []) {
      if (t.level < 1) continue;
      segs.push(line(sliceByDistance(sel.coords, sel.cum, t.from, t.to), { kind: 'traffic', color: TRAFFIC_COLOR[Math.min(4, t.level)] }));
    }
    const f = ins.features;
    if (f && show.roads) for (const s of f.roadSegs) segs.push(line(s.coords, { kind: s.kind, color: SEG_COLOR[s.kind] || '#dc2626', id: s.id }));
    // balsas: travessia tracejada e ícone no embarque
    if (show.roads !== false) {
      for (const fe of sel.ferries || []) {
        segs.push(line(sliceByDistance(sel.coords, sel.cum, fe.along, fe.along + (fe.length || 0)), { kind: 'ferry', color: '#0369a1', id: fe.id }));
        points.push(pt(fe.coord, { id: fe.id, kind: 'ferry', grp: 'top', icon: poiIcon('⛴️', '#0369a1', fe.duration ? `${Math.max(5, Math.round(fe.duration / 60))} min` : ''), rank: 1 }));
      }
    }

    const planIds = new Set((plan?.stops || []).map((s) => s.station.id));
    if (show.stations) {
      const stations = ins.stations || f?.stations || [];
      const exactPrices = stations.map((s) => s.prices?.[fuel]).filter((p) => p > 0).sort((a, b) => a - b);
      for (const s of stations) {
        const price = s.prices?.[fuel];
        const exact = isExactPrice(s.priceSource?.[fuel]);
        const label = price ? (exact ? '' : '~') + fmtPriceShort(price) : '';
        const inPlan = planIds.has(s.id);
        const color = inPlan ? '#1d1f26' : price ? priceColor(price, exactPrices) : '#64748b';
        points.push(pt(s.coord, {
          id: s.id, kind: 'station', grp: inPlan ? 'top' : 'mid',
          icon: poiIcon(inPlan ? '⛽' : '⛽', color, inPlan ? `★ ${label}` : label),
          rank: inPlan ? 0 : (price || 99) * (exact ? 1 : 1.02),
        }));
      }
    }
    // radares e pedágios oficiais (ANTT) aparecem mesmo se o OpenStreetMap não carregou
    if (show.cameras) for (const c of ins.cameras || f?.cameras || []) points.push(pt(c.coord, { id: c.id, kind: 'camera', grp: 'cam', icon: radarIcon(c.maxspeed), rank: 1 }));
    if (show.tolls) for (const t of ins.tollPlazas || f?.tolls || []) points.push(pt(t.coord, { id: t.id, kind: 'toll', grp: 'mid', icon: poiIcon('💰', t.charged === false ? '#9ca3af' : '#7c3aed', ''), rank: 2 }));
    if (f) {
      if (show.stations !== false) for (const b of f.weighbridges || []) points.push(pt(b.coord, { id: b.id, kind: 'weighbridge', grp: 'low', icon: poiIcon('⚖️', '#475569', ''), rank: 4 }));
      if (show.bumps) for (const b of f.bumps) points.push(pt(b.coord, { id: b.id, kind: 'bump', grp: 'low', icon: poiIcon('⛰️', '#a16207', ''), rank: 5 }));
      if (show.hazards) for (const h of f.hazards) points.push(pt(h.coord, { id: h.id, kind: 'hazard', grp: 'low', icon: poiIcon('⚠️', '#ca8a04', ''), rank: 6 }));
      if (show.roads) for (const s of f.roadSegs) points.push(pt(s.coord, { id: s.id, kind: 'road', grp: 'mid', icon: poiIcon(s.kind === 'obra' ? '🚧' : s.kind === 'terra' ? '🟫' : '🪨', SEG_COLOR[s.kind] || '#dc2626', ''), rank: 3 }));
    }
    if (show.danger !== false) {
      for (const h of hotspots) {
        segs.push(line(sliceByDistance(sel.coords, sel.cum, h.along, h.to), { kind: 'danger', color: '#e11d48', id: h.id }));
        points.push(pt(h.coord, { id: h.id, kind: 'danger', grp: 'mid', icon: poiIcon('⚠️', '#e11d48', `${h.mortos}†`), rank: 2 }));
      }
    }
    for (const st of show.plan === false ? [] : itinStops) {
      if (!st.coord) continue;
      const icon = st.types.map((t) => STOP_TYPES[t].icon).slice(0, 2).join('');
      points.push(pt(st.coord, { id: st.id, kind: 'plan', grp: 'top', icon: poiIcon(icon, '#1d1f26', fmtClock(st.arrive)), rank: 0 }));
    }
    if (show.reports) {
      for (const r of ins.reports || []) {
        const def = REPORT_TYPES[r.type];
        if (def) points.push(pt(r.coord, { id: r.id, kind: 'report', grp: def.camera ? 'cam' : 'top', icon: def.camera ? radarIcon('', r.type === 'radar_movel' ? 'movel' : '') : poiIcon(def.icon, def.color, ''), rank: def.camera ? 0 : 1 }));
      }
    }
  }

  const marks = [];
  if (origin) marks.push(pt(origin, { icon: 'pin|A|#0b9e6f', kind: 'origin' }));
  (stops || []).forEach((s, i) => marks.push(pt(s.coord, { icon: `pin|${i + 1}|#f59e0b`, kind: 'stop' })));
  if (destination) marks.push(pt(destination, { icon: 'pin|B|#d93025', kind: 'destination' }));

  return { routes: FC(routeFeatures), segs: FC(segs), points: FC(points), marks: FC(marks) };
}
