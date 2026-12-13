// Janela de pulverização: decide, hora a hora, se dá para aplicar.
// Olha vento (na altura do voo), rajada, temperatura, umidade, Delta T, chuva e inversão térmica.
// Os números são os usados na prática de tecnologia de aplicação no Brasil; todos podem ser mudados em Ajustes.

export const BOM = 0;
export const ATENCAO = 1;
export const NAO = 2;

export const NIVEIS = [
  { nome: 'Bom para aplicar', curto: 'Bom', cor: 'ok' },
  { nome: 'Atenção', curto: 'Atenção', cor: 'warn' },
  { nome: 'Não aplicar', curto: 'Não', cor: 'err' },
];

export const LIMITES_PADRAO = {
  ventoMin: 3, // km/h na altura do voo: abaixo disso, risco de inversão e de a gota fina ficar no ar
  ventoIdeal: 10, // até aqui é o ideal
  ventoMax: 15, // acima disso, não aplicar (deriva)
  rajadaAtencao: 20,
  rajadaMax: 30,
  tempAtencao: 28, // °C
  tempMax: 30,
  urAtencao: 55, // %
  urMin: 50,
  deltaTMin: 2,
  deltaTIdeal: 8,
  deltaTMax: 10,
  horasSemChuva: 2, // horas sem chuva depois de aplicar (depende do produto: veja a bula)
  alturaVoo: 3, // m
};

/** Limites digitados pela pessoa ("10,5", "") → números; o que estiver vazio ou errado volta ao padrão. */
export function limitesNumericos(lim = {}) {
  const out = { ...LIMITES_PADRAO };
  for (const k of Object.keys(LIMITES_PADRAO)) {
    const v = lim?.[k];
    if (v == null || v === '') continue;
    const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
    if (isFinite(n)) out[k] = n;
  }
  return out;
}

// rugosidade de uma lavoura (m): usada para estimar o vento na altura do voo a partir do vento a 10 m
const Z0 = 0.1;

/** Quanto do vento a 10 m chega na altura do voo (perfil logarítmico). */
export function fatorVento(altura = 3) {
  const h = Math.min(10, Math.max(1, Number(altura) || 3));
  return Math.log(h / Z0) / Math.log(10 / Z0);
}

/** Temperatura de bulbo úmido (°C), fórmula de Stull (2011). Vale de 5% a 99% de umidade. */
export function bulboUmido(t, ur) {
  const rh = Math.min(99, Math.max(5, ur));
  return t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331)
    + 0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035;
}

/** Delta T = temperatura do ar − bulbo úmido. Mostra quanto a gota evapora: ideal entre 2 e 8. */
export function deltaT(t, ur) {
  if (t == null || ur == null || !isFinite(t) || !isFinite(ur)) return null;
  return Math.max(0, Math.round((t - bulboUmido(t, ur)) * 10) / 10);
}

const RUMOS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
const RUMOS_NOME = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
/** Graus → rumo (N, NE, L, SE, S, SO, O, NO). */
export const rumo = (graus) => (graus == null || !isFinite(graus) ? '—' : RUMOS[Math.round((((graus % 360) + 360) % 360) / 45) % 8]);
export const rumoNome = (graus) => (graus == null || !isFinite(graus) ? '' : RUMOS_NOME[Math.round((((graus % 360) + 360) % 360) / 45) % 8]);
/** Para onde o vento leva a deriva (o vento "vem de" um lado e vai para o oposto). */
export const rumoDeriva = (graus) => rumo((graus ?? 0) + 180);
export const RUMOS_LISTA = RUMOS;
/** Rumo (N, NE...) → graus. */
export const grausDoRumo = (r) => { const i = RUMOS.indexOf(String(r || '').toUpperCase()); return i < 0 ? null : i * 45; };

const chuvaCodigo = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
const fmt1 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const fmt0 = (v) => String(Math.round(v));

/**
 * Avalia uma hora.
 * h: { temp, ur, vento10, rajada10, dir, chuva, prob, codigo, temp80 }
 * prox: as horas seguintes (prox[0] = hora seguinte), para ver se vai chover logo depois.
 * Devolve { nivel, motivos: [{ nivel, fator, texto }], vento, rajada, deltaT, inversao }.
 */
