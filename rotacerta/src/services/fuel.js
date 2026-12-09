// Consumo, custo da viagem e plano de abastecimento (onde parar para pagar menos).

export const FUEL_TYPES = {
  G: { label: 'Gasolina comum', short: 'Gasolina', unit: 'L', ref: 6.29 },
  GA: { label: 'Gasolina aditivada', short: 'Aditivada', unit: 'L', ref: 6.49 },
  E: { label: 'Etanol', short: 'Etanol', unit: 'L', ref: 4.29 },
  D10: { label: 'Diesel S10', short: 'Diesel S10', unit: 'L', ref: 6.19 },
  D: { label: 'Diesel S500', short: 'Diesel', unit: 'L', ref: 6.09 },
  GNV: { label: 'GNV', short: 'GNV', unit: 'm³', ref: 4.99 },
};

/** Perfis prontos (valores médios de mercado; o usuário ajusta para o seu veículo). */
export const VEHICLE_PRESETS = [
  { id: 'popular', name: 'Carro popular 1.0 (flex)', icon: '🚗', fuel: 'G', flex: true, city: 12, highway: 15, tank: 50 },
  { id: 'medio', name: 'Hatch/sedã médio (flex)', icon: '🚙', fuel: 'G', flex: true, city: 10.5, highway: 13.5, tank: 55 },
  { id: 'suv', name: 'SUV (flex)', icon: '🚙', fuel: 'G', flex: true, city: 8.5, highway: 11, tank: 60 },
  { id: 'picape', name: 'Picape diesel (S10, Hilux, Ranger)', icon: '🛻', fuel: 'D10', flex: false, city: 8.5, highway: 11, tank: 80 },
  { id: 'van', name: 'Van / utilitário diesel', icon: '🚐', fuel: 'D10', flex: false, city: 7.5, highway: 9.5, tank: 75, maxSpeed: 100 },
  { id: 'caminhao', name: 'Caminhão toco/truck', icon: '🚚', fuel: 'D10', flex: false, city: 3, highway: 3.8, tank: 300, maxSpeed: 80 },
  { id: 'carreta', name: 'Carreta / bitrem', icon: '🚛', fuel: 'D10', flex: false, city: 2, highway: 2.6, tank: 600, maxSpeed: 80 },
  { id: 'moto', name: 'Moto 150–160 cc (flex)', icon: '🏍️', fuel: 'G', flex: true, city: 38, highway: 42, tank: 14, maxSpeed: 100 },
];

export function vehicleFromPreset(id) {
  const p = VEHICLE_PRESETS.find((v) => v.id === id) || VEHICLE_PRESETS[0];
  return { preset: p.id, name: p.name, icon: p.icon, fuel: p.fuel, flex: p.flex, city: p.city, highway: p.highway, tank: p.tank, level: 1, maxSpeed: p.maxSpeed || null, ethanolRatio: 0.7, reservePct: 10 };
}

/** Combustíveis que o veículo aceita. */
export const fuelsFor = (v) => (v.flex ? ['G', 'E', 'GA'] : v.fuel.startsWith('D') ? ['D10', 'D'] : [v.fuel]);

/** Consumo (km/L) para um combustível: etanol rende ~70% da gasolina em motores flex. */
export function consumption(v, fuel = v.fuel) {
  const k = fuel === 'E' && v.fuel !== 'E' ? v.ethanolRatio || 0.7 : 1;
  return { city: v.city * k, highway: v.highway * k };
}

/** Litros e custo da viagem. */
export function estimateTripFuel(route, v, price, fuel = v.fuel) {
  const c = consumption(v, fuel);
  const urbanKm = Math.min(route.urbanDist || 0, route.distance) / 1000;
  const highwayKm = route.distance / 1000 - urbanKm;
  const liters = urbanKm / c.city + highwayKm / c.highway;
  const kmPerL = liters > 0 ? route.distance / 1000 / liters : c.highway;
  return { liters, cost: liters * (price || 0), urbanKm, highwayKm, kmPerL, autonomyKm: v.tank * kmPerL };
}

/** Etanol compensa quando custa até 70% do preço da gasolina (ou a razão do veículo). */
export function ethanolVerdict(priceE, priceG, ratio = 0.7) {
  if (!priceE || !priceG) return null;
  const r = priceE / priceG;
  return { ratio: r, best: r <= ratio ? 'E' : 'G', text: r <= ratio ? `Etanol compensa (${Math.round(r * 100)}% da gasolina)` : `Gasolina compensa (etanol a ${Math.round(r * 100)}% do preço)` };
}

