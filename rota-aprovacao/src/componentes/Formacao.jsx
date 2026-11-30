import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { CURSOS } from "../lib/requisitos.js";

const sem = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Escolha dos cursos do aluno (graduação e técnico) para o filtro de concursos. */
export default function SeletorFormacao({ aoSalvar }) {
  const { perfil, setPerfil } = useStore();
  const [cursos, setCursos] = useState(perfil.cursos || []);
  const [soMedio, setSoMedio] = useState(perfil.nivel === "medio" && !perfil.cursos?.length);
  const [busca, setBusca] = useState("");
  const lista = useMemo(() => {
    const t = sem(busca.trim());
    if (!t) return CURSOS;
    return CURSOS.filter((c) => sem(`${c.nome} ${(c.sinonimos || []).join(" ")}`).includes(t));
  }, [busca]);
  const alternar = (id) => {
    setSoMedio(false);
    setCursos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  };
  const salvar = () => {
    setPerfil((p) => ({ ...p, cursos: soMedio ? [] : cursos, nivel: soMedio ? "medio" : "" }));
    aoSalvar?.();
  };
  const grupos = [
    { titulo: "Graduação", itens: lista.filter((c) => c.nivel === "superior") },
    { titulo: "Curso técnico", itens: lista.filter((c) => c.nivel === "tecnico") },
  ];

  return (
    <div className="formacao">
      <p className="texto-2 pequeno">Marque o que você já concluiu (ou vai concluir até a posse). Pode marcar mais de um.</p>
      <label className="busca">
        <Search size={16} aria-hidden="true" />
        <input id="busca-curso" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procure seu curso (ex.: agronomia)" aria-label="Procurar curso" />
      </label>
      <div className="formacao-lista">
        {grupos.map((g) => g.itens.length > 0 && (
          <fieldset key={g.titulo}>
            <legend className="rotulo">{g.titulo}</legend>
            <div className="formacao-chips">
              {g.itens.map((c) => {
                const on = cursos.includes(c.id);
                return (
                  <button key={c.id} type="button" className={`chip-curso ${on ? "on" : ""}`} aria-pressed={on} onClick={() => alternar(c.id)}>
                    {on && <Check size={13} strokeWidth={3} aria-hidden="true" />} {c.nome}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        {!lista.length && <p className="texto-3 pequeno">Nenhum curso com esse nome. Escolha o mais parecido ou “Outras engenharias”/“Outros cursos técnicos”.</p>}
      </div>
      <label className="aceite">
        <input type="checkbox" checked={soMedio} onChange={(e) => { setSoMedio(e.target.checked); if (e.target.checked) setCursos([]); }} />
        <span>Tenho só o ensino médio</span>
      </label>
      <button className="btn btn-pri btn-largo" onClick={salvar} disabled={!soMedio && !cursos.length}>
        {cursos.length || soMedio ? "Salvar minha formação" : "Escolha ao menos um curso"}
      </button>
    </div>
  );
}
