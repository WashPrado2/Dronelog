import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, RefreshCw, Search, Sparkles } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { LISTA_BANCAS, getBanca } from "../data/bancas.js";
import { SITUACOES, correspondenciaCatalogo, diasPara, filtrar, inferirArea } from "../lib/abertos.js";
import { DATA_SNAPSHOT } from "../data/abertos-snapshot.js";
import { AVISO_AFILIACAO } from "../marca.js";
import { Externo, Voltar, ir } from "../componentes/ui.jsx";

const POR_PAGINA = 24;
const AREAS = ["Policial", "Tribunais", "Fiscal", "Bancária", "Previdenciária", "Administrativa"];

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

function Cartaz({ c, novo, naRota, estudar, hoje }) {
  const banca = getBanca(c.banca);
  const area = inferirArea(c).area;
  const pronto = correspondenciaCatalogo(c);
  return (
    <article className={`cartaz situ-${c.situacao}`}>
      <header className="cartaz-topo">
        <span className="cartaz-banca">{banca.nome}</span>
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
      </div>
      <footer className="cartaz-acoes">
        {naRota ? (
          <button className="btn-p on" onClick={() => estudar(c)}><Check size={14} aria-hidden="true" /> Na sua rota</button>
        ) : (
          <button className="btn-p" onClick={() => estudar(c)}>{pronto ? "Estudar (trilha pronta)" : "Estudar para este"}</button>
        )}
        <Externo href={c.link} className="btn-p btn-p-sec">Página oficial <ArrowUpRight size={13} aria-hidden="true" /></Externo>
      </footer>
    </article>
  );
}

export default function Abertos() {
  const { abertos, abertosEstado, abertosNovos, recarregarAbertos, marcarAbertosVistos, estudarAberto, meus, custom, servidor, hoje, avisar } = useStore();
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

  const lista = useMemo(() => filtrar(abertos.concursos, { busca, situacao, banca, uf, area }), [abertos, busca, situacao, banca, uf, area]);
  const ufs = useMemo(() => [...new Set(abertos.concursos.map((c) => c.uf).filter(Boolean))].sort(), [abertos]);
  const bancas = useMemo(() => LISTA_BANCAS.filter((b) => abertos.concursos.some((c) => c.banca === b.id)), [abertos]);
  const conta = (s) => abertos.concursos.filter((c) => c.situacao === s).length;
  const naRota = (c) => {
    const id = correspondenciaCatalogo(c);
    if (id) return meus.some((m) => m.id === id && m.abertoId === c.id);
    const x = custom.find((k) => k.abertoId === c.id);
    return Boolean(x && meus.some((m) => m.id === x.id));
  };

  const estudar = (c) => {
    const r = estudarAberto(c);
    avisar(r.pronto ? "Trilha pronta adicionada com a banca deste edital." : "Destino criado com as matérias típicas da área. Ajuste pelo edital.");
    ir(`/concurso/${r.id}`);
  };

  useEffect(() => setLimite(POR_PAGINA), [busca, situacao, banca, uf, area]);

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

      <p className="texto-3 pequeno espaco-topo">{lista.length} {lista.length === 1 ? "concurso" : "concursos"}</p>
      {lista.length ? (
        <div className="cartazes">
          {lista.slice(0, limite).map((c) => <Cartaz key={c.id} c={c} novo={novos.has(c.id)} naRota={naRota(c)} estudar={estudar} hoje={hoje} />)}
        </div>
      ) : (
        <p className="aviso espaco-topo">Nenhum concurso com esses filtros.</p>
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
