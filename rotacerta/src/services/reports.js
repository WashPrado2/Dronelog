// Alertas da comunidade (estilo Waze): buracos, radares, polícia, acidentes, obras, animais...
// Sempre salvos no aparelho. Com Supabase configurado, são compartilhados entre todos os usuários.

import { getConfig } from '../config.js';
import { load, save } from '../lib/storage.js';
import { fetchJson } from './http.js';
import { bearing, angleDiff, LineIndex } from '../lib/geo.js';

const H = 3600e3;
export const REPORT_TYPES = {
  buraco: { label: 'Buraco', icon: '🕳️', color: '#c2410c', ttl: 45 * 24 * H, voice: 'Buraco na pista', alertDist: 350 },
  radar: { label: 'Radar fixo', icon: '📷', color: '#b91c1c', ttl: 365 * 24 * H, voice: 'Radar', alertDist: 600, camera: true },
  radar_movel: { label: 'Radar móvel', icon: '📸', color: '#dc2626', ttl: 3 * H, voice: 'Radar móvel informado', alertDist: 800, camera: true },
  policia: { label: 'Polícia / blitz', icon: '👮', color: '#1d4ed8', ttl: 2 * H, voice: 'Polícia informada', alertDist: 800 },
  acidente: { label: 'Acidente', icon: '💥', color: '#b45309', ttl: 3 * H, voice: 'Acidente à frente', alertDist: 1500 },
  transito: { label: 'Trânsito parado', icon: '🚗', color: '#9f1239', ttl: 1 * H, voice: 'Trânsito parado à frente', alertDist: 1500 },
  obra: { label: 'Obra na pista', icon: '🚧', color: '#ca8a04', ttl: 14 * 24 * H, voice: 'Obras na pista', alertDist: 800 },
  animal: { label: 'Animal na pista', icon: '🐄', color: '#65a30d', ttl: 1 * H, voice: 'Animal na pista', alertDist: 800 },
  objeto: { label: 'Objeto na pista', icon: '📦', color: '#7c3aed', ttl: 2 * H, voice: 'Objeto na pista', alertDist: 600 },
  alagamento: { label: 'Alagamento', icon: '🌊', color: '#0369a1', ttl: 6 * H, voice: 'Alagamento à frente', alertDist: 800 },
  lombada: { label: 'Lombada', icon: '⛰️', color: '#a16207', ttl: 365 * 24 * H, voice: 'Lombada', alertDist: 250 },
  neblina: { label: 'Neblina', icon: '🌫️', color: '#64748b', ttl: 4 * H, voice: 'Neblina à frente', alertDist: 1000 },
};

const LOCAL_KEY = 'reports';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function localReports() {
  const now = Date.now();
  return (load(LOCAL_KEY, []) || []).filter((r) => r.expiresAt > now && !r.removed);
}

function saveLocal(list) {
  save(LOCAL_KEY, list.slice(-3000));
}

export const sharingEnabled = () => {
  const c = getConfig();
  return !!(c.supabaseUrl && c.supabaseKey);
};

function sbHeaders() {
  const { supabaseKey } = getConfig();
  return { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, 'Content-Type': 'application/json' };
}

const fromRow = (r) => ({
  id: 'sb-' + r.id, remoteId: r.id, type: r.tipo, coord: [r.lon, r.lat], heading: r.direcao,
  createdAt: Date.parse(r.criado_em), expiresAt: Date.parse(r.expira_em), note: r.nota || '',
  confirmations: r.confirmacoes || 0, price: r.preco, fuel: r.combustivel, stationId: r.posto_id, shared: true,
});

/**
 * Cria um alerta na posição informada.
 * heading: direção do motorista (para alertar só quem vai no mesmo sentido).
 */
