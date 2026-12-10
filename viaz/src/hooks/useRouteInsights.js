import { useEffect, useRef, useState } from 'react';
import { LineIndex, bboxOf } from '../lib/geo.js';
import { loadMunicipios, citiesAlongRoute, nearestCity } from '../services/municipios.js';
import { loadAnpSummary, anpCitiesAlongRoute, priceStations } from '../services/anp.js';
import { fetchRouteFeatures } from '../services/overpass.js';
import { fetchReports, reportsAlongRoute } from '../services/reports.js';
import { loadPrfSummary, loadPrfState, loadTollPlazas, loadRadars, routeSafety, routeUfs, tollsAlongRoute } from '../services/safety.js';
import { radarsAlongRoute } from '../services/radars.js';

/** Dados que não dependem de rota: municípios e resumo de preços da ANP. */
export function useBaseData() {
  const [db, setDb] = useState(null);
  const [anp, setAnp] = useState(null);
  const [anpMissing, setAnpMissing] = useState(false);
  useEffect(() => {
    loadMunicipios().then(setDb).catch(() => {});
    loadAnpSummary().then((s) => { if (s) setAnp(s); else setAnpMissing(true); });
  }, []);
  return { db, anp, anpMissing };
}

/**
 * Informações de cada rota, carregadas sob demanda e guardadas em cache:
 * cidades do caminho, cidades com preço ANP, postos/radares/pedágios/trechos ruins (OSM)
 * e alertas da comunidade. Retorna { get(id), retry(id), version }.
 */
