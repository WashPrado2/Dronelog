// Previsão do tempo gratuita do Open-Meteo (sem chave). Guarda a última no celular para ver sem sinal.

import { horasDoOpenMeteo, mediaDoPeriodo } from '../lib/janela.js';
import { ler, gravar } from '../lib/store.js';

// O plano grátis do Open-Meteo é para uso não comercial. Com a chave do plano pago (VITE_OPENMETEO_KEY na Vercel),
// o app passa a usar o endereço de clientes.
const CHAVE_API = import.meta.env?.VITE_OPENMETEO_KEY || '';
const API = CHAVE_API ? 'https://customer-api.open-meteo.com/v1/forecast' : 'https://api.open-meteo.com/v1/forecast';
const ARQUIVO = CHAVE_API ? 'https://customer-archive-api.open-meteo.com/v1/archive' : 'https://archive-api.open-meteo.com/v1/archive';
const comChave = (url) => (CHAVE_API ? `${url}&apikey=${encodeURIComponent(CHAVE_API)}` : url);
const HORARIO = 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation,precipitation_probability,weather_code,cloud_cover,temperature_80m,is_day';
const AGORA = 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation,weather_code,is_day';

/** Busca com uma nova tentativa (rede de celular na roça falha à toa) e mensagem em português. */
async function buscar(url, opts = {}) {
  for (let tentativa = 0; ; tentativa++) {
    try {
      return await buscarUmaVez(url, opts);
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      if (tentativa >= 1) {
        throw new Error(e?.name === 'AbortError' ? 'O serviço de clima demorou demais para responder.'
          : e instanceof TypeError ? 'Sem conexão com o serviço de clima. Confira a internet e tente de novo.' : e.message);
      }
      await new Promise((ok) => setTimeout(ok, 1500));
    }
  }
}

async function buscarUmaVez(url, { timeout = 15000, signal } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  const parar = () => ctrl.abort();
  signal?.addEventListener('abort', parar, { once: true });
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`O serviço de clima respondeu ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
    signal?.removeEventListener('abort', parar);
  }
}

const chave = (lat, lon) => `dl1_prev_${lat.toFixed(2)}_${lon.toFixed(2)}`;

/** Converte o "current" do Open-Meteo. */
function lerAgora(c) {
  if (!c) return null;
  return {
    t: (c.time || 0) * 1000,
    temp: c.temperature_2m, ur: c.relative_humidity_2m, vento10: c.wind_speed_10m, rajada10: c.wind_gusts_10m,
    dir: c.wind_direction_10m, chuva: c.precipitation || 0, codigo: c.weather_code || 0, dia: c.is_day,
  };
}

/**
 * Previsão hora a hora (hoje + 3 dias) para um ponto.
 * Sem internet, devolve a última guardada (com `guardada: true`).
 */
export async function previsao(lat, lon, { signal } = {}) {
  const url = `${API}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=${HORARIO}&current=${AGORA}`
    + '&timeformat=unixtime&timezone=auto&forecast_days=4&wind_speed_unit=kmh';
  try {
    const json = await buscar(comChave(url), { signal });
    const dados = { horas: horasDoOpenMeteo(json), agora: lerAgora(json.current), em: Date.now(), altitude: json.elevation };
    gravar(chave(lat, lon), dados);
    return dados;
  } catch (e) {
    if (signal?.aborted) throw e;
    const velha = ler(chave(lat, lon), null);
    if (velha?.horas?.length && Date.now() - velha.em < 4 * 86400000) return { ...velha, guardada: true, erro: e.message };
    throw new Error('Sem internet e sem previsão guardada para este lugar.');
  }
}

const dia = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/**
 * Clima médio durante uma aplicação (para preencher o caderno).
 * Até ~3 meses atrás usa a previsão; antes disso, o histórico (reanálise).
 */
export async function climaDoPeriodo(lat, lon, inicio, fim) {
  const a = new Date(inicio);
  const b = new Date(fim && new Date(fim) > a ? fim : inicio);
  const antigo = Date.now() - a.getTime() > 80 * 86400000;
  const base = antigo ? ARQUIVO : API;
  const vars = antigo ? HORARIO.replace(',precipitation_probability', '').replace(',temperature_80m', '') : HORARIO;
  const url = `${base}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=${vars}&timeformat=unixtime&timezone=auto`
    + `&start_date=${dia(a)}&end_date=${dia(b)}&wind_speed_unit=kmh`;
  const json = await buscar(comChave(url));
  const m = mediaDoPeriodo(horasDoOpenMeteo(json), a.getTime(), b.getTime());
  if (!m || m.temp == null) throw new Error('Não há dados de clima para esse horário.');
  return m;
}
