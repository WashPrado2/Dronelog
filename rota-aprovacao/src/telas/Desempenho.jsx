import { useMemo } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { taxaAcerto } from "../lib/simulado.js";
import { Barra, Cabecalho, Link, Secao, Vazio, ir, pct, corAcerto, formatarData } from "../componentes/ui.jsx";

export default function Desempenho() {
  const { historico, stats } = useStore();

  const resumo = useMemo(() => {
    const total = historico.reduce((s, h) => s + h.total, 0);
    const certas = historico.reduce((s, h) => s + h.certas, 0);
    const respondidas = historico.reduce((s, h) => s + h.certas + h.erradas, 0);
    const tempo = historico.reduce((s, h) => s + h.duracaoSeg, 0);
    return { total, certas, acerto: total ? certas / total : null, segPorQuestao: respondidas ? Math.round(tempo / respondidas) : null };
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
      <Vazio icone="📈" titulo="Sem simulados ainda" texto="Faça o primeiro simulado para ver sua evolução, seus pontos fortes e fracos.">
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
      <Cabecalho titulo="Desempenho" sub="Sua evolução nos simulados" />

      <div className="kpis">
        <div className="kpi"><strong>{historico.length}</strong><span>simulados</span></div>
        <div className="kpi"><strong>{resumo.total}</strong><span>questões</span></div>
        <div className="kpi"><strong style={{ color: corAcerto(resumo.acerto) }}>{pct(resumo.acerto)}</strong><span>de acerto</span></div>
        <div className="kpi"><strong>{resumo.segPorQuestao ? `${Math.floor(resumo.segPorQuestao / 60)}:${String(resumo.segPorQuestao % 60).padStart(2, "0")}` : "—"}</strong><span>min/questão</span></div>
      </div>

      <Secao titulo="Evolução" icone="📈">
        <div className="grafico" role="img" aria-label="Percentual de acerto nos últimos simulados">
          {ultimos.map((h) => (
            <Link key={h.id} para={`/resultado/${h.id}`} className="coluna" title={`${formatarData(h.data)} · ${h.percentual}%`}>
              <span className="coluna-valor">{h.percentual}</span>
              <span className="coluna-barra" style={{ height: `${Math.max(4, h.percentual)}%`, background: corAcerto(h.percentual / 100) }} />
            </Link>
          ))}
        </div>
        <p className="muted pequeno centro">% de acerto nos últimos {ultimos.length} simulados (mais recente à direita)</p>
      </Secao>

      <Secao titulo="Por matéria" icone="📊">
        <div className="lista">
          {discs.map((x) => (
            <div key={x.d} className="item-lista item-col">
              <div className="linha-resumo">
                <span><span aria-hidden="true">{x.disc.icone}</span> <strong>{x.disc.nome}</strong></span>
                <small style={{ color: corAcerto(x.a) }}>{pct(x.a)} · {x.v.total} questões</small>
              </div>
              <Barra valor={x.a} cor={corAcerto(x.a)} rotulo={`Acerto em ${x.disc.nome}`} />
            </div>
          ))}
        </div>
      </Secao>

      {fracos.length > 0 && (
        <Secao titulo="Pontos fracos" icone="⚠️">
          <p className="muted">Tópicos com menos de 60% de acerto. Toque para ver vídeos e leituras.</p>
          <div className="lista">
            {fracos.map((x) => (
              <Link key={`${x.d}.${x.t}`} para={`/topico/${x.d}/${x.t}`} className="item-lista">
                <span className="item-ic" aria-hidden="true">{x.disc.icone}</span>
                <span className="item-txt"><strong>{x.top.nome}</strong><small>{x.disc.nome} · {x.v.c}/{x.v.total} certas</small></span>
                <span className="chip chip-mini" style={{ color: corAcerto(x.a) }}>{pct(x.a)}</span>
              </Link>
            ))}
          </div>
        </Secao>
      )}

      <Secao titulo="Histórico" icone="🧾">
        <div className="lista">
          {historico.map((h) => (
            <Link key={h.id} para={`/resultado/${h.id}`} className="item-lista">
              <span className="item-txt">
                <strong>{h.concursoNome}</strong>
                <small>{formatarData(h.data)} · {getBanca(h.banca).nome} · {h.total} {h.formato === "ce" ? "itens" : "questões"}{h.modo === "treino" ? " · treino" : ""}</small>
              </span>
              <strong style={{ color: corAcerto(h.percentual / 100) }}>{h.percentual}%</strong>
            </Link>
          ))}
        </div>
      </Secao>
    </div>
  );
}
