import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { Bullet } from "./ui.jsx";
import ReportarErro from "./Reportar.jsx";
import Tutor from "./Tutor.jsx";

export const LETRAS = ["A", "B", "C", "D", "E"];

export function TextoBase({ texto }) {
  const [aberto, setAberto] = useState(true);
  if (!texto) return null;
  return (
    <div className={`texto-base ${aberto ? "aberto" : ""}`}>
      <button className="texto-base-cab" onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>
        <span>Texto</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {aberto && <p>{texto}</p>}
    </div>
  );
}

export function Rotulo({ item }) {
  const disc = getDisciplina(item.d);
  const top = getTopico(item.d, item.t);
  return (
    <div className="q-rotulo">
      <Bullet d={item.d} />
      <span className="q-rotulo-txt">
        <strong>{disc?.nome}</strong>
        {top && <span> · {top.nome}</span>}
      </span>
      {item.origem === "ia" && (
        <span className="selo-ia" title="Questão inédita gerada por IA">
          <Sparkles size={12} aria-hidden="true" /> IA
        </span>
      )}
    </div>
  );
}

export function Enunciado({ item }) {
  return (
    <div className="q-corpo">
      <TextoBase texto={item.texto} />
      {item.tipo === "ce" ? (
        <>
          {item.contexto && <p className="q-contexto">{item.contexto}</p>}
          <p className="q-texto">{item.afirmacao}</p>
        </>
      ) : (
        <p className="q-texto">{item.enunciado}</p>
      )}
    </div>
  );
}

/** Gabarito e comentário de um item já respondido (ou em branco). */
export function Correcao({ item, resposta }) {
  const respondido = resposta !== undefined && resposta !== null;
  const acertou = respondido && (item.tipo === "ce" ? resposta === item.gabarito : resposta === item.correta);
  const gabarito = item.tipo === "ce" ? (item.gabarito ? "Certo" : "Errado") : `${LETRAS[item.correta]}) ${item.alternativas[item.correta]}`;
  const sua = !respondido ? "Em branco" : item.tipo === "ce" ? (resposta ? "Certo" : "Errado") : `${LETRAS[resposta]}) ${item.alternativas[resposta]}`;
  const estado = !respondido ? "branco" : acertou ? "ok" : "err";
  return (
    <div className={`correcao correcao-${estado}`}>
      <div className="correcao-cab">
        <span className="carimbo-p">{!respondido ? "Em branco" : acertou ? "Acertou" : "Errou"}</span>
        <span>Gabarito: <strong>{gabarito}</strong></span>
      </div>
      {respondido && !acertou && <p className="correcao-linha">Sua resposta: {sua}</p>}
      {item.correcao && <p className="correcao-linha"><mark>Versão correta:</mark> {item.correcao}</p>}
      {item.explicacao && <p className="comentario">{item.explicacao}</p>}
      <div className="correcao-rodape">
        <Tutor item={item} resposta={resposta} />
        <ReportarErro item={item} />
      </div>
    </div>
  );
}
