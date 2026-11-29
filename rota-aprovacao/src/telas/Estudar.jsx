import { useMemo, useState } from "react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina } from "../data/disciplinas.js";
import { topicosPriorizados, progressoDisciplina, ETAPAS } from "../lib/plano.js";
import { Barra, Cabecalho, ChipBanca, Link, Segmentado, Vazio, ir, pct, corAcerto } from "../componentes/ui.jsx";

function normalizar(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function LinhaTopico({ x, mostrarDisc }) {
  const feitas = Math.round(x.progresso * ETAPAS.length);
  return (
    <Link para={`/topico/${x.d}/${x.t}`} className={`item-lista ${x.progresso === 1 ? "concluido" : ""}`}>
      {mostrarDisc && <span className="item-ic" aria-hidden="true">{x.disciplina.icone}</span>}
      <span className="item-txt">
        <strong>{x.topico.nome}</strong>
        <small>
          {mostrarDisc ? `${x.disciplina.nome} · ` : ""}
          {x.motivo}
        </small>
      </span>
      {x.acerto !== null && (
        <span className="chip chip-mini" style={{ color: corAcerto(x.acerto) }} title="Acerto nos simulados">{pct(x.acerto)}</span>
      )}
      <span className="etapas-mini" aria-label={`${feitas} de ${ETAPAS.length} etapas`}>
        {ETAPAS.map((e, i) => <i key={e.id} className={i < feitas ? "on" : ""} />)}
      </span>
    </Link>
  );
}

export default function Estudar({ query }) {
  const { ativo, progresso, stats } = useStore();
  const [disc, setDisc] = useState(query?.get("d") || "todas");
  const [status, setStatus] = useState("pendentes");
  const [ordem, setOrdem] = useState("prioridade");
  const [busca, setBusca] = useState("");

  const todos = useMemo(() => (ativo ? topicosPriorizados(ativo, progresso, stats) : []), [ativo, progresso, stats]);

  if (!ativo) {
    return (
      <Vazio icone="🎯" titulo="Escolha um concurso primeiro" texto="O plano de estudos é montado a partir das matérias do concurso.">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Escolher concurso</button>
      </Vazio>
    );
  }

  const b = normalizar(busca.trim());
  const filtrados = todos.filter(
    (x) =>
      (disc === "todas" || x.d === disc) &&
      (status === "todos" || (status === "pendentes" ? x.progresso < 1 : x.progresso === 1)) &&
      (!b || normalizar(`${x.topico.nome} ${x.disciplina.nome}`).includes(b))
  );

  const grupos = ativo.disciplinas
    .map((cd) => ({ cd, disc: getDisciplina(cd.id), itens: filtrados.filter((x) => x.d === cd.id) }))
    .filter((g) => g.disc && g.itens.length);

  return (
    <div>
      <Cabecalho titulo="Plano de estudos" sub={ativo.nome} />
      <div className="card-meta espaco"><ChipBanca id={ativo.banca} /></div>

      <div className="filtros">
        <select className="campo" value={disc} onChange={(e) => setDisc(e.target.value)} aria-label="Filtrar por disciplina">
          <option value="todas">Todas as disciplinas</option>
          {ativo.disciplinas.map((d) => (
            <option key={d.id} value={d.id}>{getDisciplina(d.id)?.nome}</option>
          ))}
        </select>
        <input className="campo" type="search" placeholder="Buscar assunto…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar assunto" />
        <Segmentado
          rotulo="Situação"
          valor={status}
          onChange={setStatus}
          opcoes={[{ id: "pendentes", nome: "A estudar" }, { id: "concluidos", nome: "Concluídos" }, { id: "todos", nome: "Todos" }]}
        />
        <Segmentado
          rotulo="Ordem"
          valor={ordem}
          onChange={setOrdem}
          opcoes={[{ id: "prioridade", nome: "🔥 Prioridade" }, { id: "edital", nome: "📋 Por matéria" }]}
        />
      </div>

      {!filtrados.length && <p className="muted centro">Nenhum tópico com esses filtros.</p>}

      {ordem === "prioridade" ? (
        <div className="lista">
          {filtrados.map((x) => <LinhaTopico key={`${x.d}.${x.t}`} x={x} mostrarDisc />)}
        </div>
      ) : (
        grupos.map((g) => {
          const p = progressoDisciplina(progresso, g.cd.id);
          return (
            <div key={g.cd.id} className="grupo">
              <div className="grupo-cab">
                <h3><span aria-hidden="true">{g.disc.icone}</span> {g.disc.nome}</h3>
                <small className="muted">≈{g.cd.q} questões · {pct(p)}</small>
              </div>
              <Barra valor={p} rotulo={`Progresso em ${g.disc.nome}`} />
              <div className="lista">
                {g.itens.map((x) => <LinhaTopico key={`${x.d}.${x.t}`} x={x} />)}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
