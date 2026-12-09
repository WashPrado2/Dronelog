import { useEffect, useRef, useState } from 'react';
import { LineIndex, bboxOf } from '../lib/geo.js';
import { loadMunicipios, citiesAlongRoute, nearestCity } from '../services/municipios.js';
import { loadAnpSummary, anpCitiesAlongRoute, priceStations } from '../services/anp.js';
import { fetchRouteFeatures } from '../services/overpass.js';
import { fetchReports, reportsAlongRoute } from '../services/reports.js';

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
export function useRouteInsights(routes, selectedId, { db, anp, reportsVersion = 0 }) {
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

  // postos, radares etc. (OpenStreetMap) só da rota selecionada
  useEffect(() => {
    const route = routeById(selectedId);
    if (!route) return;
    const s = get(route.id);
    if (s.status === 'loading' || s.status === 'ok') return;
    const ctrl = new AbortController();
    Object.assign(s, { status: 'loading', progress: 0, error: '' });
    bump();
    fetchRouteFeatures(route, { signal: ctrl.signal, onProgress: (p) => { s.progress = p; bump(); } })
      .then((features) => {
        s.features = features;
        s.status = 'ok';
        s.pricedWith = anp ? 'anp' : 'none';
        bump();
        return reprice(s);
      })
      .catch((e) => {
        if (ctrl.signal.aborted) { s.status = 'idle'; return; }
        s.status = 'error';
        s.error = e.message || 'Falha ao carregar dados do caminho';
        bump();
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, selectedId, retryNonce]);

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
