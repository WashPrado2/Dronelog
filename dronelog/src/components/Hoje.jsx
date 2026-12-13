// Tela "Hoje": dá para pulverizar agora? Quando abre a próxima janela? Hora a hora e nos próximos dias.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { avaliarHoras, avaliarHora, porDia, proximaJanela, NIVEIS, rumo, rumoDeriva, BOM, ATENCAO } from '../lib/janela.js';
import { centro } from '../lib/geo.js';
import { lerNumero, fmtN } from '../lib/calda.js';
import { previsao } from '../services/clima.js';
import { pegarPosicao, ultimaPosicao } from '../services/gps.js';
import { Icone, SetaVento, Folha, Botao, Aviso, Cartao } from './ui.jsx';

const HORA = 3600000;
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const p2 = (n) => String(n).padStart(2, '0');
const hh = (t) => `${p2(new Date(t).getHours())}:00`;
const hCurta = (t) => `${p2(new Date(t).getHours())}h`;

function rotuloDia(t, agora = Date.now()) {
  const d = new Date(t);
  const hoje = new Date(agora);
  hoje.setHours(0, 0, 0, 0);
  const dif = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - hoje) / 86400000);
  if (dif === 0) return 'hoje';
  if (dif === 1) return 'amanhã';
  return `${SEMANA[d.getDay()]} ${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
}
const faixa = (j) => `${hh(j.inicio)}–${hh(j.fim)}`;
const v0 = (v) => (v == null ? '—' : fmtN(v, 0));
const v1 = (v) => (v == null ? '—' : fmtN(v, 1));

/** Nível de um fator (vento, temp...) numa hora avaliada. */
const nivelDe = (h, ...fatores) => h.motivos.filter((m) => fatores.includes(m.fator)).reduce((a, m) => Math.max(a, m.nivel), BOM);

export default function Hoje({ areas, ajustes, setAjustes, novaArea, irPara }) {
  const local = ajustes.local || { tipo: 'gps' };
  const area = local.tipo === 'area' ? areas.find((a) => a.id === local.id && a.coords?.length >= 3) : null;
  const [gps, setGps] = useState(() => ultimaPosicao());
  const [gpsErro, setGpsErro] = useState('');
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [agora, setAgora] = useState(Date.now());
  const [detalhe, setDetalhe] = useState(null);

  const ponto = area ? centro(area.coords) : gps?.ponto || null;
  const chave = ponto ? `${ponto[0].toFixed(3)},${ponto[1].toFixed(3)}` : '';

  const pedirGps = useCallback(() => {
    setGpsErro('');
    return pegarPosicao({ alta: false }).then(setGps).catch((e) => setGpsErro(e.message));
  }, []);

  useEffect(() => { if (!area) pedirGps(); }, [area?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const carregar = useCallback(async () => {
    if (!ponto) return;
    setCarregando(true);
    setErro('');
    try {
      setDados(await previsao(ponto[1], ponto[0]));
      setAgora(Date.now());
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDados(null); carregar(); }, [carregar]);

  // relógio e atualização: a cada minuto confere a hora; a cada 30 min (ou ao voltar para o app) busca de novo
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 60000);
    const voltar = () => { if (document.visibilityState === 'visible') setAgora(Date.now()); };
    document.addEventListener('visibilitychange', voltar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', voltar); };
  }, []);
  useEffect(() => {
    if (dados && !carregando && agora - dados.em > 30 * 60000 && navigator.onLine !== false) carregar();
  }, [agora]); // eslint-disable-line react-hooks/exhaustive-deps

  const lim = useMemo(() => ({ ...ajustes.limites, alturaVoo: lerNumero(ajustes.alturaVoo) || 3 }), [ajustes.limites, ajustes.alturaVoo]);
  const avaliadas = useMemo(() => (dados ? avaliarHoras(dados.horas, lim) : []), [dados, lim]);

  let iAgora = -1;
  avaliadas.forEach((h, i) => { if (h.t <= agora) iAgora = i; });
  const horaAtual = avaliadas[iAgora];
  let agoraAval = horaAtual;
  if (horaAtual && dados?.agora && agora - dados.agora.t < 2 * HORA) {
    const { t, ...obs } = dados.agora; // eslint-disable-line no-unused-vars
    const misto = { ...horaAtual, ...Object.fromEntries(Object.entries(obs).filter(([, v]) => v != null)) };
    agoraAval = { ...misto, ...avaliarHora(misto, dados.horas.slice(iAgora + 1, iAgora + 8), lim), agoraMesmo: true };
  }
  const futuras = iAgora >= 0 ? avaliadas.slice(iAgora) : avaliadas;
  const prox = proximaJanela(avaliadas, agora);
  const proxCuidado = proximaJanela(avaliadas, agora, { nivelMax: ATENCAO });
  const hojeIni = new Date(agora).setHours(0, 0, 0, 0);
  const dias = porDia(avaliadas.filter((h) => h.t >= hojeIni));

  const mudarLocal = (v) => setAjustes((a) => ({ ...a, local: v === 'gps' ? { tipo: 'gps' } : { tipo: 'area', id: v } }));
  const nomeLocal = area ? area.nome : 'onde você está';

  return (
    <div className="hoje">
      <div className="local-linha">
        <label className="local-escolha">
          <Icone nome="ponto" tam={20} />
          <select value={area ? area.id : 'gps'} onChange={(e) => mudarLocal(e.target.value)} aria-label="Lugar da previsão">
            <option value="gps">Onde estou agora (GPS)</option>
            {areas.filter((a) => a.coords?.length >= 3).map((a) => <option key={a.id} value={a.id}>{a.nome}{a.fazenda ? ` · ${a.fazenda}` : ''}</option>)}
          </select>
        </label>
        <button type="button" className={`icone-btn ${carregando ? 'girando' : ''}`} onClick={() => (area ? carregar() : pedirGps().then(carregar))} aria-label="Atualizar previsão">
          <Icone nome="atualizar" />
        </button>
      </div>

      {!ponto && (
        <Cartao className="sem-local">
          <b>Onde vai ser a aplicação?</b>
          <p>{gpsErro || 'Libere a localização ou cadastre o talhão para ver a janela de pulverização.'}</p>
          <div className="linha-btns">
            <Botao icone="gps" onClick={pedirGps}>Usar minha localização</Botao>
            <Botao icone="areas" tipo="pri" onClick={novaArea}>Cadastrar talhão</Botao>
          </div>
        </Cartao>
      )}

      {erro && !dados && <Aviso tipo="erro">{erro} <button type="button" className="link" onClick={carregar}>Tentar de novo</button></Aviso>}
      {dados?.guardada && <Aviso>Sem internet: mostrando a previsão guardada de {new Date(dados.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.</Aviso>}
      {ponto && !dados && carregando && <div className="esqueleto" aria-label="Carregando a previsão"><div /><div /><div /></div>}

      {agoraAval && (
        <section className={`agora nivel-${agoraAval.nivel}`} aria-live="polite">
          <div className="agora-topo">
            <span className="agora-rot">Agora · {nomeLocal}</span>
            <h2>{NIVEIS[agoraAval.nivel].nome}</h2>
            {agoraAval.motivos.length ? (
              <ul className="motivos">{agoraAval.motivos.slice(0, 3).map((m) => <li key={m.fator + m.texto}>{m.texto}</li>)}</ul>
            ) : <p className="motivos">Vento, temperatura, umidade e Delta T dentro do recomendado.</p>}
          </div>
          <div className="leituras">
            <Leitura nome="Vento no voo" valor={v0(agoraAval.vento)} un="km/h" nivel={nivelDe(agoraAval, 'vento')}
              extra={<><SetaVento graus={agoraAval.dir} /> de {rumo(agoraAval.dir)}</>} />
            <Leitura nome="Rajada" valor={v0(agoraAval.rajada)} un="km/h" nivel={nivelDe(agoraAval, 'rajada')} extra={`deriva vai p/ ${rumoDeriva(agoraAval.dir)}`} />
            <Leitura nome="Delta T" valor={v1(agoraAval.deltaT)} un="" nivel={nivelDe(agoraAval, 'deltaT')} extra="ideal 2 a 8" />
            <Leitura nome="Temperatura" valor={v0(agoraAval.temp)} un="°C" nivel={nivelDe(agoraAval, 'temp')} />
            <Leitura nome="Umidade" valor={v0(agoraAval.ur)} un="%" nivel={nivelDe(agoraAval, 'ur')} />
            <Leitura nome="Chuva" valor={v0(Math.max(...futuras.slice(0, 1 + (lim.horasSemChuva || 2)).map((h) => h.prob || 0), 0))} un="%"
              nivel={nivelDe(agoraAval, 'chuva')} extra={`chance em ${lim.horasSemChuva || 2} h`} />
          </div>
          <button type="button" className="agora-mais" onClick={() => setDetalhe(agoraAval)}>Ver tudo desta hora</button>
        </section>
      )}

      {dados && (
        <Cartao className="proxima">
          <Icone nome="relogio" tam={26} />
          <div>
            {prox && prox.inicio <= agora ? (
              <><b>Janela aberta até {hh(prox.fim)}</b><span>Aproveite: {Math.max(1, Math.round((prox.fim - agora) / HORA))} h de condições boas pela frente.</span></>
            ) : prox ? (
              <><b>Próxima janela boa: {rotuloDia(prox.inicio, agora)}, {faixa(prox)}</b><span>{prox.horas} h seguidas de condições boas.</span></>
            ) : proxCuidado ? (
              <><b>Nenhuma hora boa nos próximos dias</b><span>Com atenção: {rotuloDia(proxCuidado.inicio, agora)}, {faixa(proxCuidado)}.</span></>
            ) : (
              <><b>Sem janela nos próximos dias</b><span>Confira de novo mais tarde: a previsão muda.</span></>
            )}
          </div>
        </Cartao>
      )}

      {futuras.length > 0 && (
        <>
          <h3 className="titulo-secao">Próximas horas</h3>
          <div className="faixa-horas" role="list">
            {futuras.slice(0, 36).map((h, i) => (
              <button type="button" role="listitem" key={h.t} className={`hora nivel-${h.nivel}`} onClick={() => setDetalhe(i === 0 && agoraAval ? agoraAval : h)}
                aria-label={`${rotuloDia(h.t, agora)} ${hh(h.t)}: ${NIVEIS[h.nivel].nome}`}>
                <span className="hora-h">{i === 0 ? 'agora' : new Date(h.t).getHours() === 0 ? rotuloDia(h.t, agora) : hCurta(h.t)}</span>
                <span className="hora-cor">{NIVEIS[h.nivel].curto}</span>
                <span className="hora-v"><SetaVento graus={h.dir} tam={14} />{v0(h.vento)}</span>
                <span className="hora-d">ΔT {v1(h.deltaT)}</span>
                <span className="hora-c">{h.prob >= 20 ? `${h.prob}%` : ' '}</span>
              </button>
            ))}
          </div>
          <p className="legenda-horas">Vento em km/h na altura do voo · ΔT = Delta T · % = chance de chuva</p>
        </>
      )}

      {dias.length > 0 && (
        <>
          <h3 className="titulo-secao">Próximos dias</h3>
          <div className="dias">
            {dias.map((d) => (
              <div className="dia" key={d.data}>
                <div className="dia-nome">{rotuloDia(d.data, agora)}</div>
                <div className="dia-barra" aria-hidden="true">
                  {Array.from({ length: 24 }, (_, hr) => {
                    const h = d.horas.find((x) => new Date(x.t).getHours() === hr);
                    return <span key={hr} className={h ? `nivel-${h.nivel}${h.t + HORA <= agora ? ' passou' : ''}` : 'sem'} onClick={() => h && setDetalhe(h)} />;
                  })}
                </div>
                <div className="dia-escala" aria-hidden="true"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
                <div className="dia-texto">
                  {d.boas.length ? <>Boas: {d.boas.map(faixa).join(', ')}</>
                    : d.atencao.length ? <>Sem hora boa · com atenção: {d.atencao.filter((j) => j.horas >= 1).slice(0, 3).map(faixa).join(', ')}</>
                      : 'Sem janela neste dia'}
                </div>
              </div>
            ))}
          </div>
          <div className="legenda">
            <span><i className="nivel-0" /> Bom</span><span><i className="nivel-1" /> Atenção</span><span><i className="nivel-2" /> Não aplicar</span>
          </div>
        </>
      )}

      {dados && (
        <p className="fonte">
          Previsão do modelo (Open-Meteo), atualizada às {new Date(dados.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.
          Vento estimado para {fmtN(lim.alturaVoo, 1)} m de altura (a previsão é a 10 m). Antes de voar, confira no campo com anemômetro e termo-higrômetro.{' '}
          <button type="button" className="link" onClick={() => irPara('ajustes')}>Mudar os limites</button>
        </p>
      )}

      {!areas.length && !ajustes.drones?.length && (
        <Cartao className="primeiros">
          <b>Primeiros passos</b>
          <ol>
            <li><button type="button" className="link" onClick={() => irPara('ajustes')}>Cadastre seu drone</button> (tanque, identificação na ANAC).</li>
            <li><button type="button" className="link" onClick={novaArea}>Desenhe ou importe um talhão</button> no mapa de satélite.</li>
            <li>Volte aqui e escolha o talhão para ver a janela dele.</li>
          </ol>
        </Cartao>
      )}

      <Folha aberta={!!detalhe} fechar={() => setDetalhe(null)} titulo={detalhe ? `${rotuloDia(detalhe.t, agora)}, ${detalhe.agoraMesmo ? 'agora' : hh(detalhe.t)}` : ''}>
        {detalhe && <DetalheHora h={detalhe} lim={lim} />}
      </Folha>
    </div>
  );
}

function Leitura({ nome, valor, un, nivel, extra }) {
  return (
    <div className={`leitura n${nivel}`}>
      <span className="l-nome">{nome}</span>
      <span className="l-valor">{valor}<small>{un}</small></span>
      {extra && <span className="l-extra">{extra}</span>}
    </div>
  );
}

function DetalheHora({ h, lim }) {
  const linhas = [
    ['Vento na altura do voo', `${v1(h.vento)} km/h`, nivelDe(h, 'vento')],
    ['Vento a 10 m (previsão)', `${v1(h.vento10)} km/h`],
    ['Rajada no voo', `${v0(h.rajada)} km/h`, nivelDe(h, 'rajada')],
    ['Vento vem de', h.dir == null ? '—' : `${rumo(h.dir)} (${Math.round(h.dir)}°) · deriva vai para ${rumoDeriva(h.dir)}`],
    ['Temperatura', `${v1(h.temp)} °C`, nivelDe(h, 'temp')],
    ['Umidade do ar', `${v0(h.ur)}%`, nivelDe(h, 'ur')],
    ['Delta T', `${v1(h.deltaT)} (ideal ${lim.deltaTMin} a ${lim.deltaTIdeal})`, nivelDe(h, 'deltaT')],
    ['Chuva', `${v1(h.chuva)} mm · chance ${v0(h.prob)}%`, nivelDe(h, 'chuva')],
    ['Ar a 80 m', h.inversao == null ? '—' : `${h.inversao > 0 ? '+' : ''}${v1(h.inversao)} °C ${h.inversao > 0 ? '(mais quente: inversão)' : '(mais frio: normal)'}`, nivelDe(h, 'inversao')],
  ];
  return (
    <div className="detalhe">
      <div className={`pilula nivel-${h.nivel}`}>{NIVEIS[h.nivel].nome}</div>
      {h.motivos.length ? <ul className="detalhe-motivos">{h.motivos.map((m) => <li key={m.fator + m.texto} className={`n${m.nivel}`}>{m.texto}</li>)}</ul>
        : <p>Tudo dentro do recomendado.</p>}
      <table className="tabela-detalhe">
        <tbody>
          {linhas.map(([a, b, n]) => <tr key={a} className={n ? `n${n}` : ''}><th>{a}</th><td>{b}</td></tr>)}
        </tbody>
      </table>
      {!h.dia && <p className="muted">À noite: confira a iluminação do drone e a visão do piloto.</p>}
    </div>
  );
}
