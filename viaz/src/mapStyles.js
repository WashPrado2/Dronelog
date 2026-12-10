// Estilos de mapa gratuitos (sem chave): vetorial OpenFreeMap, satélite Esri, relevo OpenTopoMap, noturno OpenFreeMap (dark).

const raster = (id, tiles, attribution, maxzoom = 19, extra = {}) => ({
  id, source: { type: 'raster', tiles, tileSize: 256, attribution, maxzoom }, extra,
});

const ESRI_ATTR = 'Imagens © Esri, Maxar, Earthstar Geographics e comunidade GIS';
const ESRI = (svc) => [`https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`];

function rasterStyle(layers) {
  const style = { version: 8, sources: {}, layers: [{ id: 'fundo', type: 'background', paint: { 'background-color': '#dfe6ea' } }] };
  for (const l of layers) {
    style.sources[l.id] = l.source;
    style.layers.push({ id: l.id, type: 'raster', source: l.id, ...l.extra });
  }
  return style;
}

export const MAP_STYLES = {
  mapa: { label: 'Mapa', emoji: '🗺️', style: 'https://tiles.openfreemap.org/styles/liberty' },
  satelite: {
    label: 'Satélite', emoji: '🛰️',
    style: rasterStyle([raster('esri-img', ESRI('World_Imagery'), ESRI_ATTR)]),
  },
  hibrido: {
    label: 'Híbrido', emoji: '🌎',
    style: rasterStyle([
      raster('esri-img', ESRI('World_Imagery'), ESRI_ATTR),
      raster('esri-vias', ESRI('Reference/World_Transportation'), '', 19, { paint: { 'raster-opacity': 0.9 } }),
      raster('esri-nomes', ESRI('Reference/World_Boundaries_and_Places'), ''),
    ]),
  },
  relevo: {
    label: 'Relevo', emoji: '⛰️',
    style: rasterStyle([raster('topo', ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://b.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://c.tile.opentopomap.org/{z}/{x}/{y}.png'],
      '© OpenStreetMap, SRTM · estilo © OpenTopoMap (CC-BY-SA)', 17)]),
  },
  // mesmo mapa (OpenFreeMap) em versão escura: usa os pedaços baixados para viagem sem sinal
  noturno: { label: 'Noturno', emoji: '🌙', style: 'https://tiles.openfreemap.org/styles/dark' },
  claro: { label: 'Claro', emoji: '☀️', style: 'https://tiles.openfreemap.org/styles/positron' },
};

/** Usado se o estilo escolhido não carregar. */
export const FALLBACK_STYLE = rasterStyle([
  raster('osm', ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], '© colaboradores do OpenStreetMap', 19),
]);

export const DARK_STYLES = new Set(['noturno', 'satelite', 'hibrido']);

/** Camada opcional de trânsito em tempo real (precisa de chave TomTom). */
export const trafficTiles = (key) => [`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}&tileSize=256`];
