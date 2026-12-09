import { destination } from '../src/lib/geo.js';
import { finalizeRoute } from '../src/services/routing.js';

/** Rota sintética em linha reta para o norte, com manobras a cada `stepKm`. */
export function straightRoute({ start = [-54.62, -20.46], km = 100, stepKm = 25, speedKmh = 90 } = {}) {
  const coords = [];
  for (let d = 0; d <= km * 1000; d += 250) coords.push(destination(start, 0, d));
  const steps = [];
  for (let d = 0; d < km; d += stepKm) {
    const dist = Math.min(stepKm, km - d) * 1000;
    steps.push({ text: d === 0 ? 'Siga para o norte' : 'Continue na BR-163', icon: d === 0 ? 'depart' : 'straight', location: destination(start, 0, d * 1000), distance: dist, duration: dist / (speedKmh / 3.6), name: 'BR-163' });
  }
  steps.push({ text: 'Você chegou ao destino', icon: 'arrive', location: coords[coords.length - 1], distance: 0, duration: 0 });
  return finalizeRoute({ id: 'test', coords, distance: km * 1000, duration: steps.reduce((a, s) => a + s.duration, 0), steps, urbanDist: 0, traffic: [] });
}
