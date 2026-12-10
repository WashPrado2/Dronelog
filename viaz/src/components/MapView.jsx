import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MAP_STYLES, FALLBACK_STYLE, trafficTiles } from '../mapStyles.js';
import { BRAZIL_CENTER } from '../config.js';
import { createImage } from './mapIcons.js';
import { userIconSvg } from './userIcons.js';
import { haversine } from '../lib/geo.js';

const EMPTY = { type: 'FeatureCollection', features: [] };
const SOURCES = ['rc-routes', 'rc-segs', 'rc-points', 'rc-marks'];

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

// Mapa mais limpo (e mais leve de desenhar): sem prédios 3D e sem a enxurrada de ícones de comércio.
function simplifyStyle(map) {
  for (const layer of map.getStyle()?.layers || []) {
    if (layer.id.startsWith('rc-')) continue;
    const id = layer.id;
    const hide = layer.type === 'fill-extrusion' || /^poi(?!.*(airport|transit|hospital))/i.test(id) || /aeroway.*label|housenumber/i.test(id);
    if (hide) { try { map.setLayoutProperty(id, 'visibility', 'none'); } catch { /* ok */ } }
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
      'line-color': ['case', ['get', 'sel'], opts.dark ? '#0a2a6b' : '#0b3fa8', opts.dark ? '#3a3f47' : '#8f98a6'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['case', ['get', 'sel'], 7, 5], 15, ['case', ['get', 'sel'], 17, 11]],
    },
  }, firstSymbol);
  add({
    id: 'rc-route', type: 'line', source: 'rc-routes',
    layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['get', 'z'] },
    paint: {
      'line-color': ['case', ['get', 'sel'], opts.dark ? '#4d8dff' : '#1a6bff', opts.dark ? '#6b7280' : '#c3cad4'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['case', ['get', 'sel'], 4.5, 3], 15, ['case', ['get', 'sel'], 12, 7]],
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
  // radares: com o mapa afastado, só os que não se sobrepõem (sem amontoado de placas); de perto, todos.
  // Ficam abaixo das paradas planejadas, que têm preferência.
  const cam = { 'icon-image': ['get', 'icon'], 'icon-anchor': 'center', 'symbol-sort-key': ['get', 'rank'] };
  add({ id: 'rc-pts-cam-far', type: 'symbol', source: 'rc-points', filter: ['==', ['get', 'grp'], 'cam'], maxzoom: 11, layout: { ...cam, 'icon-padding': 1 } });
  add({ id: 'rc-pts-cam', type: 'symbol', source: 'rc-points', filter: ['==', ['get', 'grp'], 'cam'], minzoom: 11, layout: { ...cam, 'icon-allow-overlap': true } });
  sym('rc-pts-top', 'top', { layout: { 'icon-allow-overlap': true, 'icon-image': ['get', 'icon'], 'icon-anchor': 'left', 'icon-offset': [-15, 0], 'symbol-sort-key': ['get', 'rank'] } });
  add({ id: 'rc-marks', type: 'symbol', source: 'rc-marks', layout: { 'icon-image': ['get', 'icon'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true } });
}

const DOT_SVG = `<svg viewBox="0 0 44 44" width="40" height="40" aria-hidden="true">
  <path d="M22 2 L29 13 Q22 10 15 13 Z" fill="#1a6bff" opacity=".85"/>
  <circle cx="22" cy="22" r="17" fill="rgba(26,107,255,.16)"/>
  <circle cx="22" cy="22" r="8.5" fill="#1a6bff" stroke="#fff" stroke-width="3.5"/>
</svg>`;

const lerp = (a, b, k) => a + (b - a) * k;
const angleLerp = (a, b, k) => { const d = ((((b - a) % 360) + 540) % 360) - 180; return (a + d * k + 360) % 360; };
const zoomFor = (kmh) => (kmh == null ? 16.5 : kmh > 90 ? 15.2 : kmh > 60 ? 15.7 : kmh > 30 ? 16.3 : 16.9);

const MapView = forwardRef(function MapView(
  { styleKey, dark, data, user, follow, onPoiClick, onRouteClick, onLongPress, onUserMove, trafficKey, showTraffic, userIcon = 'seta' },
  ref,
) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const props = useRef({});
  props.current = { data, user, follow, dark, onPoiClick, onRouteClick, onLongPress, onUserMove, trafficKey, showTraffic, userIcon };
  const styleRef = useRef(styleKey);
  // animação do marcador: anda suave entre uma leitura do GPS e a próxima (e a câmera vai junto)
  const anim = useRef({ cur: null, from: null, to: null, t0: 0, dur: 0, raf: 0, lastFix: 0, lastFrame: 0, easeUntil: 0 });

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

  // seta/ponto do usuário: marcador desenhado em SVG (nítido e leve de mover a cada quadro)
  const markerRef = useRef(null);
  const drawUser = (u) => {
    const map = mapRef.current;
    if (!map) return;
    if (!u) { if (markerRef.current?.added) { markerRef.current.remove(); markerRef.current.added = false; } return; }
    let m = markerRef.current;
    if (!m) {
      const node = document.createElement('div');
      node.classList.add('user-marker');
      m = markerRef.current = new maplibregl.Marker({ element: node, rotationAlignment: 'map', pitchAlignment: 'map' });
      m.kind = '';
      m.added = false;
    }
    const icon = props.current.userIcon || 'seta';
    const kind = u.nav ? `nav:${icon}` : 'dot';
    if (m.kind !== kind) {
      const node = m.getElement();
      node.classList.remove('nav', 'dot', 'seta', 'carro', 'caminhao');
      node.classList.add(...(u.nav ? ['nav', icon] : ['dot']));
      node.innerHTML = u.nav ? userIconSvg(icon) : DOT_SVG;
      m.kind = kind;
    }
    m.setLngLat(u.coord).setRotation(u.heading || 0);
    if (!m.added) { m.addTo(map); m.added = true; }
  };

  const moveCamera = (u, now) => {
    const map = mapRef.current;
    const f = props.current.follow;
    const a = anim.current;
    if (!map || !f || !u || now < a.easeUntil) return false;
    const dt = a.lastFrame ? Math.min(200, now - a.lastFrame) : 16;
    a.lastFrame = now;
    const z = map.getZoom();
    const tz = zoomFor(u.speed);
    const zoom = Math.abs(tz - z) < 0.01 ? tz : lerp(z, tz, Math.min(1, dt / 1500));
    map.jumpTo({ center: u.coord, zoom, bearing: f.northUp ? 0 : u.heading || 0, pitch: f.northUp ? 0 : 55 });
    return Math.abs(tz - zoom) > 0.01;
  };

  const frame = (now) => {
    const a = anim.current;
    a.raf = 0;
    if (!a.to) return;
    const k = a.dur ? Math.min(1, (now - a.t0) / a.dur) : 1;
    const ease = k; // velocidade constante: parece carro andando, não pulando
    a.cur = {
      coord: [lerp(a.from.coord[0], a.to.coord[0], ease), lerp(a.from.coord[1], a.to.coord[1], ease)],
      heading: angleLerp(a.from.heading, a.to.heading, Math.min(1, ease * 1.4)),
      nav: a.to.nav, speed: a.to.speed,
    };
    drawUser(a.cur);
    const more = moveCamera(a.cur, now);
    if (k < 1 || more) a.raf = requestAnimationFrame(frame);
  };
  const kick = () => { const a = anim.current; if (!a.raf) a.raf = requestAnimationFrame(frame); };

  const applyUser = () => {
    const u = props.current.user;
    const a = anim.current;
    if (!u) { a.cur = a.to = a.from = null; drawUser(null); return; }
    const now = performance.now();
    const target = { coord: u.coord, heading: u.heading ?? a.cur?.heading ?? 0, nav: !!u.nav, speed: u.speedKmh };
    const gap = a.lastFix ? now - a.lastFix : 1000;
    a.lastFix = now;
    // primeiro ponto, salto grande ou fora da navegação: vai direto
    if (!a.cur || !u.nav || haversine(a.cur.coord, u.coord) > 800) {
      a.cur = a.from = a.to = target;
      a.dur = 0;
      drawUser(target);
      if (u.nav) kick();
      return;
    }
    a.from = { ...a.cur };
    a.to = target;
    a.t0 = now;
    // dura o tempo até a próxima leitura do GPS (normalmente ~1 s)
    a.dur = Math.min(1600, Math.max(250, gap * 1.08));
    kick();
  };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: el.current,
      style: MAP_STYLES[styleKey]?.style || MAP_STYLES.mapa.style,
      center: BRAZIL_CENTER,
      zoom: 3.4,
      maxPitch: 70,
      attributionControl: { compact: true },
      // mais rápido no celular: no máximo 2× de densidade, sem esmaecer pedaços e sem recarregar os que já vieram
      pixelRatio: Math.min(2, window.devicePixelRatio || 1),
      fadeDuration: 0,
      refreshExpiredTiles: false,
      maxTileCacheSize: 600,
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
      simplifyStyle(map);
      installOverlays(map, props.current);
      applyData();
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

    const poiLayers = ['rc-pts-low', 'rc-pts-mid', 'rc-pts-top', 'rc-pts-cam-far', 'rc-pts-cam'];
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

    return () => { cancelAnimationFrame(anim.current.raf); map.remove(); };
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
    // liga/desliga a camada de trânsito; cores da rota conforme o tema
    for (const id of ['rc-traffic-tiles', 'rc-route-casing', 'rc-route']) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource('rc-traffic-tiles')) map.removeSource('rc-traffic-tiles');
    installOverlays(map, props.current);
    // a rota fica abaixo dos ícones
    for (const id of ['rc-traffic', 'rc-segs', 'rc-pts-low', 'rc-pts-mid', 'rc-pts-cam-far', 'rc-pts-cam', 'rc-pts-top', 'rc-marks']) if (map.getLayer(id)) map.moveLayer(id);
  }, [trafficKey, showTraffic, dark]);

  useEffect(applyData, [data]);
  useEffect(applyUser, [user]);
  // trocou seta/carro/caminhão nos Ajustes: redesenha na hora, mesmo parado
  useEffect(() => { const a = anim.current; if (a.cur) drawUser(a.cur); }, [userIcon]);

  // começou a seguir (navegação ou "recentralizar"): vai até você com uma animação curta, depois acompanha quadro a quadro
  const followOn = !!follow;
  const northUp = !!follow?.northUp;
  useEffect(() => {
    const map = mapRef.current;
    const a = anim.current;
    if (!map) return;
    if (!followOn) return;
    const h = map.getContainer().clientHeight;
    const u = a.cur || a.to;
    const pad = { top: Math.round(h * 0.42), bottom: 0, left: 0, right: 0 };
    a.easeUntil = performance.now() + 750;
    a.lastFrame = 0;
    map.easeTo({
      padding: pad, duration: 700, essential: true,
      ...(u ? { center: u.coord, zoom: zoomFor(u.speed), bearing: northUp ? 0 : u.heading || 0, pitch: northUp ? 0 : 55 } : {}),
    });
    setTimeout(kick, 760);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followOn, northUp]);

  useImperativeHandle(ref, () => ({
    get map() { return mapRef.current; },
    fitBounds(bbox, padding) {
      const map = mapRef.current;
      if (!map || !bbox || !isFinite(bbox[0])) return;
      const p = typeof padding === 'number' ? { top: padding, bottom: padding, left: padding, right: padding } : { ...(padding || visiblePadding(map.getContainer())) };
      const h = map.getContainer().clientHeight;
      const w = map.getContainer().clientWidth;
      // tela baixa (iPhone com a barra do Safari): sobra pouco mapa entre o topo e o painel.
      // Em vez de espremer a rota numa faixa fininha (o mapa ia parar no mundo inteiro),
      // garante uma faixa de pelo menos 40% da tela, deixando a rota passar um pouco por trás do topo e do painel.
      const minBand = Math.min(h - 40, Math.max(160, h * 0.4));
      const lack = minBand - (h - p.top - p.bottom);
      if (lack > 0) {
        p.top = Math.max(16, p.top - lack / 2);
        p.bottom = Math.max(16, h - p.top - minBand);
      }
      if (p.left + p.right > w - 60) { const k = (w - 60) / (p.left + p.right); p.left *= k; p.right *= k; }
      map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: p, duration: 800, maxZoom: 15, bearing: 0, pitch: 0 });
    },
    flyTo(coord, zoom = 15) {
      mapRef.current?.flyTo({ center: coord, zoom, duration: 900, essential: true });
    },
    resetView() {
      mapRef.current?.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 500 });
    },
    center() { return mapRef.current?.getCenter().toArray(); },
  }));

  return <div ref={el} className="map" />;
});

export default MapView;
