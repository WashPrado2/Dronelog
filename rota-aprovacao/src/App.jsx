import { useEffect, useState } from "react";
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
  { id: "", nome: "Início", icone: "🏠" },
  { id: "estudar", nome: "Estudar", icone: "📚" },
  { id: "simulado", nome: "Simulado", icone: "📝" },
  { id: "desempenho", nome: "Desempenho", icone: "📈" },
  { id: "ajustes", nome: "Ajustes", icone: "⚙️" },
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

function Casca() {
  const rota = useRota();
  const { toast, ativo, dialogo, responderDialogo } = useStore();
  const secao = SECAO_DA_TELA[rota.nome] ?? "";
  const emProva = rota.nome === "prova";
  return (
    <div className={`app ${emProva ? "em-prova" : ""}`}>
      {!emProva && (
        <header className="topo">
          <a href="#/" className="marca">
            <span className="marca-ic" aria-hidden="true">🎯</span>
            <span>Rota da Aprovação</span>
          </a>
          {ativo && (
            <a href={`#/concurso/${ativo.id}`} className="topo-concurso" title="Concurso ativo">
              {ativo.orgao}
            </a>
          )}
        </header>
      )}
      <main className="conteudo">
        <Tela rota={rota} />
      </main>
      {!emProva && (
        <nav className="nav-inferior" aria-label="Navegação principal">
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id}`} className={secao === n.id ? "ativo" : ""} aria-current={secao === n.id ? "page" : undefined}>
              <span className="nav-ic" aria-hidden="true">{n.icone}</span>
              <span className="nav-txt">{n.nome}</span>
            </a>
          ))}
        </nav>
      )}
      {toast && <div className={`toast toast-${toast.tipo}`} role="status">{toast.msg}</div>}
      <Modal aberto={!!dialogo} onFechar={() => responderDialogo(false)} titulo={dialogo?.titulo || ""}>
        {dialogo?.texto && <p className="muted">{dialogo.texto}</p>}
        <div className="acoes">
          <button className="btn btn-sec" onClick={() => responderDialogo(false)}>Cancelar</button>
          <button className={`btn ${dialogo?.perigo ? "btn-perigo-cheio" : "btn-pri"}`} onClick={() => responderDialogo(true)} autoFocus>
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
