import { useMemo, useState } from "react";
import { Search, Target } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina } from "../data/disciplinas.js";
import { topicosPriorizados, progressoDisciplina, ETAPAS } from "../lib/plano.js";
import { Aba, Barra, Link, Segmentado, Selo, Topo, Vazio, ir, pct, corAcerto } from "../componentes/ui.jsx";

function normalizar(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function LinhaTopico({ x, mostrarAba, posicao }) {
  const feitas = Math.round(x.progresso * ETAPAS.length);
  return (
    <li>
      <Link para={`/topico/${x.d}/${x.t}`} className={`linha ${x.progresso === 1 ? "linha-concluida" : ""}`}>
        {posicao !== undefined && <span className="linha-pos">{String(posicao).padStart(2, "0")}</span>}
        {mostrarAba && <Aba d={x.d} />}
        <span className="linha-txt">
          <strong>{x.topico.nome}</strong>
          <small>{mostrarAba ? `${x.disciplina.nome} · ` : ""}{x.motivo}</small>
        </span>
        {x.acerto !== null && <span className="etiqueta" style={{ color: corAcerto(x.acerto) }} title="Acerto nos simulados">{pct(x.acerto)}</span>}
        <span className="passos-mini" aria-label={`${feitas} de ${ETAPAS.length} etapas`}>
          {ETAPAS.map((e, i) => <i key={e.id} className={i < feitas ? "on" : ""} />)}
        </span>
      </Link>
    </li>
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
      <Vazio Icone={Target} titulo="Escolha um concurso primeiro" texto="O plano de estudos é montado a partir das matérias do concurso.">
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
  const concluidos = todos.filter((x) => x.progresso === 1).length;

  return (
    <div>
      <Topo sobre={ativo.orgao} titulo="Plano de estudos" sub={`${concluidos} de ${todos.length} assuntos concluídos`} />
      <div className="painel-meta espaco"><Selo id={ativo.banca} /></div>

      <div className="filtros">
        <label className="busca">
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Buscar assunto" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar assunto" />
        </label>
        <div className="filtros-rolagem" aria-label="Filtrar por matéria">
          <button className={`filtro ${disc === "todas" ? "ativo" : ""}`} onClick={() => setDisc("todas")} aria-pressed={disc === "todas"}>Todas</button>
          {ativo.disciplinas.map((d) => (
            <button key={d.id} className={`filtro filtro-aba ${disc === d.id ? "ativo" : ""}`} onClick={() => setDisc(d.id)} aria-pressed={disc === d.id}>
              <Aba d={d.id} /> {getDisciplina(d.id)?.nome}
            </button>
          ))}
        </div>
        <div className="filtros-par">
          <Segmentado rotulo="Situação" valor={status} onChange={setStatus}
            opcoes={[{ id: "pendentes", nome: "A estudar" }, { id: "concluidos", nome: "Concluídos" }, { id: "todos", nome: "Todos" }]} />
          <Segmentado rotulo="Ordem" valor={ordem} onChange={setOrdem}
            opcoes={[{ id: "prioridade", nome: "Prioridade" }, { id: "edital", nome: "Por matéria" }]} />
        </div>
      </div>

      {!filtrados.length && <p className="texto-2 centro espaco-topo-g">Nenhum assunto com esses filtros.</p>}

      {ordem === "prioridade" ? (
        <ol className="lista-linhas">
          {filtrados.map((x, i) => <LinhaTopico key={`${x.d}.${x.t}`} x={x} mostrarAba posicao={i + 1} />)}
        </ol>
      ) : (
        grupos.map((g) => {
          const p = progressoDisciplina(progresso, g.cd.id);
          return (
            <section key={g.cd.id} className="divisoria" style={{ "--h": g.disc.matiz }}>
              <div className="divisoria-cab">
                <Aba d={g.cd.id} grande />
                <div className="divisoria-txt">
                  <h3>{g.disc.nome}</h3>
                  <small>≈{g.cd.q} questões na prova · {pct(p)} estudado</small>
                </div>
              </div>
              <Barra valor={p} rotulo={`Progresso em ${g.disc.nome}`} />
              <ul className="lista-linhas">
                {g.itens.map((x) => <LinhaTopico key={`${x.d}.${x.t}`} x={x} />)}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
