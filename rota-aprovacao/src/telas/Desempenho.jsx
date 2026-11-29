import { useMemo } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { taxaAcerto } from "../lib/simulado.js";
import { Bullet, Letreiro, Link, Vazio, Voltar, ir, pct, corAcerto, dataCurta } from "../componentes/ui.jsx";
import { CalendarioAtividade } from "../componentes/Extras.jsx";
import { recorde, sequencia } from "../lib/atividade.js";

/** Constância: sequência atual, recorde e calendário das últimas semanas. */
function Constancia() {
  const { atividade, hoje } = useStore();
  const seq = sequencia(atividade, hoje);
  const rec = recorde(atividade);
  const diasEstudo = Object.values(atividade).filter((d) => (d.questoes || 0) + (d.etapas || 0) + (d.revisoes || 0) + (d.provas || 0) > 0).length;
  return (
    <section className="bloco">
      <p className="rotulo">Constância</p>
      <h2 className="titulo-2">Dias de estudo</h2>
      <div className="constancia-num">
        <span><strong>{seq.dias}</strong> seguidos</span>
        <span><strong>{rec}</strong> recorde</span>
        <span><strong>{diasEstudo}</strong> no total</span>
      </div>
      <CalendarioAtividade semanas={12} />
      <div className="calendario-leg" aria-hidden="true">
        <span>menos</span><i className="n0" /><i className="n1" /><i className="n2" /><i className="n3" /><i className="n4" /><span>mais</span>
      </div>
    </section>
  );
}

