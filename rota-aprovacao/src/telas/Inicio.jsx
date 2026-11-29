import { useMemo } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { topicosPriorizados, progressoConcurso, diasAte, ETAPAS } from "../lib/plano.js";
import { Barra, ChipBanca, Link, Secao, ir, pct, corAcerto, formatarData } from "../componentes/ui.jsx";
import { ListaCatalogo } from "./Catalogo.jsx";

function Boasvindas() {
  return (
    <div>
      <div className="hero">
        <h1>Sua rota até a aprovação</h1>
        <p>Escolha o concurso. O app mostra o que estudar primeiro, com vídeos e leituras de cada assunto, e faz provas no estilo da banca.</p>
        <ol className="passos">
          <li><strong>Escolha</strong> os concursos que você quer prestar.</li>
          <li><strong>Estude</strong> pelo plano: aulas, lei seca e resumos de cada tópico.</li>
          <li><strong>Treine</strong> com simulados no formato da banca (Cebraspe, FGV, FCC, Cesgranrio…).</li>
        </ol>
      </div>
      <Secao titulo="Quais concursos você vai prestar?" icone="🎯">
        <ListaCatalogo />
        <p className="muted centro">
          Não achou? <Link para="/concursos">Crie um concurso personalizado</Link>.
        </p>
      </Secao>
    </div>
  );
}

export default function Inicio() {
  const { meusConcursos, ativo, setAtivoId, progresso, stats, historico, prova } = useStore();
  const proximos = useMemo(() => {
    if (!ativo) return [];
    // os mais prioritários, com no máximo 2 tópicos por matéria para variar o estudo
    const porDisc = {};
    const lista = [];
    for (const x of topicosPriorizados(ativo, progresso, stats)) {
      if (x.progresso === 1 && (x.acerto === null || x.acerto >= 0.6)) continue;
      if ((porDisc[x.d] || 0) >= 2) continue;
      porDisc[x.d] = (porDisc[x.d] || 0) + 1;
      lista.push(x);
      if (lista.length === 6) break;
    }
    return lista;
  }, [ativo, progresso, stats]);

  if (!meusConcursos.length || !ativo) return <Boasvindas />;

  const banca = getBanca(ativo.banca);
  const dias = diasAte(ativo.dataProva);
  const prog = progressoConcurso(progresso, ativo);
  const ultimo = historico.find((h) => h.concursoId === ativo.id) || historico[0];

  return (
    <div>
      {prova && (
        <button className="aviso aviso-acao" onClick={() => ir("/prova")}>
          ⏱️ Você tem um simulado em andamento ({Object.keys(prova.respostas).length}/{prova.itens.length} respondidas). <strong>Continuar →</strong>
        </button>
      )}

      <div className="card card-destaque">
        <div className="destaque-topo">
          <div>
            <div className="card-orgao">{ativo.orgao}</div>
            <div className="card-cargo">{ativo.cargo}</div>
          </div>
          {dias !== null && dias >= 0 && (
            <div className="contagem" title={`Prova em ${formatarData(ativo.dataProva + "T12:00:00")}`}>
              <strong>{dias}</strong>
              <span>{dias === 1 ? "dia" : "dias"}</span>
            </div>
          )}
        </div>
        <div className="card-meta">
          <ChipBanca id={ativo.banca} />
          {!ativo.dataProva && <Link para={`/concurso/${ativo.id}`} className="meta link">Definir data da prova</Link>}
        </div>
        <div className="progresso-rotulo">
          <span>Progresso no edital</span>
          <strong>{pct(prog)}</strong>
        </div>
        <Barra valor={prog} rotulo="Progresso no edital" />
        <div className="acoes">
          <button className="btn btn-pri" onClick={() => ir("/estudar")}>📚 Estudar</button>
          <button className="btn btn-sec" onClick={() => ir("/simulado")}>📝 Simulado {banca.nome}</button>
        </div>
      </div>

      <Secao titulo="Estude agora" icone="🔥" extra={<Link para="/estudar" className="link">Ver plano</Link>}>
        <p className="muted">Ordenado pelo peso da matéria na prova, pelo que falta estudar e pelos seus erros nos simulados.</p>
        <div className="lista">
          {proximos.map((x) => (
            <Link key={`${x.d}.${x.t}`} para={`/topico/${x.d}/${x.t}`} className="item-lista">
              <span className="item-ic" aria-hidden="true">{x.disciplina.icone}</span>
              <span className="item-txt">
                <strong>{x.topico.nome}</strong>
                <small>{x.disciplina.nome} · {x.motivo}</small>
              </span>
              <span className="etapas-mini" aria-label={`${Math.round(x.progresso * 3)} de 3 etapas`}>
                {ETAPAS.map((e, i) => (
                  <i key={e.id} className={i < Math.round(x.progresso * 3) ? "on" : ""} />
                ))}
              </span>
            </Link>
          ))}
          {!proximos.length && <p className="muted">Parabéns! Você passou por todos os tópicos. Faça simulados para manter o ritmo.</p>}
        </div>
      </Secao>

      {ultimo && (
        <Secao titulo="Último simulado" icone="🧾">
          <Link para={`/resultado/${ultimo.id}`} className="card card-link">
            <div className="linha-resumo">
              <div>
                <strong>{ultimo.concursoNome}</strong>
                <small className="muted bloco">{formatarData(ultimo.data)} · {getBanca(ultimo.banca).nome} · {ultimo.total} questões</small>
              </div>
              <div className="nota-grande" style={{ color: corAcerto(ultimo.percentual / 100) }}>{ultimo.percentual}%</div>
            </div>
          </Link>
        </Secao>
      )}

      <Secao titulo="Meus concursos" icone="🗂️" extra={<Link para="/concursos" className="link">+ Adicionar</Link>}>
        <div className="lista">
          {meusConcursos.map((c) => (
            <div key={c.id} className={`item-lista ${c.id === ativo.id ? "ativo" : ""}`}>
              <button className="item-txt botao-limpo" onClick={() => setAtivoId(c.id)} title="Tornar ativo">
                <strong>{c.orgao}</strong>
                <small>{c.cargo} · {getBanca(c.banca).nome}</small>
              </button>
              {c.id === ativo.id ? <span className="chip chip-ok">Ativo</span> : <button className="btn btn-mini" onClick={() => setAtivoId(c.id)}>Ativar</button>}
              <Link para={`/concurso/${c.id}`} className="btn btn-mini" aria-label={`Detalhes de ${c.orgao}`}>⋯</Link>
            </div>
          ))}
        </div>
      </Secao>
    </div>
  );
}
