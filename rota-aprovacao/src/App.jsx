import { useEffect, useState } from "react";
import { BookOpen, ChartLine, House, PenLine, Settings2 } from "lucide-react";
import { StoreProvider, useStore } from "./lib/store.jsx";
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
import { Modal } from "./componentes/ui.jsx";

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

const NAV = [
  { id: "", nome: "Início", Icone: House },
  { id: "estudar", nome: "Estudar", Icone: BookOpen },
  { id: "simulado", nome: "Simulado", Icone: PenLine },
  { id: "desempenho", nome: "Evolução", Icone: ChartLine },
  { id: "ajustes", nome: "Ajustes", Icone: Settings2 },
];

const SECAO_DA_TELA = {
  "": "", concursos: "", concurso: "", estudar: "estudar", topico: "estudar",
  simulado: "simulado", prova: "simulado", resultado: "simulado", desempenho: "desempenho", ajustes: "ajustes",
};

function Tela({ rota }) {
  switch (rota.nome) {
    case "concursos": return <Catalogo />;
    case "concurso": return <ConcursoDetalhe id={rota.partes[0]} />;
    case "estudar": return <Estudar query={rota.query} />;
    case "topico": return <Topico d={rota.partes[0]} t={rota.partes[1]} />;
    case "simulado": return <SimuladoConfig />;
    case "prova": return <Prova />;
    case "resultado": return <Resultado id={rota.partes[0]} />;
    case "desempenho": return <Desempenho />;
    case "ajustes": return <Ajustes />;
    default: return <Inicio />;
  }
}

function Marca() {
  return (
    <a href="#/" className="marca" aria-label="Rota da Aprovação — início">
      <svg className="marca-sinal" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--esmeralda)" />
        <circle cx="16" cy="16" r="8.5" fill="none" stroke="var(--sobre-esmeralda)" strokeWidth="2.4" />
        <circle cx="16" cy="16" r="3.2" fill="var(--marca-texto)" />
      </svg>
      <span className="marca-nome">
        Rota <em>da Aprovação</em>
      </span>
    </a>
  );
}

function Casca() {
  const rota = useRota();
  const { toast, ativo, dialogo, responderDialogo } = useStore();
  const secao = SECAO_DA_TELA[rota.nome] ?? "";
  const emProva = rota.nome === "prova";
  return (
    <div className={`app ${emProva ? "em-prova" : ""}`}>
      {!emProva && (
        <div className="barra-topo">
          <Marca />
          {ativo && (
            <a href={`#/concurso/${ativo.id}`} className="concurso-ativo" title="Concurso ativo">
              <span className="ponto" aria-hidden="true" />
              {ativo.orgao}
            </a>
          )}
        </div>
      )}
      <main className="conteudo">
        <Tela rota={rota} />
      </main>
      {!emProva && (
        <nav className="dock" aria-label="Navegação principal">
          {NAV.map(({ id, nome, Icone }) => {
            const ativa = secao === id;
            return (
              <a key={id} href={`#/${id}`} className={ativa ? "ativo" : ""} aria-current={ativa ? "page" : undefined}>
                <Icone size={20} strokeWidth={ativa ? 2.2 : 1.8} aria-hidden="true" />
                <span>{nome}</span>
              </a>
            );
          })}
        </nav>
      )}
      {toast && <div className={`toast toast-${toast.tipo}`} role="status">{toast.msg}</div>}
      <Modal aberto={!!dialogo} onFechar={() => responderDialogo(false)} titulo={dialogo?.titulo || ""}>
        {dialogo?.texto && <p className="texto-2">{dialogo.texto}</p>}
        <div className="acoes">
          <button className="btn btn-claro" onClick={() => responderDialogo(false)}>Cancelar</button>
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
