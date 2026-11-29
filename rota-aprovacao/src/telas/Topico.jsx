import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, FileText, ListChecks, MonitorPlay, Play, RotateCcw, Scale, Search, Sparkles, X } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina, getTopico, nomeCurto } from "../data/disciplinas.js";
import { getBanca } from "../data/bancas.js";
import { ETAPAS, chaveTopico, progressoTopico } from "../lib/plano.js";
import { CANAIS, consultaVideoPrincipal, linksLeitura, linksVideos, youtubeEmbed, youtubeVideo } from "../lib/links.js";
import { buscarVideos, gerarQuestoes } from "../lib/api.js";
import { montarAfirmacao, montarSimulado, taxaAcerto } from "../lib/simulado.js";
import { videosCurados, miniatura } from "../data/videos.js";
import { AVISO_AFILIACAO } from "../marca.js";
import { Bullet, Externo, Modal, Operadora, Saida, Vazio, Voltar, ir, pct, corAcerto } from "../componentes/ui.jsx";

const ICONES = { aula: MonitorPlay, leitura: Scale, questoes: ListChecks };
const NOMES_PLATAFORMA = { aula: "Aula", leitura: "Lei seca", questoes: "Questões" };

/** Player dentro do app, com atalho para marcar a aula como assistida. */
function Player({ video, onFechar, d, t }) {
  const { marcarEtapa } = useStore();
  return (
    <Modal aberto={!!video} onFechar={onFechar} titulo={video?.titulo || ""}>
      {video && (
        <>
          <div className="player">
            <iframe src={youtubeEmbed(video.id)} title={video.titulo} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          </div>
          <div className="acoes">
            <button className="btn btn-pri" onClick={() => { marcarEtapa(d, t, "aula", true); onFechar(); }}>
              <Check size={18} aria-hidden="true" /> Marcar aula como assistida
            </button>
            <Externo href={youtubeVideo(video.id)} className="btn btn-sec">Abrir no YouTube</Externo>
          </div>
        </>
      )}
    </Modal>
  );
}

