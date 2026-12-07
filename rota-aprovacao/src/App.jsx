import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { StoreProvider, useStore } from "./lib/store.jsx";
import { getBanca } from "./data/bancas.js";
import Inicio from "./telas/Inicio.jsx";
import Catalogo from "./telas/Catalogo.jsx";
import ConcursoDetalhe from "./telas/ConcursoDetalhe.jsx";
import Estudar from "./telas/Estudar.jsx";
import Topico from "./telas/Topico.jsx";
import SimuladoConfig from "./telas/SimuladoConfig.jsx";
import Prova from "./telas/Prova.jsx";
import Resultado from "./telas/Resultado.jsx";
import Desempenho from "./telas/Desempenho.jsx";
import Ajustes from "./telas/Ajustes.jsx";
import Cronograma from "./telas/Cronograma.jsx";
import Revisoes from "./telas/Revisoes.jsx";
import Redacao from "./telas/Redacao.jsx";
import Sala from "./telas/Sala.jsx";
import Planos from "./telas/Planos.jsx";
import Abertos from "./telas/Abertos.jsx";
import Legal from "./telas/Legal.jsx";
import { MARCA } from "./marca.js";
import { useSincronizacao } from "./componentes/Conta.jsx";
import { Modal, ir } from "./componentes/ui.jsx";

