// Reserva para quando o servidor do mapa (OpenStreetMap/Overpass) não responde ou responde pela metade:
// os postos, restaurantes, hotéis e hospitais do caminho saem da base própria do VIAZ (a mesma da busca).
// Lombadas, trechos de terra e radares do mapa não existem nessa base; os radares e pedágios oficiais
// (ANTT) continuam vindo da lista própria deles.

import { LineIndex, sideOf, haversine } from '../lib/geo.js';
import { placesAlongRoute } from './localSearch.js';

const TIPO = {
  'Posto de combustível': 'stations',
  Restaurante: 'restaurants',
  'Fast food': 'restaurants',
  Hotel: 'hotels',
  Hospedagem: 'hotels',
  Pousada: 'hotels',
  Hospital: 'hospitals',
  'Pronto-socorro': 'hospitals',
  'Pronto atendimento': 'hospitals',
  Conveniência: 'shops',
};
export const ROUTE_PLACE_CATS = Object.keys(TIPO);

// quanto pode ficar fora da estrada (igual ao que se usa com o mapa)
const MAX_OFF = { stations: 1000, restaurants: 350, hotels: 2600, hospitals: 4500, shops: 1000 };

const MARCAS = [
  [/petrobras|\bbr\b|vibra/i, 'Petrobras'],
  [/shell|ra[ií]zen/i, 'Shell'],
  [/ipiranga/i, 'Ipiranga'],
  [/\bale\b/i, 'Ale'],
  [/texaco/i, 'Texaco'],
  [/\bsim\b/i, 'SIM'],
  [/taurus/i, 'Taurus'],
  [/\batem\b/i, 'Atem'],
  [/rodoil/i, 'Rodoil'],
  [/charrua/i, 'Charrua'],
  [/\bsetta\b/i, 'Setta'],
  [/\blarco\b/i, 'Larco'],
  [/dislub/i, 'Dislub'],
];
export const brandFromName = (name) => MARCAS.find(([re]) => re.test(name || ''))?.[1] || '';

// "hospedagem" da base que não serve para pernoitar na estrada (motel, chácara de festa, prédio, casa de apoio)
const naoEHotel = (n) => /\bmotel|casa de apoio|festas|eventos|aluguel|temporada/i.test(n || '') ||
  (/^(ch[aá]cara|s[ií]tio|fazenda|rancho|camping|kitnet|apartamento|casa\b|flat\b|espa[cç]o|recanto|edif[ií]cio|condom[ií]nio)/i.test(n || '') && !/hotel|pousada|hostel/i.test(n || ''));

// texto com acento quebrado ("SÃ¿O TOMÃ¿")
const quebrado = (s) => /Ã[^A-Za-z\s]|\uFFFD/.test(s || '');

/** "Av. Brasil, 1200 - Centro" -> { street: 'Av. Brasil', number: '1200' } */
export function splitAddr(addr) {
  const a = String(addr || '').trim();
  const rodovia = (s) => /\b(km|br|ms|go|to|mt|sp|mg|pr|ba|rod|rodovia)[-\s.]*$/i.test(s);
  // "Rua X, 100"
  let m = a.match(/^([^,]*[A-Za-zÀ-ú][^,]*),\s*(?:n[º°o]?\.?\s*)?(\d{1,5})(?=\D|$)/i);
  if (m && !rodovia(m[1])) return { street: m[1].trim(), number: m[2] };
  // "Rua X 100 ..." (o último número que não é parte do nome, como em "Rua 14 de Julho")
  const re = /\s(\d{1,5})(?=\s|$)/g;
  let best = null;
  while ((m = re.exec(a))) {
    const antes = a.slice(0, m.index), depois = a.slice(m.index + m[0].length);
    if (/[A-Za-zÀ-ú]/.test(antes) && !rodovia(antes) && !/^\s*(de|da|do|dos|das)\b/i.test(depois)) best = { street: antes.replace(/[,\s-]+$/, ''), number: m[1] };
  }
  return best || { street: a.split(/\s+-\s+|,/)[0].trim(), number: '' };
}

const melhor = (a, b) => {
  // fica com o nome sem acento quebrado, depois o de mais confiança, depois o que tem marca
  if (quebrado(a.name) !== quebrado(b.name)) return quebrado(a.name) ? b : a;
  if ((a.conf || 0) !== (b.conf || 0)) return (a.conf || 0) > (b.conf || 0) ? a : b;
  return !a.brand && b.brand ? b : a;
};