function Filme({ v, abrir, curado = false }) {
  return (
    <article className={`filme ${curado ? "filme-curado" : ""}`}>
      <button className="filme-capa" onClick={() => abrir(v)} aria-label={`Assistir ${v.titulo}`}>
        <img src={v.thumb || miniatura(v.id)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />
        <span className="filme-play" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
      </button>
      <div className="filme-info">
        {curado && <span className="selo-curado"><BadgeCheck size={12} aria-hidden="true" /> Selecionado</span>}
        <strong title={v.titulo}>{v.titulo}</strong>
        <small>{v.canal}</small>
        <div className="filme-acoes">
          <button className="btn-p" onClick={() => abrir(v)}>Assistir aqui</button>
          <Externo href={youtubeVideo(v.id)} className="btn-p btn-p-sec">No YouTube</Externo>
        </div>
      </div>
    </article>
  );
}

/** Aulas escolhidas a dedo para o assunto (não gastam a cota da API do YouTube). */
function VideosCurados({ d, t, abrir }) {
  const { videosExtras } = useStore();
  const lista = videosCurados(d, t, videosExtras);
  if (!lista.length) return null;
  return (
    <div className="curados">
      <p className="rotulo">Aulas selecionadas para esta estação</p>
      <div className="filmes">
        {lista.map((v) => <Filme key={v.id} v={v} abrir={abrir} curado />)}
      </div>
    </div>
  );
}

/** Busca na API do YouTube. Se a estação já tem aulas selecionadas, só busca quando o aluno pede. */
function ListaVideos({ consulta, abrir, sobDemanda = false }) {
  const { servidor, ajustes } = useStore();
  const [estado, setEstado] = useState({ carregando: false, videos: [], erro: null });
  const [pedido, setPedido] = useState(!sobDemanda);
  const habilitado = servidor.youtube || !!ajustes.ytKey;

  useEffect(() => setPedido(!sobDemanda), [consulta.q, sobDemanda]);

  useEffect(() => {
    if (!habilitado || !pedido) return;
    let vivo = true;
    setEstado({ carregando: true, videos: [], erro: null });
    buscarVideos(consulta.q, ajustes.ytKey)
      .then((videos) => vivo && setEstado({ carregando: false, videos, erro: null }))
      .catch((e) => vivo && setEstado({ carregando: false, videos: [], erro: e.message }));
    return () => {
      vivo = false;
    };
  }, [consulta.q, habilitado, ajustes.ytKey, pedido]);

  if (!habilitado) {
    if (sobDemanda) return null;
    return (
      <p className="aviso">
        Para ver a lista de vídeos com miniatura e player aqui dentro, ative a busca do YouTube em <a href="#/ajustes" className="link">Ajustes</a>. Os atalhos abaixo já abrem o YouTube filtrado pelo assunto e pela banca.
      </p>
    );
  }
  if (!pedido) return <button className="btn-p btn-p-sec" onClick={() => setPedido(true)}><Search size={14} aria-hidden="true" /> Buscar mais aulas no YouTube</button>;
  if (estado.carregando) return <div className="filmes"><div className="filme esqueleto" /><div className="filme esqueleto" /></div>;
  if (estado.erro) return <p className="aviso aviso-erro">Não foi possível buscar vídeos: {estado.erro}</p>;
  if (!estado.videos.length) return <p className="texto-2">Nenhum vídeo encontrado.</p>;

  return (
    <div className="filmes">
      {estado.videos.map((v) => <Filme key={v.id} v={v} abrir={abrir} />)}
    </div>
  );
}

/** Cartão de revisão que vira: frente com a afirmação, verso com o gabarito.
 * Depois de virar, o aluno diz se acertou de cabeça; errou volta amanhã (revisão espaçada). */
function Carta({ r, d, t }) {
  const { responderCarta } = useStore();
  const [virada, setVirada] = useState(false);
  const [resposta, setResposta] = useState(null);
  const responder = (ok) => {
    responderCarta({ id: r.id, d, t }, ok);
    setResposta(ok);
  };
  return (
    <div className="carta-box">
      <button className={`carta ${virada ? "virada" : ""}`} onClick={() => setVirada((v) => !v)} aria-pressed={virada} aria-label={virada ? "Ver afirmação" : "Ver gabarito"}>
        <span className="carta-face carta-frente">
          <span className="carta-rot">Certo ou errado?</span>
          <span className="carta-texto">{r.texto}</span>
          <span className="carta-dica"><RotateCcw size={14} aria-hidden="true" /> Toque para virar</span>
        </span>
        <span className="carta-face carta-verso">
          <span className={`carta-gab ${r.certo ? "c" : "e"}`}>{r.certo ? "Certo" : "Errado"}</span>
          <span className="carta-coment">{r.e}</span>
        </span>
      </button>
      {virada && (
        resposta === null ? (
          <div className="carta-resp" role="group" aria-label="Você acertou de cabeça?">
            <button className="carta-btn ok" onClick={() => responder(true)}><Check size={14} aria-hidden="true" /> Acertei</button>
            <button className="carta-btn err" onClick={() => responder(false)}><X size={14} aria-hidden="true" /> Errei</button>
          </div>
        ) : (
          <p className="carta-feito">{resposta ? "Boa! Segue na escada de revisão." : "Anotado: volta para revisão amanhã."}</p>
        )
      )}
    </div>
  );
}

export default function Topico({ d, t, query }) {
  const { ativo, progresso, marcarEtapa, ajustes, setAjustes, banco, stats, servidor, setProva, salvarQuestoesIA, avisar, videosExtras } = useStore();
  const disciplina = getDisciplina(d);
  const topico = getTopico(d, t);
  const [gerando, setGerando] = useState(false);
  const pInicial = Math.max(0, Math.min(2, Number(query?.get("p")) || 0));
  const [plataforma, setPlataforma] = useState(pInicial);
  const [assistindo, setAssistindo] = useState(null);
  const faixa = useRef(null);
  const toque = useRef(null);

  const questoesTopico = useMemo(() => banco.filter((q) => q.d === d && q.t === t), [banco, d, t]);
  const cartas = useMemo(
    () =>
      questoesTopico.map((q) =>
        typeof q.ce === "string"
          ? { id: q.id, certo: q.g, texto: q.ce, e: q.e }
          : { id: q.id, certo: true, texto: montarAfirmacao(q, q.o[0]).afirmacao, e: q.e }
      ),
    [questoesTopico]
  );

  useEffect(() => {
    setPlataforma(pInicial);
    const atual = faixa.current?.querySelector(".fx-atual");
    if (atual && faixa.current) faixa.current.scrollLeft = atual.offsetLeft - faixa.current.clientWidth / 2 + 20;
  }, [d, t, pInicial]);

  if (!disciplina || !topico) {
    return (
      <Vazio titulo="Estação não encontrada">
        <button className="btn btn-pri" onClick={() => ir("/")}>Voltar ao mapa</button>
      </Vazio>
    );
  }

  const idx = disciplina.topicos.findIndex((x) => x.id === t);
  const anterior = disciplina.topicos[idx - 1];
  const seguinte = disciplina.topicos[idx + 1];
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
  const temCurados = videosCurados(d, t, videosExtras).length > 0;

  const irPlataforma = (i) => setPlataforma(Math.max(0, Math.min(ETAPAS.length - 1, i)));
  const inicioToque = (e) => {
    const p0 = e.touches[0];
    toque.current = { x: p0.clientX, y: p0.clientY };
  };
  const fimToque = (e) => {
    if (!toque.current) return;
    const p1 = e.changedTouches[0];
    const dx = p1.clientX - toque.current.x;
    const dy = p1.clientY - toque.current.y;
    toque.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) irPlataforma(plataforma + (dx < 0 ? 1 : -1));
  };

  const concursoTreino = ativo && ativo.disciplinas.some((x) => x.id === d)
    ? ativo
    : { id: ativo?.id || "treino", nome: ativo?.nome || "Treino livre", disciplinas: [{ id: d, q: 1 }] };

  const iniciarTreino = (lista) => {
    const nova = montarSimulado({ concurso: concursoTreino, bancaId, total: 20, disciplinas: [d], topicos: new Set([chaveTopico(d, t)]), banco: lista, modo: "treino", cronometro: false });
    if (!nova.itens.length) return avisar("Ainda não há questões desta estação no banco.", "erro");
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

  const Feito = ({ etapa }) => {
    const feito = !!p[etapa.id];
    return (
      <button className={`feito ${feito ? "on" : ""}`} aria-pressed={feito} onClick={() => marcarEtapa(d, t, etapa.id, !feito)}>
        <span className="feito-caixa" aria-hidden="true">{feito && <Check size={14} strokeWidth={3} />}</span>
        {feito ? etapa.feito : `Marcar: ${etapa.feito.toLowerCase()}`}
      </button>
    );
  };

  return (
    <div className="estacao" style={{ "--cor": disciplina.cor }}>
      <Voltar para="/" rotulo="Mapa" />

      <header className="placa">
        <div className="placa-topo">
          <Bullet d={d} grande />
          <span className="placa-linha">Linha {disciplina.nome}</span>
          <span className="placa-n">{String(idx + 1).padStart(2, "0")}/{String(disciplina.topicos.length).padStart(2, "0")}</span>
        </div>
        <h1 className="placa-nome">{topico.nome}</h1>
        <div className="placa-faixa" aria-hidden="true" />
      </header>

      <div className="faixa-linha" ref={faixa} aria-label={`Estações da linha ${disciplina.nome}`}>
        <div className="fx-trilho" style={{ width: `${disciplina.topicos.length * 92}px` }}>
          <span className="fx-linha" aria-hidden="true" />
          {disciplina.topicos.map((x, j) => {
            const px = progressoTopico(progresso, d, x.id);
            return (
              <button key={x.id} className={`fx-est ${x.id === t ? "fx-atual" : ""} ${px === 1 ? "fx-feita" : px > 0 ? "fx-meio" : ""}`} onClick={() => ir(`/topico/${d}/${x.id}`)} aria-current={x.id === t ? "true" : undefined}>
                <i aria-hidden="true" />
                <span>{nomeCurto(x, 18)}</span>
                <small className="sr">{j + 1}</small>
              </button>
            );
          })}
        </div>
      </div>
      <div className="estacao-vizinhas">
        {anterior ? <button className="btn-p btn-p-sec" onClick={() => ir(`/topico/${d}/${anterior.id}`)}><ArrowLeft size={14} aria-hidden="true" /> Anterior</button> : <span />}
        <span className="estacao-meta">
          <Operadora id={bancaId} curto />
          {pesoQ && <span>≈{pesoQ} q</span>}
          {acerto !== null && <span style={{ color: corAcerto(acerto) }}>acerto {pct(acerto)}</span>}
        </span>
        {seguinte ? <button className="btn-p btn-p-sec" onClick={() => ir(`/topico/${d}/${seguinte.id}`)}>Próxima <ArrowRight size={14} aria-hidden="true" /></button> : <span />}
      </div>

      <nav className="plataformas-nav" aria-label="Plataformas de estudo">
        {ETAPAS.map((e, i) => {
          const Ic = ICONES[e.id];
          return (
            <button key={e.id} className={`plataforma-tab ${plataforma === i ? "ativa" : ""} ${p[e.id] ? "feita" : ""}`} onClick={() => irPlataforma(i)} aria-pressed={plataforma === i}>
              <span className="plataforma-num">{p[e.id] ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
              <span className="plataforma-txt"><small>Plataforma</small><strong>{NOMES_PLATAFORMA[e.id]}</strong></span>
              <Ic size={16} aria-hidden="true" className="plataforma-ic" />
            </button>
          );
        })}
      </nav>

      <div className="plataformas" onTouchStart={inicioToque} onTouchEnd={fimToque}>
        {plataforma === 0 && <section className="plataforma" key="p1" aria-label="Plataforma 1: aula">
          <div className="trilho-filtros" aria-label="Canal preferido">
            {CANAIS.map((c) => (
              <button key={c.id || "todos"} className={`filtro ${canal === c.id ? "ativo" : ""}`} onClick={() => setAjustes((a) => ({ ...a, canal: c.id }))} aria-pressed={canal === c.id}>{c.nome}</button>
            ))}
          </div>
          <VideosCurados d={d} t={t} abrir={setAssistindo} />
          <ListaVideos consulta={consulta} abrir={setAssistindo} sobDemanda={temCurados} />
          <div className="saidas">
            {videos.map((l) => <Saida key={l.titulo} href={l.url} titulo={l.titulo} desc={l.desc} Icone={MonitorPlay} />)}
          </div>
          <p className="nota-afiliacao">{AVISO_AFILIACAO}</p>
          <Feito etapa={ETAPAS[0]} />
        </section>}

        {plataforma === 1 && <section className="plataforma" key="p2" aria-label="Plataforma 2: lei seca">
          {leitura.oficiais.map((l) => (
            <Externo key={l.url} href={l.url} className="livro">
              <span className="livro-lombada" aria-hidden="true" />
              <span className="livro-txt">
                <span className="rotulo">Lei seca · texto oficial</span>
                <strong>{l.titulo}</strong>
                {leitura.artigos && <small>Leia com atenção: <mark>{leitura.artigos}</mark></small>}
              </span>
              <Scale size={20} aria-hidden="true" />
            </Externo>
          ))}
          {!leitura.oficiais.length && <p className="texto-2">Esta estação não depende de lei específica. Use os resumos e mapas mentais abaixo.</p>}
          <div className="saidas">
            {leitura.extras.map((l, i) => <Saida key={l.titulo} href={l.url} titulo={l.titulo} desc={l.desc} Icone={i === 0 ? FileText : Search} />)}
          </div>
          <Feito etapa={ETAPAS[1]} />
        </section>}

        {plataforma === 2 && <section className="plataforma" key="p3" aria-label="Plataforma 3: questões">
          <div className="treino">
            <p className="treino-num"><strong>{questoesTopico.length}</strong> {questoesTopico.length === 1 ? "questão" : "questões"} no banco</p>
            <p className="texto-2">No formato da <b>{banca.nome}</b> ({banca.formato === "ce" ? "Certo/Errado" : `${banca.alternativas} alternativas`}), corrigidas na hora.</p>
            <div className="acoes">
              {questoesTopico.length > 0 && <button className="btn btn-pri" onClick={() => iniciarTreino(banco)}>Treinar esta estação</button>}
              {servidor.ia && (
                <button className="btn btn-sec" disabled={gerando} onClick={gerarComIA}>
                  <Sparkles size={16} aria-hidden="true" /> {gerando ? "Gerando… (até 1 min)" : "Gerar 5 inéditas com IA"}
                </button>
              )}
            </div>
            {!servidor.ia && !servidor.verificando && <p className="texto-3 pequeno">Questões ilimitadas no estilo da {banca.nome}: ative a IA na Vercel (veja o README).</p>}
          </div>
          <Feito etapa={ETAPAS[2]} />
        </section>}
      </div>
      <div className="plataforma-passo">
        {plataforma > 0 ? <button className="btn-p btn-p-sec" onClick={() => irPlataforma(plataforma - 1)}><ArrowLeft size={14} aria-hidden="true" /> {NOMES_PLATAFORMA[ETAPAS[plataforma - 1].id]}</button> : <span />}
        {plataforma < ETAPAS.length - 1 && <button className="btn-p" onClick={() => irPlataforma(plataforma + 1)}>Plataforma {plataforma + 2}: {NOMES_PLATAFORMA[ETAPAS[plataforma + 1].id]} <ArrowRight size={14} aria-hidden="true" /></button>}
      </div>

      {cartas.length > 0 && (
        <section className="bloco">
          <p className="rotulo">Revisão</p>
          <h2 className="titulo-2">Cartões da estação</h2>
          <p className="texto-2 pequeno">O que a banca cobra sobre o assunto. Responda de cabeça, vire o cartão e diga se acertou: o que você erra volta para revisão em 1, 7 e 30 dias.</p>
          <div className="cartas">
            {cartas.map((r) => <Carta key={r.id} r={r} d={d} t={t} />)}
          </div>
        </section>
      )}
      <Player video={assistindo} onFechar={() => setAssistindo(null)} d={d} t={t} />
    </div>
  );
}
