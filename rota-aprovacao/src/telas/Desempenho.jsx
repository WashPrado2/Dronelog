import { useMemo } from "react";
import { ChartLine, ChevronRight } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { taxaAcerto } from "../lib/simulado.js";
import { Aba, Barra, Link, Secao, Topo, Vazio, ir, pct, corAcerto, formatarData } from "../componentes/ui.jsx";

/** Gráfico de colunas do % de acerto, com linhas de grade em 0/50/80/100%. */
function Grafico({ dados }) {
  const L = 320, A = 150, m = { t: 12, r: 8, b: 22, l: 30 };
  const w = L - m.l - m.r, h = A - m.t - m.b;
  const passo = w / Math.max(dados.length, 1);
  const larg = Math.min(26, passo * 0.6);
  const y = (v) => m.t + h - (v / 100) * h;
  return (
    <svg className="grafico" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Percentual de acerto nos últimos simulados">
      {[0, 50, 80, 100].map((g) => (
        <g key={g}>
          <line x1={m.l} x2={L - m.r} y1={y(g)} y2={y(g)} className={g === 80 ? "grade meta" : "grade"} />
          <text x={m.l - 6} y={y(g) + 3} className="eixo" textAnchor="end">{g}</text>
        </g>
      ))}
      {dados.map((d, i) => {
        const x = m.l + passo * i + (passo - larg) / 2;
        const topo = y(d.percentual);
        return (
          <g key={d.id}>
            <rect x={x} y={topo} width={larg} height={Math.max(1, m.t + h - topo)} rx="4" fill={corAcerto(d.percentual / 100)} />
            {i === dados.length - 1 && <text x={x + larg / 2} y={topo - 4} className="eixo destaque" textAnchor="middle">{d.percentual}%</text>}
          </g>
        );
      })}
      <text x={L - m.r} y={A - 6} className="eixo" textAnchor="end">mais recente →</text>
    </svg>
  );
}

export default function Desempenho() {
  const { historico, stats } = useStore();

  const resumo = useMemo(() => {
    const total = historico.reduce((s, h) => s + h.total, 0);
    const certas = historico.reduce((s, h) => s + h.certas, 0);
    const respondidas = historico.reduce((s, h) => s + h.certas + h.erradas, 0);
    const tempo = historico.reduce((s, h) => s + h.duracaoSeg, 0);
    return { total, acerto: total ? certas / total : null, segPorQuestao: respondidas ? Math.round(tempo / respondidas) : null };
  }, [historico]);

  const fracos = useMemo(
    () =>
      Object.entries(stats.porTopico)
        .map(([k, v]) => {
          const [d, t] = k.split(".");
          return { d, t, v, a: taxaAcerto(v), disc: getDisciplina(d), top: getTopico(d, t) };
        })
        .filter((x) => x.top && x.v.total >= 2 && x.a < 0.6)
        .sort((a, b) => a.a - b.a)
        .slice(0, 10),
    [stats]
  );

  if (!historico.length) {
    return (
      <Vazio Icone={ChartLine} titulo="Sem simulados ainda" texto="Faça a primeira prova para ver sua evolução e seus pontos fortes e fracos.">
        <button className="btn btn-pri" onClick={() => ir("/simulado")}>Fazer simulado</button>
      </Vazio>
    );
  }

  const ultimos = [...historico].slice(0, 12).reverse();
  const discs = Object.entries(stats.porDisciplina)
    .map(([d, v]) => ({ d, v, a: taxaAcerto(v), disc: getDisciplina(d) }))
    .filter((x) => x.disc)
    .sort((a, b) => (a.a ?? 0) - (b.a ?? 0));

  return (
    <div>
      <Topo sobre="Evolução" titulo="Seu desempenho" sub="Todas as provas e treinos feitos neste aparelho." />

      <dl className="kpis">
        <div><dt>Simulados</dt><dd>{historico.length}</dd></div>
        <div><dt>Questões</dt><dd>{resumo.total}</dd></div>
        <div><dt>Acerto</dt><dd style={{ color: corAcerto(resumo.acerto) }}>{pct(resumo.acerto)}</dd></div>
        <div><dt>Por questão</dt><dd>{resumo.segPorQuestao ? `${Math.floor(resumo.segPorQuestao / 60)}:${String(resumo.segPorQuestao % 60).padStart(2, "0")}` : "—"}</dd></div>
      </dl>

      <Secao sobre="Últimas provas" titulo="% de acerto">
        <div className="painel painel-grafico">
          <Grafico dados={ultimos} />
          <p className="texto-3 pequeno">A linha tracejada marca 80%, um bom alvo para concursos concorridos.</p>
        </div>
      </Secao>

      <Secao sobre="Matérias" titulo="Da mais fraca à mais forte">
        <ul className="indice">
          {discs.map((x) => (
            <li key={x.d} className="indice-linha estatica">
              <Aba d={x.d} />
              <span className="indice-nome">
                <strong>{x.disc.nome}</strong>
                <Barra valor={x.a} cor={corAcerto(x.a)} rotulo={`Acerto em ${x.disc.nome}`} />
              </span>
              <span className="indice-num">
                <strong style={{ color: corAcerto(x.a) }}>{pct(x.a)}</strong>
                <small>{x.v.total} questões</small>
              </span>
            </li>
          ))}
        </ul>
      </Secao>

      {fracos.length > 0 && (
        <Secao sobre="Atenção" titulo="Pontos fracos">
          <p className="texto-2 pequeno">Assuntos com menos de 60% de acerto. Toque para abrir a aula e a lei.</p>
          <ul className="lista-linhas">
            {fracos.map((x) => (
              <li key={`${x.d}.${x.t}`}>
                <Link para={`/topico/${x.d}/${x.t}`} className="linha">
                  <Aba d={x.d} />
                  <span className="linha-txt"><strong>{x.top.nome}</strong><small>{x.disc.nome} · {x.v.c} de {x.v.total} certas</small></span>
                  <span className="etiqueta" style={{ color: corAcerto(x.a) }}>{pct(x.a)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <Secao sobre="Arquivo" titulo="Histórico">
        <ul className="lista-linhas">
          {historico.map((h) => (
            <li key={h.id}>
              <Link para={`/resultado/${h.id}`} className="linha">
                <span className="linha-txt">
                  <strong>{h.concursoNome}</strong>
                  <small>{formatarData(h.data)} · {getBanca(h.banca).nome} · {h.total} {h.formato === "ce" ? "itens" : "questões"}{h.modo === "treino" ? " · treino" : ""}</small>
                </span>
                <span className="linha-nota" style={{ color: corAcerto(h.percentual / 100) }}>{h.percentual}%</span>
                <ChevronRight size={18} aria-hidden="true" className="linha-seta" />
              </Link>
            </li>
          ))}
        </ul>
      </Secao>
    </div>
  );
}
