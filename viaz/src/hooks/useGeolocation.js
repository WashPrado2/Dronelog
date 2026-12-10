import { useEffect, useRef, useState } from 'react';
import { bearing, haversine } from '../lib/geo.js';

/**
 * Acompanha a posição do GPS. Calcula o rumo pelo deslocamento quando o aparelho não informa.
 * Retorna { pos, error, start } — start() pede permissão (deve ser chamado num toque do usuário).
 */
export function useGeolocation(autoStart = false) {
  const [pos, setPos] = useState(null);
  const [error, setError] = useState(null);
  const [denied, setDenied] = useState(false);
  const watch = useRef(null);
  const last = useRef(null);

  const start = () => {
    if (watch.current != null) return;
    if (!('geolocation' in navigator)) { setError('Este aparelho não tem GPS disponível no navegador.'); return; }
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const coord = [p.coords.longitude, p.coords.latitude];
        let heading = p.coords.heading;
        const prev = last.current;
        if ((heading == null || isNaN(heading)) && prev) {
          heading = haversine(prev.coord, coord) > 4 ? bearing(prev.coord, coord) : prev.heading;
        }
        // alguns aparelhos não informam a velocidade: calcula pelo deslocamento (suavizado)
        let speed = p.coords.speed;
        let derived = false;
        if ((speed == null || isNaN(speed)) && prev) {
          const dt = (p.timestamp - prev.timestamp) / 1000;
          const d = haversine(prev.coord, coord);
          if (dt >= 0.5 && dt <= 15 && d < 120 * dt && (p.coords.accuracy ?? 30) < 50) {
            const v = d / dt;
            speed = prev.speed != null ? prev.speed * 0.4 + v * 0.6 : v;
            derived = true;
          } else speed = prev.speed ?? null;
        }
        if ((speed ?? 0) < 0.8 && prev?.heading != null) heading = prev.heading;
        const next = { coord, speed, speedDerived: derived, heading: heading ?? null, accuracy: p.coords.accuracy, timestamp: p.timestamp };
        last.current = next;
        setPos(next);
        setError(null);
        setDenied(false);
      },
      (e) => {
        setError(e.code === 1 ? 'Permita o acesso à localização para usar o GPS.' : 'Não foi possível obter sua localização.');
        setDenied(e.code === 1);
        // negado: libera para tentar de novo depois que a pessoa mudar a permissão
        if (e.code === 1 && watch.current != null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
    );
  };

  useEffect(() => {
    if (autoStart) {
      // só inicia sozinho se a permissão já foi dada antes
      navigator.permissions?.query({ name: 'geolocation' }).then((r) => { if (r.state === 'granted') start(); }).catch(() => {});
    }
    return () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { pos, error, denied, start };
}

/** Mantém a tela acesa durante a navegação. */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock = null;
    const req = () => navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
    req();
    const onVis = () => { if (document.visibilityState === 'visible') req(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); lock?.release().catch(() => {}); };
  }, [active]);
}
