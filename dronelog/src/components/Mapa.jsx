// Mapa de satélite (Esri, grátis e sem chave) com os talhões e o desenho do contorno.
// Desenhar: toque no mapa para pôr pontos; arraste um ponto para mudar; toque no "+" entre dois pontos para criar outro.
import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { centro, limites } from '../lib/geo.js';
import { Icone } from './ui.jsx';

const ESRI = (s) => `https://server.arcgisonline.com/ArcGIS/rest/services/${s}/MapServer/tile/{z}/{y}/{x}`;
export const ESTILO_SATELITE = {
  version: 8,
  sources: {
    sat: { type: 'raster', tiles: [ESRI('World_Imagery')], tileSize: 256, maxzoom: 18, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics' },
    nomes: { type: 'raster', tiles: [ESRI('Reference/World_Boundaries_and_Places')], tileSize: 256, maxzoom: 18 },
  },
  layers: [
    { id: 'fundo', type: 'background', paint: { 'background-color': '#1d2a21' } },
    { id: 'sat', type: 'raster', source: 'sat' },
    { id: 'nomes', type: 'raster', source: 'nomes', paint: { 'raster-opacity': 0.85 } },
  ],
};

const VAZIO = { type: 'FeatureCollection', features: [] };
const fechar = (anel) => [...anel, anel[0]];

function geoAreas(areas, destaque) {
  return {
    type: 'FeatureCollection',
    features: areas.filter((a) => a.coords?.length >= 3).map((a) => ({
      type: 'Feature',
      id: undefined,
      properties: { id: a.id, destaque: a.id === destaque ? 1 : 0 },
      geometry: { type: 'Polygon', coordinates: [fechar(a.coords), ...(a.buracos || []).map(fechar)] },
    })),
  };
}

function geoEdicao(anel) {
  if (!anel?.length) return VAZIO;
  const f = [];
  if (anel.length >= 3) f.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [fechar(anel)] } });
  if (anel.length >= 2) f.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: anel.length >= 3 ? fechar(anel) : anel } });
  return { type: 'FeatureCollection', features: f };
}

/**
 * props:
 *  areas, destaque (id), onClicarArea(id)
 *  editando (anel [[lon,lat]...] ou null), onEditar(novoAnel), selecionado, onSelecionar(i)
 *  enquadrar: muda → o mapa se ajusta (ex.: id da área aberta)
 *  meuLocal: [lon, lat] | null (ponto azul)
 *  voarPara: { ponto, zoom } (novo objeto a cada pedido)
 */