function lerRota() {
  const h = window.location.hash.replace(/^#\/?/, "");
  const [caminho, query = ""] = h.split("?");
  const partes = caminho.split("/").filter(Boolean).map(decodeURIComponent);
  return { nome: partes[0] || "", partes: partes.slice(1), query: new URLSearchParams(query) };
}

function useRota() {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => {
      setRota(lerRota());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return rota;
}

const DESTINOS = [
  { id: "", nome: "Rota", desc: "Mapa do edital e próxima estação", cor: "#1E8E4E" },
  { id: "cronograma", nome: "Cronograma", desc: "Sua semana em blocos de estudo", cor: "#0E9AA7" },
  { id: "edital", nome: "Edital marcado", desc: "Conteúdo programático grifado", cor: "#E8B400" },
  { id: "simulado", nome: "Provas", desc: "Caderno no formato da banca", cor: "#D7263D" },
  { id: "revisoes", nome: "Revisões", desc: "O que você errou volta em 1, 7 e 30 dias", cor: "#E36414" },
  { id: "redacao", nome: "Redação", desc: "Correção no critério da banca", cor: "#9C2C77" },
  { id: "desempenho", nome: "Evolução", desc: "Quadro de resultados", cor: "#1F6FD1" },
  { id: "abertos", nome: "Editais abertos", desc: "Concursos abertos, atualizados todo dia", cor: "#6A994E" },
  { id: "concursos", nome: "Concursos", desc: "Escolha seus destinos", cor: "#7B3FA0" },
  { id: "ajustes", nome: "Ajustes", desc: "Tema, recursos e backup", cor: "#4F6475" },
];

const DESTINO_DA_TELA = {
  "": "", topico: "edital", estudar: "edital", edital: "edital", simulado: "simulado", prova: "simulado",
  resultado: "simulado", desempenho: "desempenho", concursos: "concursos", concurso: "concursos", ajustes: "ajustes",
  cronograma: "cronograma", revisoes: "revisoes", redacao: "redacao", sala: "ajustes", planos: "planos", abertos: "abertos",
};

function Tela({ rota }) {
  switch (rota.nome) {
    case "concursos": return <Catalogo />;
    case "concurso": return <ConcursoDetalhe id={rota.partes[0]} />;
    case "estudar":
    case "edital": return <Estudar query={rota.query} />;
    case "topico": return <Topico d={rota.partes[0]} t={rota.partes[1]} query={rota.query} />;
    case "simulado": return <SimuladoConfig />;
    case "prova": return <Prova />;
    case "resultado": return <Resultado id={rota.partes[0]} />;
    case "desempenho": return <Desempenho />;
    case "ajustes": return <Ajustes />;
    case "cronograma": return <Cronograma />;
    case "revisoes": return <Revisoes />;
    case "redacao": return <Redacao />;
    case "sala": return <Sala />;
    case "planos": return <Planos query={rota.query} />;
    case "abertos": return <Abertos />;
    case "privacidade": return <Legal tipo="privacidade" />;
    case "termos": return <Legal tipo="termos" />;
    default: return <Inicio />;
  }
}

export function Logo({ claro = false }) {
  return (
    <svg className={`logo-sinal ${claro ? "claro" : ""}`} viewBox="0 0 36 36" aria-hidden="true">
      <path d="M3 9 H17 Q24 9 27 18" style={{ stroke: "#D7263D" }} />
      <path d="M3 18 H27" style={{ stroke: "#1F6FD1" }} />
      <path d="M3 27 H17 Q24 27 27 18" style={{ stroke: "#1E8E4E" }} />
      <circle cx="29" cy="18" r="5" className="logo-terminal" />
    </svg>
  );
}

function MenuTela({ aberto, fechar, atual }) {
  const { meusConcursos, ativo, setAtivoId, abertosNovos, alertas } = useStore();
  useEffect(() => {
    if (!aberto) return;
    const f = (e) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", f);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", f);
      document.body.style.overflow = "";
    };
  }, [aberto, fechar]);
  if (!aberto) return null;
  return (
    <div className="menu-tela" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="menu-topo">
        <span className="logo"><Logo claro /> <span className="logo-nome">{MARCA.nome}</span></span>
        <button className="menu-fechar" onClick={fechar} aria-label="Fechar menu">
          <span>Fechar</span> <X size={18} aria-hidden="true" />
        </button>
      </div>
      <nav className="menu-lista" aria-label="Seções">
        {DESTINOS.map((d) => (
          <a key={d.id} href={`#/${d.id}`} className={`menu-item ${atual === d.id ? "atual" : ""}`} onClick={fechar} aria-current={atual === d.id ? "page" : undefined}>
            <span className="menu-traco" style={{ background: d.cor }} aria-hidden="true" />
            <span className="menu-textos">
              <span className="menu-nome">{d.nome}</span>
              <span className="menu-desc">{atual === d.id ? "Você está aqui" : d.id === "abertos" && abertosNovos.length ? `${abertosNovos.length} ${abertosNovos.length === 1 ? "novo" : "novos"} desde sua última visita` : d.id === "" && alertas.length ? `${alertas.length} ${alertas.length === 1 ? "aviso" : "avisos"} para você` : d.desc}</span>
            </span>
          </a>
        ))}
      </nav>
      {meusConcursos.length > 0 && (
        <div className="menu-bilhetes">
          <p className="menu-rot">Seus destinos</p>
          <div className="menu-bilhetes-lista">
            {meusConcursos.map((c) => (
              <button
                key={c.id}
                className={`menu-bilhete ${ativo?.id === c.id ? "ativo" : ""}`}
                onClick={() => { setAtivoId(c.id); fechar(); ir("/"); }}
                aria-pressed={ativo?.id === c.id}
              >
                <strong>{c.orgao}</strong>
                <span>{getBanca(c.banca).nome}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="menu-rodape">
        <a href="#/planos" onClick={fechar} className={atual === "planos" ? "atual" : ""}>Planos e lista de espera</a>
        <a href="#/sala" onClick={fechar}>Sala de revisão</a>
        <a href="#/privacidade" onClick={fechar}>Privacidade</a>
        <a href="#/termos" onClick={fechar}>Termos de uso</a>
      </div>
    </div>
  );
}

function Casca() {
  const rota = useRota();
  const { toast, ativo, dialogo, responderDialogo } = useStore();
  useSincronizacao();
  const [menu, setMenu] = useState(false);
  const emProva = rota.nome === "prova";
  useEffect(() => setMenu(false), [rota.nome, rota.partes.join("/")]);

  return (
    <div className={`app ${emProva ? "em-prova" : ""}`}>
      {!emProva && (
        <header className="cabecalho">
          <a href="#/" className="logo" aria-label={`${MARCA.completo} — início`}>
            <Logo />
            <span className="logo-nome">{MARCA.nome} <span>{MARCA.complemento}</span></span>
          </a>
          <div className="cabecalho-dir">
            {ativo && (
              <a href={`#/concurso/${ativo.id}`} className="bilhete-mini" title="Seu destino">
                <span className="bilhete-mini-rot">Destino</span>
                <strong>{ativo.orgao}</strong>
              </a>
            )}
            <button className="btn-menu" onClick={() => setMenu(true)} aria-expanded={menu} aria-label="Abrir menu">
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
        </header>
      )}
      <main className="conteudo">
        <Tela rota={rota} />
      </main>
      <MenuTela aberto={menu} fechar={() => setMenu(false)} atual={DESTINO_DA_TELA[rota.nome] ?? ""} />
      {toast && <div className={`toast toast-${toast.tipo}`} role="status">{toast.msg}</div>}
      <Modal aberto={!!dialogo} onFechar={() => responderDialogo(false)} titulo={dialogo?.titulo || ""}>
        {dialogo?.texto && <p className="texto-2">{dialogo.texto}</p>}
        <div className="acoes">
          <button className="btn btn-sec" onClick={() => responderDialogo(false)}>Cancelar</button>
          <button className={`btn ${dialogo?.perigo ? "btn-perigo" : "btn-pri"}`} onClick={() => responderDialogo(true)} autoFocus>
            {dialogo?.botao}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Casca />
    </StoreProvider>
  );
}
