import { useMemo, useRef, useState } from "react";
import { Check, Download, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { DISCIPLINAS, getDisciplina, getTopico } from "../data/disciplinas.js";
import { getBanca } from "../data/bancas.js";
import { idDoYoutube, miniatura, videosCurados } from "../data/videos.js";
import { atualizarAbertosAgora, baixarArquivo } from "../lib/api.js";
import { Bullet, Segmentado, Voltar, formatarData } from "../componentes/ui.jsx";
import { LETRAS } from "../componentes/Questao.jsx";

const NOMES_MOTIVO = {
  gabarito: "Gabarito errado",
  desatualizada: "Desatualizada",
  confusa: "Enunciado confuso",
  portugues: "Erro de português",
  outro: "Outro",
};

function csv(linhas) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return linhas.map((l) => l.map(esc).join(";")).join("\r\n");
}

/** Uma questão gerada por IA aguardando revisão de um professor. */
function CartaoIA({ q }) {
  const { atualizarQuestaoIA } = useStore();
  const [nota, setNota] = useState(q.notaRevisor || "");
  const disc = getDisciplina(q.d);
  const top = getTopico(q.d, q.t);
  const ehCE = typeof q.ce === "string";
  const decidir = (status) => atualizarQuestaoIA(q.id, { status, notaRevisor: nota.trim(), revisadaEm: new Date().toISOString() });

  return (
    <article className={`revisao-q status-${q.status || "pendente"}`}>
      <header className="revisao-q-cab">
        <Bullet d={q.d} />
        <span className="revisao-q-rot"><strong>{disc?.nome}</strong>{top && ` · ${top.nome}`}</span>
        <span className="revisao-q-banca">{getBanca(q.banca).nome}</span>
      </header>
      {q.texto && <p className="revisao-q-base">{q.texto}</p>}
      {ehCE ? (
        <>
          <p className="revisao-q-txt">{q.ce}</p>
          <div className="revisao-gab" role="radiogroup" aria-label="Gabarito">
            <span>Gabarito:</span>
            {[true, false].map((g) => (
              <button key={String(g)} role="radio" aria-checked={q.g === g} className={`gab-op ${q.g === g ? "on" : ""}`} onClick={() => atualizarQuestaoIA(q.id, { g })}>{g ? "Certo" : "Errado"}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="revisao-q-txt">{q.q}</p>
          <ol className="revisao-alts">
            {q.o.map((alt, i) => (
              <li key={i} className={i === 0 ? "correta" : ""}>
                <button
                  className="alt-gab"
                  aria-label={i === 0 ? "Alternativa correta" : `Marcar a alternativa ${LETRAS[i]} como correta`}
                  title={i === 0 ? "Alternativa correta" : "Marcar como correta"}
                  onClick={() => i > 0 && atualizarQuestaoIA(q.id, { o: [alt, ...q.o.filter((_, j) => j !== i)] })}
                >
                  {i === 0 ? <Check size={13} strokeWidth={3} /> : LETRAS[i]}
                </button>
                <span>{alt}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {q.e && <p className="revisao-q-coment">{q.e}</p>}
      <label className="campo-rotulo">
        Observação do revisor
        <input className="campo" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} placeholder="Ex.: conferido com o art. 37 da CF" />
      </label>
      <div className="acoes-mini">
        <button className={`btn-p ${q.status === "aprovada" ? "on" : ""}`} onClick={() => decidir("aprovada")}><Check size={14} aria-hidden="true" /> Aprovar</button>
        <button className="btn-p btn-p-sec" onClick={() => decidir("rejeitada")}><X size={14} aria-hidden="true" /> Rejeitar</button>
        {q.status !== "pendente" && <button className="btn-p btn-p-sec" onClick={() => atualizarQuestaoIA(q.id, { status: "pendente" })}>Voltar para pendente</button>}
      </div>
    </article>
  );
}

function AbaQuestoes() {
  const { questoesIA, setQuestoesIA, ajustes, setAjustes, avisar } = useStore();
  const [filtro, setFiltro] = useState("pendente");
  const arquivo = useRef(null);
  const contagem = useMemo(() => {
    const c = { pendente: 0, aprovada: 0, rejeitada: 0 };
    for (const q of questoesIA) c[q.status || "pendente"] = (c[q.status || "pendente"] || 0) + 1;
    return c;
  }, [questoesIA]);
  const lista = questoesIA.filter((q) => (q.status || "pendente") === filtro);

  const exportar = () => {
    const aprovadas = questoesIA.filter((q) => q.status === "aprovada");
    if (!aprovadas.length) return avisar("Nenhuma questão aprovada para exportar.", "erro");
    baixarArquivo(`questoes-aprovadas-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: "rota-aprovacao", tipo: "questoes", questoes: aprovadas }, null, 2));
  };

  const importar = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      const novas = (Array.isArray(j) ? j : j.questoes || []).filter((q) => q && q.id && q.d && q.t && (typeof q.ce === "string" || (Array.isArray(q.o) && q.q)));
      if (!novas.length) throw new Error("Nenhuma questão válida no arquivo.");
      setQuestoesIA((l) => {
        const ids = new Set(l.map((q) => q.id));
        return [...novas.filter((q) => !ids.has(q.id)).map((q) => ({ ...q, origem: q.origem || "ia", status: q.status || "pendente" })), ...l];
      });
      avisar(`${novas.length} questões importadas`);
    } catch (err) {
      avisar(err.message || "Arquivo inválido.", "erro");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <>
      <p className="texto-2">
        Questões geradas por IA entram como <b>pendentes</b>. Um professor confere o gabarito, corrige se precisar e aprova. As rejeitadas não aparecem nas provas.
      </p>
      <label className="interruptor">
        <input type="checkbox" checked={!!ajustes.soRevisadas} onChange={(e) => setAjustes((a) => ({ ...a, soRevisadas: e.target.checked }))} />
        <span>Usar nas provas só as questões de IA aprovadas</span>
      </label>
      <Segmentado
        rotulo="Situação"
        valor={filtro}
        onChange={setFiltro}
        opcoes={[
          { id: "pendente", nome: `Pendentes (${contagem.pendente})` },
          { id: "aprovada", nome: `Aprovadas (${contagem.aprovada})` },
          { id: "rejeitada", nome: `Rejeitadas (${contagem.rejeitada})` },
        ]}
      />
      {lista.length ? (
        <div className="revisao-lista">{lista.map((q) => <CartaoIA key={q.id} q={q} />)}</div>
      ) : (
        <p className="aviso espaco-topo">{questoesIA.length ? "Nenhuma questão nesta situação." : "Ainda não há questões geradas por IA. Gere na Plataforma 3 de uma estação ou na folha de rosto da prova."}</p>
      )}
      <div className="acoes espaco-topo">
        <button className="btn btn-sec" onClick={exportar}><Download size={16} aria-hidden="true" /> Exportar aprovadas</button>
        <button className="btn btn-sec" onClick={() => arquivo.current?.click()}><Upload size={16} aria-hidden="true" /> Importar questões</button>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar} />
      </div>
      <p className="texto-3 pequeno">Use exportar e importar para passar as questões revisadas de um professor para os outros aparelhos ou para o banco oficial do app.</p>
    </>
  );
}

function AbaReportes() {
  const { reportes, setReportes, avisar } = useStore();
  const [verResolvidos, setVerResolvidos] = useState(false);
  const abertos = reportes.filter((r) => !r.resolvido);
  const lista = verResolvidos ? reportes : abertos;

  const exportar = () => {
    if (!reportes.length) return avisar("Nenhum reporte para exportar.", "erro");
    const linhas = [["data", "questao", "disciplina", "assunto", "motivo", "comentario", "texto", "origem", "resolvido"]];
    for (const r of reportes) linhas.push([r.data, r.questao, getDisciplina(r.d)?.nome || r.d, getTopico(r.d, r.t)?.nome || r.t, NOMES_MOTIVO[r.motivo] || r.motivo, r.comentario, r.texto, r.origem, r.resolvido ? "sim" : "não"]);
    baixarArquivo(`reportes-${new Date().toISOString().slice(0, 10)}.csv`, "﻿" + csv(linhas), "text/csv;charset=utf-8");
  };

  return (
    <>
      <p className="texto-2">Erros apontados pelos alunos com o botão <b>Reportar erro</b> na correção das questões. Quando a planilha estiver configurada, eles também chegam lá.</p>
      <label className="interruptor">
        <input type="checkbox" checked={verResolvidos} onChange={(e) => setVerResolvidos(e.target.checked)} />
        <span>Mostrar resolvidos</span>
      </label>
      {lista.length ? (
        <ul className="reportes">
          {lista.map((r) => (
            <li key={r.id} className={r.resolvido ? "resolvido" : ""}>
              <div className="reporte-cab">
                <Bullet d={r.d} />
                <strong>{NOMES_MOTIVO[r.motivo] || r.motivo}</strong>
                <small>{formatarData(r.data)}</small>
              </div>
              <p className="reporte-txt">{r.texto}</p>
              {r.comentario && <p className="texto-2 pequeno">“{r.comentario}”</p>}
              <p className="texto-3 pequeno">{getTopico(r.d, r.t)?.nome || r.t} · {r.questao}</p>
              <div className="acoes-mini">
                <button className="btn-p" onClick={() => setReportes((l) => l.map((x) => (x.id === r.id ? { ...x, resolvido: !x.resolvido } : x)))}>
                  <Check size={14} aria-hidden="true" /> {r.resolvido ? "Reabrir" : "Marcar resolvido"}
                </button>
                <button className="btn-p btn-p-sec" onClick={() => setReportes((l) => l.filter((x) => x.id !== r.id))}><Trash2 size={14} aria-hidden="true" /> Apagar</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="aviso espaco-topo">{reportes.length ? "Nenhum reporte aberto." : "Nenhum erro reportado até agora."}</p>
      )}
      <button className="btn btn-sec espaco-topo" onClick={exportar}><Download size={16} aria-hidden="true" /> Exportar planilha (CSV)</button>
    </>
  );
}

function AbaVideos() {
  const { videosExtras, setVideosExtras, avisar } = useStore();
  const [d, setD] = useState(DISCIPLINAS[0].id);
  const [t, setT] = useState(DISCIPLINAS[0].topicos[0].id);
  const [link, setLink] = useState("");
  const [titulo, setTitulo] = useState("");
  const [canal, setCanal] = useState("");
  const arquivo = useRef(null);
  const disc = getDisciplina(d);
  const chave = `${d}.${t}`;
  const atuais = videosCurados(d, t, videosExtras);
  const extras = new Set((videosExtras[chave] || []).map((v) => v.id));
  const totalExtras = Object.values(videosExtras).reduce((s, l) => s + l.length, 0);

  const adicionar = (e) => {
    e.preventDefault();
    const id = idDoYoutube(link);
    if (!id) return avisar("Cole um link válido do YouTube.", "erro");
    if (atuais.some((v) => v.id === id)) return avisar("Este vídeo já está na estação.", "erro");
    setVideosExtras((m) => ({ ...m, [chave]: [{ id, titulo: titulo.trim() || "Aula sobre " + getTopico(d, t)?.nome, canal: canal.trim() }, ...(m[chave] || [])] }));
    setLink("");
    setTitulo("");
    setCanal("");
    avisar("Vídeo adicionado à estação");
  };

  const remover = (id) => setVideosExtras((m) => {
    const lista = (m[chave] || []).filter((v) => v.id !== id);
    const novo = { ...m, [chave]: lista };
    if (!lista.length) delete novo[chave];
    return novo;
  });

  const importar = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      const mapa = j.videos || j;
      if (typeof mapa !== "object" || Array.isArray(mapa)) throw new Error("Arquivo inválido.");
      setVideosExtras((m) => {
        const novo = { ...m };
        for (const [k, lista] of Object.entries(mapa)) {
          if (!Array.isArray(lista)) continue;
          const ids = new Set((novo[k] || []).map((v) => v.id));
          novo[k] = [...(novo[k] || []), ...lista.filter((v) => v?.id && !ids.has(v.id))];
        }
        return novo;
      });
      avisar("Vídeos importados");
    } catch (err) {
      avisar(err.message || "Arquivo inválido.", "erro");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <>
      <p className="texto-2">Escolha aulas boas para cada estação. Elas aparecem primeiro na Plataforma 1, com miniatura e player, sem gastar a cota da API do YouTube.</p>
      <div className="curadoria-sel">
        <label className="campo-rotulo">
          Linha
          <select className="campo" value={d} onChange={(e) => { setD(e.target.value); setT(getDisciplina(e.target.value).topicos[0].id); }}>
            {DISCIPLINAS.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </label>
        <label className="campo-rotulo">
          Estação
          <select className="campo" value={t} onChange={(e) => setT(e.target.value)}>
            {disc.topicos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </label>
      </div>
      <form className="curadoria-form" onSubmit={adicionar}>
        <label className="campo-rotulo">
          Link do vídeo
          <input id="video-link" className="campo" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" />
        </label>
        <div className="curadoria-sel">
          <label className="campo-rotulo">Título<input className="campo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={140} /></label>
          <label className="campo-rotulo">Canal<input className="campo" value={canal} onChange={(e) => setCanal(e.target.value)} maxLength={80} /></label>
        </div>
        <button className="btn btn-pri" type="submit"><Plus size={16} aria-hidden="true" /> Adicionar à estação</button>
      </form>
      <ul className="curadoria-lista">
        {atuais.map((v) => (
          <li key={v.id}>
            <img src={miniatura(v.id)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
            <span className="curadoria-txt"><strong>{v.titulo}</strong><small>{v.canal || "—"}{extras.has(v.id) ? " · adicionado por você" : " · lista do app"}</small></span>
            {extras.has(v.id) && <button className="icone-btn" onClick={() => remover(v.id)} aria-label="Remover vídeo"><Trash2 size={16} /></button>}
          </li>
        ))}
        {!atuais.length && <li className="texto-3 pequeno">Nenhum vídeo selecionado para esta estação.</li>}
      </ul>
      <div className="acoes">
        <button className="btn btn-sec" onClick={() => (totalExtras ? baixarArquivo("videos-curados.json", JSON.stringify({ app: "rota-aprovacao", tipo: "videos", videos: videosExtras }, null, 2)) : avisar("Você ainda não adicionou vídeos.", "erro"))}>
          <Download size={16} aria-hidden="true" /> Exportar ({totalExtras})
        </button>
        <button className="btn btn-sec" onClick={() => arquivo.current?.click()}><Upload size={16} aria-hidden="true" /> Importar</button>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar} />
      </div>
    </>
  );
}

function AbaEditais() {
  const { abertos, servidor, ajustes, recarregarAbertos, avisar } = useStore();
  const [rodando, setRodando] = useState(false);
  const [resumo, setResumo] = useState(null);
  const atualizar = async () => {
    setRodando(true);
    try {
      const r = await atualizarAbertosAgora(ajustes.senha);
      setResumo(r.fontes);
      await recarregarAbertos();
      avisar("Lista de concursos atualizada");
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setRodando(false);
    }
  };
  return (
    <>
      <p className="texto-2">
        A lista de concursos abertos é refeita todo dia às 6h (horário de Brasília): a IA lê a página oficial de cada banca. Se uma banca falhar, a lista anterior dela é mantida.
      </p>
      <ul className="fontes">
        {(resumo || abertos.fontes).map((f) => (
          <li key={f.id} className={f.erro ? "erro" : f.ok !== false || f.total ? "ok" : ""}>
            <strong>{f.nome}</strong>
            <span>{f.erro || `${f.total} concursos${f.novos ? ` · ${f.novos} novos hoje` : ""}`}</span>
          </li>
        ))}
      </ul>
      {servidor.atualizacao ? (
        <>
          <button className="btn btn-pri" onClick={atualizar} disabled={rodando}>
            <RefreshCw size={16} aria-hidden="true" className={rodando ? "girando" : ""} /> {rodando ? "Lendo as bancas… (até 5 min)" : "Atualizar agora"}
          </button>
          <p className="texto-3 pequeno">Exige a senha do app (APP_SENHA) salva em Ajustes. Cada atualização consome créditos da API da IA.</p>
        </>
      ) : (
        <p className="aviso">A atualização automática precisa da chave da IA e do Redis (Upstash) configurados na Vercel. Veja o README.</p>
      )}
    </>
  );
}

export default function Sala() {
  const { questoesIA, reportes } = useStore();
  const [aba, setAba] = useState("questoes");
  const pendentes = questoesIA.filter((q) => (q.status || "pendente") === "pendente").length;
  const abertos = reportes.filter((r) => !r.resolvido).length;

  return (
    <div>
      <Voltar para="/ajustes" rotulo="Ajustes" />
      <header className="cab">
        <p className="rotulo">Equipe de conteúdo</p>
        <h1 className="titulo-1">Sala de revisão</h1>
        <p className="lead">Onde professores revisam as questões de IA, resolvem os erros reportados, escolhem as aulas de cada estação e acompanham a atualização dos editais.</p>
      </header>
      <Segmentado
        rotulo="Seção"
        valor={aba}
        onChange={setAba}
        opcoes={[
          { id: "questoes", nome: `Questões IA${pendentes ? ` · ${pendentes}` : ""}` },
          { id: "reportes", nome: `Reportes${abertos ? ` · ${abertos}` : ""}` },
          { id: "videos", nome: "Vídeos" },
          { id: "editais", nome: "Editais" },
        ]}
      />
      <div className="sala-corpo">
        {aba === "questoes" && <AbaQuestoes />}
        {aba === "reportes" && <AbaReportes />}
        {aba === "videos" && <AbaVideos />}
        {aba === "editais" && <AbaEditais />}
      </div>
    </div>
  );
}
