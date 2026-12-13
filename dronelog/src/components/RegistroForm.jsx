// Registro de uma aplicação: tudo o que a Portaria MAPA 298/2021 pede (art. 10) e a segurança no local (art. 9º).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TelaCheia, Campo, Numero, Texto, Escolha, Chips, Botao, Aviso, Icone } from './ui.jsx';
import Produtos, { produtoVazio, produtosConhecidos } from './Produtos.jsx';
import { CULTURAS } from './Areas.jsx';
import { TIPOS, CHECKLIST, camposFaltando, paraCampoDataHora, volumeCalda } from '../lib/registro.js';
import { centro, fmtCoord } from '../lib/geo.js';
import { avaliarHora, deltaT, fatorVento, rumo, RUMOS_LISTA, NIVEIS } from '../lib/janela.js';
import { fmtN, lerNumero } from '../lib/calda.js';
import { novoId } from '../lib/store.js';
import { climaDoPeriodo } from '../services/clima.js';
import { pegarPosicao } from '../services/gps.js';

const num2 = (v) => String(Math.round((v || 0) * 100) / 100).replace('.', ',');

export const dadosDaArea = (a) => (a ? {
  areaId: a.id, areaNome: a.nome || '', fazenda: a.fazenda || '', municipio: a.municipio || '', uf: a.uf || '',
  coords: a.coords, buracos: a.buracos || [], cultura: a.cultura || '', ponto: null,
} : { areaId: '', areaNome: '', coords: null, buracos: [] });

export const dadosDoDrone = (d) => (d ? { droneId: d.id, droneNome: d.nome || '', droneAnac: d.anac || '', ponta: d.ponta || '', faixa: d.faixa ?? '' } : {});

export function novoRegistro(prefill = {}, areas = [], ajustes = {}) {
  const drones = ajustes.drones || [];
  const drone = drones.find((d) => d.id === prefill.droneId) || drones.find((d) => d.id === ajustes.droneAtual) || drones[0];
  const area = areas.find((a) => a.id === prefill.areaId);
  const agora = new Date();
  return {
    id: novoId(),
    inicio: paraCampoDataHora(agora),
    fim: '',
    fazenda: '', municipio: '', uf: '', cultura: '',
    ...dadosDaArea(area),
    areaHa: prefill.areaHa || (area ? num2(area.areaHa) : ''),
    tipo: 'agrotoxico',
    alvo: '',
    produtos: prefill.produtos?.length ? prefill.produtos : [produtoVazio()],
    taxa: prefill.taxa ?? String(ajustes.taxa ?? ''),
    ...dadosDoDrone(drone),
    alturaVoo: String(ajustes.alturaVoo ?? ''),
    piloto: ajustes.piloto || '',
    receita: '',
    clima: { temp: '', ur: '', vento: '', dir: '', fonte: '' },
    checklist: {},
    obs: '',
  };
}

