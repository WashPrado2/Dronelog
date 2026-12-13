// Folhas para imprimir ou salvar em PDF: registro da aplicação (art. 10, com o mapa) e relatório mensal (art. 11).
import React from 'react';
import { centro, limites, fmtDMS, fmtCoord } from '../lib/geo.js';
import { fmtN, lerNumero, siglaFormulacao } from '../lib/calda.js';
import { deltaT } from '../lib/janela.js';
import { CHECKLIST, nomeTipo, fmtDataHora, duracaoH, volumeCalda, fmtDose, fmtTotalProduto, camposFaltando, MESES, fmtData } from '../lib/registro.js';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
const px = (lon, z) => ((lon + 180) / 360) * 256 * 2 ** z;
const py = (lat, z) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z;
};

/** Mapa de satélite parado com o contorno da área (para o papel). */
export function MapaEstatico({ coords, buracos = [], ponto, largura = 680, altura = 380 }) {
  const pts = coords?.length >= 3 ? coords : ponto ? [ponto] : [];
  if (!pts.length) return null;
  const [w, s, e, n] = limites(pts);
  let z = 18;
  if (pts.length > 1) {
    while (z > 3 && (px(e, z) - px(w, z) > largura * 0.8 || py(s, z) - py(n, z) > altura * 0.8)) z--;
  } else z = 16;
  const cx = (px(w, z) + px(e, z)) / 2;
  const cy = (py(n, z) + py(s, z)) / 2;
  const x0 = cx - largura / 2;
  const y0 = cy - altura / 2;
  const tiles = [];
  const max = 2 ** z;
  for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + largura) / 256); tx++) {
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + altura) / 256); ty++) {
      if (ty < 0 || ty >= max) continue;
      tiles.push({ tx, ty, x: tx * 256 - x0, y: ty * 256 - y0 });
    }
  }
  const caminho = (anel) => anel.map(([lo, la], i) => `${i ? 'L' : 'M'}${(px(lo, z) - x0).toFixed(1)},${(py(la, z) - y0).toFixed(1)}`).join('') + 'Z';
  // escala: metros por pixel nesta latitude
  const lat = (s + n) / 2;
  const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
  const alvo = mpp * largura * 0.25;
  const passos = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
  const m = passos.reduce((a, b) => (b <= alvo ? b : a), passos[0]);
  return (
    <div className="mapa-estatico" style={{ width: largura, height: altura }}>
      {tiles.map((t) => (
        <img key={`${t.tx}-${t.ty}`} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} src={`${ESRI}/${z}/${t.ty}/${((t.tx % max) + max) % max}`} style={{ left: t.x, top: t.y }} />
      ))}
      <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`}>
        {coords?.length >= 3 ? (
          <path d={caminho(coords) + buracos.map(caminho).join('')} fillRule="evenodd" fill="rgba(255,214,10,.22)" stroke="#ffd60a" strokeWidth="2.5" />
        ) : (
          <circle cx={px(pts[0][0], z) - x0} cy={py(pts[0][1], z) - y0} r="7" fill="#ffd60a" stroke="#000" strokeWidth="1.5" />
        )}
        <g transform={`translate(${largura - 34},34)`}>
          <circle r="17" fill="rgba(255,255,255,.9)" />
          <path d="M0,-12 L6,6 L0,2 L-6,6 Z" fill="#111" />
          <text y="15" textAnchor="middle" fontSize="9" fontWeight="700" fill="#111">N</text>
        </g>
        <g transform={`translate(12,${altura - 16})`}>
          <rect x="-4" y="-14" width={m / mpp + 8} height="22" fill="rgba(255,255,255,.88)" rx="3" />
          <path d={`M0,0 h${(m / mpp).toFixed(1)}`} stroke="#111" strokeWidth="3" />
          <text x={(m / mpp) / 2} y="-4" textAnchor="middle" fontSize="10" fill="#111">{m >= 1000 ? `${m / 1000} km` : `${m} m`}</text>
        </g>
      </svg>
      <span className="me-credito">Imagem: Esri, Maxar</span>
    </div>
  );
}

const Cabecalho = ({ titulo, sub, operador }) => (
  <header className="f-cab">
    <div>
      <h1>{titulo}</h1>
      <p>{sub}</p>
    </div>
    <div className="f-op">
      {operador?.nome ? <b>{operador.nome}</b> : <b className="em-branco">Operador: ____________________</b>}
      {operador?.documento && <span>CPF/CNPJ {operador.documento}</span>}
      {operador?.registroMapa && <span>Registro MAPA {operador.registroMapa}</span>}
    </div>
  </header>
);

const Linha = ({ n, nome, children, falta }) => (
  <tr className={falta ? 'falta' : ''}>
    <th><span className="f-n">{n}</span>{nome}</th>
    <td>{children || <span className="em-branco">não informado</span>}</td>
  </tr>
);

/** Registro de uma aplicação (art. 10). */
export function FolhaRegistro({ r, ajustes, larguraMapa = 680 }) {
  const c = r.coords?.length >= 3 ? centro(r.coords) : r.ponto || null;
  const cl = r.clima || {};
  const dT = cl.temp !== '' && cl.ur !== '' && cl.temp != null && cl.ur != null ? deltaT(lerNumero(cl.temp), lerNumero(cl.ur)) : null;
  const faltas = new Set(camposFaltando(r).filter((x) => x.obrigatorio).map((x) => x.item));
  const prods = (r.produtos || []).filter((p) => p.nome?.trim());
  const op = ajustes.operador || {};
  return (
    <article className="folha-papel">
      <Cabecalho titulo="Registro de aplicação com drone (ARP)" sub="Portaria MAPA nº 298/2021, art. 10" operador={op} />
      <table className="f-tab">
        <tbody>
          <Linha n="I" nome="Data e hora" falta={faltas.has('I')}>
            {r.inicio && <>Início {fmtDataHora(r.inicio)} · término {fmtDataHora(r.fim)}{duracaoH(r) > 0 && ` (${fmtN(duracaoH(r), 2)} h)`}</>}
          </Linha>
          <Linha n="II" nome="Coordenadas da área" falta={faltas.has('II')}>
            {c && <>Centro {fmtCoord(c, 6)} ({fmtDMS(c)}){r.coords?.length >= 3 && ` · contorno com ${r.coords.length} pontos (mapa e lista abaixo)`}
              {r.municipio && <><br />{r.municipio}{r.uf && `/${r.uf}`}</>}</>}
          </Linha>
          <Linha n="III" nome="Cultura" falta={faltas.has('III')}>{r.cultura}</Linha>
          <Linha n="IV" nome="Área tratada" falta={faltas.has('IV')}>
            {lerNumero(r.areaHa) > 0 && <>{fmtN(lerNumero(r.areaHa), 2)} ha{(r.areaNome || r.fazenda) && ` · ${[r.areaNome, r.fazenda].filter(Boolean).join(' · ')}`}</>}
          </Linha>
          <Linha n="V" nome="Tipo de atividade" falta={faltas.has('V')}>{r.tipo && nomeTipo(r.tipo)}{r.alvo && ` · alvo: ${r.alvo}`}</Linha>
          <Linha n="VI" nome="Produtos (marca, dose e volume)" falta={faltas.has('VI')}>
            {prods.length > 0 && (
              <table className="f-prod">
                <thead><tr><th>Marca comercial</th><th>Formulação</th><th>Dose</th><th>Volume aplicado</th></tr></thead>
                <tbody>{prods.map((p, i) => <tr key={i}><td>{p.nome}</td><td>{siglaFormulacao(p.formulacao)}</td><td>{fmtDose(p)}</td><td>{fmtTotalProduto(p, r.areaHa)}</td></tr>)}</tbody>
              </table>
            )}
            {lerNumero(r.taxa) > 0 && <div>Calda: {fmtN(lerNumero(r.taxa), 1)} L/ha · {fmtN(volumeCalda(r), 1)} L no total</div>}
          </Linha>
          <Linha n="VII" nome="Altura do voo" falta={faltas.has('VII')}>
            {lerNumero(r.alturaVoo) > 0 && <>{fmtN(lerNumero(r.alturaVoo), 1)} m{lerNumero(r.faixa) > 0 && ` · faixa de aplicação ${fmtN(lerNumero(r.faixa), 1)} m`}</>}
          </Linha>
          <Linha n="VIII" nome="Clima durante a aplicação" falta={faltas.has('VIII')}>
            {(cl.temp || cl.ur || cl.vento) && <>
              Temperatura {cl.temp || '—'} °C · umidade {cl.ur || '—'}% · vento {cl.vento || '—'} km/h vindo de {cl.dir || '—'}
              {dT != null && ` · Delta T ${fmtN(dT, 1)}`}
              <br /><small>{cl.fonte === 'previsao' ? 'Fonte: modelo de previsão (Open-Meteo) para o local e o horário' : cl.fonte === 'campo' ? 'Fonte: medido no campo' : ''}</small>
            </>}
          </Linha>
          <Linha n="IX" nome="Aeronave (identificação ANAC)" falta={faltas.has('IX')}>{[r.droneNome, r.droneAnac].filter(Boolean).join(' · ')}</Linha>
          <Linha n="X" nome="Ponta de pulverização" falta={faltas.has('X')}>{r.ponta}</Linha>
          <Linha n="" nome="Receituário agronômico">{r.receita}</Linha>
          <Linha n="" nome="Piloto remoto">{r.piloto}</Linha>
          {(op.responsavel || op.crea) && <Linha n="" nome="Responsável técnico">{[op.responsavel, op.crea && `CREA ${op.crea}`].filter(Boolean).join(' · ')}</Linha>}
        </tbody>
      </table>

      <h2 className="f-sub">Segurança no local (art. 9º)</h2>
      <ul className="f-check">
        {CHECKLIST.map((x) => <li key={x.id} className={r.checklist?.[x.id] ? 'sim' : 'nao'}><span>{r.checklist?.[x.id] ? '✔' : '☐'}</span>{x.texto}</li>)}
      </ul>

      {r.obs && <><h2 className="f-sub">Observações</h2><p className="f-obs">{r.obs}</p></>}

      {(r.coords?.length >= 3 || r.ponto) && (
        <section className="f-mapa">
          <h2 className="f-sub">Mapa de aplicação</h2>
          <MapaEstatico coords={r.coords} buracos={r.buracos} ponto={r.ponto} largura={larguraMapa} altura={Math.round(larguraMapa * 0.56)} />
          {r.coords?.length >= 3 && (
            <ol className="f-pontos">{r.coords.map((p, i) => <li key={i}>{p[1].toFixed(6)}, {p[0].toFixed(6)}</li>)}</ol>
          )}
        </section>
      )}

      <div className="f-assin">
        <div><span />Piloto remoto</div>
        <div><span />Responsável técnico</div>
      </div>
      <footer className="f-rod">Gerado pelo DroneLog em {fmtDataHora(new Date())}. Guarde este registro, o mapa e a receita por no mínimo 2 anos (art. 19).</footer>
    </article>
  );
}

/** Relatório mensal (art. 11). */
export function FolhaRelatorio({ rel, ajustes }) {
  return (
    <article className="folha-papel">
      <Cabecalho titulo={`Relatório mensal com drone (ARP) · ${MESES[rel.mes]} de ${rel.ano}`}
        sub={`Portaria MAPA nº 298/2021, art. 11 · enviar no SIPEAGRO até ${fmtData(rel.prazo)}`} operador={ajustes.operador} />
      {rel.linhas.length ? (
        <div className="f-rolar"><table className="f-rel">
          <thead><tr><th>Município/UF</th><th>Aeronave</th><th>Atividade</th><th>Área (ha)</th><th>Horas</th><th>Produtos: marca · volume · dose</th></tr></thead>
          <tbody>
            {rel.linhas.map((l, i) => (
              <tr key={i}>
                <td>{l.local}</td><td>{l.aeronave}</td><td>{nomeTipo(l.tipo)}</td><td className="num">{fmtN(l.area, 2)}</td><td className="num">{fmtN(l.horas, 2)}</td>
                <td>{l.produtos.length ? l.produtos.map((p) => <div key={p.nome + p.unidade}>{p.nome} · {p.volume} · {p.dose}</div>) : '—'}</td>
              </tr>
            ))}
            <tr className="total"><td colSpan={3}>Total do mês</td><td className="num">{fmtN(rel.totalArea, 2)}</td><td className="num">{fmtN(rel.totalHoras, 2)}</td><td>{rel.registros.length} {rel.registros.length === 1 ? 'aplicação' : 'aplicações'}</td></tr>
          </tbody>
        </table></div>
      ) : <p>Nenhuma aplicação registrada neste mês.</p>}

      {rel.registros.length > 0 && (
        <>
          <h2 className="f-sub">Aplicações do mês</h2>
          <div className="f-rolar"><table className="f-rel pequena">
            <thead><tr><th>Início</th><th>Talhão</th><th>Município</th><th>Cultura</th><th>Área (ha)</th><th>Horas</th><th>Produtos</th></tr></thead>
            <tbody>
              {rel.registros.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDataHora(r.inicio)}</td><td>{[r.areaNome, r.fazenda].filter(Boolean).join(' · ') || '—'}</td>
                  <td>{r.municipio ? `${r.municipio}${r.uf ? '/' + r.uf : ''}` : '—'}</td><td>{r.cultura || '—'}</td>
                  <td className="num">{fmtN(lerNumero(r.areaHa), 2)}</td><td className="num">{fmtN(duracaoH(r), 2)}</td>
                  <td>{(r.produtos || []).filter((p) => p.nome?.trim()).map((p) => `${p.nome} (${fmtDose(p)})`).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
      <footer className="f-rod">Gerado pelo DroneLog em {fmtDataHora(new Date())}. Confira os dados antes de lançar no SIPEAGRO.</footer>
    </article>
  );
}
