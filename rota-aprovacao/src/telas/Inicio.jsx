import { useMemo } from "react";
import { ArrowRight, BookOpen, ChevronRight, PenLine, Plus, Timer } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { topicosPriorizados, progressoConcurso, progressoTopico, diasAte, ETAPAS } from "../lib/plano.js";
import { Aba, Anel, Link, Secao, Selo, ir, pct, corAcerto, formatarData, dataExtenso } from "../componentes/ui.jsx";
import { ListaCatalogo } from "./Catalogo.jsx";

function Boasvindas() {
  return (
    <div>
      <section className="abertura">
        <p className="sobrelinha">Plano · Aulas · Lei seca · Simulados</p>
        <h1 className="titulo-abertura">
          Estude <span className="marca-texto">o que cai</span>, no formato da sua banca.
        </h1>
        <p className="abertura-texto">
          Escolha o concurso. O app organiza o edital pelo peso de cada matéria, indica a aula e a lei de cada assunto e aplica provas como as do Cebraspe, FGV, FCC e Cesgranrio.
        </p>
        <ol className="passos">
          <li><span className="passo-n">1</span><span><strong>Escolha</strong> os concursos que você vai prestar.</span></li>
          <li><span className="passo-n">2</span><span><strong>Estude</strong> cada assunto com aula, lei seca e revisão.</span></li>
          <li><span className="passo-n">3</span><span><strong>Treine</strong> com simulados no formato da banca.</span></li>
        </ol>
      </section>
      <Secao sobre="Comece aqui" titulo="Quais concursos você vai prestar?">
        <ListaCatalogo />
        <p className="texto-2 centro espaco-topo">
          Não achou? <Link para="/concursos" className="link">Crie um concurso personalizado</Link>
        </p>
      </Secao>
    </div>
  );
}

function Passos({ valor }) {
  const feitos = Math.round(valor * ETAPAS.length);
  return (
    <span className="passos-mini" aria-label={`${feitos} de ${ETAPAS.length} etapas`}>
      {ETAPAS.map((e, i) => <i key={e.id} className={i < feitos ? "on" : ""} />)}
    </span>
  );
}

