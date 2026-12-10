// Compartilhar a viagem com a família e emergência (SOS).
// Sem servidor: manda a posição atual e a chegada prevista por WhatsApp/SMS.
// Com Supabase configurado: link "ao vivo" que atualiza a posição a cada minuto.

import { getConfig } from '../config.js';
import { fetchJson } from './http.js';
import { fmtDayClock } from '../lib/format.js';
import { isNative, openExternal } from '../lib/native.js';

export const EMERGENCY = [
  { n: '191', label: 'PRF', sub: 'Polícia Rodoviária Federal (rodovias federais)' },
  { n: '192', label: 'SAMU', sub: 'Atendimento médico de urgência' },
  { n: '193', label: 'Bombeiros', sub: 'Resgate, incêndio, acidentes' },
  { n: '190', label: 'Polícia Militar', sub: 'Segurança, rodovias estaduais' },
];

export const mapsLink = (c) => `https://maps.google.com/?q=${c[1].toFixed(5)},${c[0].toFixed(5)}`;

export function tripShareText({ dest, eta, coord, liveUrl, speedKmh, road }) {
  const lines = [`🚗 Estou viajando com o VIAZ${dest ? ` para ${dest}` : ''}.`];
  if (eta) lines.push(`Chegada prevista: ${fmtDayClock(eta)}.`);
  if (coord) lines.push(`Onde estou agora${road ? ` (${road})` : ''}: ${mapsLink(coord)}`);
  if (speedKmh != null && speedKmh > 5) lines.push(`Velocidade: ${Math.round(speedKmh)} km/h.`);
  if (liveUrl) lines.push(`Acompanhe ao vivo: ${liveUrl}`);
  return lines.join('\n');
}

export function sosText({ coord, road, note }) {
  return [
    '🆘 PRECISO DE AJUDA.',
    coord ? `Minha localização: ${mapsLink(coord)}` : '',
    coord ? `Coordenadas: ${coord[1].toFixed(5)}, ${coord[0].toFixed(5)}` : '',
    road ? `Estrada: ${road}` : '',
    note || '',
    'Enviado pelo VIAZ.',
  ].filter(Boolean).join('\n');
}

/** Abre o compartilhamento do celular; sem ele, abre o WhatsApp. */
export async function shareText(text, phone = '') {
  if (!phone && isNative()) {
    try { const { Share } = await import('@capacitor/share'); await Share.share({ text }); return 'ok'; } catch (e) { if (/cancel/i.test(e?.message || '')) return 'cancelado'; }
  }
  if (!phone && navigator.share) {
    try { await navigator.share({ text }); return 'ok'; } catch (e) { if (e?.name === 'AbortError') return 'cancelado'; }
  }
  const digits = String(phone || '').replace(/\D/g, '');
  const num = digits ? (digits.length <= 11 ? '55' + digits : digits) : '';
  openExternal(`https://wa.me/${num}?text=${encodeURIComponent(text)}`);
  return 'whatsapp';
}

export const smsLink = (phone, text) => `sms:${String(phone || '').replace(/[^\d+]/g, '')}?&body=${encodeURIComponent(text)}`;

// ---------------------------------------------------------------- viagem ao vivo (Supabase, opcional)

// no app Android o link precisa do endereço público do site (VITE_PUBLIC_URL)
const siteUrl = () => getConfig().publicUrl || (isNative() ? '' : location.origin);
export const liveEnabled = () => { const c = getConfig(); return !!(c.supabaseUrl && c.supabaseKey && siteUrl()); };
const headers = (key = getConfig().supabaseKey) => ({ apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' });

// quem recebe o link não tem o Supabase configurado no celular: o endereço e a chave pública vão no próprio link
const b64 = (str) => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (str) => decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))));
export function liveConfigFromLink(param) {
  try {
    const [url, key] = JSON.parse(unb64(param || ''));
    return /^https:\/\/[\w.-]+$/.test(url) && key ? { supabaseUrl: url, supabaseKey: key } : null;
  } catch { return null; }
}
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(9))).map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

