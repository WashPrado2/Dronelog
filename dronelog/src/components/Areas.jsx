// Tela "Áreas": talhões cadastrados, importar KML/KMZ/GeoJSON e exportar para o Google Earth ou o controle do drone.
import React, { useRef, useState } from 'react';
import Mapa from './Mapa.jsx';
import { Icone, Botao, Vazio, Chips } from './ui.jsx';
import { areaHa, centro } from '../lib/geo.js';
import { lerArquivoDeArea, gerarKml } from '../lib/kml.js';
import { fmtN } from '../lib/calda.js';
import { novoId } from '../lib/store.js';
import { municipioDe } from '../services/municipio.js';
import { salvarArquivo } from '../services/arquivos.js';

export const CULTURAS = ['Soja', 'Milho', 'Algodão', 'Cana-de-açúcar', 'Café', 'Feijão', 'Trigo', 'Arroz', 'Sorgo', 'Pastagem', 'Eucalipto',
  'Citros', 'Batata', 'Tomate', 'Hortaliças', 'Banana', 'Uva', 'Amendoim', 'Girassol', 'Mandioca'];

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

export default function Areas({ areas, setAreas, abrirArea, novaArea, toast }) {
  const [vista, setVista] = useState('lista');
  const arquivo = useRef(null);
  const total = areas.reduce((s, a) => s + (a.areaHa || 0), 0);
  const ordenadas = [...areas].sort((a, b) => (a.fazenda || '').localeCompare(b.fazenda || '', 'pt-BR') || (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { numeric: true }));

  async function importar(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    let novas = [];
    for (const f of files) {
      try {
        const lidas = await lerArquivoDeArea(f);
        const fazenda = f.name.replace(/\.(kml|kmz|geojson|json)$/i, '');
        novas = novas.concat(lidas.map((a) => ({
          id: novoId(), nome: a.nome, fazenda: lidas.length > 1 ? fazenda : '', cultura: '', municipio: '', uf: '', obs: '',
          coords: a.coords, buracos: a.buracos, areaHa: areaHa(a.coords, a.buracos), criadoEm: new Date().toISOString(),
        })));
      } catch (err) {
        toast(`Não consegui ler ${f.name}: ${err.message}`, 'erro');
      }
    }
    if (!novas.length) { if (files.length) toast('Nenhum contorno de área encontrado no arquivo.', 'erro'); return; }
    setAreas((lista) => [...lista, ...novas]);
    toast(`${novas.length} ${novas.length === 1 ? 'talhão importado' : 'talhões importados'} (${fmtN(novas.reduce((s, a) => s + a.areaHa, 0), 1)} ha)`);
    // município de cada um (devagar: o serviço público pede no máximo 1 consulta por segundo)
    for (const a of novas) {
      const m = await municipioDe(centro(a.coords));
      if (m) setAreas((lista) => lista.map((x) => (x.id === a.id && !x.municipio ? { ...x, municipio: m.municipio, uf: m.uf } : x)));
      await espera(1100);
    }
  }

  const exportar = () => salvarArquivo('talhoes.kml', gerarKml(areas, 'Talhões (DroneLog)'), 'application/vnd.google-earth.kml+xml', { compartilhar: true });

  return (
    <div className="areas">
      <div className="topo-secao">
        <div>
          <h2>Áreas</h2>
          <p className="muted">{areas.length ? `${areas.length} ${areas.length === 1 ? 'talhão' : 'talhões'} · ${fmtN(total, 1)} ha` : 'Seus talhões ficam guardados neste celular.'}</p>
        </div>
        {areas.length > 0 && <Chips valor={vista} mudar={setVista} opcoes={[{ valor: 'lista', nome: 'Lista' }, { valor: 'mapa', nome: 'Mapa' }]} />}
      </div>

      <div className="linha-btns">
        <Botao icone="mais" tipo="pri" onClick={novaArea}>Desenhar talhão</Botao>
        <Botao icone="importar" onClick={() => arquivo.current?.click()}>Importar KML</Botao>
        {areas.length > 0 && <Botao icone="baixar" onClick={exportar}>Exportar</Botao>}
        <input ref={arquivo} type="file" accept=".kml,.kmz,.geojson,.json,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz" multiple hidden onChange={importar} />
      </div>

      {!areas.length && (
        <Vazio icone="areas" titulo="Nenhum talhão ainda">
          <p>Desenhe o contorno no mapa de satélite (tocando nos cantos ou andando com o GPS) ou importe o KML/KMZ do Google Earth ou do software do drone.</p>
        </Vazio>
      )}

      {areas.length > 0 && vista === 'mapa' && (
        <div className="mapa-lista"><Mapa areas={areas} onClicarArea={abrirArea} enquadrar="todas" /></div>
      )}

      {areas.length > 0 && vista === 'lista' && (
        <ul className="lista-areas">
          {ordenadas.map((a) => (
            <li key={a.id}>
              <button type="button" className="item-area" onClick={() => abrirArea(a.id)}>
                <MiniContorno coords={a.coords} />
                <span className="ia-texto">
                  <b>{a.nome || 'Sem nome'}</b>
                  <span>{[a.fazenda, a.cultura, a.municipio && `${a.municipio}${a.uf ? '/' + a.uf : ''}`].filter(Boolean).join(' · ') || 'Toque para completar'}</span>
                </span>
                <span className="ia-ha">{fmtN(a.areaHa, 1)}<small> ha</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Desenho pequeno do contorno (lista de talhões). */
export function MiniContorno({ coords, tam = 44 }) {
  if (!coords?.length) return <span className="mini" style={{ width: tam, height: tam }}><Icone nome="areas" /></span>;
  const xs = coords.map((p) => p[0]);
  const ys = coords.map((p) => p[1]);
  const [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const kx = Math.cos(((s + n) / 2) * Math.PI / 180);
  const esc = Math.max((e - w) * kx, n - s) || 1;
  const pts = coords.map(([x, y]) => `${(((x - w) * kx) / esc) * 36 + 4 + (36 - ((e - w) * kx / esc) * 36) / 2},${((n - y) / esc) * 36 + 4 + (36 - ((n - s) / esc) * 36) / 2}`).join(' ');
  return (
    <svg className="mini" width={tam} height={tam} viewBox="0 0 44 44" aria-hidden="true">
      <polygon points={pts} />
    </svg>
  );
}
