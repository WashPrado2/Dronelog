import { useMemo, useState } from "react";
import { CONCURSOS } from "../data/concursos.js";
import { DISCIPLINAS, getDisciplina } from "../data/disciplinas.js";
import { LISTA_BANCAS } from "../data/bancas.js";
import { useStore } from "../lib/store.jsx";
import { Cabecalho, ChipBanca, Secao, ir } from "../componentes/ui.jsx";

const AREAS = ["Todas", ...Array.from(new Set(CONCURSOS.map((c) => c.area)))];

function normalizar(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function ListaCatalogo() {
  const { meus, adicionarConcurso, removerConcurso, avisar } = useStore();
  const [busca, setBusca] = useState("");
  const [area, setArea] = useState("Todas");
  const lista = useMemo(() => {
    const b = normalizar(busca.trim());
    return CONCURSOS.filter(
      (c) =>
        (area === "Todas" || c.area === area) &&
        (!b || normalizar(`${c.orgao} ${c.cargo} ${c.area} ${c.banca}`).includes(b))
    );
  }, [busca, area]);

  return (
    <div>
      <input
        className="campo"
        type="search"
        placeholder="Buscar por órgão, cargo ou banca…"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        aria-label="Buscar concurso"
      />
      <div className="chips-rolagem" role="tablist" aria-label="Filtrar por área">
        {AREAS.map((a) => (
          <button key={a} className={`chip-filtro ${area === a ? "ativo" : ""}`} onClick={() => setArea(a)}>
            {a}
          </button>
        ))}
      </div>
      <div className="grade-cards">
        {lista.map((c) => {
          const escolhido = meus.some((m) => m.id === c.id);
          return (
            <div key={c.id} className={`card card-concurso ${escolhido ? "escolhido" : ""}`}>
              <button className="card-corpo" onClick={() => ir(`/concurso/${c.id}`)}>
                <div className="card-orgao">{c.orgao}</div>
                <div className="card-cargo">{c.cargo}</div>
                <div className="card-meta">
                  <ChipBanca id={c.banca} />
                  <span className="meta">{c.escolaridade}</span>
                  {c.ultimoEdital && <span className="meta">Último edital: {c.ultimoEdital}</span>}
                </div>
                <div className="card-disc">
                  {c.disciplinas.slice(0, 4).map((d) => getDisciplina(d.id)?.nome).join(" · ")}
                  {c.disciplinas.length > 4 ? ` +${c.disciplinas.length - 4}` : ""}
                </div>
              </button>
              <button
                className={`btn ${escolhido ? "btn-sec" : "btn-pri"} btn-bloco`}
                onClick={() => {
                  if (escolhido) {
                    removerConcurso(c.id);
                    avisar("Concurso removido.");
                  } else {
                    adicionarConcurso(c.id);
                    avisar(`${c.orgao} adicionado aos seus concursos ✓`);
                  }
                }}
              >
                {escolhido ? "✓ Adicionado" : "+ Quero estudar"}
              </button>
            </div>
          );
        })}
        {!lista.length && <p className="muted">Nenhum concurso encontrado. Crie um personalizado abaixo.</p>}
      </div>
    </div>
  );
}

function FormPersonalizado() {
  const { criarCustom, avisar } = useStore();
  const [orgao, setOrgao] = useState("");
  const [cargo, setCargo] = useState("");
  const [banca, setBanca] = useState("cebraspe");
  const [sel, setSel] = useState({ portugues: 10, rlm: 5, informatica: 5 });

  const alternar = (id) =>
    setSel((s) => {
      const n = { ...s };
      if (n[id]) delete n[id];
      else n[id] = 5;
      return n;
    });

  const salvar = (e) => {
    e.preventDefault();
    const disciplinas = Object.entries(sel)
      .filter(([, q]) => q > 0)
      .map(([id, q]) => ({ id, q: Number(q) }));
    if (!orgao.trim() || !disciplinas.length) {
      avisar("Informe o órgão e ao menos uma disciplina.", "erro");
      return;
    }
    const id = criarCustom({ orgao: orgao.trim(), cargo: cargo.trim() || "Cargo", banca, disciplinas });
    avisar("Concurso criado ✓");
    ir(`/concurso/${id}`);
  };

  return (
    <form className="card form" onSubmit={salvar}>
      <label>
        Órgão
        <input className="campo" value={orgao} onChange={(e) => setOrgao(e.target.value)} placeholder="Ex.: Prefeitura de Campinas" />
      </label>
      <label>
        Cargo
        <input className="campo" value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex.: Agente Administrativo" />
      </label>
      <label>
        Banca
        <select className="campo" value={banca} onChange={(e) => setBanca(e.target.value)}>
          {LISTA_BANCAS.map((b) => (
            <option key={b.id} value={b.id}>{b.nome}</option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Disciplinas do edital e nº aproximado de questões</legend>
        <div className="lista-disc-form">
          {DISCIPLINAS.map((d) => (
            <div key={d.id} className={`linha-disc ${sel[d.id] ? "on" : ""}`}>
              <label className="check">
                <input type="checkbox" checked={!!sel[d.id]} onChange={() => alternar(d.id)} />
                <span>{d.icone} {d.nome}</span>
              </label>
              {sel[d.id] !== undefined && (
                <input
                  className="campo campo-num"
                  type="number"
                  min="1"
                  max="120"
                  value={sel[d.id]}
                  onChange={(e) => setSel((s) => ({ ...s, [d.id]: Math.max(1, Number(e.target.value) || 1) }))}
                  aria-label={`Questões de ${d.nome}`}
                />
              )}
            </div>
          ))}
        </div>
      </fieldset>
      <button className="btn btn-pri btn-bloco" type="submit">Criar meu concurso</button>
    </form>
  );
}

export default function Catalogo() {
  const [mostrarForm, setMostrarForm] = useState(false);
  return (
    <div>
      <Cabecalho titulo="Escolha seus concursos" sub="Toque em um concurso para ver banca, matérias e materiais." voltar="/" />
      <ListaCatalogo />
      <Secao titulo="Não achou o seu concurso?" icone="✏️">
        <p className="muted">Monte um concurso com a banca e as matérias do seu edital. O app usa essas informações no plano de estudos e nos simulados.</p>
        {mostrarForm ? (
          <FormPersonalizado />
        ) : (
          <button className="btn btn-sec btn-bloco" onClick={() => setMostrarForm(true)}>Criar concurso personalizado</button>
        )}
      </Secao>
    </div>
  );
}
