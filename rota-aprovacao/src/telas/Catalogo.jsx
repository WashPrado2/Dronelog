import { useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { CONCURSOS } from "../data/concursos.js";
import { DISCIPLINAS } from "../data/disciplinas.js";
import { LISTA_BANCAS } from "../data/bancas.js";
import { useStore } from "../lib/store.jsx";
import { Aba, Secao, Selo, Topo, ir } from "../componentes/ui.jsx";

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
      (c) => (area === "Todas" || c.area === area) && (!b || normalizar(`${c.orgao} ${c.cargo} ${c.area} ${c.banca}`).includes(b))
    );
  }, [busca, area]);

  return (
    <div className="catalogo">
      <label className="busca">
        <Search size={18} aria-hidden="true" />
        <input type="search" placeholder="Buscar órgão, cargo ou banca" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar concurso" />
      </label>
      <div className="filtros-rolagem" aria-label="Filtrar por área">
        {AREAS.map((a) => (
          <button key={a} className={`filtro ${area === a ? "ativo" : ""}`} onClick={() => setArea(a)} aria-pressed={area === a}>
            {a}
          </button>
        ))}
      </div>
      <div className="fichas">
        {lista.map((c) => {
          const escolhido = meus.some((m) => m.id === c.id);
          return (
            <article key={c.id} className={`ficha ${escolhido ? "escolhida" : ""}`}>
              <button className="ficha-corpo" onClick={() => ir(`/concurso/${c.id}`)} aria-label={`Ver ${c.orgao}`}>
                <div className="ficha-topo">
                  <span className="ficha-area">{c.area}</span>
                  <Selo id={c.banca} compacto />
                </div>
                <h3 className="ficha-orgao">{c.orgao}</h3>
                <p className="ficha-cargo">{c.cargo}</p>
                <div className="ficha-abas">
                  {c.disciplinas.slice(0, 7).map((d) => <Aba key={d.id} d={d.id} />)}
                  {c.disciplinas.length > 7 && <span className="ficha-mais">+{c.disciplinas.length - 7}</span>}
                </div>
                <p className="ficha-meta">
                  Nível {c.escolaridade.toLowerCase()}
                  {c.ultimoEdital ? ` · último edital ${c.ultimoEdital}` : ""}
                </p>
              </button>
              <button
                className={`ficha-acao ${escolhido ? "on" : ""}`}
                aria-pressed={escolhido}
                onClick={() => {
                  if (escolhido) {
                    removerConcurso(c.id);
                    avisar("Concurso removido da sua lista");
                  } else {
                    adicionarConcurso(c.id);
                    avisar(`${c.orgao} entrou na sua lista`);
                  }
                }}
              >
                {escolhido ? <><Check size={16} aria-hidden="true" /> Na sua lista</> : <><Plus size={16} aria-hidden="true" /> Quero estudar</>}
              </button>
            </article>
          );
        })}
        {!lista.length && <p className="texto-2">Nenhum concurso encontrado. Crie um personalizado abaixo.</p>}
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
    const disciplinas = Object.entries(sel).filter(([, q]) => q > 0).map(([id, q]) => ({ id, q: Number(q) }));
    if (!orgao.trim() || !disciplinas.length) {
      avisar("Informe o órgão e ao menos uma matéria.", "erro");
      return;
    }
    const id = criarCustom({ orgao: orgao.trim(), cargo: cargo.trim() || "Cargo", banca, disciplinas });
    avisar("Concurso criado");
    ir(`/concurso/${id}`);
  };

  return (
    <form className="painel form" onSubmit={salvar}>
      <label className="campo-rotulo">
        Órgão
        <input id="custom-orgao" className="campo" value={orgao} onChange={(e) => setOrgao(e.target.value)} placeholder="Ex.: Prefeitura de Campinas" />
      </label>
      <label className="campo-rotulo">
        Cargo
        <input id="custom-cargo" className="campo" value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex.: Agente Administrativo" />
      </label>
      <label className="campo-rotulo">
        Banca
        <select id="custom-banca" className="campo" value={banca} onChange={(e) => setBanca(e.target.value)}>
          {LISTA_BANCAS.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="campo-rotulo">Matérias do edital e nº aproximado de questões</legend>
        <div className="materias-form">
          {DISCIPLINAS.map((d) => (
            <div key={d.id} className={`materia-linha ${sel[d.id] ? "on" : ""}`}>
              <label className="marcador">
                <input type="checkbox" checked={!!sel[d.id]} onChange={() => alternar(d.id)} />
                <Aba d={d.id} />
                <span>{d.nome}</span>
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
      <Topo sobre="Catálogo" titulo="Escolha seus concursos" sub="Toque em um concurso para ver a banca, as matérias e o peso de cada uma." voltar="/" />
      <ListaCatalogo />
      <Secao sobre="Sob medida" titulo="Não achou o seu concurso?">
        <p className="texto-2">Monte um concurso com a banca e as matérias do seu edital. O plano de estudos e os simulados passam a seguir essas regras.</p>
        {mostrarForm ? <FormPersonalizado /> : <button className="btn btn-claro btn-bloco" onClick={() => setMostrarForm(true)}>Criar concurso personalizado</button>}
      </Secao>
    </div>
  );
}
