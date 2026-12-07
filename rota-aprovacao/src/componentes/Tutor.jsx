import { useState } from "react";
import { MessageCircleQuestion, Send } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { perguntarTutor } from "../lib/api.js";
import { getDisciplina } from "../data/disciplinas.js";
import { Modal } from "./ui.jsx";

const SUGESTOES = ["Por que essa é a resposta certa?", "Explique de um jeito mais simples", "Qual a lei ou regra por trás disso?"];

/** Tutor de dúvidas: conversa curta com a IA sobre a questão corrigida. */
export default function Tutor({ item, resposta }) {
  const { servidor, ajustes, avisar } = useStore();
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  if (!servidor.ia) return null;

  const enviar = async (pergunta) => {
    const p = String(pergunta || "").trim();
    if (!p || pensando) return;
    const nova = [...mensagens, { role: "user", content: p }];
    setMensagens(nova);
    setTexto("");
    setPensando(true);
    try {
      const contexto = { ...item, resposta, disciplinaNome: getDisciplina(item.d)?.nome };
      const r = await perguntarTutor({ item: contexto, mensagens: nova }, ajustes.senha);
      setMensagens([...nova, { role: "assistant", content: r }]);
    } catch (e) {
      avisar(e.message, "erro");
      setMensagens(mensagens);
      setTexto(p);
    } finally {
      setPensando(false);
    }
  };

  return (
    <>
      <button className="btn-reportar btn-tutor" onClick={() => setAberto(true)}>
        <MessageCircleQuestion size={14} aria-hidden="true" /> Tirar dúvida
      </button>
      <Modal aberto={aberto} onFechar={() => setAberto(false)} titulo="Tutor">
        <div className="tutor">
          {!mensagens.length && (
            <div className="tutor-sugestoes">
              <p className="texto-2 pequeno">Pergunte o que ficou confuso nesta questão.</p>
              {SUGESTOES.map((s) => <button key={s} className="filtro" onClick={() => enviar(s)}>{s}</button>)}
            </div>
          )}
          <ul className="tutor-conversa" aria-live="polite">
            {mensagens.map((m, i) => (
              <li key={i} className={m.role === "user" ? "eu" : "tutor-msg"}>{m.content}</li>
            ))}
            {pensando && <li className="tutor-msg pensando">Pensando…</li>}
          </ul>
          <form className="tutor-form" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <input id="tutor-pergunta" className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={600} placeholder="Escreva sua dúvida" />
            <button className="icone-btn" type="submit" disabled={pensando || !texto.trim()} aria-label="Enviar pergunta"><Send size={16} /></button>
          </form>
          <p className="texto-3 pequeno">Respostas da IA podem ter erros. Confira na lei e no material de estudo.</p>
        </div>
      </Modal>
    </>
  );
}