export default function RegistroForm({ inicial, nova, areas, ajustes, registros, salvar, voltar, toast, definirGuarda }) {
  const [r, setR] = useState(inicial);
  // o "voltar" pergunta antes de perder o que foi digitado
  const mudou = useRef(false);
  mudou.current = JSON.stringify(r) !== JSON.stringify(inicial);
  useEffect(() => { definirGuarda?.(() => mudou.current); return () => definirGuarda?.(null); }, [definirGuarda]);
  const [buscandoClima, setBuscandoClima] = useState(false);
  const set = (campo) => (v) => setR((x) => ({ ...x, [campo]: v }));
  const setClima = (campo) => (v) => setR((x) => ({ ...x, clima: { ...x.clima, [campo]: v } }));
  const drones = ajustes.drones || [];
  const ponto = r.coords?.length >= 3 ? centro(r.coords) : r.ponto;
  const faltando = camposFaltando(r);
  const obrigatorios = faltando.filter((x) => x.obrigatorio);
  const conhecidos = useMemo(() => produtosConhecidos(...registros.map((x) => x.produtos)), [registros]);

  const escolherArea = (id) => {
    const a = areas.find((x) => x.id === id);
    setR((x) => ({ ...x, ...dadosDaArea(a), cultura: a?.cultura || x.cultura, areaHa: a ? num2(a.areaHa) : x.areaHa }));
  };
  const escolherDrone = (id) => setR((x) => ({ ...x, ...dadosDoDrone(drones.find((d) => d.id === id)) }));

  async function usarGps() {
    try {
      const p = await pegarPosicao();
      setR((x) => ({ ...x, ponto: p.ponto }));
      toast(`Coordenada marcada (precisão de ${Math.round(p.precisao)} m)`);
    } catch (e) { toast(e.message, 'erro'); }
  }

  async function preencherClima() {
    if (!ponto) { toast('Escolha o talhão (ou marque a coordenada) primeiro.', 'erro'); return; }
    if (!r.inicio) { toast('Informe o início da aplicação.', 'erro'); return; }
    setBuscandoClima(true);
    try {
      const m = await climaDoPeriodo(ponto[1], ponto[0], new Date(r.inicio), r.fim ? new Date(r.fim) : new Date(r.inicio));
      const f = fatorVento(lerNumero(r.alturaVoo) || 3);
      setR((x) => ({
        ...x,
        clima: {
          temp: fmtN(m.temp, 1), ur: fmtN(m.ur, 0), vento: m.vento10 != null ? fmtN(m.vento10 * f, 1) : '', dir: m.dir != null ? rumo(m.dir) : '', fonte: 'previsao',
        },
      }));
      toast(`Clima preenchido com a previsão (${m.horas === 1 ? '1 hora' : `média de ${m.horas} horas`}). Se você mediu no campo, use os seus números.`);
    } catch (e) {
      toast(e.message || 'Não consegui buscar o clima agora.', 'erro');
    } finally { setBuscandoClima(false); }
  }

  const cl = r.clima || {};
  const temClima = cl.temp !== '' && cl.ur !== '';
  const aval = temClima ? avaliarHora({ temp: lerNumero(cl.temp), ur: lerNumero(cl.ur), vento10: cl.vento !== '' ? lerNumero(cl.vento) / fatorVento(lerNumero(r.alturaVoo) || 3) : null },
    [], { ...ajustes.limites, alturaVoo: lerNumero(r.alturaVoo) || 3 }) : null;
  const dT = temClima ? deltaT(lerNumero(cl.temp), lerNumero(cl.ur)) : null;

  const marcarTudo = () => setR((x) => ({ ...x, checklist: Object.fromEntries(CHECKLIST.map((c) => [c.id, true])) }));

  function guardar() {
    const agora = new Date().toISOString();
    salvar({ ...r, produtos: (r.produtos || []).filter((p) => p.nome?.trim() || lerNumero(p.dose) > 0), criadoEm: r.criadoEm || agora, atualizadoEm: agora });
  }

  return (
    <TelaCheia
      titulo={nova ? 'Nova aplicação' : 'Editar aplicação'}
      voltar={voltar}
      rodape={<Botao tipo="pri" icone="ok" onClick={guardar}>{obrigatorios.length ? 'Salvar (incompleto)' : 'Salvar aplicação'}</Botao>}
    >
      <div className="form registro">
        <h4>Quando <small>art. 10, I</small></h4>
        <div className="duas">
          <Campo rotulo="Início">
            <span className="data-agora">
              <input type="datetime-local" value={r.inicio} onChange={(e) => set('inicio')(e.target.value)} />
              <button type="button" className="mini-btn" onClick={() => set('inicio')(paraCampoDataHora(new Date()))}>agora</button>
            </span>
          </Campo>
          <Campo rotulo="Término">
            <span className="data-agora">
              <input type="datetime-local" value={r.fim} onChange={(e) => set('fim')(e.target.value)} />
              <button type="button" className="mini-btn" onClick={() => set('fim')(paraCampoDataHora(new Date()))}>agora</button>
            </span>
          </Campo>
        </div>

        <h4>Onde <small>art. 10, II e IV</small></h4>
        <Campo rotulo="Talhão">
          <Escolha valor={r.areaId || ''} mudar={escolherArea} opcoes={[{ valor: '', nome: areas.length ? 'Escolha o talhão' : 'Nenhum talhão cadastrado' }, ...areas.map((a) => ({ valor: a.id, nome: `${a.nome}${a.fazenda ? ' · ' + a.fazenda : ''} (${fmtN(a.areaHa, 1)} ha)` }))]} />
        </Campo>
        {!r.areaId && (
          <div className="sem-talhao">
            {r.ponto ? <span>Coordenada: {fmtCoord(r.ponto, 6)}</span> : <span className="muted">Sem talhão, marque ao menos a coordenada do local.</span>}
            <Botao icone="gps" onClick={usarGps}>{r.ponto ? 'Marcar de novo' : 'Usar minha localização'}</Botao>
          </div>
        )}
        <div className="duas">
          <Campo rotulo="Área tratada" dica={r.areaId ? 'Mude se aplicou só parte do talhão' : undefined}><Numero valor={r.areaHa} mudar={set('areaHa')} sufixo="ha" /></Campo>
          <Campo rotulo="Fazenda / cliente"><Texto valor={r.fazenda} mudar={set('fazenda')} /></Campo>
        </div>
        <div className="duas">
          <Campo rotulo="Município"><Texto valor={r.municipio} mudar={set('municipio')} /></Campo>
          <Campo rotulo="UF" className="uf"><Texto valor={r.uf} mudar={(v) => set('uf')(v.toUpperCase().slice(0, 2))} maxLength={2} /></Campo>
        </div>

        <h4>O que <small>art. 10, III, V e VI</small></h4>
        <Campo rotulo="Tipo de atividade" grupo><Chips valor={r.tipo} mudar={set('tipo')} opcoes={TIPOS.map((t) => ({ valor: t.id, nome: t.nome }))} /></Campo>
        <div className="duas">
          <Campo rotulo="Cultura"><Texto valor={r.cultura} mudar={set('cultura')} list="dl-culturas-r" /></Campo>
          <Campo rotulo="Alvo (opcional)"><Texto valor={r.alvo} mudar={set('alvo')} placeholder="Ex.: ferrugem, lagarta" /></Campo>
        </div>
        <datalist id="dl-culturas-r">{CULTURAS.map((c) => <option key={c} value={c} />)}</datalist>
        <Produtos produtos={r.produtos} mudar={set('produtos')} areaHa={r.areaHa} conhecidos={conhecidos} />
        <div className="duas">
          <Campo rotulo="Taxa de aplicação" dica={lerNumero(r.taxa) > 0 && lerNumero(r.areaHa) > 0 ? `${fmtN(volumeCalda(r), 1)} L de calda` : undefined}><Numero valor={r.taxa} mudar={set('taxa')} sufixo="L/ha" /></Campo>
          <Campo rotulo="Receituário agronômico" dica="Número da receita (§2º)"><Texto valor={r.receita} mudar={set('receita')} /></Campo>
        </div>

        <h4>Como <small>art. 10, VII, IX e X</small></h4>
        {drones.length > 0 ? (
          <Campo rotulo="Drone"><Escolha valor={r.droneId || ''} mudar={escolherDrone} opcoes={[{ valor: '', nome: 'Escolha o drone' }, ...drones.map((d) => ({ valor: d.id, nome: `${d.nome || 'Drone'}${d.anac ? ' · ' + d.anac : ''}` }))]} /></Campo>
        ) : <p className="muted small">Dica: cadastre o drone em Ajustes para não digitar toda vez.</p>}
        <div className="duas">
          <Campo rotulo="Drone (modelo)"><Texto valor={r.droneNome} mudar={set('droneNome')} /></Campo>
          <Campo rotulo="Identificação ANAC"><Texto valor={r.droneAnac} mudar={set('droneAnac')} placeholder="Ex.: PP-123456789" /></Campo>
        </div>
        <div className="tres">
          <Campo rotulo="Altura do voo"><Numero valor={r.alturaVoo} mudar={set('alturaVoo')} sufixo="m" /></Campo>
          <Campo rotulo="Faixa"><Numero valor={r.faixa} mudar={set('faixa')} sufixo="m" /></Campo>
          <Campo rotulo="Piloto"><Texto valor={r.piloto} mudar={set('piloto')} /></Campo>
        </div>
        <Campo rotulo="Ponta de pulverização (tipo/modelo)"><Texto valor={r.ponta} mudar={set('ponta')} placeholder="Ex.: atomizador centrífugo / leque XR 11001" /></Campo>

        <h4>Clima durante a aplicação <small>art. 10, VIII</small></h4>
        <Botao icone="hoje" onClick={preencherClima} disabled={buscandoClima}>{buscandoClima ? 'Buscando…' : 'Preencher com a previsão do horário'}</Botao>
        <div className="quatro">
          <Campo rotulo="Temperatura"><Numero valor={cl.temp} mudar={setClima('temp')} sufixo="°C" /></Campo>
          <Campo rotulo="Umidade"><Numero valor={cl.ur} mudar={setClima('ur')} sufixo="%" /></Campo>
          <Campo rotulo="Vento"><Numero valor={cl.vento} mudar={setClima('vento')} sufixo="km/h" /></Campo>
          <Campo rotulo="Vem de"><Escolha valor={cl.dir} mudar={setClima('dir')} opcoes={[{ valor: '', nome: '—' }, ...RUMOS_LISTA.map((x) => ({ valor: x, nome: x }))]} /></Campo>
        </div>
        <Campo rotulo="Como foi medido" grupo>
          <Chips valor={cl.fonte} mudar={setClima('fonte')} opcoes={[{ valor: 'campo', nome: 'No campo (aparelho)' }, { valor: 'previsao', nome: 'Previsão do tempo' }]} />
        </Campo>
        {aval && (
          <div className={`avaliacao nivel-${aval.nivel}`}>
            <b>{NIVEIS[aval.nivel].nome}</b>{dT != null && <span> · Delta T {fmtN(dT, 1)}</span>}
            {aval.motivos.length > 0 && <ul>{aval.motivos.map((m) => <li key={m.texto}>{m.texto}</li>)}</ul>}
          </div>
        )}

        <h4>Segurança no local <small>art. 9º</small></h4>
        <ul className="checklist">
          {CHECKLIST.map((c) => (
            <li key={c.id}>
              <label>
                <input type="checkbox" checked={!!r.checklist?.[c.id]} onChange={(e) => setR((x) => ({ ...x, checklist: { ...x.checklist, [c.id]: e.target.checked } }))} />
                <span>{c.texto}</span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className="link" onClick={marcarTudo}>Marcar todos</button>
        <p className="muted small">Centro de intoxicação (Disque-Intoxicação da Anvisa): 0800 722 6001 · SAMU 192.</p>

        <h4>Observações</h4>
        <textarea value={r.obs} onChange={(e) => set('obs')(e.target.value)} rows={3} placeholder="Ex.: reabastecimento às 7h, parada por rajada às 8h10" />

        {faltando.length > 0 ? (
          <Aviso tipo={obrigatorios.length ? 'atencao' : 'info'}>
            <b>{obrigatorios.length ? 'Para ficar completo (art. 10) falta:' : 'Quase lá:'}</b>
            <ul className="faltando">{faltando.map((x) => <li key={x.item + x.texto}>{x.item}: {x.texto}{!x.obrigatorio && ' (se for o caso)'}</li>)}</ul>
          </Aviso>
        ) : <div className="completo"><Icone nome="ok" /> Registro completo pela Portaria 298 (art. 10).</div>}
      </div>
    </TelaCheia>
  );
}
