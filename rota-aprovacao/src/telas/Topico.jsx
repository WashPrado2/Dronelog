import { useEffect, useMemo, useState } from "react";
import { Check, FileText, Highlighter, ListChecks, MonitorPlay, Play, Scale, Search, Sparkles } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { getBanca } from "../data/bancas.js";
import { ETAPAS, chaveTopico } from "../lib/plano.js";
import { CANAIS, consultaVideoPrincipal, linksLeitura, linksVideos, youtubeEmbed, youtubeVideo } from "../lib/links.js";
import { buscarVideos, gerarQuestoes } from "../lib/api.js";
import { montarAfirmacao, montarSimulado, taxaAcerto } from "../lib/simulado.js";
import { Aba, Externo, LinhaExterna, Modal, Secao, Selo, Topo, Vazio, ir, pct, corAcerto } from "../componentes/ui.jsx";

const ICONES_ETAPA = { aula: MonitorPlay, leitura: Scale, questoes: ListChecks };

function ListaVideos({ consulta }) {
  const { servidor, ajustes, marcarEtapa } = useStore();
  const [estado, setEstado] = useState({ carregando: false, videos: [], erro: null });
  const [assistindo, setAssistindo] = useState(null);
  const habilitado = servidor.youtube || !!ajustes.ytKey;

  useEffect(() => {
    if (!habilitado) return;
    let vivo = true;
    setEstado({ carregando: true, videos: [], erro: null });
    buscarVideos(consulta.q, ajustes.ytKey)
      .then((videos) => vivo && setEstado({ carregando: false, videos, erro: null }))
      .catch((e) => vivo && setEstado({ carregando: false, videos: [], erro: e.message }));
    return () => {
      vivo = false;
    };
  }, [consulta.q, habilitado, ajustes.ytKey]);

  if (!habilitado) {
    return (
      <p className="nota">
        Para ver aqui a lista de vídeos com miniatura e player, ative a busca do YouTube em <a href="#/ajustes" className="link">Ajustes</a>. Os atalhos abaixo já abrem o YouTube filtrado pelo assunto e pela banca.
      </p>
    );
  }
  if (estado.carregando) return <div className="videos"><div className="video esqueleto" /><div className="video esqueleto" /></div>;
  if (estado.erro) return <p className="nota nota-erro">Não foi possível buscar vídeos: {estado.erro}</p>;
  if (!estado.videos.length) return <p className="texto-2">Nenhum vídeo encontrado.</p>;

  return (
    <>
      <div className="videos">
        {estado.videos.map((v) => (
          <article key={v.id} className="video">
            <button className="video-capa" onClick={() => setAssistindo(v)} aria-label={`Assistir ${v.titulo}`}>
              {v.thumb && <img src={v.thumb} alt="" loading="lazy" />}
              <span className="video-play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>
            </button>
            <div className="video-info">
              <strong title={v.titulo}>{v.titulo}</strong>
              <small>{v.canal}</small>
              <div className="video-acoes">
                <button className="btn btn-mini" onClick={() => setAssistindo(v)}>Assistir aqui</button>
                <Externo href={youtubeVideo(v.id)} className="btn btn-mini btn-mini-claro">No YouTube</Externo>
              </div>
            </div>
          </article>
        ))}
      </div>
      <Modal aberto={!!assistindo} onFechar={() => setAssistindo(null)} titulo={assistindo?.titulo || ""}>
        {assistindo && (
          <>
            <div className="player">
              <iframe
                src={youtubeEmbed(assistindo.id)}
                title={assistindo.titulo}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="acoes">
              <button className="btn btn-pri" onClick={() => { marcarEtapa(consulta.d, consulta.t, "aula", true); setAssistindo(null); }}>
                <Check size={18} aria-hidden="true" /> Marcar aula como assistida
              </button>
              <Externo href={youtubeVideo(assistindo.id)} className="btn btn-claro">Abrir no YouTube</Externo>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}

export default function Topico({ d, t }) {
  const { ativo, progresso, marcarEtapa, ajustes, setAjustes, banco, stats, servidor, setProva, salvarQuestoesIA, avisar } = useStore();
  const disciplina = getDisciplina(d);
  const topico = getTopico(d, t);
  const [gerando, setGerando] = useState(false);
  const [verTodas, setVerTodas] = useState(false);

  const questoesTopico = useMemo(() => banco.filter((q) => q.d === d && q.t === t), [banco, d, t]);
  const revisao = useMemo(
    () =>
      questoesTopico.map((q) =>
        typeof q.ce === "string"
          ? { id: q.id, certo: q.g, texto: q.ce, e: q.e }
          : { id: q.id, certo: true, texto: montarAfirmacao(q, q.o[0]).afirmacao, e: q.e }
      ),
    [questoesTopico]
  );

  if (!disciplina || !topico) {
    return (
      <Vazio titulo="Assunto não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/estudar")}>Voltar ao plano</button>
      </Vazio>
    );
  }

  const bancaId = ativo?.banca || "cebraspe";
  const banca = getBanca(bancaId);
  const pesoQ = ativo?.disciplinas.find((x) => x.id === d)?.q;
  const p = progresso[chaveTopico(d, t)] || {};
  const s = stats.porTopico[chaveTopico(d, t)];
  const acerto = taxaAcerto(s);
  const canal = ajustes.canal || "";
  const videos = linksVideos({ disciplina, topico, banca, concurso: ativo, canal });
  const leitura = linksLeitura({ disciplina, topico, banca });
  const consulta = { q: consultaVideoPrincipal({ disciplina, topico, canal }), d, t };

  const concursoTreino = ativo && ativo.disciplinas.some((x) => x.id === d)
    ? ativo
    : { id: ativo?.id || "treino", nome: ativo?.nome || "Treino livre", disciplinas: [{ id: d, q: 1 }] };

  const iniciarTreino = (lista) => {
    const nova = montarSimulado({
      concurso: concursoTreino, bancaId, total: 20, disciplinas: [d],
      topicos: new Set([chaveTopico(d, t)]), banco: lista, modo: "treino", cronometro: false,
    });
    if (!nova.itens.length) {
      avisar("Ainda não há questões deste assunto no banco.", "erro");
      return;
    }
    setProva(nova);
    ir("/prova");
  };

  const gerarComIA = async () => {
    setGerando(true);
    try {
      const novas = await gerarQuestoes({ banca: bancaId, disciplina: d, topicos: [t], quantidade: 5, concurso: ativo?.nome || "" }, ajustes.senha);
      salvarQuestoesIA(novas);
      avisar(`${novas.length} questões novas geradas`);
      iniciarTreino([...novas, ...banco]);
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setGerando(false);
    }
  };

  return (
    <div className="topico" style={{ "--h": disciplina.matiz }}>
      <Topo
        sobre={<span className="sobre-aba"><Aba d={d} /> {disciplina.nome}</span>}
        titulo={topico.nome}
        voltar={true}
      />
      <div className="painel-meta espaco">
        <Selo id={bancaId} />
        {pesoQ && <span className="meta">≈{pesoQ} questões de {disciplina.nome} na prova</span>}
        {acerto !== null && <span className="meta" style={{ color: corAcerto(acerto) }}>Seu acerto: {pct(acerto)} em {s.total}</span>}
      </div>

      <ol className="etapas" aria-label="Etapas de estudo do assunto">
        {ETAPAS.map((e, i) => {
          const Ic = ICONES_ETAPA[e.id];
          const feito = !!p[e.id];
          return (
            <li key={e.id}>
              <button className={`etapa ${feito ? "on" : ""}`} aria-pressed={feito} onClick={() => marcarEtapa(d, t, e.id, !feito)}>
                <span className="etapa-n">{feito ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
                <span className="etapa-txt">{feito ? e.feito : e.rotulo}</span>
                <Ic size={16} aria-hidden="true" className="etapa-ic" />
              </button>
            </li>
          );
        })}
      </ol>

      <Secao sobre="Etapa 1" titulo="Vídeos para assistir">
        <div className="filtros-rolagem" aria-label="Canal preferido">
          {CANAIS.map((c) => (
            <button key={c.id || "todos"} className={`filtro ${canal === c.id ? "ativo" : ""}`} onClick={() => setAjustes((a) => ({ ...a, canal: c.id }))} aria-pressed={canal === c.id}>
              {c.nome}
            </button>
          ))}
        </div>
        <ListaVideos consulta={consulta} />
        <div className="lista-linhas espaco-topo">
          {videos.map((l) => <LinhaExterna key={l.titulo} href={l.url} titulo={l.titulo} desc={l.desc} Icone={MonitorPlay} />)}
        </div>
      </Secao>

      <Secao sobre="Etapa 2" titulo="Para ler">
        {leitura.oficiais.length > 0 && (
          <div className="leis">
            {leitura.oficiais.map((l) => (
              <Externo key={l.url} href={l.url} className="lei">
                <span className="lei-lombada" aria-hidden="true" />
                <span className="lei-txt">
                  <span className="sobrelinha">Lei seca · texto oficial</span>
                  <strong>{l.titulo}</strong>
                  {leitura.artigos && <small>Foco: <span className="marca-texto">{leitura.artigos}</span></small>}
                </span>
                <Scale size={20} aria-hidden="true" className="lei-ic" />
              </Externo>
            ))}
          </div>
        )}
        <div className="lista-linhas espaco-topo">
          {leitura.extras.map((l, i) => <LinhaExterna key={l.titulo} href={l.url} titulo={l.titulo} desc={l.desc} Icone={i === 0 ? FileText : Search} />)}
        </div>
      </Secao>

      {revisao.length > 0 && (
        <Secao sobre="Revisão" titulo="O que a banca cobra">
          <ul className="revisao">
            {(verTodas ? revisao : revisao.slice(0, 4)).map((r) => (
              <li key={r.id} className={r.certo ? "rev-certo" : "rev-errado"}>
                <span className="rev-marca" aria-label={r.certo ? "Afirmação correta" : "Afirmação errada (pegadinha)"}>{r.certo ? "C" : "E"}</span>
                <div>
                  <p className="rev-texto">{r.texto}</p>
                  <p className="rev-coment">{r.e}</p>
                </div>
              </li>
            ))}
          </ul>
          {revisao.length > 4 && (
            <button className="btn btn-claro btn-bloco" onClick={() => setVerTodas((v) => !v)}>
              {verTodas ? "Mostrar menos" : `Ver os ${revisao.length} pontos`}
            </button>
          )}
        </Secao>
      )}

      <Secao sobre="Etapa 3" titulo="Treinar este assunto">
        <div className="painel painel-treino">
          <Highlighter size={22} aria-hidden="true" className="painel-treino-ic" />
          <p>
            {questoesTopico.length
              ? <>{questoesTopico.length} questões no formato da <strong>{banca.nome}</strong> ({banca.formato === "ce" ? "Certo/Errado" : `${banca.alternativas} alternativas`}), corrigidas na hora.</>
              : "Ainda não há questões deste assunto no banco do app."}
          </p>
          <div className="acoes">
            {questoesTopico.length > 0 && <button className="btn btn-pri" onClick={() => iniciarTreino(banco)}>Treinar agora</button>}
            {servidor.ia && (
              <button className="btn btn-claro" disabled={gerando} onClick={gerarComIA}>
                <Sparkles size={16} aria-hidden="true" /> {gerando ? "Gerando… (até 1 min)" : "Gerar 5 inéditas com IA"}
              </button>
            )}
          </div>
          {!servidor.ia && !servidor.verificando && (
            <p className="texto-3 pequeno">Questões ilimitadas no estilo da {banca.nome}: ative a IA na Vercel (veja o README).</p>
          )}
        </div>
      </Secao>
    </div>
  );
}
