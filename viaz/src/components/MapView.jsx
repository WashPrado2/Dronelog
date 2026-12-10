import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MAP_STYLES, FALLBACK_STYLE, trafficTiles } from '../mapStyles.js';
import { BRAZIL_CENTER } from '../config.js';
import { createImage } from './mapIcons.js';

const EMPTY = { type: 'FeatureCollection', features: [] };
const SOURCES = ['rc-routes', 'rc-segs', 'rc-points', 'rc-marks', 'rc-user'];

// Espaço livre do mapa descontando os painéis sobrepostos (busca no topo, folha de rotas embaixo
// ou painel lateral no computador), para enquadrar a rota na parte realmente visível.
function visiblePadding(container) {
  const box = container.getBoundingClientRect();
  const pad = { top: 40, bottom: 40, left: 40, right: 40 };
  for (const el of document.querySelectorAll('.top, .sheet')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.width < box.width * 0.6) {
      pad.left = Math.max(pad.left, r.right - box.left + 30);
    } else if ((r.top + r.bottom) / 2 - box.top < box.height / 2) {
      pad.top = Math.max(pad.top, r.bottom - box.top + 24);
    } else {
      pad.bottom = Math.max(pad.bottom, box.bottom - r.top + 24);
    }
  }
  return pad;
}

// Os estilos gratuitos mostram nomes em inglês ("Brazil"): troca para o nome em português quando existir.
const PT_NAME = ['coalesce', ['get', 'name:pt'], ['get', 'name']];
function localizeLabels(map) {
  for (const layer of map.getStyle()?.layers || []) {
    if (layer.type !== 'symbol' || layer.id.startsWith('rc-')) continue;
    const tf = map.getLayoutProperty(layer.id, 'text-field');
    if (tf == null) continue;
    const str = JSON.stringify(tf);
    if (!/name/.test(str) || /ref|housenumber/.test(str)) continue;
    try { map.setLayoutProperty(layer.id, 'text-field', PT_NAME); } catch { /* camada sem suporte: mantém */ }
  }
}

