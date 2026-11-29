import { useState } from "react";
import { getDisciplina, getTopico } from "../data/disciplinas.js";

export const LETRAS = ["A", "B", "C", "D", "E"];

export function TextoBase({ texto }) {
  const [aberto, setAberto] = useState(true);
  if (!texto) return null;
  return (
    <div className="texto-base">
      <button className="texto-base-cab" onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>
        📖 Texto-base {aberto ? "▲" : "▼"}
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
      <span>{disc?.icone} {disc?.nome}</span>
      {top && <span className="muted"> · {top.nome}</span>}
      {item.origem === "ia" && <span className="chip chip-mini chip-ia" title="Questão inédita gerada por IA">IA</span>}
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
          <p className="q-afirmacao">{item.afirmacao}</p>
        </>
      ) : (
        <p className="q-enunciado">{item.enunciado}</p>
      )}
    </div>
  );
}

/** Mostra gabarito e comentário de um item já respondido (ou em branco). */
export function Correcao({ item, resposta }) {
  const respondido = resposta !== undefined && resposta !== null;
  const acertou = respondido && (item.tipo === "ce" ? resposta === item.gabarito : resposta === item.correta);
  const gabarito = item.tipo === "ce" ? (item.gabarito ? "CERTO" : "ERRADO") : `${LETRAS[item.correta]}) ${item.alternativas[item.correta]}`;
  const sua = !respondido ? "Em branco" : item.tipo === "ce" ? (resposta ? "Certo" : "Errado") : `${LETRAS[resposta]}) ${item.alternativas[resposta]}`;
  return (
    <div className={`correcao ${!respondido ? "branco" : acertou ? "ok" : "err"}`}>
      <div className="correcao-cab">
        {!respondido ? "⚪ Em branco" : acertou ? "✅ Você acertou" : "❌ Você errou"}
      </div>
      <p><strong>Gabarito:</strong> {gabarito}</p>
      {respondido && !acertou && <p><strong>Sua resposta:</strong> {sua}</p>}
      {item.correcao && <p><strong>Versão correta:</strong> {item.correcao}</p>}
      {item.explicacao && <p className="comentario">💬 {item.explicacao}</p>}
    </div>
  );
}