export function avaliarHora(h, prox = [], lim = LIMITES_PADRAO) {
  const L = limitesNumericos(lim);
  const f = fatorVento(L.alturaVoo);
  const vento = h.vento10 != null ? h.vento10 * f : null;
  const rajada = h.rajada10 != null ? h.rajada10 * f : null;
  const dT = deltaT(h.temp, h.ur);
  const inversao = h.temp80 != null && h.temp != null ? Math.round((h.temp80 - h.temp) * 10) / 10 : null;
  const motivos = [];
  const add = (nivel, fator, texto) => motivos.push({ nivel, fator, texto });

  // chuva durante a aplicação (a chuva da hora seguinte é a que cai durante esta hora)
  const chuvaJa = Math.max(h.chuva || 0, prox[0]?.chuva || 0);
  if (h.codigo >= 95) add(NAO, 'chuva', 'Tempestade prevista');
  else if (chuvaJa >= 0.2 || chuvaCodigo(h.codigo)) add(NAO, 'chuva', `Chuva nesta hora (${fmt1(chuvaJa)} mm)`);
  else {
    // chuva logo depois: lava o produto antes de ele agir
    const depois = prox.slice(1, 1 + Math.max(0, Math.round(L.horasSemChuva)));
    let pior = BOM;
    let quando = 0;
    depois.forEach((p, i) => {
      const n = (p.chuva || 0) >= 0.5 || (p.prob || 0) >= 70 ? NAO : (p.chuva || 0) >= 0.1 || (p.prob || 0) >= 40 ? ATENCAO : BOM;
      if (n > pior) { pior = n; quando = i + 1; }
    });
    if (pior === NAO) add(NAO, 'chuva', `Chuva prevista ${quando <= 1 ? 'logo depois' : `em até ${quando} h depois`}: pode lavar o produto`);
    else if (pior === ATENCAO) add(ATENCAO, 'chuva', `Pode chover em até ${L.horasSemChuva} h depois`);
  }

  if (vento != null) {
    if (vento > L.ventoMax) add(NAO, 'vento', `Vento forte (${fmt0(vento)} km/h): muita deriva`);
    else if (vento > L.ventoIdeal) add(ATENCAO, 'vento', `Vento acima do ideal (${fmt0(vento)} km/h): use gota mais grossa`);
    else if (vento < L.ventoMin) add(ATENCAO, 'vento', `Vento fraco demais (${fmt0(vento)} km/h): a gota fina pode ficar no ar`);
  }
  if (rajada != null) {
    if (rajada > L.rajadaMax) add(NAO, 'rajada', `Rajadas fortes (${fmt0(rajada)} km/h)`);
    else if (rajada > L.rajadaAtencao) add(ATENCAO, 'rajada', `Rajadas de ${fmt0(rajada)} km/h`);
  }
  if (h.temp != null) {
    if (h.temp > L.tempMax) add(NAO, 'temp', `Muito quente (${fmt0(h.temp)} °C): a gota evapora`);
    else if (h.temp > L.tempAtencao) add(ATENCAO, 'temp', `Quente (${fmt0(h.temp)} °C)`);
  }
  if (h.ur != null) {
    if (h.ur < L.urMin) add(NAO, 'ur', `Ar seco (umidade ${fmt0(h.ur)}%)`);
    else if (h.ur < L.urAtencao) add(ATENCAO, 'ur', `Umidade baixa (${fmt0(h.ur)}%)`);
  }
  if (dT != null) {
    if (dT > L.deltaTMax) add(NAO, 'deltaT', `Delta T ${fmt1(dT)}: evaporação alta`);
    else if (dT > L.deltaTIdeal) add(ATENCAO, 'deltaT', `Delta T ${fmt1(dT)}: só com gota grossa`);
    else if (dT < L.deltaTMin) add(ATENCAO, 'deltaT', `Delta T ${fmt1(dT)}: ar saturado, a gota fina demora a cair`);
  }
  // inversão térmica: ar de cima mais quente e quase sem vento → a névoa fica parada e viaja longe
  if (inversao != null && vento != null) {
    if (inversao >= 1 && vento < 6) add(NAO, 'inversao', `Inversão térmica (+${fmt1(inversao)} °C a 80 m) com pouco vento`);
    else if (inversao >= 0.3 && vento < 8) add(ATENCAO, 'inversao', 'Possível inversão térmica');
  }
  if (h.codigo === 45 || h.codigo === 48) add(ATENCAO, 'tempo', 'Neblina: pouca visibilidade');

  motivos.sort((a, b) => b.nivel - a.nivel);
  const nivel = motivos.reduce((m, x) => Math.max(m, x.nivel), BOM);
  return { nivel, motivos, vento, rajada, deltaT: dT, inversao };
}

