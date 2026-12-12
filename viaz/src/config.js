import { load } from './lib/storage.js';

// Configuração dos serviços. Tudo funciona sem chave; as chaves opcionais liberam
// trânsito em tempo real (TomTom) e alertas compartilhados entre usuários (Supabase).
// Podem vir do arquivo .env (VITE_...) ou ser coladas na tela de Ajustes do app.

const env = import.meta.env || {};
/* global __PROD_URL__ */
// endereço fixo do site (Vercel), usado nos links compartilhados e para avisar quem abriu um link antigo
export const PROD_URL = typeof __PROD_URL__ !== 'undefined' ? __PROD_URL__ : '';

const list = (v, def) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : def);

export const DEFAULTS = {
  osrmUrl: env.VITE_OSRM_URL || 'https://router.project-osrm.org',
  // rotas que evitam pedágio, balsa ou estrada de terra (o OSRM público não aceita mais "exclude")
  valhallaUrl: env.VITE_VALHALLA_URL || 'https://valhalla1.openstreetmap.de',
  photonUrl: env.VITE_PHOTON_URL || 'https://photon.komoot.io',
  // busca própria de lugares e endereços (pedaços gerados por scripts/lugares); vazio = /lugares/ do próprio site
  lugaresUrl: env.VITE_LUGARES_URL || '',
  overpassUrls: list(env.VITE_OVERPASS_URLS, [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ]),
  tomtomKey: env.VITE_TOMTOM_KEY || '',
  supabaseUrl: env.VITE_SUPABASE_URL || '',
  supabaseKey: env.VITE_SUPABASE_ANON_KEY || '',
  // fase de testes: WhatsApp que recebe os relatos dos testadores (só números, com DDI e DDD, ex.: 5567999999999)
  feedbackPhone: env.VITE_FEEDBACK_WHATSAPP || '',
  // endereço público do site (links de acompanhar a viagem enviados de dentro do app Android)
  publicUrl: (env.VITE_PUBLIC_URL || PROD_URL || '').replace(/\/$/, ''),
  // app Android da fase de testes (gerado pelo GitHub a cada atualização)
  apkUrl: env.VITE_APK_URL || 'https://github.com/WashPrado2/Dronelog/releases/download/android-teste/VIAZ-teste.apk',
  dataBase: (env.BASE_URL || '/') + 'data/',
};

/** Configuração atual (valores colados em Ajustes têm prioridade sobre o .env). */
export function getConfig() {
  const s = load('settings', {}) || {};
  return {
    ...DEFAULTS,
    tomtomKey: (s.tomtomKey || DEFAULTS.tomtomKey || '').trim(),
    supabaseUrl: (s.supabaseUrl || DEFAULTS.supabaseUrl || '').trim().replace(/\/$/, ''),
    supabaseKey: (s.supabaseKey || DEFAULTS.supabaseKey || '').trim(),
  };
}

// Limites do Brasil (para filtrar buscas)
export const BRAZIL_BBOX = [-74.1, -34.0, -28.6, 5.4];
export const BRAZIL_CENTER = [-51.9, -14.2];