export default function Inicio() {
  const { meusConcursos, ativo, setAtivoId, progresso, stats, historico, prova } = useStore();

  const proximos = useMemo(() => {
    if (!ativo) return [];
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

  const resumo = useMemo(() => {
    if (!ativo) return null;
    let total = 0, feitos = 0, c = 0, n = 0;
    for (const cd of ativo.disciplinas) {
      const disc = getDisciplina(cd.id);
      for (const t of disc?.topicos || []) {
        total += 1;
        if (progressoTopico(progresso, cd.id, t.id) === 1) feitos += 1;
      }
      const s = stats.porDisciplina[cd.id];
      if (s) { c += s.c; n += s.total; }
    }
    return { total, feitos, acerto: n ? c / n : null };
  }, [ativo, progresso, stats]);

  if (!meusConcursos.length || !ativo) return <Boasvindas />;

  const banca = getBanca(ativo.banca);
  const dias = diasAte(ativo.dataProva);
  const prog = progressoConcurso(progresso, ativo);
  const ultimo = historico.find((h) => h.concursoId === ativo.id) || historico[0];

  return (
    <div>
      {prova && (
        <button className="faixa-aviso" onClick={() => ir("/prova")}>
          <Timer size={18} aria-hidden="true" />
          <span>Simulado em andamento · {Object.keys(prova.respostas).length} de {prova.itens.length} respondidas</span>
          <strong>Continuar <ArrowRight size={14} aria-hidden="true" /></strong>
        </button>
      )}

      <section className="painel-concurso">
        <p className="sobrelinha">{dataExtenso()}</p>
        <h1 className="titulo-pagina grande">{ativo.orgao}</h1>
        <p className="subtitulo">{ativo.cargo}</p>
        <div className="painel-meta">
          <Selo id={ativo.banca} />
          {!ativo.dataProva && <Link para={`/concurso/${ativo.id}`} className="link pequeno">Definir data da prova</Link>}
        </div>

        <div className="painel-numeros">
          <Anel valor={prog} rotulo={`Progresso no edital: ${pct(prog)}`}>
            <strong>{Math.round(prog * 100)}<small>%</small></strong>
            <span>do edital</span>
          </Anel>
          <dl className="numeros">
            <div>
              <dt>Assuntos concluídos</dt>
              <dd>{resumo.feitos}<small> / {resumo.total}</small></dd>
            </div>
            <div>
              <dt>Acerto nos simulados</dt>
              <dd style={{ color: corAcerto(resumo.acerto) }}>{pct(resumo.acerto)}</dd>
            </div>
            <div>
              <dt>Até a prova</dt>
              <dd>{dias !== null && dias >= 0 ? <>{dias}<small> {dias === 1 ? "dia" : "dias"}</small></> : "—"}</dd>
            </div>
          </dl>
        </div>

        <div className="acoes">
          <button className="btn btn-pri" onClick={() => ir("/estudar")}><BookOpen size={18} aria-hidden="true" /> Continuar estudando</button>
          <button className="btn btn-claro" onClick={() => ir("/simulado")}><PenLine size={18} aria-hidden="true" /> Simulado {banca.nome}</button>
        </div>
      </section>

      <Secao sobre="Prioridade de hoje" titulo="Estude agora" extra={<Link para="/estudar" className="link">Plano completo</Link>}>
        <p className="texto-2 pequeno">Ordem calculada pelo peso da matéria na prova, pelo que falta estudar e pelos seus erros.</p>
        <ol className="lista-linhas">
          {proximos.map((x) => (
            <li key={`${x.d}.${x.t}`}>
              <Link para={`/topico/${x.d}/${x.t}`} className="linha">
                <Aba d={x.d} />
                <span className="linha-txt">
                  <strong>{x.topico.nome}</strong>
                  <small>{x.disciplina.nome} · {x.motivo}</small>
                </span>
                <Passos valor={x.progresso} />
              </Link>
            </li>
          ))}
          {!proximos.length && <li className="texto-2">Você passou por todos os assuntos. Mantenha o ritmo com simulados.</li>}
        </ol>
      </Secao>

      {ultimo && (
        <Secao sobre="Último simulado" titulo="Boletim">
          <Link para={`/resultado/${ultimo.id}`} className="boletim">
            <div>
              <strong>{ultimo.concursoNome}</strong>
              <small>{formatarData(ultimo.data)} · {getBanca(ultimo.banca).nome} · {ultimo.total} {ultimo.formato === "ce" ? "itens" : "questões"}</small>
            </div>
            <span className="boletim-nota" style={{ color: corAcerto(ultimo.percentual / 100) }}>
              {ultimo.percentual}<small>%</small>
            </span>
            <ChevronRight size={18} aria-hidden="true" className="linha-seta" />
          </Link>
        </Secao>
      )}

      <Secao sobre="Sua lista" titulo="Meus concursos" extra={<Link para="/concursos" className="link"><Plus size={14} aria-hidden="true" /> Adicionar</Link>}>
        <ul className="lista-linhas">
          {meusConcursos.map((c) => {
            const ativoAqui = c.id === ativo.id;
            return (
              <li key={c.id} className={`linha ${ativoAqui ? "linha-ativa" : ""}`}>
                <button className="linha-txt botao-limpo" onClick={() => setAtivoId(c.id)} aria-label={`Ativar ${c.orgao}`}>
                  <strong>{c.orgao}</strong>
                  <small>{c.cargo} · {getBanca(c.banca).nome}</small>
                </button>
                {ativoAqui ? <span className="etiqueta etiqueta-ok">Ativo</span> : <button className="btn btn-mini" onClick={() => setAtivoId(c.id)}>Ativar</button>}
                <Link para={`/concurso/${c.id}`} className="btn-redondo pequeno" aria-label={`Detalhes de ${c.orgao}`}>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Secao>
    </div>
  );
}