function semRepetir(list, metros) {
  list.sort((a, b) => a.along - b.along);
  const out = [];
  for (const s of list) {
    let j = out.length - 1;
    let dup = -1;
    while (j >= 0 && s.along - out[j].along < 400) { if (haversine(out[j].coord, s.coord) < metros) { dup = j; break; } j--; }
    if (dup >= 0) out[dup] = melhor(out[dup], s);
    else out.push(s);
  }
  return out;
}

/** Monta, a partir dos lugares da base, as listas no mesmo formato das que vêm do mapa. */
export function featuresFromPlaces(route, places, { index } = {}) {
  const li = index || new LineIndex(route.coords, route.cum);
  const by = { stations: [], restaurants: [], hotels: [], hospitals: [], shops: [] };
  for (const p of places) {
    const kind = TIPO[p.cat];
    if (!kind) continue;
    if (kind !== 'stations' && quebrado(p.name)) continue;
    if (kind === 'hotels' && naoEHotel(p.name)) continue;
    const near = li.nearest(p.coord, MAX_OFF[kind]);
    if (!near) continue;
    const base = { id: `vz-${p.id}`, coord: p.coord, along: near.along, offset: near.dist, name: p.name || '', source: 'viaz', conf: p.conf || 0 };
    if (kind === 'stations') {
      const a = route.coords[near.index], b = route.coords[near.index + 1] || a;
      const { street, number } = splitAddr(p.addr);
      by.stations.push({
        ...base, side: sideOf(p.coord, a, b),
        name: p.name || 'Posto', brand: brandFromName(p.name),
        city: p.city || '', street, number,
        open24: false, opening: '', diesel: false, gnv: false, shop: false, restaurant: false, tags: {},
      });
    } else if (kind === 'hospitals') by.hospitals.push({ ...base, phone: '', emergency: /pronto/i.test(p.cat) ? 'yes' : '' });
    else if (kind === 'hotels') by.hotels.push({ ...base, stars: '' });
    else by[kind].push(base);
  }
  const stations = semRepetir(by.stations, 80);
  const restaurants = semRepetir(by.restaurants, 40);
  // posto com restaurante ou loja de conveniência do lado (ajuda a escolher as paradas para comer)
  const perto = (list, s, m) => list.some((r) => Math.abs(r.along - s.along) < 400 && haversine(r.coord, s.coord) < m);
  for (const s of stations) {
    s.restaurant = perto(restaurants, s, 150);
    s.shop = perto(by.shops, s, 80);
  }
  return {
    stations,
    cameras: [], tolls: [], bumps: [], hazards: [], roadSegs: [],
    restaurants,
    hotels: semRepetir(by.hotels, 60),
    restAreas: [], truckParking: [], weighbridges: [],
    hospitals: semRepetir(by.hospitals, 100),
    restrictions: [],
    partial: true,
    missingKm: Math.round((route.distance || route.geomDistance || 0) / 1000),
    gaps: [[0, Infinity]],
    local: true,
  };
}

/** Baixa da base do VIAZ os lugares do caminho e monta as listas. */
export async function localRouteFeatures(route, { index, signal } = {}) {
  const places = await placesAlongRoute(route.coords, { cats: ROUTE_PLACE_CATS, signal });
  return featuresFromPlaces(route, places, { index });
}

/**
 * Junta ao resultado do mapa (que veio pela metade) os lugares da base que ficam nos trechos que faltaram.
 * Onde o mapa respondeu, valem só os do mapa.
 */
export function mergeLocalFeatures(features, local) {
  if (!features?.partial || !local) return features;
  const gaps = features.gaps?.length ? features.gaps : [[0, Infinity]];
  const noBuraco = (x) => gaps.some(([a, b]) => x.along >= a - 2000 && x.along <= b + 2000);
  const junta = (list = [], extra = [], metros) => {
    const add = extra.filter((e) => noBuraco(e) && !list.some((d) => Math.abs(d.along - e.along) < 400 && haversine(d.coord, e.coord) < metros));
    return add.length ? [...list, ...add].sort((a, b) => a.along - b.along) : list;
  };
  return {
    ...features,
    stations: junta(features.stations, local.stations, 150),
    restaurants: junta(features.restaurants, local.restaurants, 80),
    hotels: junta(features.hotels, local.hotels, 100),
    hospitals: junta(features.hospitals, local.hospitals, 150),
    localExtra: true,
  };
}