/** Gráfico de linha do % de acerto, com faixa de meta em 80%. */
function Grafico({ dados }) {
  const L = 340, A = 160, m = { t: 16, r: 14, b: 24, l: 30 };
  const w = L - m.l - m.r, h = A - m.t - m.b;
  const x = (i) => m.l + (dados.length === 1 ? w / 2 : (i / (dados.length - 1)) * w);
  const y = (v) => m.t + h - (v / 100) * h;
  const caminho = dados.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.percentual).toFixed(1)}`).join(" ");
  const area = `${caminho} L${x(dados.length - 1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z`;
  const ult = dados[dados.length - 1];
  return (
    <svg className="grafico" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Percentual de acerto nas últimas provas">
      {[0, 50, 100].map((g) => (
        <g key={g}>
          <line x1={m.l} x2={L - m.r} y1={y(g)} y2={y(g)} className="grade" />
          <text x={m.l - 6} y={y(g) + 3} className="eixo" textAnchor="end">{g}</text>
        </g>
      ))}
      <line x1={m.l} x2={L - m.r} y1={y(80)} y2={y(80)} className="meta" />
      <text x={L - m.r} y={y(80) - 5} className="eixo" textAnchor="end">meta 80%</text>
      <path d={area} className="area" />
      <path d={caminho} className="traco" />
      {dados.map((d, i) => <circle key={d.id} cx={x(i)} cy={y(d.percentual)} r={i === dados.length - 1 ? 5 : 3} className={i === dados.length - 1 ? "ponto ult" : "ponto"} />)}
      <text x={x(dados.length - 1)} y={y(ult.percentual) - 10} className="eixo destaque" textAnchor="middle">{ult.percentual}%</text>
    </svg>
  );
}

export default function Desempenho() {
  const { historico, stats } = useStore();

  const resumo = useMemo(() => {
    const total = historico.reduce((s, h) => s + h.total, 0);
    const certas = historico.reduce((s, h) => s + h.certas, 0);
    return { total, acerto: total ? certas / total : null };
  }, [historico]);

  const fracos = useMemo(
    () =>
      Object.entries(stats.porTopico)
        .map(([k, v]) => {
          const [d, t] = k.split(".");
          return { d, t, v, a: taxaAcerto(v), top: getTopico(d, t) };
        })
        .filter((x) => x.top && x.v.total >= 2 && x.a < 0.6)
        .sort((a, b) => a.a - b.a)
        .slice(0, 12),
    [stats]
  );

  if (!historico.length) {
    return (
      <div>
        <Vazio titulo="Nenhuma prova ainda" texto="Faça a primeira prova para acompanhar sua evolução e seus pontos fracos.">
          <button className="btn btn-pri" onClick={() => ir("/simulado")}>Montar prova</button>
        </Vazio>
        <Constancia />
      </div>
    );
  }

  const ultimos = [...historico].slice(0, 12).reverse();
  const discs = Object.entries(stats.porDisciplina)
    .map(([d, v]) => ({ d, v, a: taxaAcerto(v), disc: getDisciplina(d) }))
    .filter((x) => x.disc)
    .sort((a, b) => (a.a ?? 0) - (b.a ?? 0));

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Evolução</p>
        <h1 className="titulo-1">Quadro de resultados</h1>
      </header>

      <section className="painel-quadro" aria-label="Resumo">
        <div><span className="partida-rot">Provas</span><Letreiro texto={String(historico.length).padStart(2, "0")} pequeno /></div>
        <div><span className="partida-rot">Questões</span><Letreiro texto={String(resumo.total).padStart(3, "0")} pequeno /></div>
        <div><span className="partida-rot">Acerto</span><Letreiro texto={resumo.acerto === null ? "--" : String(Math.round(resumo.acerto * 100)).padStart(2, "0")} pequeno rotulo={pct(resumo.acerto)} /><span className="partida-unid">%</span></div>
      </section>

      <Constancia />

      <section className="bloco">
        <p className="rotulo">Tendência</p>
        <h2 className="titulo-2">% de acerto por prova</h2>
        <div className="grafico-caixa"><Grafico dados={ultimos} /></div>
      </section>

      <section className="bloco">
        <p className="rotulo">Partidas</p>
        <h2 className="titulo-2">Todas as provas</h2>
        <div className="quadro" role="table" aria-label="Histórico de provas">
          <div className="quadro-cab" role="row">
            <span role="columnheader">Data</span>
            <span role="columnheader">Destino</span>
            <span role="columnheader">Itens</span>
            <span role="columnheader">Acerto</span>
            <span role="columnheader">Situação</span>
          </div>
          {historico.map((h) => (
            <Link key={h.id} para={`/resultado/${h.id}`} className="quadro-linha" role="row">
              <span role="cell">{dataCurta(h.data)}</span>
              <span role="cell" className="quadro-destino">{h.concursoNome.split(" — ")[0]}<small>{getBanca(h.banca).nome}{h.modo === "treino" ? " · treino" : ""}</small></span>
              <span role="cell">{h.total}</span>
              <span role="cell" style={{ color: corAcerto(h.percentual / 100) }}>{h.percentual}%</span>
              <span role="cell" className={`quadro-sit ${h.percentual >= 80 ? "ok" : h.percentual >= 60 ? "alerta" : "erro"}`}>
                {h.percentual >= 80 ? "Excelente" : h.percentual >= 60 ? "No caminho" : "Reforçar"}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bloco">
        <p className="rotulo">Linhas</p>
        <h2 className="titulo-2">Acerto por matéria</h2>
        <div className="boletim-linhas solto">
          {discs.map((x) => (
            <div key={x.d} className="boletim-linha">
              <Bullet d={x.d} />
              <span className="boletim-linha-nome">{x.disc.nome}</span>
              <span className="boletim-linha-barra" aria-hidden="true"><i style={{ width: `${(x.a || 0) * 100}%`, background: x.disc.cor }} /></span>
              <span className="boletim-linha-num" style={{ color: corAcerto(x.a) }}>{pct(x.a)}</span>
            </div>
          ))}
        </div>
      </section>

      {fracos.length > 0 && (
        <section className="bloco">
          <p className="rotulo">Atenção</p>
          <h2 className="titulo-2">Estações com menos de 60%</h2>
          <div className="paradas">
            {fracos.map((x) => (
              <Link key={`${x.d}.${x.t}`} para={`/topico/${x.d}/${x.t}`} className="parada">
                <Bullet d={x.d} /> <span>{x.top.nome}</span> <small style={{ color: corAcerto(x.a) }}>{pct(x.a)}</small>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
