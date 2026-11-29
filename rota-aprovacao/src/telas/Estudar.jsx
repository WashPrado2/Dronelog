import { useEffect, useMemo } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { progressoTopico } from "../lib/plano.js";
import { taxaAcerto } from "../lib/simulado.js";
import { Bullet, Link, Vazio, Voltar, ir, pct } from "../componentes/ui.jsx";

/**
 * Edital marcado: o conteúdo programático no formato do edital impresso,
 * com os assuntos grifados conforme o estudo avança.
 */
export default function Estudar({ query }) {
  const { ativo, progresso, stats } = useStore();
  const focar = query?.get("d");

  useEffect(() => {
    if (!focar) return;
    const el = document.getElementById(`materia-${focar}`);
    if (el) el.scrollIntoView({ block: "start" });
  }, [focar]);

  const resumo = useMemo(() => {
    if (!ativo) return null;
    let total = 0, feitos = 0, iniciados = 0, fracos = 0;
    for (const cd of ativo.disciplinas) {
      for (const t of getDisciplina(cd.id)?.topicos || []) {
        total += 1;
        const p = progressoTopico(progresso, cd.id, t.id);
        if (p === 1) feitos += 1;
        else if (p > 0) iniciados += 1;
        const s = stats.porTopico[`${cd.id}.${t.id}`];
        if (s && s.total >= 2 && taxaAcerto(s) < 0.6) fracos += 1;
      }
    }
    return { total, feitos, iniciados, fracos };
  }, [ativo, progresso, stats]);

  if (!ativo) {
    return (
      <Vazio titulo="Escolha um destino primeiro" texto="O edital marcado é montado a partir das matérias do seu concurso.">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Escolher concurso</button>
      </Vazio>
    );
  }

  const banca = getBanca(ativo.banca);
  const materias = [...ativo.disciplinas].sort((a, b) => b.q - a.q);

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <article className="edital">
        <header className="edital-cab">
          <p className="edital-org">{ativo.orgao}</p>
          <p className="edital-tipo">Edital · Anexo — Conteúdo programático</p>
          <h1 className="edital-titulo">{ativo.cargo}</h1>
          <p className="edital-sub">
            Banca organizadora: {banca.nome}{ativo.ultimoEdital ? ` · referência: edital de ${ativo.ultimoEdital}` : ""}
          </p>
        </header>

        <div className="edital-placar">
          <span><b>{resumo.feitos}</b> grifados</span>
          <span><b>{resumo.iniciados}</b> iniciados</span>
          <span><b>{resumo.fracos}</b> a reforçar</span>
          <span><b>{resumo.total}</b> no total</span>
        </div>
        <p className="edital-legenda">
          <mark className="g-feito">estudado</mark> <span className="g-iniciado">iniciado</span> <span className="g-fraco">reforçar</span> — toque em um assunto para abrir a estação.
        </p>

        {materias.map((cd, i) => {
          const disc = getDisciplina(cd.id);
          if (!disc) return null;
          return (
            <section key={cd.id} id={`materia-${cd.id}`} className="edital-materia">
              <h2 className="edital-materia-tit">
                <Bullet d={cd.id} />
                <span>{i + 1}. {disc.nome.toUpperCase()}</span>
                <small>≈{cd.q} questões</small>
              </h2>
              <p className="edital-texto">
                {disc.topicos.map((t, j) => {
                  const p = progressoTopico(progresso, cd.id, t.id);
                  const s = stats.porTopico[`${cd.id}.${t.id}`];
                  const a = s && s.total >= 2 ? taxaAcerto(s) : null;
                  const classe = p === 1 ? "g-feito" : p > 0 ? "g-iniciado" : "";
                  return (
                    <span key={t.id}>
                      <Link para={`/topico/${cd.id}/${t.id}`} className={`edital-item ${classe} ${a !== null && a < 0.6 ? "g-fraco" : ""}`} title={a !== null ? `Seu acerto: ${pct(a)}` : undefined}>
                        <b>{i + 1}.{j + 1}</b> {t.nome}.
                      </Link>{" "}
                    </span>
                  );
                })}
              </p>
            </section>
          );
        })}

        <footer className="edital-rodape">
          Relação baseada no último edital. Os itens do edital novo podem mudar: confira o documento oficial da {banca.nome}.
        </footer>
      </article>
    </div>
  );
}
