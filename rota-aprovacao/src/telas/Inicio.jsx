import { useMemo } from "react";
import { ArrowRight, CalendarDays, ChartLine, FileText, NotebookPen, PenLine, RotateCcw, Timer } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { topicosPriorizados, progressoConcurso, progressoTopico, diasAte } from "../lib/plano.js";
import { Bullet, Letreiro, Link, ir, pct, corAcerto, formatarData } from "../componentes/ui.jsx";
import MapaRota from "../componentes/MapaRota.jsx";
import { FaixaAbertos, ListaCatalogo } from "./Catalogo.jsx";
import { Consentimento, PesquisaNps, QuadroAlertas, SequenciaMeta } from "../componentes/Extras.jsx";
import { MARCA, AVISO_AFILIACAO } from "../marca.js";

const NOME_ETAPA = { aula: "Aula", leitura: "Lei seca", questoes: "Questões" };
const IDX_ETAPA = { aula: 0, leitura: 1, questoes: 2 };

/** O que o cronograma pede para hoje e as revisões vencidas. */
function Hoje() {
  const { cronograma, revisoesHoje, hoje, ativo } = useStore();
  const semana = cronograma.semana;
  const valida = semana && semana.concursoId === ativo?.id;
  const blocos = valida ? semana.blocos.filter((b) => b.data === hoje) : [];
  const feitos = cronograma.feitos || {};
  const faltam = blocos.filter((b) => !feitos[b.id]);
  const nRev = revisoesHoje.length;

  return (
    <section className="hoje" aria-label="Hoje">
      <div className="hoje-cab">
        <p className="rotulo">Hoje no cronograma</p>
        <Link para="/cronograma" className="link">Semana</Link>
      </div>
      {nRev > 0 && (
        <button className="hoje-item hoje-rev" onClick={() => ir("/revisoes")}>
          <RotateCcw size={18} aria-hidden="true" />
          <span><strong>{nRev} {nRev === 1 ? "revisão" : "revisões"} para hoje</strong><small>O que você errou voltou para a fila</small></span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      )}
      {!blocos.length ? (
        <p className="texto-2 pequeno">{valida ? "Dia livre no seu cronograma. Que tal uma revisão rápida?" : "Montando sua semana…"}</p>
      ) : !faltam.length ? (
        <p className="texto-2 pequeno">Todos os {blocos.length} blocos de hoje estão feitos. Bom trabalho!</p>
      ) : (
        faltam.slice(0, 3).map((b) => {
          const abrir = () => (b.tipo === "estudo" ? ir(`/topico/${b.d}/${b.t}?p=${IDX_ETAPA[b.etapa] ?? 0}`) : ir(b.tipo === "revisao" ? "/revisoes" : "/simulado"));
          return (
            <button key={b.id} className="hoje-item" onClick={abrir} style={b.d ? { "--cor": getDisciplina(b.d)?.cor } : undefined}>
              {b.tipo === "estudo" ? <Bullet d={b.d} /> : b.tipo === "revisao" ? <RotateCcw size={18} aria-hidden="true" /> : <PenLine size={18} aria-hidden="true" />}
              <span>
                <strong>{b.tipo === "estudo" ? b.topico : b.tipo === "revisao" ? "Bloco de revisão" : "Simulado da semana"}</strong>
                <small>{b.tipo === "estudo" ? NOME_ETAPA[b.etapa] : b.tipo === "revisao" ? "Revisões 1, 7 e 30 dias" : "Prova curta no formato da banca"} · {b.minutos} min</small>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          );
        })
      )}
      {faltam.length > 3 && <p className="texto-3 pequeno">+ {faltam.length - 3} {faltam.length - 3 === 1 ? "bloco" : "blocos"} hoje</p>}
    </section>
  );
}

function Boasvindas() {
  return (
    <div>
      <section className="abertura">
        <svg className="abertura-mapa" viewBox="0 0 360 150" aria-hidden="true">
          <path d="M0 24 H200 Q246 24 268 75" style={{ stroke: "#D7263D" }} />
          <path d="M0 54 H230 Q252 54 268 75" style={{ stroke: "#E8B400" }} />
          <path d="M0 96 H230 Q252 96 268 75" style={{ stroke: "#1F6FD1" }} />
          <path d="M0 126 H200 Q246 126 268 75" style={{ stroke: "#1E8E4E" }} />
          {[40, 100, 160].map((x) => <circle key={`a${x}`} cx={x} cy={24} r="6" className="abertura-est" style={{ stroke: "#D7263D" }} />)}
          {[70, 140].map((x) => <circle key={`b${x}`} cx={x} cy={54} r="6" className="abertura-est" style={{ stroke: "#E8B400" }} />)}
          {[30, 110, 190].map((x) => <circle key={`c${x}`} cx={x} cy={96} r="6" className="abertura-est" style={{ stroke: "#1F6FD1" }} />)}
          {[60, 130].map((x) => <circle key={`d${x}`} cx={x} cy={126} r="6" className="abertura-est" style={{ stroke: "#1E8E4E" }} />)}
          <rect x="262" y="40" width="22" height="70" rx="11" className="abertura-terminal" />
          <text x="296" y="80" className="abertura-rot">PROVA</text>
        </svg>
        <p className="rotulo">{MARCA.completo}</p>
        <h1 className="titulo-abertura">Para onde você vai?</h1>
        <p className="lead">
          Escolha o concurso. Cada matéria vira uma linha do metrô, cada assunto uma estação, e todas levam à prova, no formato da banca que vai aplicá-la.
        </p>
      </section>
      <section className="bloco">
        <p className="rotulo">Embarque</p>
        <h2 className="titulo-2">Escolha seu destino</h2>
        <QuadroAlertas />
        <FaixaAbertos />
        <ListaCatalogo />
        <p className="texto-2 centro espaco-topo">
          Não achou? <Link para="/concursos" className="link">Crie um concurso sob medida</Link>
        </p>
        <p className="nota-afiliacao">{AVISO_AFILIACAO}</p>
      </section>
    </div>
  );
}

