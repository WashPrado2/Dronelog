// Tela "Ajustes": operador, drones, padrões da aplicação, limites da janela e cópia de segurança.
import React, { useRef } from 'react';
import { Cartao, Campo, Texto, Numero, Botao, Icone } from './ui.jsx';
import { LIMITES_PADRAO } from '../lib/janela.js';
import { novoDrone, montarCopia, lerCopia, juntarPorId } from '../lib/store.js';
import { gerarCsv } from '../lib/registro.js';
import { salvarArquivo } from '../services/arquivos.js';

/* global __APP_VERSION__ */
const VERSAO = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

const LIMITES = [
  ['ventoMin', 'Vento mínimo', 'km/h', 'Abaixo disso: risco de inversão e de a gota fina ficar no ar'],
  ['ventoIdeal', 'Vento ideal até', 'km/h', 'Acima disso: atenção'],
  ['ventoMax', 'Vento máximo', 'km/h', 'Acima disso: não aplicar'],
  ['rajadaMax', 'Rajada máxima', 'km/h', ''],
  ['tempMax', 'Temperatura máxima', '°C', ''],
  ['urMin', 'Umidade mínima', '%', ''],
  ['deltaTIdeal', 'Delta T ideal até', '', 'Entre 8 e o máximo: só com gota grossa'],
  ['deltaTMax', 'Delta T máximo', '', ''],
  ['horasSemChuva', 'Horas sem chuva depois', 'h', 'Veja na bula o intervalo até a chuva'],
];