export async function addReport({ type, coord, heading = null, note = '', price = null, fuel = null, stationId = null, speedLimit = null }) {
  const def = REPORT_TYPES[type];
  const now = Date.now();
  const rep = {
    id: newId(), type, coord, heading, note, price, fuel, stationId, speedLimit,
    createdAt: now, expiresAt: now + (def?.ttl || 7 * 24 * H), confirmations: 0, mine: true,
  };
  saveLocal([...(load(LOCAL_KEY, []) || []), rep]);
  if (sharingEnabled()) {
    try {
      const { supabaseUrl } = getConfig();
      await fetchJson(`${supabaseUrl}/rest/v1/alertas`, {
        method: 'POST',
        headers: { ...sbHeaders(), Prefer: 'return=minimal' },
        body: JSON.stringify({
          tipo: type, lat: coord[1], lon: coord[0], direcao: heading, nota: note || null,
          expira_em: new Date(rep.expiresAt).toISOString(), preco: price, combustivel: fuel, posto_id: stationId,
          limite: speedLimit,
        }),
        timeout: 10000, retries: 1,
      }).catch(() => null);
      rep.shared = true;
    } catch { /* fica só no aparelho */ }
  }
  return rep;
}

/** Remove (ou nega: "não está mais lá") um alerta. */
export function removeReport(id) {
  const list = load(LOCAL_KEY, []) || [];
  const r = list.find((x) => x.id === id);
  if (r) r.removed = true;
  else list.push({ id, removed: true, expiresAt: Date.now() + 30 * 24 * H });
  saveLocal(list);
}

export function confirmReport(rep) {
  const list = load(LOCAL_KEY, []) || [];
  const r = list.find((x) => x.id === rep.id);
  const ext = (REPORT_TYPES[rep.type]?.ttl || H) / 2;
  if (r) { r.confirmations = (r.confirmations || 0) + 1; r.expiresAt = Math.max(r.expiresAt, Date.now() + ext); }
  saveLocal(list);
}

/** Alertas (locais + compartilhados) dentro de uma área [minLon, minLat, maxLon, maxLat]. */
export async function fetchReports(bbox, { signal } = {}) {
  const removed = new Set((load(LOCAL_KEY, []) || []).filter((r) => r.removed).map((r) => r.id));
  const local = localReports();
  let remote = [];
  if (sharingEnabled()) {
    const { supabaseUrl } = getConfig();
    const [a, b, c, d] = bbox;
    const q = `select=*&lat=gte.${b - 0.05}&lat=lte.${d + 0.05}&lon=gte.${a - 0.05}&lon=lte.${c + 0.05}&expira_em=gt.${new Date().toISOString()}&limit=5000`;
    try {
      const rows = await fetchJson(`${supabaseUrl}/rest/v1/alertas?${q}`, { headers: sbHeaders(), signal, timeout: 15000 });
      remote = (rows || []).map(fromRow);
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  const all = [...local, ...remote].filter((r) => !removed.has(r.id));
  // evita duplicar o que eu mesmo enviei
  return all.filter((r, i) => !(r.shared && !r.mine && all.some((x, j) => j !== i && x.mine && x.type === r.type && Math.abs(x.createdAt - r.createdAt) < 120000)));
}

/** Posiciona os alertas ao longo da rota, ignorando os do sentido contrário. */
export function reportsAlongRoute(reports, route, index = new LineIndex(route.coords, route.cum)) {
  const out = [];
  for (const r of reports) {
    if (r.type === 'preco') continue;
    const near = index.nearest(r.coord, r.type === 'buraco' || r.type === 'lombada' ? 40 : 120);
    if (!near) continue;
    if (r.heading != null && isFinite(r.heading)) {
      const a = route.coords[near.index], b = route.coords[near.index + 1] || a;
      if (angleDiff(bearing(a, b), r.heading) > 100) continue;
    }
    out.push({ ...r, along: near.along });
  }
  return out.sort((a, b) => a.along - b.along);
}

export const SUPABASE_SQL = `-- Cole no SQL Editor do Supabase (projeto gratuito) para ativar alertas compartilhados
create table if not exists alertas (
  id bigint generated always as identity primary key,
  tipo text not null,
  lat double precision not null,
  lon double precision not null,
  direcao real,
  nota text,
  preco numeric(6,3),
  combustivel text,
  posto_id text,
  limite smallint,
  confirmacoes int default 0,
  criado_em timestamptz default now(),
  expira_em timestamptz not null
);
create index if not exists alertas_geo on alertas (lat, lon);
alter table alertas enable row level security;
create policy "ler alertas" on alertas for select using (expira_em > now());
create policy "criar alertas" on alertas for insert with check (
  tipo in ('buraco','radar','radar_movel','policia','acidente','transito','obra','animal','objeto','alagamento','lombada','neblina','preco')
  and expira_em < now() + interval '400 days'
);`;