/** Converte a resposta do Open-Meteo (timeformat=unixtime) em horas. */
export function horasDoOpenMeteo(json) {
  const H = json?.hourly;
  if (!H?.time) return [];
  return H.time.map((t, i) => ({
    t: t * 1000,
    temp: H.temperature_2m?.[i] ?? null,
    ur: H.relative_humidity_2m?.[i] ?? null,
    vento10: H.wind_speed_10m?.[i] ?? null,
    rajada10: H.wind_gusts_10m?.[i] ?? null,
    dir: H.wind_direction_10m?.[i] ?? null,
    chuva: H.precipitation?.[i] ?? 0,
    prob: H.precipitation_probability?.[i] ?? 0,
    codigo: H.weather_code?.[i] ?? 0,
    nuvens: H.cloud_cover?.[i] ?? null,
    temp80: H.temperature_80m?.[i] ?? null,
    dia: H.is_day?.[i] ?? 1,
  }));
}

/** Avalia todas as horas. */
export function avaliarHoras(horas, lim) {
  return horas.map((h, i) => ({ ...h, ...avaliarHora(h, horas.slice(i + 1, i + 8), lim) }));
}

const HORA = 3600000;

/**
 * Trechos seguidos de horas com nível até `nivelMax`.
 * Devolve [{ inicio, fim, horas, nivel }] (fim = fim da última hora).
 */
export function janelas(avaliadas, { nivelMax = BOM, minHoras = 1 } = {}) {
  const out = [];
  let cur = null;
  for (const h of avaliadas) {
    if (h.nivel <= nivelMax && (!cur || h.t - cur.ultima <= HORA)) {
      if (!cur) cur = { inicio: h.t, ultima: h.t, nivel: h.nivel };
      else { cur.ultima = h.t; cur.nivel = Math.max(cur.nivel, h.nivel); }
    } else {
      if (cur) out.push(cur);
      cur = h.nivel <= nivelMax ? { inicio: h.t, ultima: h.t, nivel: h.nivel } : null;
    }
  }
  if (cur) out.push(cur);
  return out
    .map((j) => ({ inicio: j.inicio, fim: j.ultima + HORA, horas: Math.round((j.ultima - j.inicio) / HORA) + 1, nivel: j.nivel }))
    .filter((j) => j.horas >= minHoras);
}

/** Próxima janela boa a partir de agora (inclui a que já está aberta). */
export function proximaJanela(avaliadas, agora = Date.now(), opts = {}) {
  const desde = avaliadas.filter((h) => h.t + HORA > agora);
  return janelas(desde, opts)[0] || null;
}

/** Agrupa as horas por dia (data local). */
export function porDia(avaliadas) {
  const dias = new Map();
  for (const h of avaliadas) {
    const d = new Date(h.t);
    const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!dias.has(k)) dias.set(k, { data: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), horas: [] });
    dias.get(k).horas.push(h);
  }
  return [...dias.values()].map((d) => ({
    ...d,
    boas: janelas(d.horas, { nivelMax: BOM }),
    atencao: janelas(d.horas, { nivelMax: ATENCAO }),
  }));
}

/** Média das condições entre dois horários (para o registro da aplicação). */
export function mediaDoPeriodo(horas, inicio, fim) {
  // os valores do Open-Meteo são da hora cheia: vale a hora mais perto de cada momento da aplicação
  const dentro = horas.filter((h) => h.t >= inicio - HORA / 2 && h.t <= Math.max(inicio, fim) + HORA / 2);
  const lista = dentro.length ? dentro : horas.filter((h) => Math.abs(h.t - inicio) < HORA);
  if (!lista.length) return null;
  const media = (k) => {
    const v = lista.map((h) => h[k]).filter((x) => x != null && isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  // direção: média vetorial (a média de 350° e 10° é 0°, não 180°)
  let sx = 0;
  let sy = 0;
  for (const h of lista) {
    if (h.dir == null) continue;
    const w = h.vento10 || 1;
    sx += Math.sin((h.dir * Math.PI) / 180) * w;
    sy += Math.cos((h.dir * Math.PI) / 180) * w;
  }
  const dir = sx || sy ? ((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360 : null;
  return { temp: media('temp'), ur: media('ur'), vento10: media('vento10'), rajada10: media('rajada10'), dir, horas: lista.length };
}