function installOverlays(map, opts) {
  for (const id of SOURCES) if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data: EMPTY });
  const layers = map.getStyle().layers || [];
  const firstSymbol = layers.find((l) => l.type === 'symbol')?.id;
  const add = (layer, before) => { if (!map.getLayer(layer.id)) map.addLayer(layer, before); };

  if (opts.trafficKey && opts.showTraffic && !map.getSource('rc-traffic-tiles')) {
    map.addSource('rc-traffic-tiles', { type: 'raster', tiles: trafficTiles(opts.trafficKey), tileSize: 256, attribution: 'Trânsito © TomTom' });
    add({ id: 'rc-traffic-tiles', type: 'raster', source: 'rc-traffic-tiles', paint: { 'raster-opacity': 0.85 } }, firstSymbol);
  }
  add({
    id: 'rc-route-casing', type: 'line', source: 'rc-routes',
    layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['get', 'z'] },
    paint: {
      'line-color': ['case', ['get', 'sel'], '#2a1608', '#6b7480'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['case', ['get', 'sel'], 7, 5], 15, ['case', ['get', 'sel'], 16, 11]],
    },
  }, firstSymbol);
  add({
    id: 'rc-route', type: 'line', source: 'rc-routes',
    layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['get', 'z'] },
    paint: {
      'line-color': ['case', ['get', 'sel'], ['get', 'color'], '#aeb6c2'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['case', ['get', 'sel'], 4.5, 3], 15, ['case', ['get', 'sel'], 11, 7]],
    },
  }, firstSymbol);
  add({
    id: 'rc-traffic', type: 'line', source: 'rc-segs', filter: ['==', ['get', 'kind'], 'traffic'],
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 4, 15, 10] },
  });
  add({
    id: 'rc-segs', type: 'line', source: 'rc-segs', filter: ['!=', ['get', 'kind'], 'traffic'],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 4, 15, 10], 'line-dasharray': [1.2, 1] },
  });
  const sym = (id, grp, extra = {}) => add({
    id, type: 'symbol', source: 'rc-points', filter: ['==', ['get', 'grp'], grp], ...extra,
    layout: { 'icon-image': ['get', 'icon'], 'icon-anchor': 'left', 'icon-offset': [-15, 0], 'symbol-sort-key': ['get', 'rank'], ...(extra.layout || {}) },
  });
  sym('rc-pts-low', 'low', { minzoom: 11 });
  sym('rc-pts-mid', 'mid', { minzoom: 5 });
  sym('rc-pts-top', 'top', { layout: { 'icon-allow-overlap': true, 'icon-image': ['get', 'icon'], 'icon-anchor': 'left', 'icon-offset': [-15, 0], 'symbol-sort-key': ['get', 'rank'] } });
  add({ id: 'rc-marks', type: 'symbol', source: 'rc-marks', layout: { 'icon-image': ['get', 'icon'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true } });
  add({
    id: 'rc-user', type: 'symbol', source: 'rc-user',
    layout: {
      'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-rotate': ['get', 'heading'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
    },
  });
}

const MapView = forwardRef(function MapView(
  { styleKey, data, user, onPoiClick, onRouteClick, onLongPress, onUserMove, trafficKey, showTraffic },
  ref,
) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const props = useRef({});
  props.current = { data, user, onPoiClick, onRouteClick, onLongPress, onUserMove, trafficKey, showTraffic };
  const styleRef = useRef(styleKey);

  const applyData = () => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded() && !map.getSource('rc-routes')) return;
    const d = props.current.data || {};
    const set = (id, fc) => map.getSource(id)?.setData(fc || EMPTY);
    set('rc-routes', d.routes);
    set('rc-segs', d.segs);
    set('rc-points', d.points);
    set('rc-marks', d.marks);
  };
  const applyUser = () => {
    const map = mapRef.current;
    const u = props.current.user;
    const src = map?.getSource('rc-user');
    if (!src) return;
    src.setData(u ? {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: u.coord }, properties: { heading: u.heading || 0, icon: u.nav ? 'user|nav' : 'user|dot' } }],
    } : EMPTY);
  };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: el.current,
      style: MAP_STYLES[styleKey]?.style || MAP_STYLES.mapa.style,
      center: BRAZIL_CENTER,
      zoom: 3.4,
      maxPitch: 70,
      attributionControl: { compact: true },
      fadeDuration: 150,
    });
    mapRef.current = map;
    if (typeof window !== 'undefined') window.__rcMap = map; // ajuda na depuração
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    map.on('styleimagemissing', (e) => {
      if (map.hasImage(e.id)) return;
      const img = createImage(e.id);
      if (img) map.addImage(e.id, { width: img.width, height: img.height, data: img.data }, { pixelRatio: img.pixelRatio });
    });
    map.on('style.load', () => {
      localizeLabels(map);
      installOverlays(map, props.current);
      applyData();
      applyUser();
    });
    let styleFailed = false;
    map.on('error', (e) => {
      const msg = String(e?.error?.message || '');
      // se o estilo vetorial não carregar (rede bloqueada etc.), usa o OpenStreetMap padrão
      if (!styleFailed && !map.isStyleLoaded() && /style|Failed to fetch|NetworkError|404/i.test(msg)) {
        styleFailed = true;
        map.setStyle(FALLBACK_STYLE, { diff: false });
      }
    });

    const poiLayers = ['rc-pts-low', 'rc-pts-mid', 'rc-pts-top'];
    for (const lid of poiLayers) {
      map.on('click', lid, (e) => {
        const f = e.features?.[0];
        if (f) props.current.onPoiClick?.(f.properties.id, f.properties.kind);
      });
      map.on('mouseenter', lid, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', lid, () => { map.getCanvas().style.cursor = ''; });
    }
    map.on('click', 'rc-route', (e) => {
      const hitPoi = map.queryRenderedFeatures(e.point, { layers: poiLayers.filter((l) => map.getLayer(l)) });
      if (hitPoi.length) return;
      const f = e.features?.[0];
      if (f) props.current.onRouteClick?.(f.properties.id);
    });

    // toque longo (celular) ou botão direito (computador)
    let timer = null, start = null;
    const cancel = () => { clearTimeout(timer); timer = null; };
    map.on('touchstart', (e) => {
      if (e.originalEvent.touches?.length > 1) return cancel();
      start = e.point;
      const ll = e.lngLat.toArray();
      timer = setTimeout(() => props.current.onLongPress?.(ll), 600);
    });
    map.on('touchmove', (e) => { if (start && e.point.dist(start) > 12) cancel(); });
    map.on('touchend', cancel);
    map.on('touchcancel', cancel);
    map.on('dragstart', cancel);
    map.on('contextmenu', (e) => props.current.onLongPress?.(e.lngLat.toArray()));
    map.on('movestart', (e) => { if (e.originalEvent) props.current.onUserMove?.(); });

    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRef.current === styleKey) return;
    styleRef.current = styleKey;
    map.setStyle(MAP_STYLES[styleKey]?.style || MAP_STYLES.mapa.style, { diff: false });
  }, [styleKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource('rc-routes')) return;
    // liga/desliga a camada de trânsito
    if (map.getLayer('rc-traffic-tiles')) map.removeLayer('rc-traffic-tiles');
    if (map.getSource('rc-traffic-tiles')) map.removeSource('rc-traffic-tiles');
    installOverlays(map, props.current);
  }, [trafficKey, showTraffic]);

  useEffect(applyData, [data]);
  useEffect(applyUser, [user]);

  useImperativeHandle(ref, () => ({
    get map() { return mapRef.current; },
    fitBounds(bbox, padding) {
      const map = mapRef.current;
      if (!map || !bbox || !isFinite(bbox[0])) return;
      const p = typeof padding === 'number' ? { top: padding, bottom: padding, left: padding, right: padding } : { ...(padding || visiblePadding(map.getContainer())) };
      const h = map.getContainer().clientHeight;
      const w = map.getContainer().clientWidth;
      if (p.top + p.bottom > h - 60) { const k = (h - 60) / (p.top + p.bottom); p.top *= k; p.bottom *= k; }
      if (p.left + p.right > w - 60) { const k = (w - 60) / (p.left + p.right); p.left *= k; p.right *= k; }
      map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: p, duration: 800, maxZoom: 15, bearing: 0, pitch: 0 });
    },
    flyTo(coord, zoom = 15) {
      mapRef.current?.flyTo({ center: coord, zoom, duration: 900, essential: true });
    },
    follow(coord, heading, speedKmh, { pitch = 55, northUp = false } = {}) {
      const map = mapRef.current;
      if (!map) return;
      const zoom = speedKmh == null ? 16.5 : speedKmh > 90 ? 15 : speedKmh > 60 ? 15.6 : speedKmh > 30 ? 16.3 : 17;
      const h = map.getContainer().clientHeight;
      map.easeTo({
        center: coord, zoom, pitch: northUp ? 0 : pitch, bearing: northUp ? 0 : heading ?? map.getBearing(),
        padding: { top: h * 0.42, bottom: 0, left: 0, right: 0 }, duration: 900, easing: (t) => t, essential: true,
      });
    },
    resetView() {
      mapRef.current?.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 500 });
    },
    center() { return mapRef.current?.getCenter().toArray(); },
  }));

  return <div ref={el} className="map" />;
});

export default MapView;
