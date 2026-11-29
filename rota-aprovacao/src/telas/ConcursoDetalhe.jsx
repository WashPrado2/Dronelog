import { useStore } from "../lib/store.jsx";
import { getBanca, LISTA_BANCAS } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { progressoDisciplina } from "../lib/plano.js";
import { linksConcurso } from "../lib/links.js";
import { Barra, Cabecalho, ChipBanca, Externo, Link, Secao, Vazio, ir, pct } from "../componentes/ui.jsx";

export default function ConcursoDetalhe({ id }) {
  const { resolver, adicionarConcurso, removerConcurso, atualizarMeu, setAtivoId, ativo, progresso, avisar, setCustom, confirmar } = useStore();
  const c = resolver(id);
  if (!c) {
    return (
      <Vazio icone="🔍" titulo="Concurso não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Ver concursos</button>
      </Vazio>
    );
  }
  const banca = getBanca(c.banca);
  const total = c.disciplinas.reduce((s, d) => s + d.q, 0);

  return (
    <div>
      <Cabecalho titulo={c.orgao} sub={c.cargo} voltar={true} />
      <div className="card-meta espaco">
        <ChipBanca id={c.banca} />
        {c.escolaridade && <span className="meta">Nível {c.escolaridade.toLowerCase()}</span>}
        {c.ultimoEdital && <span className="meta">Último edital: {c.ultimoEdital}</span>}
      </div>

      {!c.meu ? (
        <button className="btn btn-pri btn-bloco" onClick={() => { adicionarConcurso(c.id); avisar("Adicionado aos seus concursos ✓"); }}>
          + Quero estudar para este concurso
        </button>
      ) : (
        <div className="acoes">
          {ativo?.id !== c.id ? (
            <button className="btn btn-pri" onClick={() => { setAtivoId(c.id); avisar("Concurso ativo alterado ✓"); }}>Tornar ativo</button>
          ) : (
            <span className="chip chip-ok">Concurso ativo</span>
          )}
          <button className="btn btn-sec" onClick={() => { setAtivoId(c.id); ir("/estudar"); }}>📚 Estudar</button>
          <button className="btn btn-sec" onClick={() => { setAtivoId(c.id); ir("/simulado"); }}>📝 Simulado</button>
        </div>
      )}

      {c.meu && (
        <Secao titulo="Seu concurso" icone="🗓️">
          <div className="card form">
            <label>
              Data da prova
              <input className="campo" type="date" value={c.dataProva} onChange={(e) => atualizarMeu(c.id, { dataProva: e.target.value })} />
            </label>
            <label>
              Banca organizadora
              <select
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
              <small className="muted">Saiu edital novo com outra banca? Troque aqui: os simulados passam a seguir o formato dela.</small>
            </label>
          </div>
        </Secao>
      )}

      <Secao titulo={`Como a ${banca.nome} cobra`} icone="🧠">
        <div className="card">
          <p><strong>{banca.resumo}</strong></p>
          <ul className="dicas">
            {banca.dicas.map((d) => <li key={d}>{d}</li>)}
          </ul>
        </div>
      </Secao>

      <Secao titulo="Matérias e peso na prova" icone="📊">
        {c.obs && <p className="muted">{c.obs}</p>}
        <div className="lista">
          {[...c.disciplinas].sort((a, b) => b.q - a.q).map((d) => {
            const disc = getDisciplina(d.id);
            const p = progressoDisciplina(progresso, d.id);
            return (
              <Link key={d.id} para={`/estudar?d=${d.id}`} className="item-lista item-col" onClick={() => setAtivoId(c.id)}>
                <div className="linha-resumo">
                  <span><span aria-hidden="true">{disc.icone}</span> <strong>{disc.nome}</strong></span>
                  <small className="muted">≈{d.q} questões ({Math.round((d.q / total) * 100)}%) · {pct(p)} estudado</small>
                </div>
                <Barra valor={p} rotulo={`Progresso em ${disc.nome}`} />
              </Link>
            );
          })}
        </div>
        <p className="muted pequeno">Distribuição aproximada, com base no último edital. Confira sempre o edital oficial.</p>
      </Secao>

      <Secao titulo="Edital e provas anteriores" icone="🔗">
        <div className="lista">
          {linksConcurso(c, banca).map((l) => (
            <Externo key={l.titulo} href={l.url} className="item-lista">
              <span className="item-txt"><strong>{l.titulo}</strong><small>{l.desc}</small></span>
              <span aria-hidden="true">↗</span>
            </Externo>
          ))}
        </div>
      </Secao>

      {c.meu && (
        <button
          className="btn btn-perigo btn-bloco espaco-topo"
          onClick={async () => {
            if (await confirmar({ titulo: `Remover ${c.orgao}?`, texto: "O concurso sai da sua lista. Seu progresso nos tópicos e o histórico de simulados são mantidos.", botao: "Remover", perigo: true })) {
              removerConcurso(c.id);
              avisar("Concurso removido.");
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