export default function Ajustes({ ajustes, setAjustes, areas, setAreas, registros, setRegistros, toast, confirmar }) {
  const arquivo = useRef(null);
  const op = ajustes.operador || {};
  const setOp = (campo) => (v) => setAjustes((a) => ({ ...a, operador: { ...a.operador, [campo]: v } }));
  const set = (campo) => (v) => setAjustes((a) => ({ ...a, [campo]: v }));
  const setLim = (campo) => (v) => setAjustes((a) => ({ ...a, limites: { ...a.limites, [campo]: v } }));
  const setDrone = (id, campo) => (v) => setAjustes((a) => ({ ...a, drones: a.drones.map((d) => (d.id === id ? { ...d, [campo]: v } : d)) }));
  const addDrone = () => setAjustes((a) => { const d = novoDrone(); return { ...a, drones: [...a.drones, d], droneAtual: a.droneAtual || d.id }; });
  const tirarDrone = async (d) => {
    if (!(await confirmar(`Tirar o drone "${d.nome || 'sem nome'}"? Os registros antigos continuam com os dados dele.`, { sim: 'Tirar', perigo: true }))) return;
    setAjustes((a) => ({ ...a, drones: a.drones.filter((x) => x.id !== d.id), droneAtual: a.droneAtual === d.id ? '' : a.droneAtual }));
  };

  const copia = () => salvarArquivo(`dronelog-copia-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(montarCopia({ areas, registros, ajustes }), null, 1), 'application/json', { compartilhar: true });
  const planilha = () => salvarArquivo('dronelog-aplicacoes.csv', gerarCsv(registros), 'text/csv;charset=utf-8', { compartilhar: true });

  async function restaurar(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const c = lerCopia(await f.text());
      const ok = await confirmar(`Cópia de ${c.criadoEm ? new Date(c.criadoEm).toLocaleString('pt-BR') : 'data desconhecida'}: ${c.areas.length} talhões e ${c.registros.length} aplicações. Juntar com o que já está neste celular?`, { sim: 'Juntar' });
      if (!ok) return;
      setAreas((a) => juntarPorId(a, c.areas));
      setRegistros((r) => juntarPorId(r, c.registros));
      setAjustes((a) => ({ ...c.ajustes, ...a, operador: { ...c.ajustes.operador, ...Object.fromEntries(Object.entries(a.operador).filter(([, v]) => v)) }, drones: juntarPorId(c.ajustes.drones, a.drones) }));
      toast('Cópia restaurada.');
    } catch (err) { toast(err.message, 'erro'); }
  }

  async function apagarTudo() {
    if (!(await confirmar('Apagar TODOS os talhões, aplicações e ajustes deste celular? Baixe uma cópia antes. Não dá para desfazer.', { sim: 'Apagar tudo', perigo: true }))) return;
    setAreas([]);
    setRegistros([]);
    setAjustes((a) => ({ ...a, drones: [], droneAtual: '', operador: { nome: '', documento: '', registroMapa: '', responsavel: '', crea: '' }, piloto: '' }));
    toast('Tudo apagado.');
  }

  return (
    <div className="ajustes">
      <div className="topo-secao"><div><h2>Ajustes</h2><p className="muted">Fica guardado neste celular e vai nos registros.</p></div></div>

      <Cartao>
        <h3>Operador</h3>
        <Campo rotulo="Nome ou razão social"><Texto valor={op.nome} mudar={setOp('nome')} /></Campo>
        <div className="duas">
          <Campo rotulo="CPF / CNPJ"><Texto valor={op.documento} mudar={setOp('documento')} inputMode="numeric" /></Campo>
          <Campo rotulo="Registro no MAPA"><Texto valor={op.registroMapa} mudar={setOp('registroMapa')} /></Campo>
        </div>
        <div className="duas">
          <Campo rotulo="Responsável técnico"><Texto valor={op.responsavel} mudar={setOp('responsavel')} placeholder="Engenheiro agrônomo" /></Campo>
          <Campo rotulo="CREA"><Texto valor={op.crea} mudar={setOp('crea')} /></Campo>
        </div>
        <Campo rotulo="Piloto (padrão)"><Texto valor={ajustes.piloto} mudar={set('piloto')} /></Campo>
      </Cartao>

      <Cartao>
        <h3>Drones</h3>
        {!ajustes.drones.length && <p className="muted">Cadastre o drone para a calculadora de calda e o caderno.</p>}
        {ajustes.drones.map((d, i) => (
          <div className="drone" key={d.id}>
            <div className="drone-topo">
              <label className="padrao">
                <input type="radio" name="drone-padrao" checked={ajustes.droneAtual === d.id || (!ajustes.droneAtual && i === 0)} onChange={() => set('droneAtual')(d.id)} />
                <span>Padrão</span>
              </label>
              <button type="button" className="icone-btn" aria-label="Tirar drone" onClick={() => tirarDrone(d)}><Icone nome="lixo" tam={20} /></button>
            </div>
            <div className="duas">
              <Campo rotulo="Modelo / nome"><Texto valor={d.nome} mudar={setDrone(d.id, 'nome')} placeholder="Ex.: Drone 1" /></Campo>
              <Campo rotulo="Identificação ANAC" dica="Número do cadastro no SISANT"><Texto valor={d.anac} mudar={setDrone(d.id, 'anac')} /></Campo>
            </div>
            <div className="tres">
              <Campo rotulo="Tanque"><Numero valor={d.tanque} mudar={setDrone(d.id, 'tanque')} sufixo="L" /></Campo>
              <Campo rotulo="Faixa"><Numero valor={d.faixa} mudar={setDrone(d.id, 'faixa')} sufixo="m" /></Campo>
              <Campo rotulo="Rendimento" dica="Média real, com recargas"><Numero valor={d.rendimento} mudar={setDrone(d.id, 'rendimento')} sufixo="ha/h" /></Campo>
            </div>
            <div className="duas">
              <Campo rotulo="Baterias por voo"><Numero valor={d.bateriasPorVoo} mudar={setDrone(d.id, 'bateriasPorVoo')} /></Campo>
              <Campo rotulo="Ponta (tipo/modelo)"><Texto valor={d.ponta} mudar={setDrone(d.id, 'ponta')} placeholder="Ex.: centrífugo" /></Campo>
            </div>
          </div>
        ))}
        <Botao icone="mais" onClick={addDrone}>Cadastrar drone</Botao>
      </Cartao>

      <Cartao>
        <h3>Aplicação</h3>
        <div className="duas">
          <Campo rotulo="Taxa padrão"><Numero valor={ajustes.taxa} mudar={set('taxa')} sufixo="L/ha" /></Campo>
          <Campo rotulo="Altura do voo" dica="Usada para estimar o vento no voo"><Numero valor={ajustes.alturaVoo} mudar={set('alturaVoo')} sufixo="m" /></Campo>
        </div>
      </Cartao>

      <Cartao>
        <h3>Limites da janela de pulverização</h3>
        <p className="muted small">Os padrões seguem a recomendação técnica mais usada. Ajuste ao seu produto, à ponta e ao tamanho de gota. Vale sempre a bula.</p>
        <div className="limites">
          {LIMITES.map(([k, nome, un, dica]) => (
            <Campo key={k} rotulo={nome} dica={dica || undefined}>
              <Numero valor={ajustes.limites?.[k]} mudar={setLim(k)} sufixo={un} placeholder={String(LIMITES_PADRAO[k])} />
            </Campo>
          ))}
        </div>
        <Botao icone="desfazer" onClick={() => setAjustes((a) => ({ ...a, limites: { ...LIMITES_PADRAO } }))}>Voltar ao padrão</Botao>
      </Cartao>

      <Cartao>
        <h3>Seus dados</h3>
        <p className="muted small">Tudo fica neste celular, sem internet. Baixe uma cópia de vez em quando (e antes de trocar de celular) e guarde no Drive ou no WhatsApp.</p>
        <div className="col-btns">
          <Botao icone="baixar" onClick={copia}>Baixar cópia de segurança</Botao>
          <Botao icone="importar" onClick={() => arquivo.current?.click()}>Restaurar cópia</Botao>
          <Botao icone="caderno" onClick={planilha} disabled={!registros.length}>Planilha com todas as aplicações</Botao>
          <Botao icone="lixo" tipo="perigo-sec" onClick={apagarTudo}>Apagar tudo deste celular</Botao>
        </div>
        <input ref={arquivo} type="file" accept=".json,application/json" hidden onChange={restaurar} />
      </Cartao>

      <Cartao className="sobre">
        <h3>Sobre</h3>
        <p>DroneLog · versão {VERSAO}</p>
        <p className="muted small">
          Previsão do tempo: Open-Meteo. Imagens de satélite: Esri. Municípios: OpenStreetMap (Nominatim) e IBGE.
          Regras do registro: Portaria MAPA nº 298, de 22/09/2021.
        </p>
        <p className="muted small">O app ajuda a decidir e a registrar. A decisão de aplicar e a responsabilidade técnica são do operador e do engenheiro agrônomo. Siga sempre a bula e a receita.</p>
      </Cartao>
    </div>
  );
}
