import { useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { getBanca } from "../data/bancas.js";
import { ETAPAS, chaveTopico } from "../lib/plano.js";
import { CANAIS, consultaVideoPrincipal, linksLeitura, linksVideos, youtubeEmbed, youtubeVideo } from "../lib/links.js";
import { buscarVideos, gerarQuestoes } from "../lib/api.js";
import { montarAfirmacao, montarSimulado, taxaAcerto } from "../lib/simulado.js";
import { Cabecalho, ChipBanca, Externo, Modal, Secao, Vazio, ir, pct, corAcerto } from "../componentes/ui.jsx";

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
      <p className="aviso">
        💡 Para ver aqui a lista dos vídeos mais relevantes (com miniatura e player), ative a busca do YouTube em <a href="#/ajustes">Ajustes</a>. Enquanto isso, use os atalhos abaixo: eles abrem o YouTube já filtrado pelo assunto e pela banca.
      </p>
    );
  }
  if (estado.carregando) return <p className="muted">Buscando vídeos…</p>;
  if (estado.erro) return <p className="aviso aviso-erro">Não foi possível buscar vídeos: {estado.erro}</p>;
  if (!estado.videos.length) return <p className="muted">Nenhum vídeo encontrado.</p>;

  return (
    <>
      <div className="videos">
        {estado.videos.map((v) => (
          <div key={v.id} className="video">
            <button className="video-thumb" onClick={() => setAssistindo(v)} aria-label={`Assistir ${v.titulo}`}>
              {v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="video-sem">▶</span>}
              <span className="video-play" aria-hidden="true">▶</span>
            </button>
            <div className="video-info">
              <strong title={v.titulo}>{v.titulo}</strong>
              <small>{v.canal}</small>
              <div className="video-acoes">
                <button className="btn btn-mini" onClick={() => setAssistindo(v)}>Assistir aqui</button>
                <Externo href={youtubeVideo(v.id)} className="btn btn-mini">YouTube ↗</Externo>
              </div>
            </div>
          </div>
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
              <button
                className="btn btn-pri"
                onClick={() => {
                  marcarEtapa(consulta.d, consulta.t, "aula", true);
                  setAssistindo(null);
                }}
              >
                ✓ Marcar aula como assistida
              </button>
              <Externo href={youtubeVideo(assistindo.id)} className="btn btn-sec">Abrir no YouTube ↗</Externo>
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
      questoesTopico.map((q) => {
        if (typeof q.ce === "string") return { id: q.id, certo: q.g, texto: q.ce, e: q.e };
        return { id: q.id, certo: true, texto: montarAfirmacao(q, q.o[0]).afirmacao, e: q.e };
      }),
    [questoesTopico]
  );

  if (!disciplina || !topico) {
    return (
      <Vazio icone="🔍" titulo="Tópico não encontrado">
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
    const provaNova = montarSimulado({
      concurso: concursoTreino,
      bancaId,
      total: 20,
      disciplinas: [d],
      topicos: new Set([chaveTopico(d, t)]),
      banco: lista,
      modo: "treino",
      cronometro: false,
    });
    if (!provaNova.itens.length) {
      avisar("Ainda não há questões deste tópico no banco.", "erro");
      return;
    }
    setProva(provaNova);
    ir("/prova");
  };

  const gerarComIA = async () => {
    setGerando(true);
    try {
      const novas = await gerarQuestoes(
        { banca: bancaId, disciplina: d, topicos: [t], quantidade: 5, concurso: ativo?.nome || "" },
        ajustes.senha
      );
      salvarQuestoesIA(novas);
      avisar(`${novas.length} questões novas geradas ✓`);
      iniciarTreino([...novas, ...banco]);
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setGerando(false);
    }
  };

  return (
    <div>
      <Cabecalho titulo={topico.nome} sub={`${disciplina.icone} ${disciplina.nome}`} voltar={true} />
      <div className="card-meta espaco">
        <ChipBanca id={bancaId} />
        {pesoQ && <span className="meta">≈{pesoQ} questões de {disciplina.nome} na prova</span>}
        {acerto !== null && <span className="meta" style={{ color: corAcerto(acerto) }}>Seu acerto: {pct(acerto)} ({s.total} questões)</span>}
      </div>

      <div className="etapas" role="group" aria-label="Etapas de estudo do tópico">
        {ETAPAS.map((e) => (
          <button
            key={e.id}
            className={`etapa ${p[e.id] ? "on" : ""}`}
            aria-pressed={!!p[e.id]}
            onClick={() => marcarEtapa(d, t, e.id, !p[e.id])}
          >
            <span aria-hidden="true">{p[e.id] ? "✓" : e.icone}</span> {e.rotulo}
          </button>
        ))}
      </div>

      <Secao titulo="Vídeos para assistir" icone="🎥">
        <div className="chips-rolagem" aria-label="Canal preferido">
          {CANAIS.map((c) => (
            <button key={c.id || "todos"} className={`chip-filtro ${canal === c.id ? "ativo" : ""}`} onClick={() => setAjustes((a) => ({ ...a, canal: c.id }))}>
              {c.nome}
            </button>
          ))}
        </div>
        <ListaVideos consulta={consulta} />
        <div className="lista espaco-topo">
          {videos.map((l) => (
            <Externo key={l.titulo} href={l.url} className="item-lista">
              <span className="item-ic" aria-hidden="true">▶️</span>
              <span className="item-txt"><strong>{l.titulo}</strong><small>{l.desc}</small></span>
              <span aria-hidden="true">↗</span>
            </Externo>
          ))}
        </div>
      </Secao>

      <Secao titulo="Para ler" icone="📄">
        {leitura.oficiais.length > 0 && (
          <>
            <p className="muted">Leia a lei seca{leitura.artigos ? <> — foco em <strong>{leitura.artigos}</strong></> : null}. As bancas copiam trechos da lei e trocam palavras.</p>
            <div className="lista">
              {leitura.oficiais.map((l) => (
                <Externo key={l.url} href={l.url} className="item-lista">
                  <span className="item-ic" aria-hidden="true">⚖️</span>
                  <span className="item-txt"><strong>{l.titulo}</strong><small>Texto oficial atualizado · planalto.gov.br</small></span>
                  <span aria-hidden="true">↗</span>
                </Externo>
              ))}
            </div>
          </>
        )}
        <div className="lista espaco-topo">
          {leitura.extras.map((l) => (
            <Externo key={l.titulo} href={l.url} className="item-lista">
              <span className="item-ic" aria-hidden="true">🔎</span>
              <span className="item-txt"><strong>{l.titulo}</strong><small>{l.desc}</small></span>
              <span aria-hidden="true">↗</span>
            </Externo>
          ))}
        </div>
      </Secao>

      {revisao.length > 0 && (
        <Secao titulo="Revisão rápida: o que a banca cobra" icone="🧠">
          <div className="revisao">
            {(verTodas ? revisao : revisao.slice(0, 4)).map((r) => (
              <div key={r.id} className={`rev ${r.certo ? "rev-ok" : "rev-err"}`}>
                <div className="rev-tag">{r.certo ? "✓ Correto" : "✗ Pegadinha (errado)"}</div>
                <p>{r.texto}</p>
                <small>{r.e}</small>
              </div>
            ))}
          </div>
          {revisao.length > 4 && (
            <button className="btn btn-sec btn-bloco" onClick={() => setVerTodas((v) => !v)}>
              {verTodas ? "Mostrar menos" : `Ver todos os ${revisao.length} pontos`}
            </button>
          )}
        </Secao>
      )}

      <Secao titulo="Treinar este tópico" icone="✅">
        <p className="muted">
          {questoesTopico.length
            ? `${questoesTopico.length} questões no banco, no formato da ${banca.nome} (${banca.formato === "ce" ? "Certo/Errado" : `${banca.alternativas} alternativas`}), com correção na hora.`
            : "Ainda não há questões deste tópico no banco do app."}
        </p>
        <div className="acoes">
          {questoesTopico.length > 0 && (
            <button className="btn btn-pri" onClick={() => iniciarTreino(banco)}>Treinar agora</button>
          )}
          {servidor.ia && (
            <button className="btn btn-sec" disabled={gerando} onClick={gerarComIA}>
              {gerando ? "Gerando questões… (até 1 min)" : "✨ Gerar 5 questões inéditas com IA"}
            </button>
          )}
        </div>
        {!servidor.ia && !servidor.verificando && (
          <p className="muted pequeno">Quer questões ilimitadas no estilo da {banca.nome}? Ative a IA na Vercel (veja o README).</p>
        )}
      </Secao>
    </div>
  );
}