export async function startLiveTrip({ dest, destCoord, eta }) {
  if (!liveEnabled()) return null;
  const { supabaseUrl, supabaseKey } = getConfig();
  const codigo = newCode(); // quem tem o código só VÊ a viagem
  const chave = newCode() + newCode(); // só este celular pode ATUALIZAR a posição
  await fetchJson(`${supabaseUrl}/rest/v1/rpc/criar_viagem`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ p_codigo: codigo, p_chave: chave, p_destino: dest || null, p_dest_lat: destCoord?.[1] ?? null, p_dest_lon: destCoord?.[0] ?? null, p_chegada: eta ? new Date(eta).toISOString() : null }),
    timeout: 10000, retries: 1,
  });
  return { codigo, chave, url: `${siteUrl()}/?acompanhar=${codigo}&sb=${b64(JSON.stringify([supabaseUrl, supabaseKey]))}` };
}

export async function updateLiveTrip(live, { coord = null, speedKmh = null, eta = null, arrived = false }) {
  if (!liveEnabled() || !live?.codigo) return;
  const { supabaseUrl } = getConfig();
  await fetchJson(`${supabaseUrl}/rest/v1/rpc/atualizar_viagem`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({
      p_codigo: live.codigo, p_chave: live.chave, p_lat: coord?.[1] ?? null, p_lon: coord?.[0] ?? null,
      p_velocidade: speedKmh != null ? Math.round(speedKmh) : null, p_chegada: eta ? new Date(eta).toISOString() : null, p_chegou: arrived,
    }),
    timeout: 10000, retries: 0,
  }).catch(() => null);
}

export async function fetchLiveTrip(codigo, cfg = getConfig()) {
  const rows = await fetchJson(`${cfg.supabaseUrl}/rest/v1/rpc/ver_viagem`, {
    method: 'POST', headers: headers(cfg.supabaseKey), body: JSON.stringify({ p_codigo: codigo }), timeout: 10000,
  });
  return rows?.[0] || null;
}

export const LIVE_SQL = `-- Viagem ao vivo (família acompanhando). A tabela fica fechada:
-- quem tem o código só consegue VER aquela viagem, e só o celular do motorista (com a chave) atualiza.
create table if not exists viagens (
  codigo text primary key, chave text not null,
  destino text, dest_lat double precision, dest_lon double precision,
  lat double precision, lon double precision, velocidade smallint,
  chegada timestamptz, chegou boolean default false,
  criado_em timestamptz default now(), atualizado_em timestamptz default now()
);
alter table viagens enable row level security;

create or replace function criar_viagem(p_codigo text, p_chave text, p_destino text, p_dest_lat double precision, p_dest_lon double precision, p_chegada timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if length(p_codigo) < 8 or length(p_chave) < 16 then return false; end if;
  insert into viagens (codigo, chave, destino, dest_lat, dest_lon, chegada) values (p_codigo, p_chave, left(p_destino, 120), p_dest_lat, p_dest_lon, p_chegada);
  return true;
end $$;

create or replace function atualizar_viagem(p_codigo text, p_chave text, p_lat double precision, p_lon double precision, p_velocidade smallint, p_chegada timestamptz, p_chegou boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update viagens set lat = coalesce(p_lat, lat), lon = coalesce(p_lon, lon), velocidade = coalesce(p_velocidade, velocidade),
    chegada = coalesce(p_chegada, chegada), chegou = p_chegou, atualizado_em = now()
  where codigo = p_codigo and chave = p_chave and criado_em > now() - interval '4 days';
  return found;
end $$;

create or replace function ver_viagem(p_codigo text)
returns table (destino text, dest_lat double precision, dest_lon double precision, lat double precision, lon double precision,
  velocidade smallint, chegada timestamptz, chegou boolean, atualizado_em timestamptz)
language sql security definer set search_path = public as $$
  select destino, dest_lat, dest_lon, lat, lon, velocidade, chegada, chegou, atualizado_em
  from viagens where codigo = p_codigo and criado_em > now() - interval '4 days';
$$;

revoke all on viagens from anon, authenticated;
grant execute on function criar_viagem(text, text, text, double precision, double precision, timestamptz) to anon;
grant execute on function atualizar_viagem(text, text, double precision, double precision, smallint, timestamptz, boolean) to anon;
grant execute on function ver_viagem(text) to anon;`;
