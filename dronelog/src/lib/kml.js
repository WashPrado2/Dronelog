// Importar e exportar talhões: KML (Google Earth, DJI SmartFarm, controle do drone), KMZ e GeoJSON.
// O leitor de KML não depende do navegador: funciona também nos testes.

import { unzipSync, strFromU8 } from 'fflate';
import { semRepetirFim, pontoValido } from './geo.js';

const tag = (nome) => `(?:[\\w-]+:)?${nome}`;
const bloco = (nome) => new RegExp(`<${tag(nome)}\\b[^>]*>([\\s\\S]*?)</${tag(nome)}>`, 'gi');
const um = (texto, nome) => {
  const m = new RegExp(`<${tag(nome)}\\b[^>]*>([\\s\\S]*?)</${tag(nome)}>`, 'i').exec(texto);
  return m ? m[1] : null;
};
const todos = (texto, nome) => [...texto.matchAll(bloco(nome))].map((m) => m[1]);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function textoLimpo(s) {
  if (s == null) return '';
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m))
    .replace(/\s+/g, ' ')
    .trim();
}

/** "lon,lat[,alt] lon,lat[,alt] ..." → [[lon, lat], ...] */
function lerCoordenadas(s) {
  return String(s || '')
    .trim()
    .split(/\s+/)
    .map((par) => par.split(',').map(Number))
    .filter((p) => p.length >= 2 && pontoValido(p))
    .map(([lon, lat]) => [lon, lat]);
}

const anelDe = (texto) => semRepetirFim(lerCoordenadas(um(um(texto, 'LinearRing') || '', 'coordinates')));

/** Lê um KML e devolve [{ nome, coords, buracos }]. */
export function lerKml(texto) {
  const out = [];
  const marcas = todos(texto, 'Placemark');
  const fontes = marcas.length ? marcas : [texto];
  fontes.forEach((pm, i) => {
    const nome = textoLimpo(um(pm, 'name')) || '';
    const poligonos = todos(pm, 'Polygon');
    poligonos.forEach((pol, j) => {
      const fora = um(pol, 'outerBoundaryIs');
      const coords = fora ? anelDe(fora) : [];
      if (coords.length < 3) return;
      const buracos = todos(pol, 'innerBoundaryIs').map(anelDe).filter((b) => b.length >= 3);
      out.push({ nome: (nome || `Área ${i + 1}`) + (poligonos.length > 1 ? ` (${j + 1})` : ''), coords, buracos });
    });
    // contorno desenhado como linha fechada (comum no Google Earth)
    if (!poligonos.length) {
      for (const ls of todos(pm, 'LineString')) {
        const pts = lerCoordenadas(um(ls, 'coordinates'));
        if (pts.length >= 4 && Math.abs(pts[0][0] - pts.at(-1)[0]) < 1e-6 && Math.abs(pts[0][1] - pts.at(-1)[1]) < 1e-6) {
          out.push({ nome: nome || `Área ${i + 1}`, coords: semRepetirFim(pts), buracos: [] });
        }
      }
    }
  });
  return out;
}

/** Lê GeoJSON (Feature, FeatureCollection, Polygon ou MultiPolygon). */
export function lerGeoJson(json) {
  const obj = typeof json === 'string' ? JSON.parse(json) : json;
  const out = [];
  const add = (geom, nome) => {
    if (!geom) return;
    const pols = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
    pols.forEach((pol, j) => {
      const [fora, ...dentro] = pol.map((anel) => semRepetirFim(anel.filter(pontoValido).map(([x, y]) => [x, y])));
      if (!fora || fora.length < 3) return;
      out.push({ nome: nome + (pols.length > 1 ? ` (${j + 1})` : ''), coords: fora, buracos: dentro.filter((b) => b.length >= 3) });
    });
  };
  const feats = obj.type === 'FeatureCollection' ? obj.features : obj.type === 'Feature' ? [obj] : [{ geometry: obj, properties: {} }];
  feats.forEach((f, i) => {
    const p = f.properties || {};
    add(f.geometry, String(p.name || p.nome || p.Name || p.NOME || p.talhao || `Área ${i + 1}`));
  });
  return out;
}

/** Lê o arquivo escolhido pela pessoa (KML, KMZ, GeoJSON). */
export async function lerArquivoDeArea(file) {
  const nome = (file.name || '').toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  if (nome.endsWith('.kmz') || (buf[0] === 0x50 && buf[1] === 0x4b)) {
    const arquivos = unzipSync(buf);
    const kml = Object.keys(arquivos).find((k) => k.toLowerCase().endsWith('.kml'));
    if (!kml) throw new Error('Não achei o KML dentro do KMZ.');
    return lerKml(strFromU8(arquivos[kml]));
  }
  const texto = strFromU8(buf);
  if (nome.endsWith('.json') || nome.endsWith('.geojson') || /^\s*\{/.test(texto)) return lerGeoJson(texto);
  return lerKml(texto);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const anelKml = (anel) => {
  const fechado = [...anel, anel[0]];
  return `<LinearRing><coordinates>${fechado.map(([x, y]) => `${x.toFixed(7)},${y.toFixed(7)},0`).join(' ')}</coordinates></LinearRing>`;
};

/** Gera um KML com os talhões (para o Google Earth ou para levar ao controle do drone). */
export function gerarKml(areas, titulo = 'Talhões') {
  const marcas = areas
    .filter((a) => a.coords?.length >= 3)
    .map((a) => {
      const desc = [a.fazenda && `Fazenda/cliente: ${a.fazenda}`, a.cultura && `Cultura: ${a.cultura}`, a.areaHa && `Área: ${a.areaHa.toFixed(2).replace('.', ',')} ha`]
        .filter(Boolean).join('\n');
      const buracos = (a.buracos || []).map((b) => `<innerBoundaryIs>${anelKml(b)}</innerBoundaryIs>`).join('');
      return `  <Placemark>
    <name>${esc(a.nome)}</name>${desc ? `\n    <description>${esc(desc)}</description>` : ''}
    <styleUrl>#talhao</styleUrl>
    <Polygon><outerBoundaryIs>${anelKml(a.coords)}</outerBoundaryIs>${buracos}</Polygon>
  </Placemark>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${esc(titulo)}</name>
  <Style id="talhao"><LineStyle><color>ff00e6ff</color><width>2</width></LineStyle><PolyStyle><color>4000e6ff</color></PolyStyle></Style>
${marcas}
</Document>
</kml>
`;
}