export default function Mapa({ areas = [], destaque, onClicarArea, editando = null, onEditar, selecionado = -1, onSelecionar, enquadrar, meuLocal, voarPara, className = '' }) {
  const caixa = useRef(null);
  const mapa = useRef(null);
  const pronto = useRef(false);
  const marcadores = useRef([]);
  const rotulos = useRef([]);
  const eu = useRef(null);
  const props = useRef({});
  props.current = { onClicarArea, onEditar, editando, onSelecionar };
  const [carregou, setCarregou] = useState(false);

  // cria o mapa uma vez
  useEffect(() => {
    const m = new maplibregl.Map({
      container: caixa.current,
      style: ESTILO_SATELITE,
      center: [-52, -15],
      zoom: 3.6,
      maxZoom: 20,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    m.on('load', () => {
      m.addSource('areas', { type: 'geojson', data: VAZIO });
      m.addLayer({ id: 'areas-fill', type: 'fill', source: 'areas', paint: { 'fill-color': '#ffd60a', 'fill-opacity': ['case', ['==', ['get', 'destaque'], 1], 0.32, 0.16] } });
      m.addLayer({ id: 'areas-line', type: 'line', source: 'areas', paint: { 'line-color': '#ffd60a', 'line-width': ['case', ['==', ['get', 'destaque'], 1], 3.2, 2] } });
      m.addSource('edicao', { type: 'geojson', data: VAZIO });
      m.addLayer({ id: 'edicao-fill', type: 'fill', source: 'edicao', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#22d3ee', 'fill-opacity': 0.22 } });
      m.addLayer({ id: 'edicao-line', type: 'line', source: 'edicao', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#22d3ee', 'line-width': 3 } });
      pronto.current = true;
      setCarregou(true);
    });
    m.on('click', (e) => {
      if (e.originalEvent?.target?.closest?.('.maplibregl-marker')) return;
      const { editando: ed, onEditar: oe, onClicarArea: oc } = props.current;
      if (ed && oe) { oe([...ed, [e.lngLat.lng, e.lngLat.lat]]); return; }
      if (oc && pronto.current) {
        const f = m.queryRenderedFeatures(e.point, { layers: ['areas-fill'] })[0];
        if (f) oc(f.properties.id);
      }
    });
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(caixa.current);
    mapa.current = m;
    return () => { ro.disconnect(); m.remove(); mapa.current = null; pronto.current = false; };
  }, []);

  // talhões + nomes
  useEffect(() => {
    const m = mapa.current;
    if (!m || !carregou) return;
    m.getSource('areas')?.setData(geoAreas(areas, destaque));
    rotulos.current.forEach((r) => r.remove());
    rotulos.current = areas.filter((a) => a.coords?.length >= 3 && a.id !== (editando ? destaque : null)).map((a) => {
      const el = document.createElement('div');
      el.className = 'rotulo-area' + (a.id === destaque ? ' destaque' : '');
      el.textContent = a.nome || 'Sem nome';
      return new maplibregl.Marker({ element: el }).setLngLat(centro(a.coords)).addTo(m);
    });
  }, [areas, destaque, carregou, editando]);

  // desenho em edição: contorno + pontos arrastáveis + "+" no meio de cada lado
  // (os pontos aparecem mesmo antes de as imagens de satélite chegarem: internet lenta na roça)
  useEffect(() => {
    if (carregou) mapa.current?.getSource('edicao')?.setData(geoEdicao(editando));
  }, [editando, carregou]);
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    marcadores.current.forEach((x) => x.remove());
    marcadores.current = [];
    if (!editando) return;
    editando.forEach((p, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'vertice' + (i === selecionado ? ' sel' : '') + (i === 0 ? ' primeiro' : '');
      el.setAttribute('aria-label', `Ponto ${i + 1}`);
      el.addEventListener('click', (ev) => { ev.stopPropagation(); props.current.onSelecionar?.(i); });
      const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(p).addTo(m);
      mk.on('dragend', () => {
        const { lng, lat } = mk.getLngLat();
        const novo = props.current.editando.slice();
        novo[i] = [lng, lat];
        props.current.onEditar?.(novo);
        props.current.onSelecionar?.(i);
      });
      marcadores.current.push(mk);
    });
    if (editando.length >= 3) {
      editando.forEach((p, i) => {
        const q = editando[(i + 1) % editando.length];
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'meio';
        el.textContent = '+';
        el.setAttribute('aria-label', 'Criar ponto aqui');
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const novo = props.current.editando.slice();
          novo.splice(i + 1, 0, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
          props.current.onEditar?.(novo);
          props.current.onSelecionar?.(i + 1);
        });
        marcadores.current.push(new maplibregl.Marker({ element: el }).setLngLat([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]).addTo(m));
      });
    }
  }, [editando, selecionado]);

  // ponto azul: onde estou
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!meuLocal) { eu.current?.remove(); eu.current = null; return; }
    if (!eu.current) {
      const el = document.createElement('div');
      el.className = 'eu';
      eu.current = new maplibregl.Marker({ element: el }).setLngLat(meuLocal).addTo(m);
    } else eu.current.setLngLat(meuLocal);
  }, [meuLocal]);

  // enquadra o que interessa ao abrir (não espera as imagens: se esperasse, o mapa pularia depois do 1º toque)
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const alvo = editando?.length ? editando : areas.find((a) => a.id === destaque)?.coords;
    const pts = alvo?.length ? alvo : areas.flatMap((a) => a.coords || []);
    if (pts.length >= 2) {
      const [w, s, e, n] = limites(pts);
      m.fitBounds([[w, s], [e, n]], { padding: 50, maxZoom: 17, duration: 0 });
    } else if (pts.length === 1) m.jumpTo({ center: pts[0], zoom: 16 });
    else if (meuLocal) m.jumpTo({ center: meuLocal, zoom: 14 });
  }, [enquadrar]); // eslint-disable-line react-hooks/exhaustive-deps

  // leva o mapa a um ponto (busca, "onde estou"): { ponto, zoom }
  useEffect(() => {
    if (voarPara?.ponto && mapa.current) mapa.current.flyTo({ center: voarPara.ponto, zoom: voarPara.zoom || 15, duration: 800 });
  }, [voarPara]);

  return <div ref={caixa} className={`mapa ${className}`} />;
}

export const BotaoMapa = ({ icone, rotulo, ...resto }) => (
  <button type="button" className="btn-mapa" aria-label={rotulo} title={rotulo} {...resto}><Icone nome={icone} tam={22} /></button>
);
