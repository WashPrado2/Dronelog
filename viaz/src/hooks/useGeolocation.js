import { useEffect, useRef, useState } from 'react';
import { bearing, haversine } from '../lib/geo.js';
import { isNative, BackgroundGeolocation, askNotificationPermission, keepAwake } from '../lib/native.js';

/**
 * Acompanha a posição do GPS. Calcula o rumo pelo deslocamento quando o aparelho não informa.
 * Retorna { pos, error, denied, start } — start() pede permissão (deve ser chamado num toque do usuário).
 * No app Android, com `background` ligado (durante a navegação), o GPS continua com a tela bloqueada.
 */
export function useGeolocation(autoStart = false, { background = false } = {}) {
  const [pos, setPos] = useState(null);
  const [error, setError] = useState(null);
  const [denied, setDenied] = useState(false);
  const watch = useRef(null); // web: id do watchPosition; app: { id, bg }
  const last = useRef(null);
  const bgRef = useRef(background);
  bgRef.current = background;

  const onFix = (p) => {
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
  };

  // ---- app Android: plugin de GPS em segundo plano
  const startNative = async ({ request = true, bg = bgRef.current } = {}) => {
    const plugin = BackgroundGeolocation();
    if (bg) await askNotificationPermission();
    const opts = { requestPermissions: request, stale: false, distanceFilter: 0 };
    if (bg) Object.assign(opts, { backgroundTitle: 'VIAZ navegando', backgroundMessage: 'A voz e os alertas continuam com a tela bloqueada. Toque para voltar.' });
    const marker = { pending: true, bg };
    watch.current = marker;
    try {
      const id = await plugin.addWatcher(opts, (loc, err) => {
        if (err) {
          if (err.code === 'NOT_AUTHORIZED') {
            if (request) { setError('Permita o acesso à localização para usar o GPS.'); setDenied(true); }
            stopNative();
          } else setError('Não foi possível obter sua localização.');
          return;
        }
        if (!loc) return;
        onFix({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy, speed: loc.speed, heading: loc.bearing }, timestamp: loc.time || Date.now() });
      });
      if (watch.current !== marker) { plugin.removeWatcher({ id }).catch(() => {}); return; } // parou enquanto iniciava
      watch.current = { id, bg };
      // a navegação começou (ou terminou) enquanto o GPS ligava: ajusta o modo
      if (bgRef.current !== bg) { stopNative(); startNative({ request: true, bg: bgRef.current }); }
    } catch (e) {
      if (watch.current === marker) watch.current = null;
      setError('Não foi possível ligar o GPS.');
      console.warn('GPS do app:', e?.message || e);
    }
  };
  const stopNative = () => {
    const w = watch.current;
    watch.current = null;
    if (w?.id != null) BackgroundGeolocation().removeWatcher({ id: w.id }).catch(() => {});
  };

  const start = () => {
    if (watch.current != null) return;
    if (isNative()) { startNative(); return; }
    if (!('geolocation' in navigator)) { setError('Este aparelho não tem GPS disponível no navegador.'); return; }
    watch.current = navigator.geolocation.watchPosition(
      onFix,
      (e) => {
        setError(e.code === 1 ? 'Permita o acesso à localização para usar o GPS.' : 'Não foi possível obter sua localização.');
        setDenied(e.code === 1);
        // negado: libera para tentar de novo depois que a pessoa mudar a permissão
        if (e.code === 1 && watch.current != null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
    );
  };

  /** Abre as configurações do app (só no app Android). */
  const openSettings = () => { if (isNative()) BackgroundGeolocation().openSettings().catch(() => {}); };

  useEffect(() => {
    if (autoStart) {
      if (isNative()) startNative({ request: false, bg: false }); // sem perguntar: só liga se a permissão já existe
      // só inicia sozinho se a permissão já foi dada antes
      else navigator.permissions?.query({ name: 'geolocation' }).then((r) => { if (r.state === 'granted') start(); }).catch(() => {});
    }
    return () => {
      if (isNative()) stopNative();
      else if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // app: entrou ou saiu da navegação -> troca o GPS para o modo que continua com a tela bloqueada (ou volta ao normal)
  useEffect(() => {
    if (!isNative()) return;
    const w = watch.current;
    if (!w || w.pending || !!w.bg === background) return;
    stopNative();
    startNative({ request: true, bg: background });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [background]);

  return { pos, error, denied, start, openSettings };
}

/** Mantém a tela acesa durante a navegação. */
export function useWakeLock(active) {
  useEffect(() => {
    if (isNative()) {
      if (!active) return;
      keepAwake(true);
      return () => { keepAwake(false); };
    }
    if (!active || !('wakeLock' in navigator)) return;
    let lock = null;
    const req = () => navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
    req();
    const onVis = () => { if (document.visibilityState === 'visible') req(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); lock?.release().catch(() => {}); };
  }, [active]);
}
