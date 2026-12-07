import { useMemo, useState } from "react";
import { AVISO_AFILIACAO } from "../marca.js";
import { Check, Plus, Search } from "lucide-react";
import { CONCURSOS } from "../data/concursos.js";
import { DISCIPLINAS } from "../data/disciplinas.js";
import { LISTA_BANCAS, getBanca } from "../data/bancas.js";
import { useStore } from "../lib/store.jsx";
import { Bullet, Voltar, ir } from "../componentes/ui.jsx";

const AREAS = ["Todos", ...Array.from(new Set(CONCURSOS.map((c) => c.area)))];

function normalizar(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Bilhete de um concurso (destino). */
export function Bilhete({ c, escolhido, onAlternar }) {
  const b = getBanca(c.banca);
  return (
    <article className={`bilhete ${escolhido ? "escolhido" : ""}`}>
      <button className="bilhete-corpo" onClick={() => ir(`/concurso/${c.id}`)} aria-label={`Ver detalhes de ${c.orgao}`}>
        <div className="bilhete-faixa">
          <span>Destino</span>
          <span>{c.area}</span>
        </div>
        <strong className="bilhete-destino">{c.orgao}</strong>
        <span className="bilhete-cargo">{c.cargo}</span>
        <span className="bilhete-linhas" aria-label="Matérias">
          {c.disciplinas.slice(0, 8).map((d) => <Bullet key={d.id} d={d.id} />)}
          {c.disciplinas.length > 8 && <span className="bilhete-mais">+{c.disciplinas.length - 8}</span>}
        </span>
        <span className="bilhete-dados">
          <span><small>Operadora</small><b>{b.nome}</b></span>
          <span><small>Formato</small><b>{b.formato === "ce" ? "C/E" : `${b.alternativas} alt.`}</b></span>
          <span><small>Nível</small><b>{c.escolaridade || "—"}</b></span>
          <span><small>Edital</small><b>{c.ultimoEdital || "—"}</b></span>
        </span>
      </button>
      <div className="bilhete-picote" aria-hidden="true" />
      <button className={`bilhete-canhoto ${escolhido ? "on" : ""}`} onClick={onAlternar} aria-pressed={escolhido}>
        {escolhido ? <><Check size={16} strokeWidth={2.6} aria-hidden="true" /> Na sua rota</> : <><Plus size={16} strokeWidth={2.6} aria-hidden="true" /> Adicionar à rota</>}
      </button>
    </article>
  );
}

export function ListaCatalogo() {
  const { meus, adicionarConcurso, removerConcurso, avisar } = useStore();
  const [busca, setBusca] = useState("");
  const [area, setArea] = useState("Todos");
  const lista = useMemo(() => {
    const q = normalizar(busca.trim());
    return CONCURSOS.filter(
      (c) => (area === "Todos" || c.area === area) && (!q || normalizar(`${c.orgao} ${c.cargo} ${c.area} ${c.banca}`).includes(q))
    );
  }, [busca, area]);

  return (
    <div className="catalogo">
      <div className="catalogo-ferramentas">
        <label className="busca">
          <Search size={18} aria-hidden="true" />
          <input id="busca-concurso" type="search" placeholder="Órgão, cargo ou banca" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar concurso" />
        </label>
        <div className="trilho-filtros" aria-label="Filtrar por área">
          {AREAS.map((a) => (
            <button key={a} className={`filtro ${area === a ? "ativo" : ""}`} onClick={() => setArea(a)} aria-pressed={area === a}>{a}</button>
          ))}
        </div>
      </div>
      <div className="bilhetes">
        {lista.map((c) => {
          const escolhido = meus.some((m) => m.id === c.id);
          return (
            <Bilhete
              key={c.id}
              c={c}
              escolhido={escolhido}
              onAlternar={() => {
                if (escolhido) {
                  removerConcurso(c.id);
                  avisar("Destino removido da sua rota");
                } else {
                  adicionarConcurso(c.id);
                  avisar(`${c.orgao} adicionado à sua rota`);
                }
              }}
            />
          );
        })}
        {!lista.length && <p className="texto-2">Nenhum concurso encontrado. Crie um sob medida abaixo.</p>}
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
    avisar("Destino criado");
    ir(`/concurso/${id}`);
  };

  return (
    <form className="ficha-form" onSubmit={salvar}>
      <div className="campos-2">
        <label className="campo-rotulo">
          Órgão
          <input id="custom-orgao" className="campo" value={orgao} onChange={(e) => setOrgao(e.target.value)} placeholder="Ex.: Prefeitura de Campinas" />
        </label>
        <label className="campo-rotulo">
          Cargo
          <input id="custom-cargo" className="campo" value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex.: Agente Administrativo" />
        </label>
      </div>
      <label className="campo-rotulo">
        Banca (operadora)
        <select id="custom-banca" className="campo" value={banca} onChange={(e) => setBanca(e.target.value)}>
          {LISTA_BANCAS.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="campo-rotulo">Linhas (matérias) e nº aproximado de questões</legend>
        <div className="grade-linhas">
          {DISCIPLINAS.map((d) => {
            const on = sel[d.id] !== undefined;
            return (
              <div key={d.id} className={`linha-opcao ${on ? "on" : ""}`}>
                <button type="button" className="linha-opcao-btn" onClick={() => alternar(d.id)} aria-pressed={on}>
                  <Bullet d={d.id} />
                  <span>{d.nome}</span>
                </button>
                {on && (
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
            );
          })}
        </div>
      </fieldset>
      <button className="btn btn-pri btn-largo" type="submit">Criar destino</button>
    </form>
  );
}

/** Faixa com o radar de editais abertos. */
export function FaixaAbertos() {
  const { abertos, abertosNovos } = useStore();
  const abertas = abertos.concursos.filter((c) => c.situacao === "inscricoes_abertas").length;
  return (
    <a href="#/abertos" className="faixa-abertos">
      <span className="faixa-abertos-radar" aria-hidden="true"><i /><i /><i /></span>
      <span className="faixa-abertos-txt">
        <strong>{abertos.concursos.length} {abertos.concursos.length === 1 ? "concurso" : "concursos"} no radar</strong>
        <small>{abertas} com inscrições abertas{abertosNovos.length ? ` · ${abertosNovos.length} ${abertosNovos.length === 1 ? "novo" : "novos"}` : ""} · atualizado todo dia</small>
      </span>
      <span className="faixa-abertos-seta" aria-hidden="true">→</span>
    </a>
  );
}

export default function Catalogo() {
  const [form, setForm] = useState(false);
  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Concursos</p>
        <h1 className="titulo-1">Escolha seus destinos</h1>
        <p className="lead">Cada concurso é um destino com banca, matérias e peso de cada uma. Adicione quantos quiser.</p>
      </header>
      <FaixaAbertos />
      <ListaCatalogo />
      <section className="bloco">
        <p className="rotulo">Sob medida</p>
        <h2 className="titulo-2">Seu concurso não está aqui?</h2>
        <p className="texto-2">Monte o destino com a banca e as matérias do seu edital. O mapa e as provas passam a seguir essas regras.</p>
        {form ? <FormPersonalizado /> : <button className="btn btn-sec btn-largo" onClick={() => setForm(true)}>Criar concurso sob medida</button>}
      </section>
      <p className="nota-afiliacao">{AVISO_AFILIACAO}</p>
    </div>
  );
}
