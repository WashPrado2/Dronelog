import { FileText, Landmark, Library, MonitorPlay, Plus } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca, LISTA_BANCAS } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { progressoDisciplina } from "../lib/plano.js";
import { linksConcurso } from "../lib/links.js";
import { Bullet, Link, Saida, Vazio, Voltar, ir, pct } from "../componentes/ui.jsx";

const ICONES = [FileText, Library, MonitorPlay, Landmark];

export default function ConcursoDetalhe({ id }) {
  const { resolver, adicionarConcurso, removerConcurso, atualizarMeu, setAtivoId, ativo, progresso, avisar, setCustom, confirmar } = useStore();
  const c = resolver(id);
  if (!c) {
    return (
      <Vazio titulo="Destino não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Ver concursos</button>
      </Vazio>
    );
  }
  const banca = getBanca(c.banca);
  const materias = [...c.disciplinas].sort((a, b) => b.q - a.q);
  const maxQ = Math.max(...materias.map((m) => m.q));
  const total = materias.reduce((s, m) => s + m.q, 0);

  return (
    <div>
      <Voltar />
      <article className="bilhete bilhete-grande">
        <div className="bilhete-corpo estatico">
          <div className="bilhete-faixa"><span>Destino</span><span>{c.area}</span></div>
          <strong className="bilhete-destino">{c.orgao}</strong>
          <span className="bilhete-cargo">{c.cargo}</span>
          <span className="bilhete-dados">
            <span><small>Operadora</small><b>{banca.nome}</b></span>
            <span><small>Formato</small><b>{banca.formato === "ce" ? "C/E" : `${banca.alternativas} alt.`}</b></span>
            <span><small>Nível</small><b>{c.escolaridade || "—"}</b></span>
            <span><small>Último edital</small><b>{c.ultimoEdital || "—"}</b></span>
          </span>
          {c.meu && (
            <div className="bilhete-campos">
              <label className="campo-rotulo">
                Partida (data da prova)
                <input id="data-prova" className="campo" type="date" value={c.dataProva} onChange={(e) => atualizarMeu(c.id, { dataProva: e.target.value })} />
              </label>
              <label className="campo-rotulo">
                Operadora (banca)
                <select
                  id="banca-concurso"
                  className="campo"
                  value={c.banca}
                  onChange={(e) => {
                    atualizarMeu(c.id, { banca: e.target.value });
                    if (c.personalizado) setCustom((l) => l.map((x) => (x.id === c.id ? { ...x, banca: e.target.value } : x)));
                    avisar(`Banca alterada para ${getBanca(e.target.value).nome}`);
                  }}
                >
                  {LISTA_BANCAS.map((b) => (
                    <option key={b.id} value={b.id}>{b.nome}{b.id === c.bancaOriginal && !c.personalizado ? " (último edital)" : ""}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
        <div className="bilhete-picote" aria-hidden="true" />
        {!c.meu ? (
          <button className="bilhete-canhoto" onClick={() => { adicionarConcurso(c.id); avisar("Destino adicionado à sua rota"); }}>
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" /> Adicionar à rota
          </button>
        ) : ativo?.id !== c.id ? (
          <button className="bilhete-canhoto" onClick={() => { setAtivoId(c.id); avisar("Destino ativo alterado"); ir("/"); }}>Tornar destino ativo</button>
        ) : (
          <button className="bilhete-canhoto on" onClick={() => ir("/")}>Destino ativo · ver mapa</button>
        )}
      </article>
      {c.meu && <p className="texto-3 pequeno">Saiu edital novo com outra banca? Troque a operadora acima: as provas passam a seguir o formato dela.</p>}

      <section className="bloco">
        <p className="rotulo">Regras de embarque</p>
        <h2 className="titulo-2">Como a {banca.nome} cobra</h2>
        <blockquote className="citacao">{banca.resumo}</blockquote>
        <ol className="regras">
          {banca.dicas.map((dica) => <li key={dica}>{dica}</li>)}
        </ol>
      </section>

      <section className="bloco">
        <p className="rotulo">Linhas deste destino</p>
        <h2 className="titulo-2">Peso de cada matéria</h2>
        {c.obs && <p className="texto-2 pequeno">{c.obs}</p>}
        <div className="pesos">
          {materias.map((m) => {
            const disc = getDisciplina(m.id);
            const prog = progressoDisciplina(progresso, m.id);
            return (
              <Link key={m.id} para={`/edital?d=${m.id}`} className="peso" onClick={() => c.meu && setAtivoId(c.id)}>
                <span className="peso-cab">
                  <Bullet d={m.id} />
                  <span className="peso-nome">{disc.nome}</span>
                  <span className="peso-num">{m.q}<small> q · {Math.round((m.q / total) * 100)}%</small></span>
                </span>
                <span className="peso-trilho" aria-hidden="true">
                  <span className="peso-total" style={{ width: `${(m.q / maxQ) * 100}%`, background: disc.cor }}>
                    <span className="peso-feito" style={{ width: `${prog * 100}%` }} />
                  </span>
                </span>
                <span className="peso-rodape">{pct(prog)} percorrido</span>
              </Link>
            );
          })}
        </div>
        <p className="texto-3 pequeno">Número aproximado de questões, com base no último edital.</p>
      </section>

      <section className="bloco">
        <p className="rotulo">Saídas</p>
        <h2 className="titulo-2">Edital e provas anteriores</h2>
        <div className="saidas">
          {linksConcurso(c, banca).map((l, i) => <Saida key={l.titulo} href={l.url} titulo={l.titulo} desc={l.desc} Icone={ICONES[i] || FileText} />)}
        </div>
      </section>

      {c.meu && (
        <button
          className="btn btn-perigo-sec btn-largo espaco-topo-g"
          onClick={async () => {
            if (await confirmar({ titulo: `Remover ${c.orgao}?`, texto: "O destino sai da sua rota. Seu progresso nos assuntos e o histórico de provas são mantidos.", botao: "Remover", perigo: true })) {
              removerConcurso(c.id);
              avisar("Destino removido");
              ir("/");
            }
          }}
        >
          Remover da minha rota
        </button>
      )}
    </div>
  );
}