export function useRouteInsights(routes, selectedId, { db, anp, reportsVersion = 0, truck = false, heavy = false }) {
  const store = useRef(new Map());
  const [version, setVersion] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const bump = () => setVersion((v) => v + 1);

  const get = (id) => {
    let s = store.current.get(id);
    if (!s) store.current.set(id, (s = { status: 'idle', progress: 0 }));
    return s;
  };
  const routeById = (id) => routes.find((r) => r.id === id);

  const reprice = async (s) => {
    if (!s.features) return;
    s.stations = await priceStations(s.features.stations, { summary: anp, municipiosDb: db, userPrices: s.userPrices || [] });
    bump();
  };

  // cidades (rápido, para todas as rotas)
  useEffect(() => {
    if (!db) return;
    for (const r of routes) {
      const s = get(r.id);
      if (!s.index) s.index = new LineIndex(r.coords, r.cum);
      if (!s.cities) s.cities = citiesAlongRoute(db, r, 7000, s.index);
      if (anp && !s.anpCities) s.anpCities = anpCitiesAlongRoute(anp, r, s.index, 15000);
      if (!s.originCity) s.originCity = nearestCity(db, r.coords[0], 60);
    }
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, db, anp]);

  // postos, radares etc. (OpenStreetMap) só da rota selecionada.
  // Se faltou algum trecho (servidor ocupado), tenta de novo sozinho depois, sem atrapalhar o que já apareceu.
  useEffect(() => {
    const route = routeById(selectedId);
    if (!route) return;
    const s = get(route.id);
    if (s.truck !== truck) { s.status = 'idle'; s.truck = truck; }
    if (s.status === 'loading' || s.status === 'ok') return;
    const ctrl = new AbortController();
    let timer = null;
    const apply = (features) => {
      s.features = features;
      updateOfficial(route, s);
      s.status = 'ok';
      s.pricedWith = anp ? 'anp' : 'none';
      bump();
      reprice(s);
    };
    const refill = (attempt) => {
      if (attempt >= 3) { s.refilling = false; bump(); return; }
      s.refilling = true;
      timer = setTimeout(() => {
        fetchRouteFeatures(route, { signal: ctrl.signal, truck })
          .then((features) => {
            if (ctrl.signal.aborted) return;
            if (!features.partial || features.missingKm < (s.features?.missingKm ?? Infinity)) apply(features);
            if (features.partial) refill(attempt + 1);
            else { s.refilling = false; bump(); }
          })
          .catch(() => { if (!ctrl.signal.aborted) refill(attempt + 1); });
      }, [20000, 45000, 90000][attempt]);
    };
    Object.assign(s, { status: 'loading', progress: 0, error: '', refilling: false });
    bump();
    fetchRouteFeatures(route, { signal: ctrl.signal, truck, onProgress: (p) => { s.progress = p; bump(); } })
      .then((features) => {
        apply(features);
        if (features.partial) { refill(0); bump(); }
      })
      .catch((e) => {
        if (ctrl.signal.aborted) { s.status = 'idle'; return; }
        s.status = 'error';
        s.error = e.message || 'Falha ao carregar dados do caminho';
        refill(0);
        bump();
      });
    return () => {
      ctrl.abort();
      clearTimeout(timer);
      // saiu no meio de uma nova tentativa: na volta, tenta de novo
      if (s.refilling) { s.refilling = false; s.status = 'idle'; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, selectedId, retryNonce, truck]);

  // segurança (acidentes da PRF), pedágios e radares oficiais (ANTT) para todas as rotas.
  // Os da ANTT aparecem mesmo se o servidor do OpenStreetMap falhar.
  const plazas = useRef(null);
  const radars = useRef(null);
  const heavyRef = useRef(heavy);
  heavyRef.current = heavy;
  const updateOfficial = (route, s) => {
    if (!s.index) s.index = new LineIndex(route.coords, route.cum);
    const kmHits = s.safety?.kmHits || [];
    if (plazas.current || s.features) s.tollPlazas = tollsAlongRoute(route, plazas.current, s.features?.tolls || [], s.index, kmHits);
    if (radars.current || s.features) s.cameras = radarsAlongRoute(route, radars.current, s.features?.cameras || [], s.index, kmHits, { heavy: heavyRef.current });
  };
  useEffect(() => {
    if (!db || !routes.length) return;
    let alive = true;
    (async () => {
      const [summary, pl, rd] = await Promise.all([
        loadPrfSummary(),
        plazas.current || loadTollPlazas(),
        radars.current || loadRadars(),
      ]);
      if (!alive) return;
      plazas.current = pl;
      radars.current = rd;
      // primeiro o que já dá para mostrar (pedágios e radares), depois o sentido pela PRF
      for (const r of routes) updateOfficial(r, get(r.id));
      bump();
      for (const r of routes) {
        const s = get(r.id);
        if (!s.cities) s.cities = citiesAlongRoute(db, r, 7000, s.index);
        const ufs = routeUfs(s.cities, [nearestCity(db, r.coords[0], 80)?.uf, nearestCity(db, r.coords[r.coords.length - 1], 80)?.uf]);
        if (summary && !s.safety) {
          const states = await Promise.all(ufs.map((uf) => loadPrfState(uf)));
          if (!alive) return;
          s.safety = routeSafety(r, states.filter(Boolean), summary, s.index);
        }
        updateOfficial(r, s);
      }
      if (alive) bump();
    })().catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, db]);

  // caminhão/ônibus: limite dos pesados nos radares
  useEffect(() => {
    for (const r of routes) { const s = store.current.get(r.id); if (s) updateOfficial(r, s); }
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heavy]);

  // reprecifica se a base da ANP/municípios chegou depois dos postos
  useEffect(() => {
    const s = store.current.get(selectedId);
    if (!s?.features || !anp || s.pricedWith === 'anp') return;
    s.pricedWith = 'anp';
    reprice(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anp, db, selectedId, version]);

  // alertas da comunidade (no aparelho + compartilhados)
  useEffect(() => {
    const route = routeById(selectedId);
    if (!route) return;
    const s = get(route.id);
    const ctrl = new AbortController();
    fetchReports(bboxOf(route.coords), { signal: ctrl.signal })
      .then((all) => {
        if (!s.index) s.index = new LineIndex(route.coords, route.cum);
        s.reports = reportsAlongRoute(all, route, s.index);
        const prices = all.filter((r) => r.type === 'preco');
        const changed = prices.map((p) => p.id).join() !== (s.userPrices || []).map((p) => p.id).join();
        s.userPrices = prices;
        bump();
        if (changed) reprice(s);
      })
      .catch(() => {});
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, selectedId, reportsVersion]);

  return {
    version,
    get: (id) => store.current.get(id) || {},
    retry: (id) => { const s = get(id); s.status = 'idle'; setRetryNonce((n) => n + 1); },
  };
}
