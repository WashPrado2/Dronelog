import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Bookmark, BookmarkCheck, Check, ChevronDown, GraduationCap, RefreshCw, Search, Sparkles } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { SITUACOES, correspondenciaCatalogo, diasPara, filtrar, inferirArea } from "../lib/abertos.js";
import { DATA_SNAPSHOT } from "../data/abertos-snapshot.js";
import { aceita, elegibilidade, nivelDoPerfil, nomesCursos } from "../lib/requisitos.js";
import SeletorFormacao from "../componentes/Formacao.jsx";
import { AVISO_AFILIACAO } from "../marca.js";
import { Externo, Modal, Segmentado, Voltar, ir } from "../componentes/ui.jsx";

const POR_PAGINA = 24;
const AREAS = ["Policial", "Tribunais", "Fiscal", "Bancária", "Previdenciária", "Agrária", "Saúde", "Educação", "Administrativa"];

function dinheiro(v) {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

function quando(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

function Prazo({ c, hoje }) {
  if (c.situacao !== "inscricoes_abertas") return null;
  if (!c.inscricoesAte) return <span className="prazo">inscrições abertas</span>;
  const n = diasPara(c.inscricoesAte, hoje);
  const data = c.inscricoesAte.split("-").reverse().slice(0, 2).join("/");
  return (
    <span className={`prazo ${n <= 7 ? "urgente" : ""}`}>
      até {data} · {n === 0 ? "último dia" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`}
    </span>
  );
}

const ROTULO_NIVEL = { fundamental: "Fundamental", medio: "Médio", tecnico: "Técnico", superior: "Superior" };

/** Linha que diz se o aluno pode disputar o concurso, e com quais cargos. */
function Elegivel({ c, perfil, temPerfil, podeLer, ler, lendo }) {
  if (!temPerfil) return null;
  const e = elegibilidade(c, perfil);
  const meus = nomesCursos(perfil.cursos);
  const lista = (nomes) => `${nomes.slice(0, 2).join(", ")}${nomes.length > 2 ? ` e mais ${nomes.length - 2}` : ""}`;
  if (e.nivel === "curso") return <p className="elegivel curso"><Check size={14} strokeWidth={3} aria-hidden="true" /> Pede {meus.length === 1 ? meus[0] : "o seu curso"}: {lista(e.porNivel.curso)}</p>;
  if (e.nivel === "superior") return <p className="elegivel superior"><Check size={14} strokeWidth={3} aria-hidden="true" /> Aceita qualquer graduação: {lista(e.porNivel.superior)}</p>;
  if (e.nivel === "medio") return <p className="elegivel medio"><Check size={14} strokeWidth={3} aria-hidden="true" /> Nível médio{e.conhecido ? `: ${lista(e.porNivel.medio)}` : " (pela lista da banca)"}</p>;
  if (e.conhecido) return <p className="elegivel nao">Nenhum cargo para a sua formação</p>;
  return (
    <p className="elegivel desconhecido">
      Requisitos ainda não lidos
      {podeLer && <button className="link botao-limpo" onClick={() => ler(c)} disabled={lendo}>{lendo ? "lendo o edital…" : "Ler agora com IA"}</button>}
    </p>
  );
}

function Cargos({ c, perfil }) {
  const [aberto, setAberto] = useState(false);
  const cargos = c.requisitos?.cargos;
  if (!cargos?.length) return null;
  const meus = new Set(perfil.cursos || []);
  return (
    <div className={`cargos-req ${aberto ? "aberto" : ""}`}>
      <button className="cargos-req-cab botao-limpo" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>
        {aberto ? "Esconder" : "Ver"} cargos e requisitos ({cargos.length}) <ChevronDown size={14} aria-hidden="true" />
      </button>
      {aberto && (
        <ul>
          {cargos.map((k) => (
            <li key={k.n} className={k.c.some((id) => meus.has(id)) ? "meu" : ""}>
              <strong>{k.n}</strong>
              <small>{ROTULO_NIVEL[k.e]}{k.q ? " · qualquer área" : k.c.length ? ` · ${nomesCursos(k.c).join(", ")}` : ""}{k.v ? ` · ${k.v} ${k.v === 1 ? "vaga" : "vagas"}` : ""}{k.s ? ` · R$ ${dinheiro(k.s)}` : ""}</small>
              {k.r && <span>{k.r}</span>}
            </li>
          ))}
        </ul>
      )}
      {aberto && <p className="texto-3 pequeno">{c.requisitos.fonte === "lei" ? "Requisito previsto em lei; confira no edital." : "Lido do edital; confira na página oficial."}</p>}
    </div>
  );
}

function Cartaz({ c, novo, naRota, estudar, hoje, perfil, temPerfil, podeLer, ler, lendo, salvo, salvar }) {
  const banca = getBanca(c.banca);
  const area = inferirArea(c).area;
  const pronto = correspondenciaCatalogo(c);
  return (
    <article className={`cartaz situ-${c.situacao}`}>
      <header className="cartaz-topo">
        <span className="cartaz-banca">{c.bancaNome && c.banca.startsWith("outra") ? c.bancaNome : banca.nome}</span>
        <span className="cartaz-situ">{SITUACOES[c.situacao]}</span>
        {novo && <span className="cartaz-novo">Novo</span>}
      </header>
      <div className="cartaz-corpo">
        <strong className="cartaz-orgao">{c.orgao}</strong>
        <span className="cartaz-nome">{c.nome !== c.orgao ? c.nome : area}</span>
        {c.cargos.length > 0 && <span className="cartaz-cargos">{c.cargos.slice(0, 3).join(" · ")}{c.cargos.length > 3 ? ` +${c.cargos.length - 3}` : ""}</span>}
        <span className="cartaz-dados">
          {c.vagas ? <span><small>Vagas</small><b>{c.vagas.toLocaleString("pt-BR")}</b></span> : null}
          {c.salario ? <span><small>Salário até</small><b>R$ {dinheiro(c.salario)}</b></span> : null}
          <span><small>Local</small><b>{c.uf === "BR" ? "Nacional" : c.uf || "—"}</b></span>
          <span><small>Área</small><b>{area}</b></span>
        </span>
        <Prazo c={c} hoje={hoje} />
        <Elegivel c={c} perfil={perfil} temPerfil={temPerfil} podeLer={podeLer} ler={ler} lendo={lendo} />
        <Cargos c={c} perfil={perfil} />
      </div>
      <footer className="cartaz-acoes">
        {naRota ? (
          <button className="btn-p on" onClick={() => estudar(c)}><Check size={14} aria-hidden="true" /> Na sua rota</button>
        ) : (
          <button className="btn-p" onClick={() => estudar(c)}>{pronto ? "Estudar (trilha pronta)" : "Estudar para este"}</button>
        )}
        <Externo href={c.link} className="btn-p btn-p-sec">Página oficial <ArrowUpRight size={13} aria-hidden="true" /></Externo>
        <button className={`btn-salvar ${salvo ? "on" : ""}`} onClick={() => salvar(c.id)} aria-pressed={salvo} aria-label={salvo ? "Tirar dos salvos" : "Salvar e receber aviso do prazo"} title={salvo ? "Salvo: você recebe aviso do prazo" : "Salvar e receber aviso do prazo"}>
          {salvo ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
        </button>
      </footer>
    </article>
  );
}

export default function Abertos() {
  const { abertos, abertosEstado, abertosNovos, recarregarAbertos, marcarAbertosVistos, estudarAberto, meus, custom, servidor, hoje, avisar, perfil, buscarRequisitos, salvos, alternarSalvo } = useStore();
  const [soSalvos, setSoSalvos] = useState(false);
  const temPerfil = Boolean(nivelDoPerfil(perfil));
  const [escolhendo, setEscolhendo] = useState(false);
  const [porFormacao, setPorFormacao] = useState(true);
  const [alcance, setAlcance] = useState("superior");
  const [comDesconhecidos, setComDesconhecidos] = useState(false);
  const [lendo, setLendo] = useState({});
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState("");
  const [banca, setBanca] = useState("");
  const [uf, setUf] = useState("");
  const [area, setArea] = useState("");
  const [limite, setLimite] = useState(POR_PAGINA);
  // os novos desta visita continuam marcados enquanto a tela está aberta
  const [novos] = useState(() => new Set(abertosNovos));

  useEffect(() => {
    marcarAbertosVistos();
  }, [abertos.concursos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtrados = useMemo(() => filtrar(abertos.concursos, { busca, situacao, fonte: banca, uf, area }), [abertos, busca, situacao, banca, uf, area]);
  const contagemFormacao = useMemo(() => {
    const r = { curso: 0, superior: 0, medio: 0, desconhecidos: 0 };
    if (!temPerfil) return r;
    for (const c of filtrados) {
      const e = elegibilidade(c, perfil);
      if (e.nivel === "curso") r.curso += 1;
      else if (e.nivel === "superior") r.superior += 1;
      else if (e.nivel === "medio") r.medio += 1;
      else if (!e.conhecido) r.desconhecidos += 1;
    }
    return r;
  }, [filtrados, perfil, temPerfil]);
  const filtrando = temPerfil && porFormacao;
  const lista = useMemo(
    () => (soSalvos ? filtrados.filter((c) => salvos.includes(c.id)) : filtrando ? filtrados.filter((c) => aceita(c, perfil, alcance, comDesconhecidos)) : filtrados),
    [filtrados, filtrando, perfil, alcance, comDesconhecidos, soSalvos, salvos]
  );
  const ler = async (c) => {
    setLendo((m) => ({ ...m, [c.id]: true }));
    try {
      await buscarRequisitos(c.id);
      avisar("Requisitos lidos do edital");
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setLendo((m) => ({ ...m, [c.id]: false }));
    }
  };
  const ufs = useMemo(() => [...new Set(abertos.concursos.map((c) => c.uf).filter(Boolean))].sort(), [abertos]);
  // filtro pela fonte (cada banca acompanhada, mais os diários oficiais)
  const bancas = useMemo(() => abertos.fontes.filter((f) => abertos.concursos.some((c) => c.fonte === f.id)).map((f) => ({ id: f.id, nome: f.nome })), [abertos]);
  const conta = (s) => abertos.concursos.filter((c) => c.situacao === s).length;
  const naRota = (c) => {
    const id = correspondenciaCatalogo(c);
    if (id) return meus.some((m) => m.id === id && m.abertoId === c.id);
    const x = custom.find((k) => k.abertoId === c.id);
    return Boolean(x && meus.some((m) => m.id === x.id));
  };

  const estudar = (c) => {
    const e = temPerfil ? elegibilidade(c, perfil) : null;
    const cargo = e?.nivel ? e.porNivel[e.nivel][0] || "" : "";
    const r = estudarAberto(c, cargo);
    avisar(r.pronto ? "Trilha pronta adicionada com a banca deste edital." : "Destino criado com as matérias típicas da área. Ajuste pelo edital.");
    ir(`/concurso/${r.id}`);
  };

  useEffect(() => setLimite(POR_PAGINA), [busca, situacao, banca, uf, area, alcance, porFormacao, comDesconhecidos]);

  return (
    <div>
      <Voltar para="/concursos" rotulo="Concursos" />
      <header className="cab">
        <p className="rotulo">Radar de editais</p>
        <h1 className="titulo-1">Concursos abertos</h1>
        <p className="lead">Concursos com inscrições abertas, edital publicado ou em andamento, direto das páginas oficiais das bancas. Escolha um e o app monta a trilha de estudo.</p>
      </header>

      <section className="painel-quadro tres" aria-label="Resumo da lista">
        <div><span className="partida-rot">Inscrições abertas</span><strong className="quadro-num">{conta("inscricoes_abertas")}</strong></div>
        <div><span className="partida-rot">Em andamento</span><strong className="quadro-num">{conta("em_andamento") + conta("previsto")}</strong></div>
        <div><span className="partida-rot">Novos p/ você</span><strong className="quadro-num">{novos.size}</strong></div>
      </section>

      <div className="radar-status">
        {abertos.snapshot ? (
          <span>Lista salva em {DATA_SNAPSHOT.split("-").reverse().join("/")}. {servidor.abertos ? "Buscando a lista do dia…" : "Com a atualização automática ligada (README), ela se renova todo dia."}</span>
        ) : (
          <span>Atualizada em {quando(abertos.atualizadoEm)} · renova todo dia</span>
        )}
        {servidor.abertos && (
          <button className="link botao-limpo" onClick={recarregarAbertos} disabled={abertosEstado.carregando}>
            <RefreshCw size={13} aria-hidden="true" className={abertosEstado.carregando ? "girando" : ""} /> {abertosEstado.carregando ? "Buscando…" : "Recarregar"}
          </button>
        )}
      </div>
      {abertosEstado.erro && <p className="aviso aviso-erro espaco-topo">{abertosEstado.erro}</p>}

      <section className={`painel-formacao ${temPerfil ? "com" : ""}`} aria-label="Filtro por formação">
        {temPerfil ? (
          <>
            <div className="painel-formacao-cab">
              <GraduationCap size={20} aria-hidden="true" />
              <span><small>Sua formação</small><strong>{perfil.cursos.length ? nomesCursos(perfil.cursos).join(", ") : "Ensino médio"}</strong></span>
              <button className="link botao-limpo" onClick={() => setEscolhendo(true)}>Trocar</button>
            </div>
            <label className="interruptor">
              <input type="checkbox" checked={porFormacao} onChange={(e) => setPorFormacao(e.target.checked)} />
              <span>Mostrar só os concursos que aceitam a minha formação</span>
            </label>
            {porFormacao && (
              <>
                <Segmentado
                  rotulo="Até onde mostrar"
                  valor={alcance}
                  onChange={setAlcance}
                  opcoes={[
                    { id: "curso", nome: `Pedem meu curso (${contagemFormacao.curso})` },
                    { id: "superior", nome: `+ Qualquer graduação (${contagemFormacao.curso + contagemFormacao.superior})` },
                    { id: "medio", nome: `+ Nível médio (${contagemFormacao.curso + contagemFormacao.superior + contagemFormacao.medio})` },
                  ]}
                />
                {contagemFormacao.desconhecidos > 0 && (
                  <label className="aceite espaco-topo">
                    <input type="checkbox" checked={comDesconhecidos} onChange={(e) => setComDesconhecidos(e.target.checked)} />
                    <span>Incluir os {contagemFormacao.desconhecidos} concursos cujos requisitos ainda não foram lidos{servidor.atualizacao ? " (a IA lê alguns editais por dia)" : ""}</span>
                  </label>
                )}
              </>
            )}
          </>
        ) : (
          <button className="painel-formacao-convite botao-limpo" onClick={() => setEscolhendo(true)}>
            <GraduationCap size={22} aria-hidden="true" />
            <span><strong>Filtrar pela sua formação</strong><small>Diga seu curso (agronomia, educação física, direito…) e veja só os concursos que aceitam você.</small></span>
            <span className="faixa-abertos-seta" aria-hidden="true">→</span>
          </button>
        )}
      </section>
      <Modal aberto={escolhendo} onFechar={() => setEscolhendo(false)} titulo="Sua formação">
        <SeletorFormacao aoSalvar={() => { setEscolhendo(false); setPorFormacao(true); avisar("Formação salva"); }} />
      </Modal>

      <div className="radar-filtros">
        <label className="busca">
          <Search size={16} aria-hidden="true" />
          <input id="busca-abertos" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Órgão, cargo ou estado" aria-label="Buscar concurso" />
        </label>
        <div className="trilho-filtros" role="group" aria-label="Situação">
          {[{ id: "", nome: "Todos" }, { id: "inscricoes_abertas", nome: "Inscrições abertas" }, { id: "previsto", nome: "Edital publicado" }, { id: "em_andamento", nome: "Em andamento" }].map((s) => (
            <button key={s.id || "todos"} className={`filtro ${situacao === s.id ? "ativo" : ""}`} aria-pressed={situacao === s.id} onClick={() => setSituacao(s.id)}>{s.nome}</button>
          ))}
        </div>
        <div className="radar-selects">
          <select className="campo" value={banca} onChange={(e) => setBanca(e.target.value)} aria-label="Banca">
            <option value="">Todas as bancas</option>
            {bancas.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
          </select>
          <select className="campo" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Área">
            <option value="">Todas as áreas</option>
            {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select className="campo" value={uf} onChange={(e) => setUf(e.target.value)} aria-label="Estado">
            <option value="">Todo o Brasil</option>
            {ufs.map((u) => <option key={u} value={u}>{u === "BR" ? "Nacionais" : u}</option>)}
          </select>
        </div>
      </div>

      <div className="radar-contagem">
        <p className="texto-3 pequeno">{lista.length} {lista.length === 1 ? "concurso" : "concursos"}</p>
        {salvos.length > 0 && (
          <button className={`filtro ${soSalvos ? "ativo" : ""}`} aria-pressed={soSalvos} onClick={() => setSoSalvos((v) => !v)}>
            <Bookmark size={13} aria-hidden="true" /> Salvos ({salvos.filter((id) => abertos.concursos.some((c) => c.id === id)).length})
          </button>
        )}
      </div>
      {lista.length ? (
        <div className="cartazes">
          {lista.slice(0, limite).map((c) => (
            <Cartaz key={c.id} c={c} novo={novos.has(c.id)} naRota={naRota(c)} estudar={estudar} hoje={hoje}
              perfil={perfil} temPerfil={temPerfil} podeLer={servidor.ia && servidor.abertos && !abertos.snapshot} ler={ler} lendo={!!lendo[c.id]}
              salvo={salvos.includes(c.id)} salvar={(id) => { alternarSalvo(id); avisar(salvos.includes(id) ? "Tirado dos salvos" : "Salvo: você recebe aviso quando as inscrições estiverem acabando"); }} />
          ))}
        </div>
      ) : (
        <p className="aviso espaco-topo">
          {filtrando ? "Nenhum concurso com requisitos lidos aceita a sua formação com esses filtros. Amplie para “Qualquer graduação” ou “Nível médio”, ou inclua os que ainda não têm requisitos lidos." : "Nenhum concurso com esses filtros."}
        </p>
      )}
      {lista.length > limite && <button className="btn btn-sec btn-largo espaco-topo" onClick={() => setLimite((n) => n + POR_PAGINA)}>Mostrar mais ({lista.length - limite})</button>}

      <section className="bloco">
        <p className="rotulo">Fontes</p>
        <h2 className="titulo-2">De onde vem a lista</h2>
        <p className="texto-2 pequeno">{abertos.snapshot ? "Com a atualização automática ligada, todo dia" : "Todo dia"}, a IA lê a página oficial de cada banca e organiza os concursos. Confira sempre o edital na página oficial antes de se inscrever.</p>
        <ul className="fontes">
          {abertos.fontes.map((f) => (
            <li key={f.id} className={f.ok ? "ok" : f.erro ? "erro" : ""}>
              <strong>{f.nome}</strong>
              <span>{f.ok ? `${f.total} concursos` : f.erro ? f.erro : "sem dados ainda"}</span>
            </li>
          ))}
        </ul>
        {servidor.ia && <p className="texto-3 pequeno"><Sparkles size={12} aria-hidden="true" /> Depois de escolher, use “Ler edital com IA” no destino para trazer as matérias e a data da prova.</p>}
        <p className="nota-afiliacao">{AVISO_AFILIACAO}</p>
      </section>
    </div>
  );
}