/** Duração ajustada à velocidade máxima do veículo (caminhões, motos pequenas). */
export function adjustedDuration(route, v) {
  if (!v?.maxSpeed) return route.duration;
  const max = v.maxSpeed / 3.6;
  let t = 0;
  for (const s of route.steps) {
    if (!s.distance) continue;
    const sp = s.duration > 0 ? s.distance / s.duration : max;
    t += sp > max ? s.distance / max : s.duration;
  }
  return Math.max(t, route.duration);
}

/**
 * Plano de abastecimento: problema clássico do "posto de gasolina".
 * Em cada parada: se há posto mais barato ao alcance de um tanque cheio, coloca só o necessário para
 * chegar até ele; senão enche o tanque e segue para o mais barato ao alcance.
 *
 * stations: [{ along (m), price (R$/L), ...qualquer dado do posto }]
 * Retorna { stops: [{ station, liters, cost, fuelOnArrival }], liters, cost, avgPrice, savings, feasible, warning }
 */
export function planRefuels({ total, stations, kmPerL, tank, startLiters, reserveLiters = tank * 0.1, minPurchase = tank * 0.2 }) {
  const lpm = 1 / (kmPerL * 1000);
  const pts = stations.filter((s) => s.price > 0 && s.along > 0 && s.along < total).sort((a, b) => a.along - b.along);
  const stops = [];
  let pos = 0, fuel = Math.min(tank, startLiters), cur = null;
  const fullRange = (tank - reserveLiters) / lpm;
  let warning = '';
  let guard = 0;
  while (guard++ < 500) {
    if (!cur) {
      // saindo da origem: se não dá para chegar, vai até o posto mais barato que o combustível atual alcança
      const reach = pos + Math.max(0, fuel - reserveLiters) / lpm;
      if (reach >= total) break;
      const cands = pts.filter((p) => p.along > pos && p.along <= reach);
      if (!cands.length) {
        warning = pts.length ? 'O combustível atual não alcança nenhum posto conhecido — abasteça antes de sair.' : 'Nenhum posto com preço encontrado no caminho.';
        return finish(stops, pts, false, warning);
      }
      const next = cheapest(cands);
      fuel -= (next.along - pos) * lpm;
      pos = next.along;
      cur = next;
      continue;
    }
    // parado em um posto
    const inFull = pts.filter((p) => p.along > pos && p.along <= pos + fullRange);
    const cheaper = inFull.find((p) => p.price < cur.price);
    let buy, next = null;
    if (cheaper) {
      buy = (cheaper.along - pos) * lpm + reserveLiters - fuel;
      next = cheaper;
    } else if (total <= pos + fullRange) {
      buy = (total - pos) * lpm + reserveLiters - fuel;
    } else {
      buy = tank - fuel;
      if (inFull.length) next = cheapest(inFull);
      else warning = `Trecho de mais de ${Math.round(fullRange / 1000)} km sem posto conhecido depois de ${cur.label || 'um posto'}.`;
    }
    if (buy > 0.5) {
      buy = Math.min(tank - fuel, Math.max(buy, Math.min(minPurchase, tank - fuel)));
      stops.push({ station: cur, liters: buy, cost: buy * cur.price, fuelOnArrival: fuel });
      fuel += buy;
    }
    if (!next) {
      if (warning) return finish(stops, pts, false, warning);
      break;
    }
    fuel -= (next.along - pos) * lpm;
    pos = next.along;
    cur = next;
  }
  return finish(stops, pts, true, warning);
}

function cheapest(list) {
  return list.reduce((a, b) => (b.price < a.price || (b.price === a.price && b.along > a.along) ? b : a));
}

function finish(stops, pts, feasible, warning) {
  const liters = stops.reduce((a, s) => a + s.liters, 0);
  const cost = stops.reduce((a, s) => a + s.cost, 0);
  const avgPrice = pts.length ? pts.reduce((a, p) => a + p.price, 0) / pts.length : 0;
  return { stops, liters, cost, avgPrice, savings: Math.max(0, liters * avgPrice - cost), feasible, warning };
}
