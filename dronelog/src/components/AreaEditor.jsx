// Cadastro de um talhão: desenho no mapa de satélite + nome, fazenda/cliente, cultura e município.
import React, { useEffect, useRef, useState } from 'react';
import Mapa, { BotaoMapa } from './Mapa.jsx';
import { TelaCheia, Campo, Texto, Botao, Icone, Aviso } from './ui.jsx';
import { CULTURAS } from './Areas.jsx';
import { areaHa, centro, perimetro, lerLatLon, fmtCoord } from '../lib/geo.js';
import { gerarKml } from '../lib/kml.js';
import { fmtN } from '../lib/calda.js';
import { novoId } from '../lib/store.js';
import { municipioDe } from '../services/municipio.js';
import { useGps } from '../services/gps.js';
import { salvarArquivo, nomeArquivo } from '../services/arquivos.js';

async function buscarLugar(q) {
  const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&bbox=-74,-34,-28,6`);
  if (!r.ok) throw new Error('A busca não respondeu.');
  const j = await r.json();
  return (j.features || []).map((f) => {
    const p = f.properties || {};
    return { nome: [p.name, p.city !== p.name && p.city, p.state].filter(Boolean).join(', '), ponto: f.geometry.coordinates };
  });
}

export default function AreaEditor({ area, salvar, apagar, voltar, verClima, outras, toast, confirmar, definirGuarda }) {
  const nova = !area;
  const [f, setF] = useState(() => ({
    nome: area?.nome || '', fazenda: area?.fazenda || '', cultura: area?.cultura || '', municipio: area?.municipio || '', uf: area?.uf || '', obs: area?.obs || '',
  }));
  const [coords, setCoords] = useState(() => area?.coords || []);
  const buracos = area?.buracos || [];
  const [sel, setSel] = useState(-1);
  const historico = useRef([]);
  const [seguir, setSeguir] = useState(false);
  const { pos, erro: gpsErro, pedir } = useGps(seguir);
  const [voar, setVoar] = useState(null);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState(null);
  const muniDigitado = useRef(!!area?.municipio);
  // o "voltar" pergunta antes de perder um desenho ou dados não salvos
  const inicial = useRef(null);
  const atual = JSON.stringify({ f, coords });
  if (inicial.current == null) inicial.current = atual;
  const mudou = useRef(false);
  mudou.current = atual !== inicial.current;
  useEffect(() => { definirGuarda?.(() => mudou.current); return () => definirGuarda?.(null); }, [definirGuarda]);

  const mudar = (campo) => (v) => {
    if (campo === 'municipio' || campo === 'uf') muniDigitado.current = true;
    setF((x) => ({ ...x, [campo]: v }));
  };
  const editar = (novo) => { historico.current.push(coords); setCoords(novo); };
  const desfazer = () => { setCoords(historico.current.pop() || []); setSel(-1); };
  const apagarPonto = () => { if (sel < 0) return; editar(coords.filter((_, i) => i !== sel)); setSel(-1); };

  const ha = areaHa(coords, coords === area?.coords ? buracos : []);
  const pronto = coords.length >= 3;

  // município automático quando o desenho fica pronto (a pessoa pode corrigir)
  useEffect(() => {
    if (!pronto || muniDigitado.current) return undefined;
    const t = setTimeout(async () => {
      const m = await municipioDe(centro(coords)).catch(() => null);
      if (m && !muniDigitado.current) setF((x) => ({ ...x, municipio: m.municipio, uf: m.uf }));
    }, 1500);
    return () => clearTimeout(t);
  }, [coords, pronto]);

  async function ondeEstou() {
    setSeguir(true);
    try {
      const r = await pedir();
      setVoar({ ponto: r.ponto, zoom: 17 });
    } catch (e) { toast(e.message, 'erro'); }
  }

  async function marcarAqui() {
    setSeguir(true);
    try {
      const r = pos && Date.now() - pos.em < 10000 ? pos : await pedir();
      editar([...coords, r.ponto]);
      setVoar({ ponto: r.ponto, zoom: 17 });
      toast(`Ponto ${coords.length + 1} marcado (precisão de ${Math.round(r.precisao)} m)`);
    } catch (e) { toast(e.message, 'erro'); }
  }

  async function buscar(e) {
    e.preventDefault();
    const p = lerLatLon(busca);
    if (p) { setVoar({ ponto: p, zoom: 16 }); setResultados(null); return; }
    if (busca.trim().length < 3) return;
    try { setResultados(await buscarLugar(busca.trim())); } catch (err) { toast(err.message, 'erro'); }
  }

  function guardar() {
    if (!pronto) { toast('Marque pelo menos 3 cantos do talhão no mapa.', 'erro'); return; }
    const agora = new Date().toISOString();
    salvar({
      ...(area || { id: novoId(), criadoEm: agora }),
      ...f,
      nome: f.nome.trim() || `Talhão ${outras.length + 1}`,
      coords,
      buracos: coords === area?.coords ? buracos : [],
      areaHa: ha,
      atualizadoEm: agora,
    });
  }

  async function remover() {
    if (await confirmar(`Apagar o talhão "${area.nome}"? Os registros já feitos nele continuam no caderno.`, { sim: 'Apagar', perigo: true })) apagar(area.id);
  }

  return (
    <TelaCheia
      titulo={nova ? 'Novo talhão' : f.nome || 'Talhão'}
      voltar={voltar}
      acoes={!nova && (
        <>
          <button type="button" className="icone-btn" aria-label="Exportar KML"
            onClick={() => salvarArquivo(`${nomeArquivo(f.nome || 'talhao')}.kml`, gerarKml([{ ...area, ...f, coords, areaHa: ha }], f.nome), 'application/vnd.google-earth.kml+xml', { compartilhar: true })}>
            <Icone nome="compartilhar" />
          </button>
          <button type="button" className="icone-btn" aria-label="Apagar talhão" onClick={remover}><Icone nome="lixo" /></button>
        </>
      )}
      rodape={<>
        {!nova && <Botao icone="hoje" onClick={() => verClima(area.id)}>Ver clima</Botao>}
        <Botao tipo="pri" icone="ok" onClick={guardar} disabled={!pronto}>Salvar talhão</Botao>
      </>}
    >
      <div className="editor-mapa">
        <Mapa areas={outras} editando={coords} onEditar={editar} selecionado={sel} onSelecionar={setSel}
          enquadrar={area?.id || 'novo'} meuLocal={seguir ? pos?.ponto : null} voarPara={voar} destaque={area?.id} />
        <form className="busca-mapa" onSubmit={buscar}>
          <Icone nome="busca" tam={18} />
          <input type="search" value={busca} onChange={(e) => { setBusca(e.target.value); setResultados(null); }} placeholder="Cidade, fazenda ou -20.46, -54.61" aria-label="Buscar no mapa" />
          {resultados && (
            <ul className="busca-res">
              {resultados.length ? resultados.map((r) => (
                <li key={r.nome + r.ponto}><button type="button" onClick={() => { setVoar({ ponto: r.ponto, zoom: 14 }); setResultados(null); }}>{r.nome}</button></li>
              )) : <li className="muted">Nada encontrado. Tente o nome da cidade ou a coordenada.</li>}
            </ul>
          )}
        </form>
        <div className="info-desenho">
          {pronto ? <><b>{fmtN(ha, 2)} ha</b> · {coords.length} pontos · perímetro {fmtN(perimetro(coords) / 1000, 2)} km</>
            : coords.length ? `Faltam ${3 - coords.length} ${3 - coords.length === 1 ? 'ponto' : 'pontos'}: toque nos cantos do talhão`
              : 'Toque no mapa para marcar os cantos do talhão'}
        </div>
        <div className="ferramentas">
          <BotaoMapa icone="gps" rotulo="Onde estou" onClick={ondeEstou} />
          <button type="button" className="btn-ferr" onClick={marcarAqui}><Icone nome="ponto" tam={18} /> Marcar onde estou</button>
          <button type="button" className="btn-ferr" onClick={desfazer} disabled={!historico.current.length}><Icone nome="desfazer" tam={18} /> Desfazer</button>
          {sel >= 0 && <button type="button" className="btn-ferr perigo" onClick={apagarPonto}><Icone nome="lixo" tam={18} /> Apagar ponto {sel + 1}</button>}
        </div>
      </div>
      {gpsErro && seguir && <Aviso tipo="erro">{gpsErro}</Aviso>}
      <p className="dica-desenho">Arraste um ponto para ajustar. Toque no <b>+</b> entre dois pontos para criar outro. Para contornar andando: “Marcar onde estou” em cada canto.</p>

      <div className="form">
        <Campo rotulo="Nome do talhão"><Texto valor={f.nome} mudar={mudar('nome')} placeholder={`Talhão ${outras.length + 1}`} /></Campo>
        <Campo rotulo="Fazenda / cliente"><Texto valor={f.fazenda} mudar={mudar('fazenda')} placeholder="Ex.: Fazenda Boa Vista" list="dl-fazendas" /></Campo>
        <datalist id="dl-fazendas">{[...new Set(outras.map((a) => a.fazenda).filter(Boolean))].map((x) => <option key={x} value={x} />)}</datalist>
        <Campo rotulo="Cultura"><Texto valor={f.cultura} mudar={mudar('cultura')} placeholder="Ex.: Soja" list="dl-culturas" /></Campo>
        <datalist id="dl-culturas">{CULTURAS.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="duas">
          <Campo rotulo="Município"><Texto valor={f.municipio} mudar={mudar('municipio')} /></Campo>
          <Campo rotulo="UF" className="uf"><Texto valor={f.uf} mudar={(v) => mudar('uf')(v.toUpperCase().slice(0, 2))} maxLength={2} /></Campo>
        </div>
        <Campo rotulo="Observações" dica="Ex.: vizinho com apiário a leste, casa na divisa, rede elétrica."><textarea value={f.obs} onChange={(e) => mudar('obs')(e.target.value)} rows={2} /></Campo>
        {pronto && <p className="muted small">Centro: {fmtCoord(centro(coords), 5)}</p>}
      </div>
    </TelaCheia>
  );
}