export default function Inicio() {
  const { meusConcursos, ativo, progresso, stats, historico, prova, revisoesHoje, abertosNovos } = useStore();

  const prioridades = useMemo(() => (ativo ? topicosPriorizados(ativo, progresso, stats) : []), [ativo, progresso, stats]);
  const proximo = prioridades.find((x) => x.progresso < 1 || (x.acerto !== null && x.acerto < 0.6)) || null;
  const depois = useMemo(() => {
    if (!proximo) return [];
    const usados = new Set([proximo.d]);
    const lista = [];
    for (const x of prioridades) {
      if (x === proximo || x.progresso === 1 || usados.has(x.d)) continue;
      usados.add(x.d);
      lista.push(x);
      if (lista.length === 3) break;
    }
    return lista;
  }, [prioridades, proximo]);

  const contagem = useMemo(() => {
    if (!ativo) return { total: 0, feitos: 0 };
    let total = 0, feitos = 0;
    for (const cd of ativo.disciplinas) {
      for (const t of getDisciplina(cd.id)?.topicos || []) {
        total += 1;
        if (progressoTopico(progresso, cd.id, t.id) === 1) feitos += 1;
      }
    }
    return { total, feitos };
  }, [ativo, progresso]);

  if (!meusConcursos.length || !ativo) return <Boasvindas />;

  const banca = getBanca(ativo.banca);
  const dias = diasAte(ativo.dataProva);
  const prog = progressoConcurso(progresso, ativo);
  const ultimo = historico.find((h) => h.concursoId === ativo.id) || historico[0];
  const textoDias = dias !== null && dias >= 0 ? String(dias).padStart(3, "0") : "---";

  return (
    <div>
      {prova && (
        <button className="aviso-faixa" onClick={() => ir("/prova")}>
          <Timer size={18} aria-hidden="true" />
          <span>Prova em andamento · {Object.keys(prova.respostas).length} de {prova.itens.length} respondidas</span>
          <strong>Voltar ao caderno <ArrowRight size={14} aria-hidden="true" /></strong>
        </button>
      )}

      <section className="painel-partida" aria-label="Painel do seu destino">
        <div className="partida-linha">
          <span className="partida-rot">Próximo destino</span>
          <span className="partida-rot">Operadora</span>
        </div>
        <div className="partida-linha partida-grande">
          <strong className="partida-destino">{ativo.orgao}</strong>
          <strong className="partida-operadora">{banca.nome}</strong>
        </div>
        <p className="partida-cargo">{ativo.cargo} · {banca.formato === "ce" ? "Certo/Errado" : `${banca.alternativas} alternativas`}</p>

        <div className="partida-quadro">
          <div>
            <span className="partida-rot">Partida em</span>
            <Letreiro texto={textoDias} rotulo={dias !== null && dias >= 0 ? `${dias} dias até a prova` : "Data da prova não definida"} />
            <span className="partida-unid">{dias !== null && dias >= 0 ? (dias === 1 ? "dia" : "dias") : <Link para={`/concurso/${ativo.id}`} className="partida-link">definir data</Link>}</span>
          </div>
          <div>
            <span className="partida-rot">Percorrido</span>
            <Letreiro texto={String(Math.round(prog * 100)).padStart(3, "0")} rotulo={`${pct(prog)} do edital`} />
            <span className="partida-unid">% do edital</span>
          </div>
        </div>
        <div className="partida-trilho" aria-hidden="true">
          <i style={{ width: `${Math.max(2, prog * 100)}%` }} />
        </div>
        <p className="partida-rodape">{contagem.feitos} de {contagem.total} estações concluídas</p>
      </section>

      <Consentimento />
      <QuadroAlertas />
      <SequenciaMeta />
      <Hoje />
      {abertosNovos.length > 0 && <FaixaAbertos />}

      {proximo && (
        <section className="proxima-estacao" style={{ "--cor": proximo.disciplina.cor }}>
          <p className="rotulo">Próxima estação</p>
          <button className="proxima-cartao" onClick={() => ir(`/topico/${proximo.d}/${proximo.t}`)}>
            <span className="proxima-faixa" aria-hidden="true" />
            <span className="proxima-conteudo">
              <span className="proxima-linha"><Bullet d={proximo.d} /> Linha {proximo.disciplina.nome}</span>
              <strong className="proxima-nome">{proximo.topico.nome}</strong>
              <span className="proxima-motivo">{proximo.motivo}</span>
            </span>
            <span className="proxima-seta" aria-hidden="true"><ArrowRight size={22} strokeWidth={2.4} /></span>
          </button>
          {depois.length > 0 && (
            <div className="em-seguida">
              <span className="em-seguida-rot">Em seguida</span>
              {depois.map((x) => (
                <Link key={`${x.d}.${x.t}`} para={`/topico/${x.d}/${x.t}`} className="parada">
                  <Bullet d={x.d} /> <span>{x.topico.nome}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="bloco">
        <div className="bloco-cab">
          <div>
            <p className="rotulo">Mapa da rota</p>
            <h2 className="titulo-2">Seu edital em linhas</h2>
          </div>
          <Link para="/edital" className="link">Ver como edital</Link>
        </div>
        <p className="texto-2 pequeno">Linhas mais grossas valem mais questões. Toque numa estação para estudar. Deslize para os lados.</p>
        <MapaRota
          concurso={ativo}
          progresso={progresso}
          stats={stats}
          proximo={proximo}
          onEstacao={(d, t) => ir(`/topico/${d}/${t}`)}
          rotuloTerminal={dias !== null && dias >= 0 ? `${dias} dias` : banca.nome}
        />
        <ul className="legenda" aria-label="Legenda do mapa">
          <li><i className="leg leg-vazia" /> a estudar</li>
          <li><i className="leg leg-meio" /> iniciada</li>
          <li><i className="leg leg-cheia" /> concluída</li>
          <li><i className="leg leg-alerta" /> reforçar</li>
        </ul>
      </section>

      <section className="atalhos" aria-label="Atalhos">
        <button className="atalho" style={{ "--cor": "#D7263D" }} onClick={() => ir("/simulado")}>
          <PenLine size={22} strokeWidth={2} aria-hidden="true" />
          <strong>Fazer prova</strong>
          <small>Caderno {banca.nome}</small>
        </button>
        <button className="atalho" style={{ "--cor": "#E8B400" }} onClick={() => ir("/edital")}>
          <FileText size={22} strokeWidth={2} aria-hidden="true" />
          <strong>Edital marcado</strong>
          <small>{contagem.feitos} grifados</small>
        </button>
        <button className="atalho" style={{ "--cor": "#1F6FD1" }} onClick={() => ir("/desempenho")}>
          <ChartLine size={22} strokeWidth={2} aria-hidden="true" />
          <strong>Evolução</strong>
          <small>{historico.length} {historico.length === 1 ? "prova" : "provas"}</small>
        </button>
        <button className="atalho" style={{ "--cor": "#0E9AA7" }} onClick={() => ir("/cronograma")}>
          <CalendarDays size={22} strokeWidth={2} aria-hidden="true" />
          <strong>Cronograma</strong>
          <small>Semana em blocos</small>
        </button>
        <button className="atalho" style={{ "--cor": "#E36414" }} onClick={() => ir("/revisoes")}>
          <RotateCcw size={22} strokeWidth={2} aria-hidden="true" />
          <strong>Revisões</strong>
          <small>{revisoesHoje.length} para hoje</small>
        </button>
        <button className="atalho" style={{ "--cor": "#9C2C77" }} onClick={() => ir("/redacao")}>
          <NotebookPen size={22} strokeWidth={2} aria-hidden="true" />
          <strong>Redação</strong>
          <small>Correção {banca.nome}</small>
        </button>
      </section>

      {ultimo && (
        <Link para={`/resultado/${ultimo.id}`} className="canhoto">
          <span className="canhoto-rot">Última prova</span>
          <span className="canhoto-txt">
            <strong>{ultimo.concursoNome}</strong>
            <small>{formatarData(ultimo.data)} · {getBanca(ultimo.banca).nome} · {ultimo.total} {ultimo.formato === "ce" ? "itens" : "questões"}</small>
          </span>
          <span className="canhoto-nota" style={{ color: corAcerto(ultimo.percentual / 100) }}>{ultimo.percentual}%</span>
        </Link>
      )}

      <PesquisaNps />

      <Link para="/planos" className="faixa-planos">
        <span><strong>Premium em breve</strong> · questões ilimitadas com IA, redações corrigidas e simulados com ranking.</span>
        <span className="link">Entrar na lista <ArrowRight size={14} aria-hidden="true" /></span>
      </Link>
    </div>
  );
}
