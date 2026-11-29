import { BookOpen, CalendarDays, FileText, Landmark, Library, MonitorPlay, PenLine, Plus } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca, LISTA_BANCAS } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { progressoDisciplina } from "../lib/plano.js";
import { linksConcurso } from "../lib/links.js";
import { Aba, Barra, LinhaExterna, Link, Secao, Selo, Topo, Vazio, ir, pct } from "../componentes/ui.jsx";

const ICONES_LINK = [FileText, Library, MonitorPlay, Landmark];

export default function ConcursoDetalhe({ id }) {
  const { resolver, adicionarConcurso, removerConcurso, atualizarMeu, setAtivoId, ativo, progresso, avisar, setCustom, confirmar } = useStore();
  const c = resolver(id);
  if (!c) {
    return (
      <Vazio titulo="Concurso não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Ver concursos</button>
      </Vazio>
    );
  }
  const banca = getBanca(c.banca);
  const total = c.disciplinas.reduce((s, d) => s + d.q, 0);

  return (
    <div>
      <Topo sobre={c.area} titulo={c.orgao} sub={c.cargo} voltar={true} />
      <div className="painel-meta espaco">
        <Selo id={c.banca} />
        {c.escolaridade && <span className="meta">Nível {c.escolaridade.toLowerCase()}</span>}
        {c.ultimoEdital && <span className="meta">Último edital · {c.ultimoEdital}</span>}
      </div>

      {!c.meu ? (
        <button className="btn btn-pri btn-bloco" onClick={() => { adicionarConcurso(c.id); avisar("Concurso adicionado à sua lista"); }}>
          <Plus size={18} aria-hidden="true" /> Quero estudar para este concurso
        </button>
      ) : (
        <div className="acoes">
          {ativo?.id !== c.id ? (
            <button className="btn btn-pri" onClick={() => { setAtivoId(c.id); avisar("Concurso ativo alterado"); }}>Tornar ativo</button>
          ) : (
            <button className="btn btn-pri" onClick={() => ir("/estudar")}><BookOpen size={18} aria-hidden="true" /> Estudar</button>
          )}
          <button className="btn btn-claro" onClick={() => { setAtivoId(c.id); ir("/simulado"); }}><PenLine size={18} aria-hidden="true" /> Simulado</button>
        </div>
      )}

      {c.meu && (
        <Secao sobre="Configuração" titulo="Seu concurso">
          <div className="painel form">
            <label className="campo-rotulo">
              <span className="com-icone"><CalendarDays size={16} aria-hidden="true" /> Data da prova</span>
              <input id="data-prova" className="campo" type="date" value={c.dataProva} onChange={(e) => atualizarMeu(c.id, { dataProva: e.target.value })} />
            </label>
            <label className="campo-rotulo">
              Banca organizadora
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
              <small className="ajuda">Saiu edital novo com outra banca? Troque aqui e os simulados passam a seguir o formato dela.</small>
            </label>
          </div>
        </Secao>
      )}

      <Secao sobre="Perfil da banca" titulo={`Como a ${banca.nome} cobra`}>
        <blockquote className="citacao">
          <p>{banca.resumo}</p>
        </blockquote>
        <ul className="dicas">
          {banca.dicas.map((d) => <li key={d}>{d}</li>)}
        </ul>
      </Secao>

      <Secao sobre="Índice do edital" titulo="Matérias e peso na prova">
        {c.obs && <p className="texto-2 pequeno">{c.obs}</p>}
        <ul className="indice">
          {[...c.disciplinas].sort((a, b) => b.q - a.q).map((d) => {
            const disc = getDisciplina(d.id);
            const p = progressoDisciplina(progresso, d.id);
            return (
              <li key={d.id}>
                <Link para={`/estudar?d=${d.id}`} className="indice-linha" onClick={() => setAtivoId(c.id)}>
                  <Aba d={d.id} />
                  <span className="indice-nome">
                    <strong>{disc.nome}</strong>
                    <Barra valor={p} rotulo={`Progresso em ${disc.nome}`} />
                  </span>
                  <span className="indice-num">
                    <strong>{d.q}</strong>
                    <small>{Math.round((d.q / total) * 100)}% · {pct(p)}</small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="texto-3 pequeno">Número aproximado de questões, com base no último edital. Confira sempre o edital oficial.</p>
      </Secao>

      <Secao sobre="Fontes" titulo="Edital e provas anteriores">
        <div className="lista-linhas">
          {linksConcurso(c, banca).map((l, i) => (
            <LinhaExterna key={l.titulo} href={l.url} titulo={l.titulo} desc={l.desc} Icone={ICONES_LINK[i] || FileText} />
          ))}
        </div>
      </Secao>

      {c.meu && (
        <button
          className="btn btn-perigo-claro btn-bloco espaco-topo-g"
          onClick={async () => {
            if (await confirmar({ titulo: `Remover ${c.orgao}?`, texto: "O concurso sai da sua lista. Seu progresso nos assuntos e o histórico de simulados são mantidos.", botao: "Remover", perigo: true })) {
              removerConcurso(c.id);
              avisar("Concurso removido");
              ir("/");
            }
          }}
        >
          Remover dos meus concursos
        </button>
      )}
    </div>
  );
}
